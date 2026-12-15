import calendar
from datetime import date


def bornes(periode: str) -> tuple[date, date]:
    """'2027-01' -> (2027-01-01, 2027-01-31)."""
    annee, mois = int(periode[:4]), int(periode[5:7])
    return date(annee, mois, 1), date(annee, mois, calendar.monthrange(annee, mois)[1])


def mois_precedent(aujourdhui: date | None = None) -> str:
    d = aujourdhui or date.today()
    annee, mois = (d.year, d.month - 1) if d.month > 1 else (d.year - 1, 12)
    return f"{annee:04d}-{mois:02d}"


def suite_de_mois(debut: str, fin: str) -> list[str]:
    """Liste continue de périodes AAAA-MM entre debut et fin (inclus)."""
    annee, mois = int(debut[:4]), int(debut[5:7])
    annee_f, mois_f = int(fin[:4]), int(fin[5:7])
    resultat = []
    while (annee, mois) <= (annee_f, mois_f):
        resultat.append(f"{annee:04d}-{mois:02d}")
        mois += 1
        if mois > 12:
            annee, mois = annee + 1, 1
    return resultat
