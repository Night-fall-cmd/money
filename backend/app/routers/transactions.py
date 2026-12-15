from datetime import date

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.deps import get_current_user, get_entite, require_roles
from app.models import Categorie, Compte, Transaction, User
from app.schemas import ImportResultat, TransactionIn, TransactionOut, TransactionPage
from app.services import alert_service, import_service

router = APIRouter(prefix="/api/entites/{entite_id}", tags=["Transactions"])
MAX_UPLOAD = 5 * 1024 * 1024


def _out(t: Transaction) -> TransactionOut:
    return TransactionOut(
        id=t.id, date_operation=t.date_operation, montant=float(t.montant), categorie_id=t.categorie_id,
        categorie_nom=t.categorie.nom, type=t.categorie.type, compte_id=t.compte_id, description=t.description,
    )


async def _verifier_references(db: AsyncSession, entite_id: int, data: TransactionIn) -> None:
    cat = await db.get(Categorie, data.categorie_id)
    if cat is None or cat.entite_id != entite_id:
        raise HTTPException(status_code=422, detail="Catégorie invalide pour cette entité")
    if data.compte_id is not None:
        compte = await db.get(Compte, data.compte_id)
        if compte is None or compte.entite_id != entite_id:
            raise HTTPException(status_code=422, detail="Compte invalide pour cette entité")


async def _transaction(db: AsyncSession, entite_id: int, tid: str) -> Transaction:
    t = (await db.execute(select(Transaction).where(Transaction.id == tid, Transaction.entite_id == entite_id))).scalar_one_or_none()
    if t is None:
        raise HTTPException(status_code=404, detail="Transaction introuvable")
    return t


@router.get("/transactions", response_model=TransactionPage)
async def lister(
    entite_id: int,
    debut: date | None = None,
    fin: date | None = None,
    categorie_id: int | None = None,
    page: int = Query(1, ge=1),
    taille: int = Query(20, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    await get_entite(entite_id, db, user)
    filtres = [Transaction.entite_id == entite_id]
    if debut:
        filtres.append(Transaction.date_operation >= debut)
    if fin:
        filtres.append(Transaction.date_operation <= fin)
    if categorie_id:
        filtres.append(Transaction.categorie_id == categorie_id)
    total = (await db.execute(select(func.count()).select_from(Transaction).where(*filtres))).scalar_one()
    rows = (await db.execute(
        select(Transaction).where(*filtres).order_by(Transaction.date_operation.desc(), Transaction.created_at.desc())
        .offset((page - 1) * taille).limit(taille)
    )).scalars().all()
    return TransactionPage(items=[_out(t) for t in rows], total=total, page=page, taille=taille)


@router.post("/transactions", response_model=TransactionOut, status_code=201)
async def creer(entite_id: int, data: TransactionIn, db: AsyncSession = Depends(get_db), user: User = Depends(require_roles("comptable"))):
    entite = await get_entite(entite_id, db, user)
    await _verifier_references(db, entite_id, data)
    t = Transaction(entite_id=entite_id, **data.model_dump())
    db.add(t)
    await db.commit()
    await db.refresh(t)
    await alert_service.verifier(db, entite, data.date_operation.strftime("%Y-%m"))
    return _out(t)


@router.put("/transactions/{tid}", response_model=TransactionOut)
async def modifier(entite_id: int, tid: str, data: TransactionIn, db: AsyncSession = Depends(get_db), user: User = Depends(require_roles("comptable"))):
    await get_entite(entite_id, db, user)
    await _verifier_references(db, entite_id, data)
    t = await _transaction(db, entite_id, tid)
    for cle, valeur in data.model_dump().items():
        setattr(t, cle, valeur)
    await db.commit()
    await db.refresh(t)
    return _out(t)


@router.delete("/transactions/{tid}", status_code=204)
async def supprimer(entite_id: int, tid: str, db: AsyncSession = Depends(get_db), user: User = Depends(require_roles("comptable"))):
    await get_entite(entite_id, db, user)
    await db.delete(await _transaction(db, entite_id, tid))
    await db.commit()


@router.post("/imports", response_model=ImportResultat, status_code=201)
async def importer(entite_id: int, fichier: UploadFile = File(...), db: AsyncSession = Depends(get_db), user: User = Depends(require_roles("comptable"))):
    """Import CSV/Excel. Colonnes : date_operation, montant, categorie, type (revenu|depense), description, devise."""
    entite = await get_entite(entite_id, db, user)
    contenu = await fichier.read(MAX_UPLOAD + 1)
    if len(contenu) > MAX_UPLOAD:
        raise HTTPException(status_code=413, detail="Fichier trop volumineux (maximum 5 Mo)")
    try:
        resultat = await import_service.importer(db, entite, fichier.filename or "", contenu)
    except import_service.ImportErreur as exc:
        raise HTTPException(status_code=400, detail={"message": exc.message, "erreurs": exc.erreurs})
    for periode in resultat["periodes"][-12:]:
        await alert_service.verifier(db, entite, periode)
    return resultat
