"""HAL, the French open archive: papers and theses."""
from __future__ import annotations

from ..record import author, work

API = "https://api.archives-ouvertes.fr/search/"
FIELDS = ("halId_s,title_s,en_title_s,abstract_s,authFullName_s,authIdHasPrimaryStructure_fs,docType_s,domain_s,producedDate_s,producedDateY_i,"
          "uri_s,doiId_s,arxivId_s,conferenceTitle_s,journalTitle_s,fileMain_s,language_s,authorityInstitution_s")
KINDS = {"THESE": "thesis", "HDR": "thesis", "MEM": "thesis", "COMM": "conference", "ART": "article", "COUV": "chapter", "POSTER": "conference"}


def _authors(doc: dict) -> list[dict]:
    where: dict[str, list[str]] = {}
    for line in doc.get("authIdHasPrimaryStructure_fs") or []:
        try:
            left, right = line.split("_JoinSep_")
            where.setdefault(left.split("_FacetSep_")[1], []).append(right.split("_FacetSep_")[1])
        except (ValueError, IndexError):
            continue
    return [author(name, raw=where.get(name)) for name in doc.get("authFullName_s") or []]


def fetch(client) -> list[dict]:
    computing = "domain_s:(*info* OR *spi.signal* OR *shs.langue* OR *stat*)"
    queries = [("khmer", computing), ("cambodge OR cambodia OR cambodian", "docType_s:(THESE OR HDR OR MEM)"),
               ("structCountry_s:kh", computing)]
    records: dict[str, dict] = {}
    for query, scope in queries:
        data = client.json(API, {"q": query, "fq": scope, "fl": FIELDS, "rows": 400, "wt": "json"})
        for doc in data["response"]["docs"]:
            kind = KINDS.get(doc.get("docType_s"), "preprint")
            domains = " ".join(doc.get("domain_s") or [])
            subfield = "1702" if ("info.info-ai" in domains or "info.info-cl" in domains or "info.info-lg" in domains) else \
                "1707" if ("info.info-cv" in domains or "info.info-ti" in domains) else "1710" if "info" in domains else ""
            record = work("hal", doc["halId_s"], (doc.get("title_s") or [""])[0], title_en=(doc.get("en_title_s") or [""])[0],
                          abstract=" ".join(doc.get("abstract_s") or []), subfield=subfield, year=doc.get("producedDateY_i"),
                          date=doc.get("producedDate_s") or "", kind=kind, venue=doc.get("conferenceTitle_s") or doc.get("journalTitle_s") or "",
                          doi=doc.get("doiId_s") or "", arxiv=f"arXiv:{doc['arxivId_s']}" if doc.get("arxivId_s") else "", url=doc.get("uri_s", ""),
                          pdf=doc.get("fileMain_s") or "", authors=_authors(doc), lang=(doc.get("language_s") or [""])[0],
                          level={"THESE": "phd", "MEM": "master"}.get(doc.get("docType_s"), ""),
                          status="completed" if kind == "thesis" else "",
                          school={"name": doc["authorityInstitution_s"][0], "country": "FR"} if doc.get("authorityInstitution_s") else None)
            if record:
                records[record["id"]] = record
    return list(records.values())
