import re
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field, field_validator

PERIODE_RE = re.compile(r"^[0-9]{4}-(0[1-9]|1[0-2])$")


def valider_periode(value: str) -> str:
    if not PERIODE_RE.match(value):
        raise ValueError("La période doit avoir le format AAAA-MM")
    return value


Periode = Annotated[str, AfterValidator(valider_periode)]


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# --- Authentification et utilisateurs -------------------------------------------------
class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=64)
    nom: str = Field(default="", max_length=120)


class UserOut(ORM):
    id: int
    email: str
    nom: str
    role: str
    actif: bool
    entite_ids: list[int] = []


class UserUpdate(BaseModel):
    role: Literal["admin", "comptable", "dirigeant"] | None = None
    actif: bool | None = None


class EntitesAssign(BaseModel):
    entite_ids: list[int]


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# --- Entités et référentiels ----------------------------------------------------------
class EntiteIn(BaseModel):
    nom: str = Field(min_length=1, max_length=120)
    devise: str = Field(default="MAD", min_length=3, max_length=3)

    @field_validator("devise")
    @classmethod
    def devise_majuscules(cls, v: str) -> str:
        return v.upper()


class EntiteUpdate(BaseModel):
    nom: str | None = Field(default=None, min_length=1, max_length=120)
    devise: str | None = Field(default=None, min_length=3, max_length=3)


class EntiteOut(ORM):
    id: int
    nom: str
    devise: str


class CategorieIn(BaseModel):
    nom: str = Field(min_length=1, max_length=120)
    type: Literal["revenu", "depense"]


class CategorieOut(ORM):
    id: int
    nom: str
    type: str


class CompteIn(BaseModel):
    libelle: str = Field(min_length=1, max_length=120)
    type: Literal["banque", "caisse", "autre"] = "banque"


class CompteOut(ORM):
    id: int
    libelle: str
    type: str


# --- Transactions et import -----------------------------------------------------------
class TransactionIn(BaseModel):
    date_operation: date
    montant: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    categorie_id: int
    compte_id: int | None = None
    description: str = Field(default="", max_length=255)


class TransactionOut(ORM):
    id: str
    date_operation: date
    montant: float
    categorie_id: int
    categorie_nom: str
    type: str
    compte_id: int | None
    description: str


class TransactionPage(BaseModel):
    items: list[TransactionOut]
    total: int
    page: int
    taille: int


class LigneImport(BaseModel):
    """Une ligne du fichier CSV/Excel, validée par Pydantic."""

    date_operation: date
    montant: Decimal = Field(gt=0)
    categorie: str = Field(min_length=1, max_length=120)
    type: Literal["revenu", "depense"]
    description: str = Field(default="", max_length=255)
    devise: str | None = None

    @field_validator("montant")
    @classmethod
    def montant_non_nul(cls, v: Decimal) -> Decimal:
        if v == 0:
            raise ValueError("Le montant ne peut pas être nul.")
        return v


class ImportResultat(BaseModel):
    importees: int
    categories_creees: int
    periodes: list[str]


# --- KPIs ----------------------------------------------------------------------------
class KPIResponse(BaseModel):
    entite_id: int
    periode: str
    devise: str
    ca: float
    charges: float
    marge: float
    marge_pct: float | None
    tresorerie: float


class EvolutionPoint(BaseModel):
    periode: str
    ca: float
    charges: float
    marge: float
    tresorerie: float


class CategorieTotal(BaseModel):
    categorie: str
    type: str
    total: float


# --- Budgets -------------------------------------------------------------------------
class BudgetIn(BaseModel):
    categorie_id: int
    periode: Periode
    montant_prevu: Decimal = Field(ge=0, max_digits=14, decimal_places=2)


class BudgetOut(ORM):
    id: int
    categorie_id: int
    periode: str
    montant_prevu: float


class BudgetLigne(BaseModel):
    categorie_id: int
    categorie: str
    type: str
    prevu: float
    realise: float
    ecart: float
    ecart_pct: float | None
    depasse: bool


class BudgetComparaison(BaseModel):
    periode: str
    devise: str
    lignes: list[BudgetLigne]
    total_prevu_depenses: float
    total_realise_depenses: float


# --- Alertes et notifications ---------------------------------------------------------
class AlerteIn(BaseModel):
    kpi: Literal["ca", "charges", "marge", "tresorerie"]
    operateur: Literal[">", "<"]
    seuil: Decimal = Field(max_digits=14, decimal_places=2)
    canal: Literal["app", "email", "both"] = "app"
    destinataire: str = ""
    active: bool = True


class AlerteOut(ORM):
    id: int
    kpi: str
    operateur: str
    seuil: float
    canal: str
    destinataire: str
    active: bool


class NotificationOut(ORM):
    id: int
    entite_id: int
    kind: str
    message: str
    created_at: datetime
    lu: bool


class VerificationResultat(BaseModel):
    periode: str
    declenchees: list[str]
    nouvelles: int


# --- Rapports ------------------------------------------------------------------------
class RapportIn(BaseModel):
    type: Literal["pl", "tresorerie", "bilan"]
    periode: Periode


class RapportOut(ORM):
    id: int
    entite_id: int
    type: str
    periode: str
    genere_le: datetime
    auto: bool


# --- Devises et consolidation ---------------------------------------------------------
class TauxIn(BaseModel):
    devise_source: str = Field(min_length=3, max_length=3)
    devise_cible: str = Field(min_length=3, max_length=3)
    taux: Decimal = Field(gt=0, max_digits=18, decimal_places=6)

    @field_validator("devise_source", "devise_cible")
    @classmethod
    def majuscules(cls, v: str) -> str:
        return v.upper()


class TauxOut(ORM):
    id: int
    devise_source: str
    devise_cible: str
    taux: float


class ConsolidationLigne(BaseModel):
    entite_id: int
    nom: str
    devise: str
    taux: float
    ca: float
    charges: float
    marge: float
    tresorerie: float


class ConsolidationResponse(BaseModel):
    periode: str
    devise_cible: str
    entites: list[ConsolidationLigne]
    ca: float
    charges: float
    marge: float
    tresorerie: float
