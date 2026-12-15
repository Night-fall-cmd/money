from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Entite, TauxChange
from app.services import kpi_service


async def get_taux(db: AsyncSession, source: str, cible: str) -> Decimal | None:
    """Taux 1 source = x cible (direct, inverse ou identité). None si inconnu."""
    if source == cible:
        return Decimal("1")
    direct = (await db.execute(select(TauxChange).where(TauxChange.devise_source == source, TauxChange.devise_cible == cible))).scalar_one_or_none()
    if direct:
        return direct.taux
    inverse = (await db.execute(select(TauxChange).where(TauxChange.devise_source == cible, TauxChange.devise_cible == source))).scalar_one_or_none()
    if inverse:
        return Decimal("1") / inverse.taux
    return None


class TauxManquant(Exception):
    def __init__(self, source: str, cible: str):
        super().__init__(f"Taux de change {source} -> {cible} manquant")


async def consolider(db: AsyncSession, entites: list[Entite], periode: str, devise_cible: str) -> dict:
    lignes = []
    for entite in entites:
        taux = await get_taux(db, entite.devise, devise_cible)
        if taux is None:
            raise TauxManquant(entite.devise, devise_cible)
        k = await kpi_service.totaux_periode(db, entite.id, periode)
        t = float(taux)
        lignes.append({
            "entite_id": entite.id, "nom": entite.nom, "devise": entite.devise, "taux": round(t, 6),
            "ca": round(k["ca"] * t, 2), "charges": round(k["charges"] * t, 2),
            "marge": round(k["marge"] * t, 2), "tresorerie": round(k["tresorerie"] * t, 2),
        })
    return {
        "periode": periode, "devise_cible": devise_cible, "entites": lignes,
        **{cle: round(sum(l[cle] for l in lignes), 2) for cle in ("ca", "charges", "marge", "tresorerie")},
    }
