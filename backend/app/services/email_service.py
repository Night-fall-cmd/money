import asyncio
import logging
import smtplib
from email.message import EmailMessage

from app.core.config import settings

log = logging.getLogger("findash.email")


def _envoyer(to: str, sujet: str, corps: str, piece_jointe: tuple[str, bytes] | None) -> None:
    msg = EmailMessage()
    msg["From"], msg["To"], msg["Subject"] = settings.smtp_from, to, sujet
    msg.set_content(corps)
    if piece_jointe:
        nom, data = piece_jointe
        msg.add_attachment(data, maintype="application", subtype="pdf", filename=nom)
    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as smtp:
        if settings.smtp_starttls:
            smtp.starttls()
        if settings.smtp_user:
            smtp.login(settings.smtp_user, settings.smtp_password)
        smtp.send_message(msg)


async def send_email(to: str, sujet: str, corps: str, piece_jointe: tuple[str, bytes] | None = None) -> bool:
    """Envoie un email. Sans serveur SMTP configuré, le message est seulement journalisé."""
    if not to:
        return False
    if not settings.smtp_host:
        log.info("Email non envoyé (SMTP non configuré) -> %s : %s", to, sujet)
        return False
    try:
        await asyncio.to_thread(_envoyer, to, sujet, corps, piece_jointe)
        return True
    except Exception:  # noqa: BLE001 - une panne SMTP ne doit pas casser l'application
        log.exception("Échec d'envoi de l'email à %s", to)
        return False
