"""ORCID: where people studied and worked, in their own words.

This is what links a researcher abroad to Cambodia. Only education, employment
and the public name are read; e-mail addresses and biographies are not kept.
"""
from __future__ import annotations

import re
from concurrent.futures import ThreadPoolExecutor

from .. import affiliations
from ..classify import classify
from ..http import FetchError
from ..text import clean, norm_doi, title_key

API = "https://pub.orcid.org/v3.0/"
JSON = {"Accept": "application/json"}
ORGS = ["Institute of Technology of Cambodia", "Royal University of Phnom Penh", "Cambodia Academy of Digital Technology",
        "National Polytechnic Institute of Cambodia", "Paragon International University", "American University of Phnom Penh",
        "University of Puthisastra", "National University of Management", "National University of Battambang", "Norton University",
        "Phnom Penh International University", "Build Bright University", "Royal University of Agriculture", "University of Cambodia",
        "Svay Rieng University", "Kirirom Institute of Technology"]
WORDS = ["machine learning", "deep learning", "artificial intelligence", "computer vision", "natural language processing", "neural network",
         "speech recognition", "text recognition", "object detection", "image classification", "language model", "khmer"]
DEGREES = [("phd", r"\bph\.? ?d|doctor|docteur|doctorat|博士|d\.? ?eng\b|\bdr\b"), ("master", r"master|\bm\.? ?(sc|s|eng|a|phil|tech|it)\b|mast[èe]re|修士|\bmba\b|\bdea\b"),
           ("bachelor", r"bachelor|\bb\.? ?(sc|s|eng|a|ed|tech|it)\b|engineer|ing[ée]nieur|licence|undergrad|學士")]


def discover(client) -> set[str]:
    """ORCID ids of people with a Cambodian university and AI work titles."""
    words = " OR ".join(f'"{w}"' for w in WORDS)
    found: set[str] = set()
    for org in ORGS:
        query = f'affiliation-org-name:"{org}" AND (keyword:({words}) OR work-titles:({words}))'
        data = client.json(API + "expanded-search/", {"q": query, "rows": 200}, headers=JSON)
        found |= {r["orcid-id"] for r in data.get("expanded-result") or []}
    return found


def _year(value: dict | None) -> int | None:
    try:
        return int(value["year"]["value"])
    except (TypeError, KeyError, ValueError):
        return None


def degree(title: str) -> str:
    return next((name for name, rx in DEGREES if re.search(rx, title or "", re.I)), "")


def _rows(section: dict | None, key: str) -> list[dict]:
    rows = []
    for group in (section or {}).get("affiliation-group") or []:
        summary = group["summaries"][0][key]
        org = summary.get("organization") or {}
        address = org.get("address") or {}
        name, country = clean(org.get("name")), address.get("country") or ""
        row = {"org": name, "country": country, "role": clean(summary.get("role-title"))[:120], "unit": clean(summary.get("department-name"))[:120],
               "start": _year(summary.get("start-date")), "end": _year(summary.get("end-date"))}
        ids = affiliations.match(name, country) if country == "KH" else []
        if ids:
            row["kh"] = ids[0]
        elif country == "KH":
            row["kh"] = "other-kh"
        rows.append({k: v for k, v in row.items() if v})
    return rows


def person(client, orcid: str) -> dict | None:
    data = client.json(f"{API}{orcid}/record", headers=JSON, ttl_hours=24 * 14)
    name = ((data.get("person") or {}).get("name") or {})
    acts = data.get("activities-summary") or {}
    education = _rows(acts.get("educations"), "education-summary")
    for row in education:
        row["degree"] = degree(row.get("role", ""))
    groups = (acts.get("works") or {}).get("group") or []
    titles = [clean((((g.get("work-summary") or [{}])[0].get("title") or {}).get("title") or {}).get("value")) for g in groups]
    own = set()                        # what they list themselves, to prove a paper is theirs: its DOI, or its title when it has none
    for g, title in zip(groups, titles):
        dois = {norm_doi(e.get("external-id-value") or "") for s in g.get("work-summary") or [] for e in (s.get("external-ids") or {}).get("external-id") or []
                if e.get("external-id-type") == "doi"} - {""}
        own |= dois or {title_key(title)[:120]}
    words = [k.get("content", "") for k in ((data.get("person") or {}).get("keywords") or {}).get("keyword") or []]
    return {"id": orcid, "name": clean(f"{(name.get('given-names') or {}).get('value', '')} {(name.get('family-name') or {}).get('value', '')}"),
            "education": education, "employment": _rows(acts.get("employments"), "employment-summary"),
            "ai_works": sum(classify(t)["strong"] for t in titles), "works": len(titles),
            "own": " ".join(sorted(own - {""})),
            "ai_words": sum(classify(w)["strong"] for w in words)}


def fetch(client, known: set[str]) -> list[dict]:
    ids = sorted(discover(client) | known)

    def one(orcid: str) -> dict | None:
        try:
            return person(client, orcid)
        except FetchError:
            return None                # a closed or deprecated record
    with ThreadPoolExecutor(8) as pool:
        return [p for p in pool.map(one, ids) if p and p["name"]]
