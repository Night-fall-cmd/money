from sqlalchemy import func, select

from app.models import Transaction, User
from app.services import seed
from app.services.periodes import mois_precedent


async def test_seed_demo(client, session_factory):
    async with session_factory() as db:
        assert await seed.seed(db) is True
        assert await seed.seed(db) is False  # idempotent
        assert (await db.execute(select(func.count(User.id)))).scalar_one() == 3
        assert (await db.execute(select(func.count(Transaction.id)))).scalar_one() == 2 * 6 * 6
    r = await client.post("/api/auth/login", data={"username": "dirigeant@findash.local", "password": seed.MOT_DE_PASSE})
    h = {"Authorization": f"Bearer {r.json()['access_token']}"}
    entites = (await client.get("/api/entites", headers=h)).json()
    assert len(entites) == 2
    k = await client.get(f"/api/kpis/{entites[0]['id']}", params={"periode": mois_precedent()}, headers=h)
    assert k.status_code == 200 and k.json()["ca"] > 0
    comp = (await client.get(f"/api/entites/{entites[0]['id']}/budgets/comparaison", params={"periode": mois_precedent()}, headers=h)).json()
    assert comp["lignes"]
