from pathlib import Path

import pytest

from app.services import scheduler


@pytest.mark.parametrize("type_", ["pl", "tresorerie", "bilan"])
async def test_generer_et_telecharger(client, donnees, dirigeant_h, type_):
    r = await client.post(f"/api/entites/{donnees['id']}/rapports", json={"type": type_, "periode": "2027-02"}, headers=dirigeant_h)
    assert r.status_code == 201 and r.json()["type"] == type_ and r.json()["auto"] is False
    pdf = await client.get(f"/api/rapports/{r.json()['id']}/telecharger", headers=dirigeant_h)
    assert pdf.status_code == 200 and pdf.headers["content-type"] == "application/pdf"
    assert pdf.content.startswith(b"%PDF") and len(pdf.content) > 1000


async def test_liste_des_rapports(client, donnees, dirigeant_h, comptable_h):
    for periode in ("2027-01", "2027-02"):
        await client.post(f"/api/entites/{donnees['id']}/rapports", json={"type": "pl", "periode": periode}, headers=dirigeant_h)
    liste = (await client.get(f"/api/entites/{donnees['id']}/rapports", headers=comptable_h)).json()
    assert [r["periode"] for r in liste] == ["2027-02", "2027-01"]


async def test_generation_reservee_dirigeant(client, donnees, comptable_h):
    r = await client.post(f"/api/entites/{donnees['id']}/rapports", json={"type": "pl", "periode": "2027-02"}, headers=comptable_h)
    assert r.status_code == 403


async def test_validation_et_fichier_manquant(client, donnees, dirigeant_h):
    base = f"/api/entites/{donnees['id']}/rapports"
    assert (await client.post(base, json={"type": "inconnu", "periode": "2027-02"}, headers=dirigeant_h)).status_code == 422
    assert (await client.post(base, json={"type": "pl", "periode": "2027-2"}, headers=dirigeant_h)).status_code == 422
    r = (await client.post(base, json={"type": "pl", "periode": "2027-02"}, headers=dirigeant_h)).json()
    for f in Path(__import__("app.core.config", fromlist=["settings"]).settings.reports_dir).rglob("*.pdf"):
        f.unlink()
    assert (await client.get(f"/api/rapports/{r['id']}/telecharger", headers=dirigeant_h)).status_code == 410
    assert (await client.get("/api/rapports/9999/telecharger", headers=dirigeant_h)).status_code == 404


async def test_telechargement_interdit_hors_entite(client, admin_h, donnees, dirigeant_h):
    from tests.conftest import creer_utilisateur

    autre = (await client.post("/api/entites", json={"nom": "Beta", "devise": "EUR"}, headers=admin_h)).json()
    h = await creer_utilisateur(client, admin_h, "autre@test.ma", "dirigeant", [autre["id"]])
    r = (await client.post(f"/api/entites/{donnees['id']}/rapports", json={"type": "pl", "periode": "2027-02"}, headers=dirigeant_h)).json()
    assert (await client.get(f"/api/rapports/{r['id']}/telecharger", headers=h)).status_code == 403


async def test_planification_automatique(client, donnees, admin_h, dirigeant_h, session_factory, monkeypatch):
    monkeypatch.setattr(scheduler, "SessionLocal", session_factory)
    envoyes = []

    async def faux_envoi(to, sujet, corps, piece_jointe=None):
        envoyes.append((to, piece_jointe[0]))
        return True

    monkeypatch.setattr(scheduler, "send_email", faux_envoi)
    r = await client.post("/api/rapports/planification/executer", params={"periode": "2027-01"}, headers=admin_h)
    assert r.json() == {"rapports_generes": 1}
    liste = (await client.get(f"/api/entites/{donnees['id']}/rapports", headers=dirigeant_h)).json()
    assert len(liste) == 1 and liste[0]["auto"] is True
    assert envoyes == [("chef@test.ma", "pl_2027-01.pdf")]
    # idempotent : un second passage ne régénère pas le rapport
    assert (await client.post("/api/rapports/planification/executer", params={"periode": "2027-01"}, headers=admin_h)).json() == {"rapports_generes": 0}
    assert (await client.post("/api/rapports/planification/executer", headers=dirigeant_h)).status_code == 403


def test_demarrage_du_planificateur(monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "scheduler_enabled", False)
    scheduler.demarrer()
    assert not scheduler.scheduler.running
