from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.deps import get_current_user, get_entite, require_roles
from app.models import Rapport, User
from app.schemas import RapportIn, RapportOut
from app.services import report_service, scheduler

router = APIRouter(prefix="/api", tags=["Rapports"])


@router.get("/entites/{entite_id}/rapports", response_model=list[RapportOut])
async def lister(entite_id: int, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    await get_entite(entite_id, db, user)
    return (await db.execute(select(Rapport).where(Rapport.entite_id == entite_id).order_by(Rapport.genere_le.desc(), Rapport.id.desc()))).scalars().all()


@router.post("/entites/{entite_id}/rapports", response_model=RapportOut, status_code=201)
async def generer(entite_id: int, data: RapportIn, db: AsyncSession = Depends(get_db), user: User = Depends(require_roles("dirigeant"))):
    entite = await get_entite(entite_id, db, user)
    rapport, _ = await report_service.generer(db, entite, data.type, data.periode)
    return rapport


@router.get("/rapports/{rapport_id}/telecharger")
async def telecharger(rapport_id: int, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    rapport = await db.get(Rapport, rapport_id)
    if rapport is None:
        raise HTTPException(status_code=404, detail="Rapport introuvable")
    await get_entite(rapport.entite_id, db, user)
    chemin = Path(rapport.chemin_pdf)
    if not chemin.is_file():
        raise HTTPException(status_code=410, detail="Le fichier PDF n'existe plus sur le serveur")
    return FileResponse(chemin, media_type="application/pdf", filename=f"{rapport.type}_{rapport.periode}.pdf")


@router.post("/rapports/planification/executer")
async def executer_planification(
    periode: str | None = Query(None, pattern="^[0-9]{4}-(0[1-9]|1[0-2])$"),
    _: User = Depends(require_roles()),
):
    """Déclenche immédiatement la tâche planifiée (rapport mensuel + vérification des alertes)."""
    return {"rapports_generes": await scheduler.executer_rapports(periode)}
