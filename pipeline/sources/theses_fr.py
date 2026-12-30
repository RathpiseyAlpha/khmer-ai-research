"""theses.fr: French doctoral theses, finished and in progress."""
from __future__ import annotations

import re

from ..record import author, work

SEARCH = "https://theses.fr/api/v1/theses/recherche/"
DETAIL = "https://theses.fr/api/v1/theses/these/"
QUERIES = ["khmer", "khmère", "cambodge informatique", "cambodgien informatique", '"Institut de technologie du Cambodge"',
           '"Université royale de Phnom Penh"', "khmer reconnaissance", "cambodia machine learning", "cambodge apprentissage"]
FIELD = re.compile(r"informati|intelligence artificielle|signal|image|\bSTIC\b|math[ée]matiques appliqu|traitement automatique|donn[ée]es", re.I)


FULL_NAMES = {"La Rochelle": "La Rochelle Université", "Le Mans": "Le Mans Université", "Grenoble 1": "Université Joseph Fourier, Grenoble",
              "Grenoble": "Université de Grenoble"}


def _iso(day: str | None) -> str:
    parts = (day or "").split("/")
    return "-".join(reversed(parts)) if len(parts) == 3 else ""


def fetch(client) -> list[dict]:
    listed: dict[str, dict] = {}
    for query in QUERIES:
        for item in client.json(SEARCH, {"q": query, "debut": 0, "nombre": 100}).get("theses") or []:
            if FIELD.search(item.get("discipline") or ""):
                listed.setdefault(item["id"], item)
    records = []
    for number, item in listed.items():
        full = client.json(DETAIL + number, ttl_hours=24 * 14)
        partners = [p["nom"] for p in (full.get("etabCotutelle") or []) + (full.get("partenairesRecherche") or []) if p.get("nom")]
        done = item.get("status") == "soutenue"
        day = _iso(item.get("dateSoutenance") if done else item.get("datePremiereInscriptionDoctorat"))
        school = (full.get("etabSoutenance") or {}).get("nom") or item.get("etabSoutenanceN") or ""
        record = work(
            "theses.fr", number, item["titrePrincipal"], title_en=(full.get("titres") or {}).get("en") or item.get("titreEN") or "",
            abstract=" ".join((full.get("resumes") or {}).values()), subfield="1710",
            year=int(day[:4]) if day else None, date=day, kind="thesis", level="phd", status="completed" if done else "ongoing",
            doi=full.get("doi") or "", url=f"https://theses.fr/{number}",
            # A thesis run jointly with a Cambodian university is evidence of a link.
            authors=[author(f"{a.get('prenom') or ''} {a.get('nom') or ''}", raw=partners) for a in item.get("auteurs") or []],
            school={"name": FULL_NAMES.get(name := re.sub(r"\s*\(.*?\)$", "", school), name), "country": "FR"})
        if record:
            records.append(record)
    return records
