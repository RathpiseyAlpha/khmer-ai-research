"""OpenAIRE: theses from university repositories, with master's and PhD told apart."""
from __future__ import annotations

from ..record import author, work

API = "https://api.openaire.eu/graph/v2/researchProducts"
QUERIES = ["khmer", "cambodia machine learning", "cambodia deep learning", "cambodia artificial intelligence"]
LEVELS = {"Master thesis": "master", "Doctoral thesis": "phd"}


def fetch(client) -> list[dict]:
    records: dict[str, dict] = {}
    for query in QUERIES:
        for kind, level in LEVELS.items():
            for page in range(1, 4):
                data = client.json(API, {"search": query, "type": "publication", "instanceType": kind, "page": page, "pageSize": 100})
                for item in data.get("results") or []:
                    record = _record(item, level)
                    if record:
                        records.setdefault(record["id"], record)
                if page * 100 >= data["header"]["numFound"]:
                    break
    return list(records.values())


def _record(item: dict, level: str) -> dict | None:
    kinds = {i.get("type") for i in item.get("instances") or []}
    if level == "master" and "Doctoral thesis" in kinds:
        level = ""                                 # the repositories disagree
    hosts = " ".join(u for i in item.get("instances") or [] for u in i.get("urls") or [])
    if len(item.get("authors") or []) > 1 or "zenodo" in hosts:
        level = ""                                 # often a group's bachelor project filed as 'doctoral'
    links = [u for i in item.get("instances") or [] for u in i.get("urls") or []]
    pids = {p.get("scheme"): p.get("value") for i in item.get("instances") or [] for p in (i.get("pids") or []) + (i.get("alternateIdentifiers") or [])}
    people = []
    for person in item.get("authors") or []:
        pid = ((person.get("pid") or {}).get("id") or {})
        people.append(author(person.get("fullName") or "", orcid=pid.get("value", "") if "orcid" in (pid.get("scheme") or "") else ""))
    schools = [o.get("legalName") for o in item.get("organizations") or [] if o.get("legalName")]
    day = item.get("publicationDate") or ""
    return work("openaire", item["id"], item.get("mainTitle") or "", abstract=" ".join(item.get("descriptions") or []),
                extra=" ".join((s.get("subject") or {}).get("value", "") for s in item.get("subjects") or [] if s)[:400],
                year=int(day[:4]) if day else None, date=day, kind="thesis", level=level, status="completed", doi=pids.get("doi", ""),
                url=links[0] if links else "", authors=people, school={"name": schools[0]} if schools else None)
