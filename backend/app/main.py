import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.core.config import settings
from app.core.db import Base, SessionLocal, engine
from app.routers import alertes, auth, budgets, devises, entites, kpis, rapports, transactions, users
from app.services import scheduler, seed

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.auto_create_tables:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
    if settings.seed_demo:
        async with SessionLocal() as db:
            await seed.seed(db)
    scheduler.demarrer()
    yield
    scheduler.arreter()


app = FastAPI(
    title="FinDash API",
    description="Tableau de bord financier intelligent : import, KPIs, budgets, alertes, rapports PDF, consolidation.",
    version="1.0.0",
    lifespan=lifespan,
)

for module in (auth, users, entites, transactions, kpis, budgets, alertes, rapports, devises):
    app.include_router(module.router)


@app.get("/health", tags=["Santé"])
async def health():
    return {"status": "ok"}
