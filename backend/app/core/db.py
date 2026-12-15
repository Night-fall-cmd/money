from collections.abc import AsyncIterator

from sqlalchemy import func, literal_column
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.core.config import settings

engine = create_async_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db() -> AsyncIterator[AsyncSession]:
    async with SessionLocal() as session:
        yield session


def is_postgres() -> bool:
    return engine.dialect.name == "postgresql"


def month_expr(column):
    """Expression SQL 'AAAA-MM' d'une colonne date (PostgreSQL/TimescaleDB ou SQLite)."""
    # literal_column : le format doit être le même texte dans SELECT et GROUP BY
    # (avec asyncpg, un paramètre lié serait vu comme deux valeurs différentes).
    if is_postgres():
        return func.to_char(column, literal_column("'YYYY-MM'"))
    return func.strftime(literal_column("'%Y-%m'"), column)
