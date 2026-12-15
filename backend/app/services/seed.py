"""Jeu de données de démonstration (SEED_DEMO=true)."""
import random
from datetime import date
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import hash_password
from app.models import Alerte, Budget, Categorie, Entite, TauxChange, Transaction, User
from app.services.periodes import mois_precedent, suite_de_mois

COMPTES = [
    ("admin@findash.local", "Administrateur", "admin"),
    ("comptable@findash.local", "Camille Comptable", "comptable"),
    ("dirigeant@findash.local", "Driss Dirigeant", "dirigeant"),
]
MOT_DE_PASSE = "Findash123!"
REVENUS = {"Ventes": (60000, 90000), "Prestations": (15000, 30000)}
DEPENSES = {"Salaires": (35000, 40000), "Loyer": (9000, 9000), "Fournitures": (3000, 8000), "Marketing": (4000, 12000)}


def _mois_depart(fin: str, n: int = 6) -> str:
    annee, mois = int(fin[:4]), int(fin[5:7])
    total = annee * 12 + (mois - 1) - (n - 1)
    return f"{total // 12:04d}-{total % 12 + 1:02d}"


async def seed(db: AsyncSession) -> bool:
    """Crée des utilisateurs, deux entités et six mois de transactions. Sans effet si des utilisateurs existent."""
    if (await db.execute(select(User.id).limit(1))).first():
        return False
    rnd = random.Random(42)
    entites = [Entite(nom="FinDash SARL", devise="MAD"), Entite(nom="FinDash Europe", devise="EUR")]
    db.add_all(entites)
    await db.flush()
    for email, nom, role in COMPTES:
        db.add(User(email=email, nom=nom, role=role, hashed_password=hash_password(MOT_DE_PASSE),
                    entites=[] if role == "admin" else list(entites)))
    fin = mois_precedent()
    for entite in entites:
        echelle = Decimal("1") if entite.devise == "MAD" else Decimal("0.1")
        cats = {}
        for nom in REVENUS:
            cats[nom] = Categorie(entite_id=entite.id, nom=nom, type="revenu")
        for nom in DEPENSES:
            cats[nom] = Categorie(entite_id=entite.id, nom=nom, type="depense")
        db.add_all(cats.values())
        await db.flush()
        for periode in suite_de_mois(_mois_depart(fin), fin):
            annee, mois = int(periode[:4]), int(periode[5:7])
            for nom, (lo, hi) in {**REVENUS, **DEPENSES}.items():
                montant = (Decimal(rnd.randint(lo, hi)) * echelle).quantize(Decimal("0.01"))
                db.add(Transaction(entite_id=entite.id, categorie_id=cats[nom].id, date_operation=date(annee, mois, rnd.randint(1, 28)),
                                   montant=montant, description=f"{nom} {periode} (démo)"))
        db.add(Budget(entite_id=entite.id, categorie_id=cats["Marketing"].id, periode=fin, montant_prevu=Decimal("5000") * echelle))
        db.add(Budget(entite_id=entite.id, categorie_id=cats["Fournitures"].id, periode=fin, montant_prevu=Decimal("7000") * echelle))
        db.add(Alerte(entite_id=entite.id, kpi="marge", operateur="<", seuil=Decimal("20000") * echelle, canal="app"))
    db.add(TauxChange(devise_source="EUR", devise_cible="MAD", taux=Decimal("10.800000")))  # taux de démonstration
    await db.commit()
    return True
