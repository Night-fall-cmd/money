"""Calcul des indicateurs financiers (KPIs) d'une entité."""
from datetime import date
from decimal import Decimal

from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import month_expr
from app.models import Categorie, Entite, Transaction
from app.services.periodes import bornes, suite_de_mois

ZERO = Decimal("0")


def _dec(value) -> Decimal:
    return Decimal(str(value)) if value is not None else ZERO


async def _totaux(db: AsyncSession, entite_id: int, debut: date | None, fin: date | None):
    """Retourne (revenus, dépenses, nombre de transactions) sur l'intervalle donné."""
    revenus = func.coalesce(func.sum(case((Categorie.type == "revenu", Transaction.montant), else_=0)), 0)
    depenses = func.coalesce(func.sum(case((Categorie.type == "depense", Transaction.montant), else_=0)), 0)
    stmt = (
        select(revenus, depenses, func.count(Transaction.id))
        .join(Categorie, Categorie.id == Transaction.categorie_id)
        .where(Transaction.entite_id == entite_id)
    )
    if debut:
        stmt = stmt.where(Transaction.date_operation >= debut)
    if fin:
        stmt = stmt.where(Transaction.date_operation <= fin)
    r, d, n = (await db.execute(stmt)).one()
    return _dec(r), _dec(d), n


async def calculate(db: AsyncSession, entite_id: int, periode: str) -> dict | None:
    """KPIs du mois `periode`. Retourne None si aucune donnée n'existe sur la période."""
    debut, fin = bornes(periode)
    ca, charges, nb = await _totaux(db, entite_id, debut, fin)
    if nb == 0:
        return None
    cumul_r, cumul_d, _ = await _totaux(db, entite_id, None, fin)
    entite = await db.get(Entite, entite_id)
    marge = ca - charges
    return {
        "entite_id": entite_id,
        "periode": periode,
        "devise": entite.devise,
        "ca": float(ca),
        "charges": float(charges),
        "marge": float(marge),
        "marge_pct": float(round(marge / ca * 100, 2)) if ca else None,
        "tresorerie": float(cumul_r - cumul_d),
    }


async def evolution(db: AsyncSession, entite_id: int, debut: str, fin: str) -> list[dict]:
    """Série mensuelle continue (CA, charges, marge, trésorerie cumulée)."""
    d0, _ = bornes(debut)
    _, d1 = bornes(fin)
    mois = month_expr(Transaction.date_operation)
    rev = func.coalesce(func.sum(case((Categorie.type == "revenu", Transaction.montant), else_=0)), 0)
    dep = func.coalesce(func.sum(case((Categorie.type == "depense", Transaction.montant), else_=0)), 0)
    rows = (
        await db.execute(
            select(mois, rev, dep)
            .join(Categorie, Categorie.id == Transaction.categorie_id)
            .where(Transaction.entite_id == entite_id, Transaction.date_operation.between(d0, d1))
            .group_by(mois)
        )
    ).all()
    par_mois = {m: (_dec(r), _dec(d)) for m, r, d in rows}
    # Solde de départ : tout ce qui précède la première période demandée
    r0, d0_, _ = await _totaux(db, entite_id, None, date.fromordinal(d0.toordinal() - 1))
    solde = r0 - d0_
    points = []
    for periode in suite_de_mois(debut, fin):
        ca, charges = par_mois.get(periode, (ZERO, ZERO))
        solde += ca - charges
        points.append(
            {"periode": periode, "ca": float(ca), "charges": float(charges),
             "marge": float(ca - charges), "tresorerie": float(solde)}
        )
    return points


async def par_categorie(db: AsyncSession, entite_id: int, periode: str) -> list[dict]:
    debut, fin = bornes(periode)
    rows = (
        await db.execute(
            select(Categorie.nom, Categorie.type, func.sum(Transaction.montant))
            .join(Categorie, Categorie.id == Transaction.categorie_id)
            .where(Transaction.entite_id == entite_id, Transaction.date_operation.between(debut, fin))
            .group_by(Categorie.nom, Categorie.type)
            .order_by(Categorie.type, func.sum(Transaction.montant).desc())
        )
    ).all()
    return [{"categorie": n, "type": t, "total": float(_dec(s))} for n, t, s in rows]


async def totaux_periode(db: AsyncSession, entite_id: int, periode: str) -> dict:
    """KPIs de la période, avec des zéros quand il n'y a aucune donnée (consolidation, alertes)."""
    return await calculate(db, entite_id, periode) or {
        "entite_id": entite_id, "periode": periode, "devise": "", "ca": 0.0, "charges": 0.0,
        "marge": 0.0, "marge_pct": None, "tresorerie": float(await _tresorerie(db, entite_id, periode)),
    }


async def _tresorerie(db: AsyncSession, entite_id: int, periode: str) -> Decimal:
    _, fin = bornes(periode)
    r, d, _ = await _totaux(db, entite_id, None, fin)
    return r - d


async def cumul(db: AsyncSession, entite_id: int, periode: str) -> tuple[Decimal, Decimal]:
    """Revenus et dépenses cumulés depuis l'origine jusqu'à la fin de la période."""
    _, fin = bornes(periode)
    r, d, _ = await _totaux(db, entite_id, None, fin)
    return r, d
