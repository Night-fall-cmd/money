"""Modèle de données FinDash (voir diagramme de classes du dossier de conception)."""
import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    String,
    Table,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base

ROLES = ("admin", "comptable", "dirigeant")

user_entite = Table(
    "user_entite",
    Base.metadata,
    Column("user_id", ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column("entite_id", ForeignKey("entites.id", ondelete="CASCADE"), primary_key=True),
)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    nom: Mapped[str] = mapped_column(String(120), default="")
    hashed_password: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(20), default="comptable")
    actif: Mapped[bool] = mapped_column(Boolean, default=True)
    entites: Mapped[list["Entite"]] = relationship(
        secondary=user_entite, back_populates="users", lazy="selectin"
    )

    @property
    def entite_ids(self) -> list[int]:
        return [e.id for e in self.entites]


class Entite(Base):
    __tablename__ = "entites"

    id: Mapped[int] = mapped_column(primary_key=True)
    nom: Mapped[str] = mapped_column(String(120), unique=True)
    devise: Mapped[str] = mapped_column(String(3), default="MAD")
    users: Mapped[list[User]] = relationship(
        secondary=user_entite, back_populates="entites", lazy="selectin"
    )


class Compte(Base):
    __tablename__ = "comptes"

    id: Mapped[int] = mapped_column(primary_key=True)
    entite_id: Mapped[int] = mapped_column(ForeignKey("entites.id", ondelete="CASCADE"), index=True)
    libelle: Mapped[str] = mapped_column(String(120))
    type: Mapped[str] = mapped_column(String(20), default="banque")


class Categorie(Base):
    __tablename__ = "categories"
    __table_args__ = (UniqueConstraint("entite_id", "nom", "type", name="uq_categorie"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    entite_id: Mapped[int] = mapped_column(ForeignKey("entites.id", ondelete="CASCADE"), index=True)
    nom: Mapped[str] = mapped_column(String(120))
    type: Mapped[str] = mapped_column(String(10))  # 'revenu' ou 'depense'


class Transaction(Base):
    """Opération financière. Devient une hypertable TimescaleDB sur PostgreSQL.

    La clé primaire contient la colonne de partitionnement (exigence de TimescaleDB).
    """

    __tablename__ = "transactions"
    __table_args__ = (Index("ix_transactions_entite_date", "entite_id", "date_operation"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    date_operation: Mapped[date] = mapped_column(Date, primary_key=True)
    entite_id: Mapped[int] = mapped_column(ForeignKey("entites.id", ondelete="CASCADE"))
    categorie_id: Mapped[int] = mapped_column(ForeignKey("categories.id"))
    compte_id: Mapped[int | None] = mapped_column(ForeignKey("comptes.id"), nullable=True)
    montant: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    description: Mapped[str] = mapped_column(String(255), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    categorie: Mapped[Categorie] = relationship(lazy="joined")


class Budget(Base):
    __tablename__ = "budgets"
    __table_args__ = (UniqueConstraint("entite_id", "categorie_id", "periode", name="uq_budget"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    entite_id: Mapped[int] = mapped_column(ForeignKey("entites.id", ondelete="CASCADE"), index=True)
    categorie_id: Mapped[int] = mapped_column(ForeignKey("categories.id"))
    periode: Mapped[str] = mapped_column(String(7))  # AAAA-MM
    montant_prevu: Mapped[Decimal] = mapped_column(Numeric(14, 2))


class Alerte(Base):
    __tablename__ = "alertes"

    id: Mapped[int] = mapped_column(primary_key=True)
    entite_id: Mapped[int] = mapped_column(ForeignKey("entites.id", ondelete="CASCADE"), index=True)
    kpi: Mapped[str] = mapped_column(String(20))  # ca | charges | marge | tresorerie
    operateur: Mapped[str] = mapped_column(String(1))  # '>' ou '<'
    seuil: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    canal: Mapped[str] = mapped_column(String(10), default="app")  # app | email | both
    destinataire: Mapped[str] = mapped_column(String(255), default="")
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(primary_key=True)
    entite_id: Mapped[int] = mapped_column(ForeignKey("entites.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(10), default="alerte")  # alerte | budget
    message: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    lu: Mapped[bool] = mapped_column(Boolean, default=False)


class Rapport(Base):
    __tablename__ = "rapports"

    id: Mapped[int] = mapped_column(primary_key=True)
    entite_id: Mapped[int] = mapped_column(ForeignKey("entites.id", ondelete="CASCADE"), index=True)
    type: Mapped[str] = mapped_column(String(20))  # pl | tresorerie | bilan
    periode: Mapped[str] = mapped_column(String(7))
    genere_le: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    chemin_pdf: Mapped[str] = mapped_column(String(500))
    auto: Mapped[bool] = mapped_column(Boolean, default=False)


class TauxChange(Base):
    __tablename__ = "taux_change"
    __table_args__ = (UniqueConstraint("devise_source", "devise_cible", name="uq_taux"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    devise_source: Mapped[str] = mapped_column(String(3))
    devise_cible: Mapped[str] = mapped_column(String(3))
    taux: Mapped[Decimal] = mapped_column(Numeric(18, 6))  # 1 source = taux cible
