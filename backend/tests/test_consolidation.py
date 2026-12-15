from tests.conftest import CSV_BASE


async def preparer(client, admin_h):
    """Alpha (MAD) avec CSV_BASE et Beta (EUR) avec un revenu de 1000 et une charge de 400 en janvier."""
    alpha = (await client.post("/api/entites", json={"nom": "Alpha", "devise": "MAD"}, headers=admin_h)).json()
    beta = (await client.post("/api/entites", json={"nom": "Beta", "devise": "EUR"}, headers=admin_h)).json()
    me = (await client.get("/api/auth/me", headers=admin_h)).json()
    await client.put(f"/api/users/{me['id']}/entites", json={"entite_ids": [alpha["id"], beta["id"]]}, headers=admin_h)
    await client.post(f"/api/entites/{alpha['id']}/imports", files={"fichier": ("a.csv", CSV_BASE, "text/csv")}, headers=admin_h)
    csv_beta = "date_operation,montant,categorie,type\n2027-01-10,1000,Ventes,revenu\n2027-01-12,400,Achats,depense\n"
    await client.post(f"/api/entites/{beta['id']}/imports", files={"fichier": ("b.csv", csv_beta, "text/csv")}, headers=admin_h)
    return alpha, beta


async def test_taux_crud(client, admin_h, dirigeant_h, comptable_h):
    corps = {"devise_source": "eur", "devise_cible": "mad", "taux": "10.5"}
    r = await client.put("/api/taux", json=corps, headers=dirigeant_h)
    assert (r.json()["devise_source"], r.json()["taux"]) == ("EUR", 10.5)
    await client.put("/api/taux", json={**corps, "taux": "11"}, headers=dirigeant_h)  # mise à jour
    taux = (await client.get("/api/taux", headers=comptable_h)).json()
    assert [t["taux"] for t in taux] == [11.0]
    assert (await client.put("/api/taux", json=corps, headers=comptable_h)).status_code == 403
    assert (await client.put("/api/taux", json={**corps, "devise_cible": "EUR"}, headers=dirigeant_h)).status_code == 422
    assert (await client.delete(f"/api/taux/{taux[0]['id']}", headers=dirigeant_h)).status_code == 204
    assert (await client.delete(f"/api/taux/{taux[0]['id']}", headers=dirigeant_h)).status_code == 404


async def test_consolidation_en_mad(client, admin_h):
    await preparer(client, admin_h)
    await client.put("/api/taux", json={"devise_source": "EUR", "devise_cible": "MAD", "taux": "10"}, headers=admin_h)
    r = await client.get("/api/consolidation", params={"periode": "2027-01", "devise": "mad"}, headers=admin_h)
    assert r.status_code == 200
    d = r.json()
    assert (d["ca"], d["charges"], d["marge"], d["tresorerie"]) == (20000.0, 8000.0, 12000.0, 12000.0)
    beta = next(e for e in d["entites"] if e["nom"] == "Beta")
    assert (beta["taux"], beta["ca"], beta["marge"]) == (10.0, 10000.0, 6000.0)


async def test_consolidation_taux_inverse(client, admin_h):
    await preparer(client, admin_h)
    await client.put("/api/taux", json={"devise_source": "EUR", "devise_cible": "MAD", "taux": "10"}, headers=admin_h)
    r = await client.get("/api/consolidation", params={"periode": "2027-01", "devise": "EUR"}, headers=admin_h)
    d = r.json()
    assert (d["ca"], d["charges"]) == (2000.0, 800.0)  # Alpha : 10 000 MAD / 10 = 1 000 EUR


async def test_consolidation_taux_manquant(client, admin_h):
    await preparer(client, admin_h)
    r = await client.get("/api/consolidation", params={"periode": "2027-01", "devise": "MAD"}, headers=admin_h)
    assert r.status_code == 400 and "EUR -> MAD" in r.json()["detail"]


async def test_consolidation_selection_et_periode_vide(client, admin_h):
    alpha, beta = await preparer(client, admin_h)
    r = await client.get("/api/consolidation", params={"periode": "2030-01", "devise": "MAD", "entite_ids": [alpha["id"]]}, headers=admin_h)
    assert r.json()["ca"] == 0.0 and len(r.json()["entites"]) == 1
    assert (await client.get("/api/consolidation", params={"periode": "2027-01", "devise": "MAD", "entite_ids": [999]}, headers=admin_h)).status_code == 404
