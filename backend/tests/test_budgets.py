from decimal import Decimal

from app.services.budget_service import ecart_budget


def test_ecart_budget():
    e = ecart_budget(Decimal("120"), Decimal("100"))
    assert (e["ecart"], e["ecart_pct"], e["depasse"]) == (20, 20, True)
    assert ecart_budget(Decimal("80"), Decimal("100"))["depasse"] is False
    assert ecart_budget(Decimal("50"), Decimal("0"))["ecart_pct"] is None


async def ids(client, entite, h):
    cats = (await client.get(f"/api/entites/{entite['id']}/categories", headers=h)).json()
    return {c["nom"]: c["id"] for c in cats}


async def test_definir_et_comparer(client, donnees, dirigeant_h):
    base = f"/api/entites/{donnees['id']}/budgets"
    cat = await ids(client, donnees, dirigeant_h)
    r = await client.put(base, json={"categorie_id": cat["Marketing"], "periode": "2027-01", "montant_prevu": "1000"}, headers=dirigeant_h)
    assert r.status_code == 200
    await client.put(base, json={"categorie_id": cat["Loyer"], "periode": "2027-01", "montant_prevu": "3000"}, headers=dirigeant_h)
    comp = (await client.get(f"{base}/comparaison", params={"periode": "2027-01"}, headers=dirigeant_h)).json()
    lignes = {l["categorie"]: l for l in comp["lignes"]}
    assert lignes["Marketing"]["depasse"] is True and lignes["Marketing"]["ecart"] == 500.0 and lignes["Marketing"]["ecart_pct"] == 50.0
    assert lignes["Loyer"]["depasse"] is False and lignes["Loyer"]["ecart"] == -500.0
    assert lignes["Ventes"]["depasse"] is False  # un revenu n'est jamais "dépassé"
    assert (comp["total_prevu_depenses"], comp["total_realise_depenses"]) == (4000.0, 4000.0)


async def test_redefinir_remplace(client, donnees, dirigeant_h):
    base = f"/api/entites/{donnees['id']}/budgets"
    cat = await ids(client, donnees, dirigeant_h)
    corps = {"categorie_id": cat["Loyer"], "periode": "2027-01", "montant_prevu": "100"}
    await client.put(base, json=corps, headers=dirigeant_h)
    await client.put(base, json={**corps, "montant_prevu": "200"}, headers=dirigeant_h)
    liste = (await client.get(base, params={"periode": "2027-01"}, headers=dirigeant_h)).json()
    assert [b["montant_prevu"] for b in liste] == [200.0]


async def test_budget_cree_une_notification_si_depasse(client, donnees, dirigeant_h):
    cat = await ids(client, donnees, dirigeant_h)
    await client.put(f"/api/entites/{donnees['id']}/budgets", json={"categorie_id": cat["Marketing"], "periode": "2027-01", "montant_prevu": "1000"}, headers=dirigeant_h)
    notifs = (await client.get("/api/notifications", headers=dirigeant_h)).json()
    assert any("Budget dépassé pour Marketing" in n["message"] and n["kind"] == "budget" for n in notifs)


async def test_suppression_et_validations(client, donnees, dirigeant_h, comptable_h):
    base = f"/api/entites/{donnees['id']}/budgets"
    cat = await ids(client, donnees, dirigeant_h)
    b = (await client.put(base, json={"categorie_id": cat["Loyer"], "periode": "2027-01", "montant_prevu": "100"}, headers=dirigeant_h)).json()
    assert (await client.put(base, json={"categorie_id": 9999, "periode": "2027-01", "montant_prevu": "1"}, headers=dirigeant_h)).status_code == 422
    assert (await client.put(base, json={"categorie_id": cat["Loyer"], "periode": "2027-1", "montant_prevu": "1"}, headers=dirigeant_h)).status_code == 422
    assert (await client.put(base, json={"categorie_id": cat["Loyer"], "periode": "2027-01", "montant_prevu": "1"}, headers=comptable_h)).status_code == 403
    assert (await client.delete(f"{base}/{b['id']}", headers=dirigeant_h)).status_code == 204
    assert (await client.delete(f"{base}/{b['id']}", headers=dirigeant_h)).status_code == 404
