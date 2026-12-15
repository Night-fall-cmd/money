async def categorie(client, entite, h, nom="Ventes", type_="revenu"):
    r = await client.post(f"/api/entites/{entite['id']}/categories", json={"nom": nom, "type": type_}, headers=h)
    return r.json()["id"]


async def test_crud_transaction(client, entite, comptable_h):
    base = f"/api/entites/{entite['id']}/transactions"
    cat = await categorie(client, entite, comptable_h)
    r = await client.post(base, json={"date_operation": "2027-03-01", "montant": "150.75", "categorie_id": cat, "description": "Test"}, headers=comptable_h)
    assert r.status_code == 201
    t = r.json()
    assert (t["montant"], t["type"], t["categorie_nom"]) == (150.75, "revenu", "Ventes")
    r = await client.put(f"{base}/{t['id']}", json={"date_operation": "2027-03-02", "montant": "200", "categorie_id": cat}, headers=comptable_h)
    assert r.json()["montant"] == 200.0 and r.json()["date_operation"] == "2027-03-02"
    assert (await client.delete(f"{base}/{t['id']}", headers=comptable_h)).status_code == 204
    assert (await client.delete(f"{base}/{t['id']}", headers=comptable_h)).status_code == 404


async def test_montant_positif_et_categorie_valide(client, entite, comptable_h):
    base = f"/api/entites/{entite['id']}/transactions"
    cat = await categorie(client, entite, comptable_h)
    assert (await client.post(base, json={"date_operation": "2027-03-01", "montant": "0", "categorie_id": cat}, headers=comptable_h)).status_code == 422
    assert (await client.post(base, json={"date_operation": "2027-03-01", "montant": "5", "categorie_id": 9999}, headers=comptable_h)).status_code == 422
    assert (await client.post(base, json={"date_operation": "2027-03-01", "montant": "5", "categorie_id": cat, "compte_id": 9999}, headers=comptable_h)).status_code == 422


async def test_creation_reservee_comptable(client, entite, comptable_h, dirigeant_h):
    cat = await categorie(client, entite, comptable_h)
    r = await client.post(f"/api/entites/{entite['id']}/transactions", json={"date_operation": "2027-03-01", "montant": "5", "categorie_id": cat}, headers=dirigeant_h)
    assert r.status_code == 403


async def test_liste_filtres_et_pagination(client, donnees, comptable_h):
    base = f"/api/entites/{donnees['id']}/transactions"
    page = (await client.get(base, params={"taille": 2}, headers=comptable_h)).json()
    assert (page["total"], len(page["items"])) == (5, 2)
    assert page["items"][0]["date_operation"] == "2027-02-15"  # tri par date décroissante
    fev = (await client.get(base, params={"debut": "2027-02-01", "fin": "2027-02-28"}, headers=comptable_h)).json()
    assert fev["total"] == 2
    cats = (await client.get(f"/api/entites/{donnees['id']}/categories", headers=comptable_h)).json()
    loyer = next(c["id"] for c in cats if c["nom"] == "Loyer")
    assert (await client.get(base, params={"categorie_id": loyer}, headers=comptable_h)).json()["total"] == 2
