from tests.conftest import creer_utilisateur


async def test_creation_reservee_admin(client, comptable_h):
    r = await client.post("/api/entites", json={"nom": "Beta", "devise": "eur"}, headers=comptable_h)
    assert r.status_code == 403


async def test_nom_unique_et_devise_majuscule(client, admin_h):
    r = await client.post("/api/entites", json={"nom": "Beta", "devise": "eur"}, headers=admin_h)
    assert r.json()["devise"] == "EUR"
    assert (await client.post("/api/entites", json={"nom": "Beta", "devise": "EUR"}, headers=admin_h)).status_code == 409


async def test_isolation_des_donnees_par_entite(client, admin_h, entite, donnees):
    autre = (await client.post("/api/entites", json={"nom": "Beta", "devise": "EUR"}, headers=admin_h)).json()
    h = await creer_utilisateur(client, admin_h, "autre@test.ma", "dirigeant", [autre["id"]])
    # voit seulement son entité
    assert [e["nom"] for e in (await client.get("/api/entites", headers=h)).json()] == ["Beta"]
    # n'accède à aucune donnée de l'entité Alpha
    for chemin in (f"/api/entites/{entite['id']}", f"/api/entites/{entite['id']}/transactions",
                   f"/api/kpis/{entite['id']}?periode=2027-01", f"/api/entites/{entite['id']}/rapports"):
        assert (await client.get(chemin, headers=h)).status_code == 403, chemin


async def test_admin_voit_toutes_les_entites(client, admin_h, entite):
    await client.post("/api/entites", json={"nom": "Beta", "devise": "EUR"}, headers=admin_h)
    assert len((await client.get("/api/entites", headers=admin_h)).json()) == 2


async def test_modifier_et_supprimer(client, admin_h, entite):
    r = await client.patch(f"/api/entites/{entite['id']}", json={"nom": "Alpha 2", "devise": "usd"}, headers=admin_h)
    assert (r.json()["nom"], r.json()["devise"]) == ("Alpha 2", "USD")
    assert (await client.delete(f"/api/entites/{entite['id']}", headers=admin_h)).status_code == 204
    assert (await client.get(f"/api/entites/{entite['id']}", headers=admin_h)).status_code == 404


async def test_categories_et_comptes(client, entite, comptable_h, dirigeant_h):
    base = f"/api/entites/{entite['id']}"
    r = await client.post(f"{base}/categories", json={"nom": "Ventes", "type": "revenu"}, headers=comptable_h)
    assert r.status_code == 201
    assert (await client.post(f"{base}/categories", json={"nom": "Ventes", "type": "revenu"}, headers=comptable_h)).status_code == 409
    assert (await client.post(f"{base}/categories", json={"nom": "X", "type": "revenu"}, headers=dirigeant_h)).status_code == 403
    assert len((await client.get(f"{base}/categories", headers=dirigeant_h)).json()) == 1
    r = await client.post(f"{base}/comptes", json={"libelle": "BMCE", "type": "banque"}, headers=comptable_h)
    assert r.status_code == 201
    assert (await client.get(f"{base}/comptes", headers=comptable_h)).json()[0]["libelle"] == "BMCE"


async def test_association_entite_inconnue(client, admin_h):
    me = (await client.get("/api/auth/me", headers=admin_h)).json()
    r = await client.put(f"/api/users/{me['id']}/entites", json={"entite_ids": [999]}, headers=admin_h)
    assert r.status_code == 404
