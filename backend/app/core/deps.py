from typing import Annotated

from fastapi import Depends, HTTPException, Query, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.security import decode_access_token
from app.models import Entite, User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


async def get_current_user(
    token: str = Depends(oauth2_scheme), db: AsyncSession = Depends(get_db)
) -> User:
    user_id = decode_access_token(token)
    user = await db.get(User, user_id) if user_id is not None else None
    if user is None or not user.actif:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Jeton invalide ou utilisateur inactif",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def require_roles(*roles: str):
    """Autorise les rôles listés (l'administrateur est toujours autorisé)."""

    async def checker(user: User = Depends(get_current_user)) -> User:
        if user.role != "admin" and user.role not in roles:
            raise HTTPException(status_code=403, detail="Droits insuffisants pour cette action")
        return user

    return checker


async def accessible_entites(db: AsyncSession, user: User) -> list[Entite]:
    """Entités visibles : toutes pour l'admin, sinon celles auxquelles l'utilisateur est associé."""
    if user.role == "admin":
        return list((await db.execute(select(Entite).order_by(Entite.nom))).scalars())
    return sorted(user.entites, key=lambda e: e.nom)


async def get_entite(entite_id: int, db: AsyncSession, user: User) -> Entite:
    """Retourne l'entité si l'utilisateur y a accès (isolation des données par entité)."""
    entite = await db.get(Entite, entite_id)
    if entite is None:
        raise HTTPException(status_code=404, detail="Entité introuvable")
    if user.role != "admin" and entite.id not in {e.id for e in user.entites}:
        raise HTTPException(status_code=403, detail="Accès refusé à cette entité")
    return entite


PeriodeQ = Annotated[str, Query(pattern="^[0-9]{4}-(0[1-9]|1[0-2])$", description="Période au format AAAA-MM")]
