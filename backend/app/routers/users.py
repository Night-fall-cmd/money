from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.deps import require_roles
from app.models import Entite, User
from app.schemas import EntitesAssign, UserOut, UserUpdate

router = APIRouter(prefix="/api/users", tags=["Utilisateurs"], dependencies=[Depends(require_roles())])


async def _user(db: AsyncSession, user_id: int) -> User:
    user = await db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")
    return user


@router.get("", response_model=list[UserOut])
async def lister(db: AsyncSession = Depends(get_db)):
    return (await db.execute(select(User).order_by(User.email))).scalars().all()


@router.patch("/{user_id}", response_model=UserOut)
async def modifier(user_id: int, data: UserUpdate, db: AsyncSession = Depends(get_db), admin: User = Depends(require_roles())):
    user = await _user(db, user_id)
    if user.id == admin.id and (data.role not in (None, "admin") or data.actif is False):
        raise HTTPException(status_code=400, detail="Vous ne pouvez pas retirer vos propres droits")
    if data.role is not None:
        user.role = data.role
    if data.actif is not None:
        user.actif = data.actif
    await db.commit()
    await db.refresh(user)
    return user


@router.put("/{user_id}/entites", response_model=UserOut)
async def associer_entites(user_id: int, data: EntitesAssign, db: AsyncSession = Depends(get_db)):
    """Remplace la liste des entités auxquelles l'utilisateur a accès."""
    user = await _user(db, user_id)
    entites = list((await db.execute(select(Entite).where(Entite.id.in_(data.entite_ids)))).scalars())
    if len(entites) != len(set(data.entite_ids)):
        raise HTTPException(status_code=404, detail="Une des entités est introuvable")
    user.entites = entites
    await db.commit()
    await db.refresh(user)
    return user
