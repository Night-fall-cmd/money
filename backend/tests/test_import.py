import io

import pandas as pd

from tests.conftest import CSV_BASE


def url(entite):
    return f"/api/entites/{entite['id']}/imports"


async def envoyer(client, entite, h, nom, contenu, mime="text/csv"):
    return await client.post(url(entite), files={"fichier": (nom, contenu, mime)}, headers=h)


async def test_import_valide(client, entite, comptable_h):
    r = await envoyer(client, entite, comptable_h, "d.csv", CSV_BASE)
    assert r.status_code == 201
    assert r.json() == {"importees": 5, "categories_creees": 3, "periodes": ["2027-01", "2027-02"]}


async def test_import_cree_une_seule_fois_les_categories(client, entite, comptable_h):
    await envoyer(client, entite, comptable_h, "d.csv", CSV_BASE)
    r = await envoyer(client, entite, comptable_h, "d.csv", CSV_BASE)
    assert r.json()["categories_creees"] == 0


async def test_import_refuse_tout_si_une_erreur(client, entite, comptable_h):
    contenu = "date_operation,montant,categorie,type\n2027-01-05,100,Ventes,revenu\nnon-date,-5,,autre\n"
    r = await envoyer(client, entite, comptable_h, "d.csv", contenu)
    assert r.status_code == 400
    detail = r.json()["detail"]
    assert detail["erreurs"] and all(e["ligne"] == 3 for e in detail["erreurs"])
    total = (await client.get(f"/api/entites/{entite['id']}/transactions", headers=comptable_h)).json()["total"]
    assert total == 0


async def test_import_colonnes_manquantes(client, entite, comptable_h):
    r = await envoyer(client, entite, comptable_h, "d.csv", "date_operation,montant\n2027-01-01,5\n")
    assert r.status_code == 400 and "categorie" in r.json()["detail"]["message"]


async def test_import_format_non_supporte(client, entite, comptable_h):
    r = await envoyer(client, entite, comptable_h, "d.txt", "abc")
    assert r.status_code == 400


async def test_import_fichier_vide(client, entite, comptable_h):
    r = await envoyer(client, entite, comptable_h, "d.csv", "date_operation,montant,categorie,type\n")
    assert r.status_code == 400


async def test_import_formats_francais(client, entite, comptable_h):
    contenu = "date_operation;montant;categorie;type\n05/01/2027;1 250,50;Ventes;revenu\n06/01/2027;300,00;Loyer;dépense\n"
    r = await envoyer(client, entite, comptable_h, "d.csv", contenu)
    assert r.status_code == 201, r.text
    items = (await client.get(f"/api/entites/{entite['id']}/transactions", headers=comptable_h)).json()["items"]
    assert sorted(i["montant"] for i in items) == [300.0, 1250.5]


async def test_import_excel(client, entite, comptable_h):
    buf = io.BytesIO()
    pd.read_csv(io.StringIO(CSV_BASE)).to_excel(buf, index=False)
    r = await envoyer(client, entite, comptable_h, "d.xlsx", buf.getvalue(), "application/vnd.ms-excel")
    assert r.status_code == 201 and r.json()["importees"] == 5


async def test_import_devise_differente(client, entite, comptable_h):
    contenu = "date_operation,montant,categorie,type,devise\n2027-01-05,100,Ventes,revenu,EUR\n"
    r = await envoyer(client, entite, comptable_h, "d.csv", contenu)
    assert r.status_code == 400 and "devise" in r.json()["detail"]["erreurs"][0]["message"]


async def test_import_reserve_comptable(client, entite, dirigeant_h):
    assert (await envoyer(client, entite, dirigeant_h, "d.csv", CSV_BASE)).status_code == 403


async def test_import_declenche_les_alertes(client, entite, comptable_h, dirigeant_h):
    await client.post(f"/api/entites/{entite['id']}/alertes", headers=dirigeant_h,
                      json={"kpi": "charges", "operateur": ">", "seuil": "3000", "canal": "app"})
    await envoyer(client, entite, comptable_h, "d.csv", CSV_BASE)
    notifs = (await client.get("/api/notifications", headers=dirigeant_h)).json()
    assert any("Charges" in n["message"] and "2027-01" in n["message"] for n in notifs)
