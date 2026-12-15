from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.deps import get_current_user, get_entite, PeriodeQ
from app.models import User
from app.schemas import CategorieTotal, EvolutionPoint, KPIResponse
from app.services import kpi_service
from app.services.periodes import suite_de_mois

router = APIRouter(prefix="/api/kpis", tags=["KPIs"])


@router.get("/{entite_id}", response_model=KPIResponse)
async def get_kpis(entite_id: int, periode: PeriodeQ, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    await get_entite(entite_id, db, user)
    kpis = await kpi_service.calculate(db, entite_id, periode)
    if not kpis:
        raise HTTPException(status_code=404, detail="Données introuvables")
    return kpis


@router.get("/{entite_id}/evolution", response_model=list[EvolutionPoint])
async def evolution(entite_id: int, debut: PeriodeQ, fin: PeriodeQ, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    await get_entite(entite_id, db, user)
    if debut > fin:
        raise HTTPException(status_code=422, detail="La période de début doit précéder la période de fin")
    if len(suite_de_mois(debut, fin)) > 60:
        raise HTTPException(status_code=422, detail="Intervalle limité à 60 mois")
    return await kpi_service.evolution(db, entite_id, debut, fin)


@router.get("/{entite_id}/categories", response_model=list[CategorieTotal])
async def categories(entite_id: int, periode: PeriodeQ, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    await get_entite(entite_id, db, user)
    return await kpi_service.par_categorie(db, entite_id, periode)
