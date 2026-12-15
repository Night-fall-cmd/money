from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.deps import accessible_entites, get_current_user, get_entite, require_roles, PeriodeQ
from app.models import Alerte, Notification, User
from app.schemas import AlerteIn, AlerteOut, NotificationOut, VerificationResultat
from app.services import alert_service

router = APIRouter(prefix="/api", tags=["Alertes"])


@router.get("/entites/{entite_id}/alertes", response_model=list[AlerteOut])
async def lister(entite_id: int, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    await get_entite(entite_id, db, user)
    return (await db.execute(select(Alerte).where(Alerte.entite_id == entite_id).order_by(Alerte.id))).scalars().all()


@router.post("/entites/{entite_id}/alertes", response_model=AlerteOut, status_code=201)
async def creer(entite_id: int, data: AlerteIn, db: AsyncSession = Depends(get_db), user: User = Depends(require_roles("dirigeant"))):
    await get_entite(entite_id, db, user)
    if data.canal in ("email", "both") and not data.destinataire:
        raise HTTPException(status_code=422, detail="Un destinataire est requis pour les alertes par email")
    alerte = Alerte(entite_id=entite_id, **data.model_dump())
    db.add(alerte)
    await db.commit()
    await db.refresh(alerte)
    return alerte


@router.put("/entites/{entite_id}/alertes/{alerte_id}", response_model=AlerteOut)
async def modifier(entite_id: int, alerte_id: int, data: AlerteIn, db: AsyncSession = Depends(get_db), user: User = Depends(require_roles("dirigeant"))):
    await get_entite(entite_id, db, user)
    alerte = await db.get(Alerte, alerte_id)
    if alerte is None or alerte.entite_id != entite_id:
        raise HTTPException(status_code=404, detail="Alerte introuvable")
    for cle, valeur in data.model_dump().items():
        setattr(alerte, cle, valeur)
    await db.commit()
    await db.refresh(alerte)
    return alerte


@router.delete("/entites/{entite_id}/alertes/{alerte_id}", status_code=204)
async def supprimer(entite_id: int, alerte_id: int, db: AsyncSession = Depends(get_db), user: User = Depends(require_roles("dirigeant"))):
    await get_entite(entite_id, db, user)
    alerte = await db.get(Alerte, alerte_id)
    if alerte is None or alerte.entite_id != entite_id:
        raise HTTPException(status_code=404, detail="Alerte introuvable")
    await db.delete(alerte)
    await db.commit()


@router.post("/entites/{entite_id}/alertes/verifier", response_model=VerificationResultat)
async def verifier(entite_id: int, periode: PeriodeQ, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    """Évalue les seuils et les budgets d'une période et crée les notifications manquantes."""
    entite = await get_entite(entite_id, db, user)
    return await alert_service.verifier(db, entite, periode)


@router.get("/notifications", response_model=list[NotificationOut])
async def notifications(non_lues: bool = False, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    ids = [e.id for e in await accessible_entites(db, user)]
    stmt = select(Notification).where(Notification.entite_id.in_(ids)).order_by(Notification.created_at.desc(), Notification.id.desc()).limit(100)
    if non_lues:
        stmt = stmt.where(Notification.lu.is_(False))
    return (await db.execute(stmt)).scalars().all()


@router.patch("/notifications/{notification_id}/lu", response_model=NotificationOut)
async def marquer_lu(notification_id: int, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    notif = await db.get(Notification, notification_id)
    if notif is None:
        raise HTTPException(status_code=404, detail="Notification introuvable")
    await get_entite(notif.entite_id, db, user)
    notif.lu = True
    await db.commit()
    return notif
