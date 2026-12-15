import os

os.environ.setdefault("BCRYPT_ROUNDS", "4")  # hachage rapide pour les tests

import pytest  # noqa: E402
import pytest_asyncio  # noqa: E402
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.core.config import settings
from app.core.db import Base, get_db
from app.main import app

CSV_BASE = """date_operation,montant,categorie,type,description
2027-01-05,10000,Ventes,revenu,Vente janvier
2027-01-10,2500,Loyer,depense,Loyer janvier
2027-01-20,1500,Marketing,depense,Campagne
2027-02-03,12000,Ventes,revenu,Vente février
2027-02-15,3000,Loyer,depense,Loyer février
"""


@pytest_asyncio.fixture
async def session_factory():
    engine = create_async_engine("sqlite+aiosqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield async_sessionmaker(engine, expire_on_commit=False)
    await engine.dispose()


@pytest_asyncio.fixture
async def client(session_factory, tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "reports_dir", str(tmp_path / "rapports"))

    async def override():
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c
    app.dependency_overrides.clear()


async def creer_utilisateur(client, admin_h, email, role, entite_ids=()):
    r = await client.post("/api/auth/register", json={"email": email, "password": "Motdepasse1", "nom": email})
    uid = r.json()["id"]
    await client.patch(f"/api/users/{uid}", json={"role": role}, headers=admin_h)
    await client.put(f"/api/users/{uid}/entites", json={"entite_ids": list(entite_ids)}, headers=admin_h)
    r = await client.post("/api/auth/login", data={"username": email, "password": "Motdepasse1"})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest_asyncio.fixture
async def admin_h(client):
    """Le premier compte inscrit est administrateur."""
    r = await client.post("/api/auth/register", json={"email": "admin@test.ma", "password": "Motdepasse1", "nom": "Admin"})
    assert r.json()["role"] == "admin"
    r = await client.post("/api/auth/login", data={"username": "admin@test.ma", "password": "Motdepasse1"})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest_asyncio.fixture
async def entite(client, admin_h):
    r = await client.post("/api/entites", json={"nom": "Alpha", "devise": "MAD"}, headers=admin_h)
    assert r.status_code == 201
    return r.json()


@pytest_asyncio.fixture
async def comptable_h(client, admin_h, entite):
    return await creer_utilisateur(client, admin_h, "compta@test.ma", "comptable", [entite["id"]])


@pytest_asyncio.fixture
async def dirigeant_h(client, admin_h, entite):
    return await creer_utilisateur(client, admin_h, "chef@test.ma", "dirigeant", [entite["id"]])


@pytest_asyncio.fixture
async def donnees(client, entite, comptable_h):
    """Entité Alpha avec 5 transactions (janvier et février 2027)."""
    r = await client.post(f"/api/entites/{entite['id']}/imports", files={"fichier": ("data.csv", CSV_BASE, "text/csv")}, headers=comptable_h)
    assert r.status_code == 201, r.text
    return entite
