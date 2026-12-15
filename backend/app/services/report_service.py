"""Génération des rapports financiers en PDF (ReportLab)."""
import io
from datetime import datetime
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models import Entite, Rapport
from app.services import kpi_service

TITRES = {
    "pl": "Compte de résultat (P&L)",
    "tresorerie": "Flux de trésorerie",
    "bilan": "Bilan simplifié",
}


def fmt(valeur: float) -> str:
    return f"{valeur:,.2f}".replace(",", " ")


def _tableau(donnees: list[list[str]], largeurs: list[float] | None = None, total: bool = False) -> Table:
    t = Table(donnees, colWidths=largeurs, repeatRows=1)
    style = [
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1f3a5f")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f2f5f9")]),
        ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#c8d0da")),
    ]
    if total:
        style += [("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"), ("LINEABOVE", (0, -1), (-1, -1), 1, colors.black)]
    t.setStyle(TableStyle(style))
    return t


def _document(entite: Entite, type_: str, periode: str, blocs: list) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=2 * cm, rightMargin=2 * cm, topMargin=2 * cm, bottomMargin=2 * cm,
                            title=f"{TITRES[type_]} {periode}", author="FinDash")
    styles = getSampleStyleSheet()
    titre = ParagraphStyle("t", parent=styles["Title"], textColor=colors.HexColor("#1f3a5f"))
    elements = [
        Paragraph(TITRES[type_], titre),
        Paragraph(f"<b>{entite.nom}</b> - période {periode} - devise {entite.devise}", styles["Normal"]),
        Paragraph(f"Généré le {datetime.now():%d/%m/%Y à %H:%M} par FinDash", styles["Normal"]),
        Spacer(1, 0.6 * cm),
        *blocs,
    ]
    doc.build(elements)
    return buf.getvalue()


async def _contenu_pl(db: AsyncSession, entite: Entite, periode: str) -> list:
    styles = getSampleStyleSheet()
    cats = await kpi_service.par_categorie(db, entite.id, periode)
    revenus = [c for c in cats if c["type"] == "revenu"]
    depenses = [c for c in cats if c["type"] == "depense"]
    tr, td = sum(c["total"] for c in revenus), sum(c["total"] for c in depenses)
    blocs = [Paragraph("Produits", styles["Heading3"])]
    blocs.append(_tableau([["Catégorie", "Montant"]] + [[c["categorie"], fmt(c["total"])] for c in revenus] + [["Total produits", fmt(tr)]], [11 * cm, 6 * cm], True))
    blocs += [Spacer(1, 0.5 * cm), Paragraph("Charges", styles["Heading3"])]
    blocs.append(_tableau([["Catégorie", "Montant"]] + [[c["categorie"], fmt(c["total"])] for c in depenses] + [["Total charges", fmt(td)]], [11 * cm, 6 * cm], True))
    marge_pct = f"{(tr - td) / tr * 100:.1f} %" if tr else "n/a"
    blocs += [Spacer(1, 0.5 * cm), Paragraph("Résultat", styles["Heading3"]),
              _tableau([["Indicateur", "Valeur"], ["Résultat de la période", fmt(tr - td)], ["Marge", marge_pct]], [11 * cm, 6 * cm])]
    return blocs


async def _contenu_tresorerie(db: AsyncSession, entite: Entite, periode: str) -> list:
    styles = getSampleStyleSheet()
    points = await kpi_service.evolution(db, entite.id, f"{periode[:4]}-01", periode)
    lignes = [["Mois", "Encaissements", "Décaissements", "Flux net", "Solde cumulé"]]
    lignes += [[p["periode"], fmt(p["ca"]), fmt(p["charges"]), fmt(p["marge"]), fmt(p["tresorerie"])] for p in points]
    return [Paragraph(f"Flux mensuels de l'exercice {periode[:4]} jusqu'à {periode}", styles["Heading3"]),
            _tableau(lignes, [3 * cm, 3.5 * cm, 3.5 * cm, 3.5 * cm, 3.5 * cm])]


async def _contenu_bilan(db: AsyncSession, entite: Entite, periode: str) -> list:
    styles = getSampleStyleSheet()
    revenus, depenses = await kpi_service.cumul(db, entite.id, periode)
    kpis = await kpi_service.totaux_periode(db, entite.id, periode)
    return [
        Paragraph("Situation à la fin de la période", styles["Heading3"]),
        _tableau([
            ["Poste", "Montant"],
            ["Trésorerie cumulée (actif)", fmt(float(revenus - depenses))],
            ["Total produits cumulés", fmt(float(revenus))],
            ["Total charges cumulées", fmt(float(depenses))],
            ["Résultat cumulé", fmt(float(revenus - depenses))],
            ["Résultat de la période", fmt(kpis["marge"])],
        ], [11 * cm, 6 * cm]),
        Spacer(1, 0.4 * cm),
        Paragraph("Bilan simplifié établi à partir des flux enregistrés dans FinDash : il ne remplace pas un bilan comptable.", styles["Italic"]),
    ]


async def generer(db: AsyncSession, entite: Entite, type_: str, periode: str, auto: bool = False) -> tuple[Rapport, bytes]:
    """Construit le PDF, l'enregistre sur disque et crée l'enregistrement Rapport."""
    constructeurs = {"pl": _contenu_pl, "tresorerie": _contenu_tresorerie, "bilan": _contenu_bilan}
    blocs = await constructeurs[type_](db, entite, periode)
    pdf = _document(entite, type_, periode, blocs)
    dossier = Path(settings.reports_dir) / str(entite.id)
    dossier.mkdir(parents=True, exist_ok=True)
    chemin = dossier / f"{type_}_{periode}_{datetime.now():%Y%m%d%H%M%S%f}.pdf"
    chemin.write_bytes(pdf)
    rapport = Rapport(entite_id=entite.id, type=type_, periode=periode, chemin_pdf=str(chemin), auto=auto)
    db.add(rapport)
    await db.commit()
    await db.refresh(rapport)
    return rapport, pdf
