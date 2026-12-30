"""The one record shape every source is turned into."""
from __future__ import annotations

import re

from . import affiliations
from .classify import classify
from .text import arxiv_id, clean, norm_doi, tidy_name


def author(name: str, *, orcid: str = "", openalex: str = "", raw: list[str] | None = None,
           foreign: list[dict] | None = None, country: str = "") -> dict:
    """raw: affiliation strings. foreign: [{name, country}] outside Cambodia."""
    raw = [clean(r) for r in raw or [] if r]
    here, unknown = [], False
    for text in raw:
        ids = affiliations.match(text, country)
        here += [i for i in ids if i not in here]
        if not ids and affiliations.in_cambodia(text):
            unknown = True
    person = {"name": tidy_name(name)}
    if orcid:
        person["orcid"] = orcid.rsplit("/", 1)[-1]
    if openalex:
        person["openalex"] = openalex.rsplit("/", 1)[-1]
    if here:
        person["kh"] = here
    elif unknown:
        person["kh"] = ["other-kh"]
    if foreign:
        person["abroad"] = foreign
    return person


def work(source: str, source_id: str, title: str, *, abstract: str = "", subfield: str = "", extra: str = "",
         year: int | None = None, date: str = "", kind: str = "article", venue: str = "", doi: str = "", arxiv: str = "",
         url: str = "", pdf: str = "", authors: list[dict] | None = None, cited: int = 0, lang: str = "",
         level: str = "", status: str = "", school: dict | None = None, title_en: str = "", language_probe: str = "") -> dict | None:
    """Build a record, or None when the work is out of scope for its topic."""
    title = clean(title)
    if not title:
        return None
    topic = classify(f"{title} {title_en}", abstract, subfield, extra)
    if not topic["strong"]:
        return None
    record = {
        "source": source, "id": source_id, "title": clean(title_en) or title, "year": year, "date": date or (str(year) if year else ""),
        "kind": kind, "areas": topic["areas"], "url": url,
        # Recordings of talks list the conference, with its year, as the first author.
        "authors": [a for a in authors or [] if not re.search(r"\b20\d\d\b", a["name"])],
    }
    if clean(title_en) and clean(title_en) != title:
        record["title_original"] = title
    optional = {
        "tasks": topic["tasks"], "khmer": topic["khmer"], "heritage": topic["heritage"], "venue": clean(venue), "doi": norm_doi(doi),
        "arxiv": arxiv_id(arxiv, doi, url), "pdf": pdf, "cited": cited, "lang": lang, "level": level, "status": status, "school": school,
    }
    record.update({k: v for k, v in optional.items() if v})
    return record
