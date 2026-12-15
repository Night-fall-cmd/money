from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.deps import accessible_entites, get_current_user, get_entite, require_roles
from app.models import Categorie, Compte, Entite, User
from app.schemas import CategorieIn, CategorieOut, CompteIn, CompteOut, EntiteIn, EntiteOut, EntiteUpdate

router = APIRouter(prefix="/api/entites", tags=["Entités"])


@router.get("", response_model=list[EntiteOut])
async def lister(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    return await accessible_entites(db, user)


@router.post("", response_model=EntiteOut, status_code=201)
async def creer(data: EntiteIn, db: AsyncSession = Depends(get_db), _: User = Depends(require_roles())):
    entite = Entite(nom=data.nom, devise=data.devise)
    db.add(entite)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Une entité porte déjà ce nom")
    await db.refresh(entite)
    return entite


@router.get("/{entite_id}", response_model=EntiteOut)
async def lire(entite_id: int, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    return await get_entite(entite_id, db, user)


@router.patch("/{entite_id}", response_model=EntiteOut)
async def modifier(entite_id: int, data: EntiteUpdate, db: AsyncSession = Depends(get_db), user: User = Depends(require_roles())):
    entite = await get_entite(entite_id, db, user)
    if data.nom is not None:
        entite.nom = data.nom
    if data.devise is not None:
        entite.devise = data.devise.upper()
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Une entité porte déjà ce nom")
    return entite


@router.delete("/{entite_id}", status_code=204)
async def supprimer(entite_id: int, db: AsyncSession = Depends(get_db), user: User = Depends(require_roles())):
    entite = await get_entite(entite_id, db, user)
    await db.delete(entite)
    await db.commit()


# --- Catégories et comptes de l'entité -------------------------------------------------
@router.get("/{entite_id}/categories", response_model=list[CategorieOut])
async def lister_categories(entite_id: int, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    await get_entite(entite_id, db, user)
    return (await db.execute(select(Categorie).where(Categorie.entite_id == entite_id).order_by(Categorie.type, Categorie.nom))).scalars().all()


@router.post("/{entite_id}/categories", response_model=CategorieOut, status_code=201)
async def creer_categorie(entite_id: int, data: CategorieIn, db: AsyncSession = Depends(get_db), user: User = Depends(require_roles("comptable"))):
    await get_entite(entite_id, db, user)
    cat = Categorie(entite_id=entite_id, nom=data.nom, type=data.type)
    db.add(cat)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Cette catégorie existe déjà")
    return cat


@router.get("/{entite_id}/comptes", response_model=list[CompteOut])
async def lister_comptes(entite_id: int, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    await get_entite(entite_id, db, user)
    return (await db.execute(select(Compte).where(Compte.entite_id == entite_id).order_by(Compte.libelle))).scalars().all()


@router.post("/{entite_id}/comptes", response_model=CompteOut, status_code=201)
async def creer_compte(entite_id: int, data: CompteIn, db: AsyncSession = Depends(get_db), user: User = Depends(require_roles("comptable"))):
    await get_entite(entite_id, db, user)
    compte = Compte(entite_id=entite_id, libelle=data.libelle, type=data.type)
    db.add(compte)
    await db.commit()
    await db.refresh(compte)
    return compte
