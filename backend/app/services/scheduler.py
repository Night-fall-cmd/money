"""Planification des rapports périodiques (APScheduler)."""
import logging

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from sqlalchemy import select

from app.core.config import settings
from app.core.db import SessionLocal
from app.models import Entite, Rapport
from app.services import alert_service, report_service
from app.services.email_service import send_email
from app.services.periodes import mois_precedent

log = logging.getLogger("findash.scheduler")
scheduler = AsyncIOScheduler()


async def executer_rapports(periode: str | None = None) -> int:
    """Génère le P&L de la période (mois précédent par défaut) et vérifie les alertes, pour chaque entité."""
    periode = periode or mois_precedent()
    generes = 0
    async with SessionLocal() as db:
        for entite in (await db.execute(select(Entite))).scalars().all():
            existe = (await db.execute(select(Rapport.id).where(
                Rapport.entite_id == entite.id, Rapport.type == "pl", Rapport.periode == periode, Rapport.auto.is_(True)))).first()
            if not existe:
                rapport, pdf = await report_service.generer(db, entite, "pl", periode, auto=True)
                generes += 1
                for user in entite.users:
                    if user.actif and user.role in ("dirigeant", "admin"):
                        await send_email(user.email, f"FinDash : rapport {periode} - {entite.nom}",
                                         "Veuillez trouver le rapport mensuel en pièce jointe.", (f"pl_{periode}.pdf", pdf))
            await alert_service.verifier(db, entite, periode)
    log.info("Rapports automatiques générés : %s (période %s)", generes, periode)
    return generes


def demarrer() -> None:
    if not settings.scheduler_enabled:
        return
    scheduler.add_job(executer_rapports, CronTrigger.from_crontab(settings.report_cron), id="rapports-mensuels", replace_existing=True)
    scheduler.start()


def arreter() -> None:
    if scheduler.running:
        scheduler.shutdown(wait=False)
