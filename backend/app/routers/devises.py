from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.deps import accessible_entites, get_current_user, require_roles
from app.models import TauxChange, User
from app.schemas import ConsolidationResponse, TauxIn, TauxOut
from app.services import consolidation_service

router = APIRouter(prefix="/api", tags=["Devises et consolidation"])


@router.get("/taux", response_model=list[TauxOut])
async def lister_taux(db: AsyncSession = Depends(get_db), _: User = Depends(get_current_user)):
    return (await db.execute(select(TauxChange).order_by(TauxChange.devise_source, TauxChange.devise_cible))).scalars().all()


@router.put("/taux", response_model=TauxOut)
async def definir_taux(data: TauxIn, db: AsyncSession = Depends(get_db), _: User = Depends(require_roles("dirigeant"))):
    if data.devise_source == data.devise_cible:
        raise HTTPException(status_code=422, detail="Les deux devises doivent être différentes")
    taux = (await db.execute(select(TauxChange).where(
        TauxChange.devise_source == data.devise_source, TauxChange.devise_cible == data.devise_cible))).scalar_one_or_none()
    if taux:
        taux.taux = data.taux
    else:
        taux = TauxChange(**data.model_dump())
        db.add(taux)
    await db.commit()
    await db.refresh(taux)
    return taux


@router.delete("/taux/{taux_id}", status_code=204)
async def supprimer_taux(taux_id: int, db: AsyncSession = Depends(get_db), _: User = Depends(require_roles("dirigeant"))):
    taux = await db.get(TauxChange, taux_id)
    if taux is None:
        raise HTTPException(status_code=404, detail="Taux introuvable")
    await db.delete(taux)
    await db.commit()


@router.get("/consolidation", response_model=ConsolidationResponse)
async def consolidation(
    periode: str = Query(..., pattern="^[0-9]{4}-(0[1-9]|1[0-2])$"),
    devise: str = Query(..., min_length=3, max_length=3, description="Devise de consolidation"),
    entite_ids: list[int] | None = Query(None),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Consolide les KPIs de plusieurs sociétés dans une devise commune."""
    entites = await accessible_entites(db, user)
    if entite_ids:
        entites = [e for e in entites if e.id in set(entite_ids)]
    if not entites:
        raise HTTPException(status_code=404, detail="Aucune entité à consolider")
    try:
        return await consolidation_service.consolider(db, entites, periode, devise.upper())
    except consolidation_service.TauxManquant as exc:
        raise HTTPException(status_code=400, detail=str(exc))
