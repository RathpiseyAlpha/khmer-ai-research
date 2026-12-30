"""Join records of the same work that came from different sources."""
from __future__ import annotations

from collections import defaultdict

from .text import name_key, name_tokens, title_key

RANK = {"article": 0, "conference": 0, "chapter": 1, "book": 1, "thesis": 2, "preprint": 3, "dataset": 4}
TRUST = {"openalex": 0, "openalex_people": 0, "curated": -1, "theses.fr": 1, "hal": 2, "openaire": 3, "cinii": 3, "arxiv": 4}


class Groups:
    """Union-find."""

    def __init__(self, size: int):
        self.parent = list(range(size))

    def find(self, i: int) -> int:
        while self.parent[i] != i:
            self.parent[i] = self.parent[self.parent[i]]
            i = self.parent[i]
        return i

    def join(self, a: int, b: int) -> None:
        a, b = self.find(a), self.find(b)
        if a != b:
            self.parent[max(a, b)] = min(a, b)

    def lists(self) -> list[list[int]]:
        out = defaultdict(list)
        for i in range(len(self.parent)):
            out[self.find(i)].append(i)
        return list(out.values())


def _family(record: dict) -> str:
    """A thesis and a paper may share a title and are still two works."""
    return record["kind"] if record["kind"] in ("thesis", "dataset") else "paper"


def _share_author(a: dict, b: dict) -> bool:
    one = {name_key(x["name"]) for x in a["authors"]}
    two = {name_key(x["name"]) for x in b["authors"]}
    if not one or not two or one & two:
        return True
    # Same family name is enough when the titles are already identical.
    return bool({t for n in one for t in n.split() if len(t) > 2} & {t for n in two for t in n.split() if len(t) > 2})


def cluster(records: list[dict]) -> list[list[dict]]:
    groups = Groups(len(records))
    by_id: dict[str, int] = {}
    by_title: dict[str, list[int]] = defaultdict(list)
    for i, record in enumerate(records):
        family = _family(record)
        for key in ("doi", "arxiv"):
            if record.get(key):
                tag = f"{family}:{key}:{record[key]}"
                if tag in by_id:
                    groups.join(by_id[tag], i)
                else:
                    by_id[tag] = i
        for title in {record["title"], record.get("title_original", record["title"])}:
            key = title_key(title)
            if len(key) >= 12:
                by_title[f"{family}:{key}"].append(i)
    for members in by_title.values():
        for j in members[1:]:
            if _share_author(records[members[0]], records[j]):
                groups.join(members[0], j)
    _near_titles(records, groups)
    return [[records[i] for i in members] for members in groups.lists()]


def _near_titles(records: list[dict], groups: Groups) -> None:
    """Preprints are often retitled slightly: same authors, nearly the same words."""
    by_author = defaultdict(list)
    for i, record in enumerate(records):
        if _family(record) == "paper" and record["authors"]:
            by_author[name_key(record["authors"][0]["name"])].append(i)
    words = [set(name_tokens(r["title"])) for r in records]
    for members in by_author.values():
        for x, i in enumerate(members):
            for j in members[x + 1:]:
                shared, total = len(words[i] & words[j]), len(words[i] | words[j])
                years = abs((records[i].get("year") or 0) - (records[j].get("year") or 0))
                if total >= 5 and shared / total >= 0.85 and years <= 2:
                    groups.join(i, j)


def combine(members: list[dict]) -> dict:
    """One work from many records: the published version leads."""
    # A thesis has one author; some repositories add the supervisors to the list.
    crowd = (lambda r: abs(len(r["authors"]) - 1)) if members[0]["kind"] == "thesis" else (lambda r: 0)
    members = sorted(members, key=lambda r: (RANK.get(r["kind"], 5), crowd(r), TRUST.get(r["source"], 5), -len(r["authors"])))
    lead = members[0]
    work = {k: v for k, v in lead.items() if k not in ("source", "id")}
    work["authors"] = [dict(a) for a in lead["authors"]]
    for other in members[1:]:
        for key in ("doi", "arxiv", "pdf", "venue", "level", "status", "school", "year", "date", "url"):
            if not work.get(key) and other.get(key):
                work[key] = other[key]
        # One source has only the French title, another has both: show the English one.
        if other.get("title_original") and title_key(other["title_original"]) == title_key(work["title"]):
            work["title"], work["title_original"] = other["title"], work["title"]
        if not work["authors"]:
            work["authors"] = [dict(a) for a in other["authors"]]
        else:
            _enrich(work["authors"], other["authors"])
        work["cited"] = max(work.get("cited") or 0, other.get("cited") or 0)
        for key in ("areas", "tasks"):
            work[key] = list(dict.fromkeys((work.get(key) or []) + (other.get(key) or [])))
    work["khmer"] = any(r.get("khmer") for r in members)
    work["heritage"] = not work["khmer"] and any(r.get("heritage") for r in members)
    work["tasks"] = work.get("tasks") or []
    work["sources"] = sorted({r["source"].replace("openalex_people", "openalex") for r in members})
    work["_ids"] = [f"{r['source']}:{r['id']}" for r in members]
    if work["kind"] == "preprint" and work.get("venue", "").lower().startswith("arxiv"):
        work["venue"] = "arXiv"
    return work


def _enrich(authors: list[dict], others: list[dict]) -> None:
    index = {name_key(a["name"]): a for a in authors}
    for other in others:
        mine = index.get(name_key(other["name"]))
        if not mine:
            continue
        for key in ("orcid", "openalex", "abroad"):
            if other.get(key) and not mine.get(key):
                mine[key] = other[key]
        if other.get("kh"):
            both = list(dict.fromkeys((mine.get("kh") or []) + other["kh"]))
            mine["kh"] = [i for i in both if i != "other-kh"] or both
