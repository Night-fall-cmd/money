from decimal import Decimal

from app.services.alert_service import seuil_depasse


def test_seuil_depasse():
    assert seuil_depasse(Decimal("10"), ">", Decimal("5")) is True
    assert seuil_depasse(Decimal("10"), "<", Decimal("5")) is False
    assert seuil_depasse(Decimal("5"), ">", Decimal("5")) is False


async def creer_alerte(client, entite, h, **kw):
    corps = {"kpi": "charges", "operateur": ">", "seuil": "3000", "canal": "app", **kw}
    return await client.post(f"/api/entites/{entite['id']}/alertes", json=corps, headers=h)


async def test_verifier_declenche_sans_doublon(client, donnees, dirigeant_h):
    await creer_alerte(client, donnees, dirigeant_h)
    url = f"/api/entites/{donnees['id']}/alertes/verifier"
    r1 = (await client.post(url, params={"periode": "2027-01"}, headers=dirigeant_h)).json()
    assert r1["nouvelles"] == 1 and "Charges de 4000.00 MAD supérieur au seuil de 3000.00" in r1["declenchees"][0]
    r2 = (await client.post(url, params={"periode": "2027-01"}, headers=dirigeant_h)).json()
    assert r2["nouvelles"] == 0 and len(r2["declenchees"]) == 1
    # février : charges = 3000, non supérieur au seuil
    assert (await client.post(url, params={"periode": "2027-02"}, headers=dirigeant_h)).json()["declenchees"] == []


async def test_alerte_inferieure(client, donnees, dirigeant_h):
    await creer_alerte(client, donnees, dirigeant_h, kpi="marge", operateur="<", seuil="7000")
    r = await client.post(f"/api/entites/{donnees['id']}/alertes/verifier", params={"periode": "2027-01"}, headers=dirigeant_h)
    assert "inférieur" in r.json()["declenchees"][0]


async def test_alerte_inactive_ignoree(client, donnees, dirigeant_h):
    await creer_alerte(client, donnees, dirigeant_h, active=False)
    r = await client.post(f"/api/entites/{donnees['id']}/alertes/verifier", params={"periode": "2027-01"}, headers=dirigeant_h)
    assert r.json()["declenchees"] == []


async def test_crud_alertes(client, entite, dirigeant_h, comptable_h):
    r = await creer_alerte(client, entite, dirigeant_h)
    aid = r.json()["id"]
    base = f"/api/entites/{entite['id']}/alertes"
    assert (await creer_alerte(client, entite, comptable_h)).status_code == 403
    assert (await creer_alerte(client, entite, dirigeant_h, canal="email")).status_code == 422  # destinataire requis
    ok = await creer_alerte(client, entite, dirigeant_h, canal="email", destinataire="a@b.ma")
    assert ok.status_code == 201
    put = await client.put(f"{base}/{aid}", json={"kpi": "ca", "operateur": "<", "seuil": "100", "canal": "app"}, headers=dirigeant_h)
    assert put.json()["kpi"] == "ca"
    assert len((await client.get(base, headers=comptable_h)).json()) == 2
    assert (await client.delete(f"{base}/{aid}", headers=dirigeant_h)).status_code == 204
    assert (await client.delete(f"{base}/{aid}", headers=dirigeant_h)).status_code == 404
    assert (await client.put(f"{base}/{aid}", json={"kpi": "ca", "operateur": "<", "seuil": "1"}, headers=dirigeant_h)).status_code == 404


async def test_notifications_lecture(client, donnees, dirigeant_h, admin_h):
    await creer_alerte(client, donnees, dirigeant_h)
    await client.post(f"/api/entites/{donnees['id']}/alertes/verifier", params={"periode": "2027-01"}, headers=dirigeant_h)
    notifs = (await client.get("/api/notifications", params={"non_lues": True}, headers=dirigeant_h)).json()
    assert len(notifs) == 1 and notifs[0]["lu"] is False
    r = await client.patch(f"/api/notifications/{notifs[0]['id']}/lu", headers=dirigeant_h)
    assert r.json()["lu"] is True
    assert (await client.get("/api/notifications", params={"non_lues": True}, headers=dirigeant_h)).json() == []
    assert (await client.patch("/api/notifications/9999/lu", headers=admin_h)).status_code == 404


async def test_email_envoye_si_smtp_configure(client, donnees, dirigeant_h, monkeypatch):
    envoyes = []

    async def faux_envoi(to, sujet, corps, piece_jointe=None):
        envoyes.append((to, sujet))
        return True

    monkeypatch.setattr("app.services.alert_service.send_email", faux_envoi)
    await creer_alerte(client, donnees, dirigeant_h, canal="both", destinataire="chef@test.ma")
    await client.post(f"/api/entites/{donnees['id']}/alertes/verifier", params={"periode": "2027-01"}, headers=dirigeant_h)
    assert envoyes == [("chef@test.ma", "FinDash : alerte Alpha")]


async def test_service_email_sans_smtp(monkeypatch):
    from app.core.config import settings
    from app.services import email_service

    monkeypatch.setattr(settings, "smtp_host", "")
    assert await email_service.send_email("a@b.ma", "Sujet", "Corps") is False
    assert await email_service.send_email("", "Sujet", "Corps") is False
    monkeypatch.setattr(settings, "smtp_host", "smtp.invalide.test")
    monkeypatch.setattr(email_service, "_envoyer", lambda *a: (_ for _ in ()).throw(OSError("pas de réseau")))
    assert await email_service.send_email("a@b.ma", "Sujet", "Corps") is False
    monkeypatch.setattr(email_service, "_envoyer", lambda *a: None)
    assert await email_service.send_email("a@b.ma", "Sujet", "Corps", ("x.pdf", b"%PDF")) is True
