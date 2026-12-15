"""Détection des dépassements de seuils et de budgets, notifications et emails."""
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Alerte, Entite, Notification
from app.services import budget_service, kpi_service
from app.services.email_service import send_email

LIBELLES = {"ca": "Chiffre d'affaires", "charges": "Charges", "marge": "Marge", "tresorerie": "Trésorerie"}


def seuil_depasse(valeur: Decimal, operateur: str, seuil: Decimal) -> bool:
    return valeur > seuil if operateur == ">" else valeur < seuil


async def verifier(db: AsyncSession, entite: Entite, periode: str) -> dict:
    """Évalue les alertes actives et les budgets de la période. Crée les notifications manquantes."""
    kpis = await kpi_service.totaux_periode(db, entite.id, periode)
    alertes = (await db.execute(select(Alerte).where(Alerte.entite_id == entite.id, Alerte.active.is_(True)))).scalars().all()

    messages: list[tuple[str, str, Alerte | None]] = []  # (type, message, alerte)
    for a in alertes:
        valeur = Decimal(str(kpis[a.kpi]))
        if seuil_depasse(valeur, a.operateur, a.seuil):
            sens = "supérieur" if a.operateur == ">" else "inférieur"
            messages.append((
                "alerte",
                f"[{periode}] {LIBELLES[a.kpi]} de {valeur:.2f} {entite.devise} {sens} au seuil de {a.seuil:.2f}",
                a,
            ))
    for ligne in (await budget_service.comparaison(db, entite, periode))["lignes"]:
        if ligne["depasse"]:
            messages.append((
                "budget",
                f"[{periode}] Budget dépassé pour {ligne['categorie']} : {ligne['realise']:.2f} {entite.devise} "
                f"réalisés pour {ligne['prevu']:.2f} prévus",
                None,
            ))

    nouvelles = 0
    for kind, message, alerte in messages:
        existe = (await db.execute(
            select(Notification.id).where(Notification.entite_id == entite.id, Notification.message == message)
        )).first()
        if existe:
            continue
        db.add(Notification(entite_id=entite.id, kind=kind, message=message))
        nouvelles += 1
        if alerte and alerte.canal in ("email", "both"):
            await send_email(alerte.destinataire, f"FinDash : alerte {entite.nom}", message)
    await db.commit()
    return {"periode": periode, "declenchees": [m for _, m, _ in messages], "nouvelles": nouvelles}
