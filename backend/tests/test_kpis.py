import pytest

from app.services.periodes import bornes, mois_precedent, suite_de_mois


async def test_kpis_janvier(client, donnees, dirigeant_h):
    r = await client.get(f"/api/kpis/{donnees['id']}", params={"periode": "2027-01"}, headers=dirigeant_h)
    assert r.status_code == 200
    assert r.json() == {"entite_id": donnees["id"], "periode": "2027-01", "devise": "MAD", "ca": 10000.0,
                        "charges": 4000.0, "marge": 6000.0, "marge_pct": 60.0, "tresorerie": 6000.0}


async def test_tresorerie_cumulee(client, donnees, dirigeant_h):
    r = await client.get(f"/api/kpis/{donnees['id']}", params={"periode": "2027-02"}, headers=dirigeant_h)
    assert (r.json()["marge"], r.json()["tresorerie"]) == (9000.0, 15000.0)


async def test_periode_sans_donnees_404(client, donnees, dirigeant_h):
    r = await client.get(f"/api/kpis/{donnees['id']}", params={"periode": "2030-01"}, headers=dirigeant_h)
    assert r.status_code == 404 and r.json()["detail"] == "Données introuvables"


@pytest.mark.parametrize("periode", ["2027-13", "2027-1", "janvier", "2027-00"])
async def test_periode_invalide(client, donnees, dirigeant_h, periode):
    assert (await client.get(f"/api/kpis/{donnees['id']}", params={"periode": periode}, headers=dirigeant_h)).status_code == 422


async def test_evolution_continue(client, donnees, dirigeant_h):
    r = await client.get(f"/api/kpis/{donnees['id']}/evolution", params={"debut": "2026-12", "fin": "2027-03"}, headers=dirigeant_h)
    pts = r.json()
    assert [p["periode"] for p in pts] == ["2026-12", "2027-01", "2027-02", "2027-03"]
    assert [p["marge"] for p in pts] == [0.0, 6000.0, 9000.0, 0.0]
    assert [p["tresorerie"] for p in pts] == [0.0, 6000.0, 15000.0, 15000.0]


async def test_evolution_intervalle_invalide(client, donnees, dirigeant_h):
    base = f"/api/kpis/{donnees['id']}/evolution"
    assert (await client.get(base, params={"debut": "2027-03", "fin": "2027-01"}, headers=dirigeant_h)).status_code == 422
    assert (await client.get(base, params={"debut": "2000-01", "fin": "2027-01"}, headers=dirigeant_h)).status_code == 422


async def test_repartition_par_categorie(client, donnees, dirigeant_h):
    r = await client.get(f"/api/kpis/{donnees['id']}/categories", params={"periode": "2027-01"}, headers=dirigeant_h)
    assert {(c["categorie"], c["total"]) for c in r.json()} == {("Ventes", 10000.0), ("Loyer", 2500.0), ("Marketing", 1500.0)}


def test_utilitaires_de_periode():
    assert bornes("2028-02")[1].day == 29
    assert mois_precedent(__import__("datetime").date(2027, 1, 15)) == "2026-12"
    assert suite_de_mois("2026-11", "2027-02") == ["2026-11", "2026-12", "2027-01", "2027-02"]
