from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.deps import get_current_user, get_entite, require_roles, PeriodeQ
from app.models import Budget, Categorie, User
from app.schemas import BudgetComparaison, BudgetIn, BudgetOut
from app.services import alert_service, budget_service

router = APIRouter(prefix="/api/entites/{entite_id}/budgets", tags=["Budgets"])


@router.get("", response_model=list[BudgetOut])
async def lister(entite_id: int, periode: PeriodeQ, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    await get_entite(entite_id, db, user)
    return (await db.execute(select(Budget).where(Budget.entite_id == entite_id, Budget.periode == periode))).scalars().all()


@router.put("", response_model=BudgetOut)
async def definir(entite_id: int, data: BudgetIn, db: AsyncSession = Depends(get_db), user: User = Depends(require_roles("dirigeant"))):
    """Crée ou remplace le budget d'une catégorie pour une période."""
    entite = await get_entite(entite_id, db, user)
    cat = await db.get(Categorie, data.categorie_id)
    if cat is None or cat.entite_id != entite_id:
        raise HTTPException(status_code=422, detail="Catégorie invalide pour cette entité")
    budget = (await db.execute(select(Budget).where(
        Budget.entite_id == entite_id, Budget.categorie_id == data.categorie_id, Budget.periode == data.periode))).scalar_one_or_none()
    if budget:
        budget.montant_prevu = data.montant_prevu
    else:
        budget = Budget(entite_id=entite_id, **data.model_dump())
        db.add(budget)
    await db.commit()
    await db.refresh(budget)
    await alert_service.verifier(db, entite, data.periode)
    return budget


@router.delete("/{budget_id}", status_code=204)
async def supprimer(entite_id: int, budget_id: int, db: AsyncSession = Depends(get_db), user: User = Depends(require_roles("dirigeant"))):
    await get_entite(entite_id, db, user)
    budget = await db.get(Budget, budget_id)
    if budget is None or budget.entite_id != entite_id:
        raise HTTPException(status_code=404, detail="Budget introuvable")
    await db.delete(budget)
    await db.commit()


@router.get("/comparaison", response_model=BudgetComparaison)
async def comparaison(entite_id: int, periode: PeriodeQ, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    """Réalisé vs prévisionnel par catégorie."""
    entite = await get_entite(entite_id, db, user)
    return await budget_service.comparaison(db, entite, periode)
