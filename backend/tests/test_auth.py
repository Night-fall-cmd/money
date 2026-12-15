async def test_premier_inscrit_admin_puis_comptable(client):
    r1 = await client.post("/api/auth/register", json={"email": "a@x.ma", "password": "Motdepasse1"})
    r2 = await client.post("/api/auth/register", json={"email": "b@x.ma", "password": "Motdepasse1"})
    assert (r1.status_code, r1.json()["role"]) == (201, "admin")
    assert r2.json()["role"] == "comptable"


async def test_email_deja_utilise(client):
    data = {"email": "a@x.ma", "password": "Motdepasse1"}
    await client.post("/api/auth/register", json=data)
    assert (await client.post("/api/auth/register", json=data)).status_code == 409


async def test_mot_de_passe_trop_court(client):
    r = await client.post("/api/auth/register", json={"email": "a@x.ma", "password": "court"})
    assert r.status_code == 422


async def test_login_et_me(client, admin_h):
    r = await client.get("/api/auth/me", headers=admin_h)
    assert r.status_code == 200 and r.json()["email"] == "admin@test.ma"


async def test_login_mauvais_mot_de_passe(client, admin_h):
    r = await client.post("/api/auth/login", data={"username": "admin@test.ma", "password": "faux-mot-de-passe"})
    assert r.status_code == 401


async def test_route_protegee_sans_jeton(client):
    assert (await client.get("/api/entites")).status_code == 401
    assert (await client.get("/api/entites", headers={"Authorization": "Bearer invalide"})).status_code == 401


async def test_utilisateur_desactive_refuse(client, admin_h):
    r = await client.post("/api/auth/register", json={"email": "b@x.ma", "password": "Motdepasse1"})
    uid = r.json()["id"]
    login = await client.post("/api/auth/login", data={"username": "b@x.ma", "password": "Motdepasse1"})
    h = {"Authorization": f"Bearer {login.json()['access_token']}"}
    await client.patch(f"/api/users/{uid}", json={"actif": False}, headers=admin_h)
    assert (await client.get("/api/auth/me", headers=h)).status_code == 401


async def test_admin_ne_peut_pas_se_retrograder(client, admin_h):
    me = (await client.get("/api/auth/me", headers=admin_h)).json()
    r = await client.patch(f"/api/users/{me['id']}", json={"role": "comptable"}, headers=admin_h)
    assert r.status_code == 400


async def test_gestion_utilisateurs_reservee_admin(client, admin_h, comptable_h):
    assert (await client.get("/api/users", headers=comptable_h)).status_code == 403
    assert len((await client.get("/api/users", headers=admin_h)).json()) == 2


async def test_health(client):
    assert (await client.get("/health")).json() == {"status": "ok"}
