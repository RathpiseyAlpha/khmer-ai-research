"""CiNii: doctoral dissertations from Japanese universities."""
from __future__ import annotations

import re

from ..record import author, work

API = "https://cir.nii.ac.jp/opensearch/dissertations"
QUERIES = ["khmer", "クメール語", "カンボジア語", "クメール文字", "カンボジア 機械学習", "cambodia deep learning"]


SCHOOLS = {"早稲田大学": "Waseda University", "京都大学": "Kyoto University", "奈良先端科学技術大学院大学": "Nara Institute of Science and Technology",
           "東京大学": "The University of Tokyo", "大阪公立大学": "Osaka Metropolitan University", "大阪府立大学": "Osaka Prefecture University"}


def _best(values: list[str]) -> str:
    """Prefer the spelling in Latin letters."""
    return next((v for v in values if re.search(r"[A-Za-z]{2}", v)), values[0] if values else "")


def fetch(client) -> list[dict]:
    records: dict[str, dict] = {}
    for query in QUERIES:
        for item in client.json(API, {"q": query, "format": "json", "count": 100}).get("items") or []:
            number = item["@id"].rsplit("/", 1)[-1]
            day = item.get("dc:date") or item.get("prism:publicationDate") or ""
            creators = item.get("dc:creator") or []
            record = work("cinii", number, item.get("title") or "", abstract=item.get("description") or "", subfield="1710",
                          year=int(day[:4]) if day[:4].isdigit() else None, date=day, kind="thesis", level="phd", status="completed",
                          url=item["@id"], authors=[author(_best(creators))] if creators else [],
                          school={"name": SCHOOLS.get(item.get("dc:publisher"), item.get("dc:publisher") or ""), "country": "JP"})
            if record:
                records[number] = record
    return list(records.values())
