"""arXiv: preprints that name Khmer in the title or abstract."""
from __future__ import annotations

import re
import xml.etree.ElementTree as ET

from ..record import author, work

NS = {"a": "http://www.w3.org/2005/Atom", "x": "http://arxiv.org/schemas/atom"}


def fetch(client) -> list[dict]:
    body = client.get("https://export.arxiv.org/api/query", {
        "search_query": 'ti:khmer OR abs:khmer OR (abs:cambodia AND (cat:cs.CV OR cat:cs.CL OR cat:cs.LG))',
        "start": 0, "max_results": 300, "sortBy": "submittedDate", "sortOrder": "descending"})
    records = []
    for entry in ET.fromstring(body).findall("a:entry", NS):
        link = entry.findtext("a:id", "", NS)
        number = re.sub(r"v\d+$", "", link.rsplit("/abs/", 1)[-1])
        if not re.fullmatch(r"\d{4}\.\d{4,5}", number):
            continue
        day = entry.findtext("a:published", "", NS)[:10]
        people = [author(a.findtext("a:name", "", NS), raw=[t.text for t in a.findall("x:affiliation", NS)])
                  for a in entry.findall("a:author", NS)]
        category = entry.find("x:primary_category", NS)
        term = category.get("term") if category is not None else ""
        record = work("arxiv", number, entry.findtext("a:title", "", NS), abstract=entry.findtext("a:summary", "", NS),
                      subfield={"cs.CV": "1707", "cs.CL": "1702", "cs.LG": "1702", "cs.AI": "1702"}.get(term, "1710"),
                      year=int(day[:4]), date=day, kind="preprint", venue="arXiv", doi=entry.findtext("x:doi", "", NS), arxiv=f"arXiv:{number}",
                      url=f"https://arxiv.org/abs/{number}", pdf=f"https://arxiv.org/pdf/{number}", authors=people)
        if record:
            records.append(record)
    return records
