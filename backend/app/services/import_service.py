"""Import de transactions depuis un fichier CSV ou Excel, avec validation ligne par ligne."""
import io
import re
from datetime import date, datetime

import pandas as pd
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Categorie, Entite, Transaction
from app.schemas import LigneImport

OBLIGATOIRES = ("date_operation", "montant", "categorie", "type")
MAX_LIGNES = 20000
MAX_ERREURS = 100


class ImportErreur(Exception):
    def __init__(self, message: str, erreurs: list[dict] | None = None):
        super().__init__(message)
        self.message = message
        self.erreurs = erreurs or []


def lire_fichier(nom: str, contenu: bytes) -> pd.DataFrame:
    nom = nom.lower()
    try:
        if nom.endswith(".csv"):
            df = pd.read_csv(io.BytesIO(contenu), sep=None, engine="python", dtype=str, keep_default_na=False, encoding="utf-8-sig")
        elif nom.endswith((".xlsx", ".xlsm")):
            df = pd.read_excel(io.BytesIO(contenu), dtype=str, keep_default_na=False)
        else:
            raise ImportErreur("Format non supporté : utiliser un fichier .csv ou .xlsx")
    except ImportErreur:
        raise
    except Exception as exc:  # noqa: BLE001
        raise ImportErreur(f"Fichier illisible : {exc}") from exc
    df.columns = [str(c).strip().lower() for c in df.columns]
    manquantes = [c for c in OBLIGATOIRES if c not in df.columns]
    if manquantes:
        raise ImportErreur("Colonnes obligatoires manquantes : " + ", ".join(manquantes))
    if len(df) > MAX_LIGNES:
        raise ImportErreur(f"Fichier trop volumineux (maximum {MAX_LIGNES} lignes)")
    return df


def _parse_date(valeur: str) -> date | str:
    valeur = valeur.strip()
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}.*", valeur):
        return valeur[:10]
    if re.fullmatch(r"\d{2}/\d{2}/\d{4}", valeur):
        return datetime.strptime(valeur, "%d/%m/%Y").date()
    return valeur  # Pydantic produira l'erreur


def valider_lignes(df: pd.DataFrame, entite: Entite) -> tuple[list[LigneImport], list[dict]]:
    lignes, erreurs = [], []
    for index, row in df.iterrows():
        numero = index + 2  # +1 pour l'en-tête, +1 car la numérotation commence à 1
        if not any(str(v).strip() for v in row.values):
            continue
        brut = {
            "date_operation": _parse_date(str(row["date_operation"])),
            "montant": str(row["montant"]).replace(" ", "").replace("\u00a0", "").replace(",", "."),
            "categorie": str(row["categorie"]).strip(),
            "type": str(row["type"]).strip().lower().replace("é", "e"),
            "description": str(row.get("description", "")).strip(),
            "devise": (str(row.get("devise", "")).strip().upper() or None),
        }
        try:
            ligne = LigneImport(**brut)
            if ligne.devise and ligne.devise != entite.devise:
                raise ValueError(f"la devise {ligne.devise} diffère de celle de l'entité ({entite.devise})")
            lignes.append(ligne)
        except ValidationError as exc:
            for err in exc.errors():
                champ = ".".join(str(x) for x in err["loc"])
                erreurs.append({"ligne": numero, "message": f"{champ} : {err['msg']}"})
        except ValueError as exc:
            erreurs.append({"ligne": numero, "message": str(exc)})
        if len(erreurs) >= MAX_ERREURS:
            break
    return lignes, erreurs


async def importer(db: AsyncSession, entite: Entite, nom_fichier: str, contenu: bytes) -> dict:
    """Importe tout ou rien : une seule ligne invalide annule l'import."""
    df = lire_fichier(nom_fichier, contenu)
    lignes, erreurs = valider_lignes(df, entite)
    if erreurs:
        raise ImportErreur(f"{len(erreurs)} erreur(s) dans le fichier, aucune donnée importée", erreurs)
    if not lignes:
        raise ImportErreur("Le fichier ne contient aucune ligne à importer")

    existantes = {
        (c.nom, c.type): c.id
        for c in (await db.execute(select(Categorie).where(Categorie.entite_id == entite.id))).scalars()
    }
    creees = 0
    for ligne in lignes:
        cle = (ligne.categorie, ligne.type)
        if cle not in existantes:
            cat = Categorie(entite_id=entite.id, nom=ligne.categorie, type=ligne.type)
            db.add(cat)
            await db.flush()
            existantes[cle] = cat.id
            creees += 1
        db.add(Transaction(
            entite_id=entite.id, categorie_id=existantes[cle], date_operation=ligne.date_operation,
            montant=ligne.montant, description=ligne.description,
        ))
    await db.commit()
    periodes = sorted({ligne.date_operation.strftime("%Y-%m") for ligne in lignes})
    return {"importees": len(lignes), "categories_creees": creees, "periodes": periodes}
