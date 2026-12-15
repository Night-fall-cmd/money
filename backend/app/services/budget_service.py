from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Budget, Categorie, Entite
from app.services import kpi_service


def ecart_budget(realise: Decimal, prevu: Decimal) -> dict:
    """Écart entre réalisé et prévisionnel, en valeur et en pourcentage."""
    ecart = realise - prevu
    pourcentage = (ecart / prevu * 100) if prevu else None
    return {"ecart": ecart, "ecart_pct": pourcentage, "depasse": ecart > 0}


async def comparaison(db: AsyncSession, entite: Entite, periode: str) -> dict:
    """Compare, par catégorie, le réalisé au prévisionnel. Seules les dépenses 'dépassent' un budget."""
    prevus = {
        b.categorie_id: b.montant_prevu
        for b in (await db.execute(select(Budget).where(Budget.entite_id == entite.id, Budget.periode == periode))).scalars()
    }
    realises = {
        c["categorie"] + "|" + c["type"]: c["total"] for c in await kpi_service.par_categorie(db, entite.id, periode)
    }
    categories = (await db.execute(select(Categorie).where(Categorie.entite_id == entite.id).order_by(Categorie.type, Categorie.nom))).scalars().all()
    lignes, tp, tr = [], Decimal("0"), Decimal("0")
    for cat in categories:
        realise = Decimal(str(realises.get(f"{cat.nom}|{cat.type}", 0)))
        if cat.id not in prevus and realise == 0:
            continue
        prevu = Decimal(str(prevus.get(cat.id, 0)))
        e = ecart_budget(realise, prevu)
        depasse = e["depasse"] and cat.type == "depense" and cat.id in prevus
        if cat.type == "depense":
            tp += prevu
            tr += realise
        lignes.append({
            "categorie_id": cat.id, "categorie": cat.nom, "type": cat.type,
            "prevu": float(prevu), "realise": float(realise), "ecart": float(e["ecart"]),
            "ecart_pct": float(round(e["ecart_pct"], 2)) if e["ecart_pct"] is not None else None,
            "depasse": depasse,
        })
    return {
        "periode": periode, "devise": entite.devise, "lignes": lignes,
        "total_prevu_depenses": float(tp), "total_realise_depenses": float(tr),
    }
