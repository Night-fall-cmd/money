# FinDash : Tableau de bord financier intelligent

Projet 5 (ILSI-4A, ENSAM Meknès) : application web de pilotage financier.
**Stack** : React · FastAPI · PostgreSQL + TimescaleDB · Chart.js · Docker.

## Fonctionnalités

| Sprint | Fonctionnalités |
|---|---|
| 1 | Authentification JWT (rôles admin / comptable / dirigeant), entités multi-sociétés, isolation des données par entité, Docker Compose |
| 2 | Modèle financier (hypertable TimescaleDB), migrations Alembic, import CSV/Excel validé ligne par ligne, saisie manuelle |
| 3 | KPIs (CA, charges, marge, trésorerie), dashboard Chart.js, filtres entité/période |
| 4 | Budgets réalisé vs prévisionnel, alertes à seuils (application + email), rapports PDF (P&L, trésorerie, bilan simplifié), génération automatique (APScheduler) |
| 5 | Consolidation multi-sociétés avec taux de change, tests (couverture 97 %), documentation |

## Démarrage rapide (Docker)

```bash
cp .env.example .env        # puis éditer DB_PASSWORD et SECRET_KEY
docker-compose up --build
```

- Interface : http://localhost:3000
- API et documentation Swagger : http://localhost:8000/docs

Avec `SEED_DEMO=true`, des données de démonstration sont créées au premier démarrage
(deux sociétés, six mois de transactions, budgets, une alerte et un taux EUR → MAD) :

| Email | Mot de passe | Rôle |
|---|---|---|
| admin@findash.local | Findash123! | Administrateur (toutes les entités, gestion des utilisateurs) |
| comptable@findash.local | Findash123! | Comptable (import, saisie) |
| dirigeant@findash.local | Findash123! | Dirigeant (budgets, alertes, rapports, taux de change) |

> Changez ces mots de passe ou désactivez `SEED_DEMO` hors démonstration.
> Si vous créez votre propre compte, le **premier compte inscrit devient administrateur**.

## Droits par rôle

| Action | Admin | Comptable | Dirigeant |
|---|:-:|:-:|:-:|
| Gérer entités et utilisateurs | oui | non | non |
| Importer / saisir des transactions, catégories | oui | oui | non |
| Définir budgets, alertes, générer des rapports, taux de change | oui | non | oui |
| Consulter dashboard, KPIs, rapports (entités associées) | oui | oui | oui |

## Format du fichier d'import

CSV (séparateur `,` ou `;`) ou Excel (`.xlsx`). Voir `data/exemple_transactions.csv`.

| Colonne | Obligatoire | Détail |
|---|:-:|---|
| `date_operation` | oui | `AAAA-MM-JJ` ou `JJ/MM/AAAA` |
| `montant` | oui | Positif (`1250.50` ou `1 250,50`) |
| `categorie` | oui | Créée automatiquement si elle n'existe pas |
| `type` | oui | `revenu` ou `depense` |
| `description` | non | |
| `devise` | non | Doit correspondre à la devise de l'entité |

L'import est **tout ou rien** : une ligne invalide annule l'import et la réponse liste les numéros de ligne en erreur.

## Développement local

```bash
# Backend (SQLite, sans Docker)
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
AUTO_CREATE_TABLES=true SEED_DEMO=true uvicorn app.main:app --reload     # http://localhost:8000/docs

# Frontend (autre terminal)
cd frontend
npm install
npm run dev                                                             # http://localhost:3000 (proxy /api -> :8000)
```

## Tests

```bash
cd backend
pytest --cov=app --cov-report=term-missing      # 71 tests, couverture 97 %
```

## Architecture

```
findash/
├── docker-compose.yml        # db (TimescaleDB), backend (FastAPI), frontend (nginx)
├── backend/
│   ├── app/
│   │   ├── routers/          # endpoints REST (auth, entités, transactions, kpis, budgets, alertes, rapports, devises)
│   │   ├── services/         # logique métier (kpi, import, budget, alertes, rapports PDF, consolidation, scheduler)
│   │   ├── core/             # configuration, base de données, sécurité JWT, dépendances
│   │   ├── models.py         # SQLAlchemy
│   │   └── schemas.py        # Pydantic
│   ├── alembic/              # migrations (schéma + hypertable TimescaleDB)
│   └── tests/
└── frontend/src/             # React : pages, contextes (auth, entité), client API
```

## Variables d'environnement principales

| Variable | Défaut | Rôle |
|---|---|---|
| `DATABASE_URL` | SQLite local | `postgresql+asyncpg://...` en Docker |
| `SECRET_KEY` | valeur de dev | Clé de signature JWT (à changer) |
| `SEED_DEMO` | `false` | Données de démonstration |
| `REPORT_CRON` | `0 6 1 * *` | Génération automatique du rapport mensuel |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | vides | Envoi d'emails (alertes, rapports) |

## Limites connues

- Toutes les transactions d'une entité sont dans la devise de l'entité ; la conversion ne concerne que la consolidation.
- Le « bilan » est un **bilan simplifié** construit à partir des flux (pas un bilan comptable).
- Pas de connexion à une API comptable externe ni de notifications push (perspectives).
