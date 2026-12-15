from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuration lue depuis les variables d'environnement (voir .env.example)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite+aiosqlite:///./findash.db"
    secret_key: str = "change-me-in-production-use-at-least-32-characters"
    access_token_minutes: int = 480
    bcrypt_rounds: int = 12

    # Création automatique des tables (dev/SQLite). En Docker, Alembic s'en charge.
    auto_create_tables: bool = False
    seed_demo: bool = False

    # Rapports et planificateur
    reports_dir: str = "./data/reports"
    scheduler_enabled: bool = True
    report_cron: str = "0 6 1 * *"  # le 1er de chaque mois à 06:00

    # Email (optionnel : si smtp_host est vide, les emails sont seulement journalisés)
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = "findash@localhost"
    smtp_starttls: bool = True


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
