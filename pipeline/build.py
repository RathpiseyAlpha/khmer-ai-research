"""Merge the snapshots into the files the website reads."""
from __future__ import annotations

import hashlib
import json
from collections import Counter, defaultdict
from datetime import date

import yaml

from . import affiliations, validate
from .affiliations import UNNAMED, vouches
from .fetch import DATA, load, write_json
from .merge import cluster, combine
from .people import assign_slugs, describe, group_mentions, others_of, proven, visited
from .record import author, work as make_work
from .text import fold, name_key, norm_doi, title_key

WORK_SOURCES = ["openalex", "openalex_people", "arxiv", "hal", "theses_fr", "openaire", "cinii"]


def _yaml(name: str) -> list[dict]:
    path = affiliations.CURATED / name
    rows = (yaml.safe_load(path.read_text(encoding="utf-8")) if path.exists() else None) or []
    return [{k: v.isoformat() if isinstance(v, date) else v for k, v in row.items()} for row in rows]


def _curated_theses() -> list[dict]:
    records = []
    for item in _yaml("theses.yml"):
        record = make_work("curated", item["url"], item.get("title_original") or item["title"], title_en=item["title"], extra=item.get("topic", ""), subfield="1702", year=item["year"],
                           date=str(item.get("date") or item["year"]), kind="thesis", level=item["level"], status=item.get("status", "completed"),
                           url=item["url"], school=item["school"], authors=[author(item["author"], raw=item.get("linked_to") or [])])
        if record:
            records.append(record)
    return records


def _signed(entry: str | dict) -> dict:
    """An author of works.yml: a name, or a name with the address printed on the paper."""
    if isinstance(entry, str):
        return author(entry)
    foreign = [{"name": entry["abroad"], "country": entry["country"]}] if entry.get("abroad") else None
    signed = author(entry["name"], raw=[entry["at"]] if entry.get("at") else None, foreign=foreign)
    if entry.get("at") and not signed.get("kh"):
        raise SystemExit(f"curated/works.yml: no institution in Cambodia is known as '{entry['at']}'.")
    return signed


def _curated_works() -> list[dict]:
    """Papers no source brings, or that a source lists without its published version."""
    records = []
    for item in _yaml("works.yml"):
        date_ = str(item["date"])
        records.append(make_work("curated", item["url"], item["title"], extra=item.get("topic", ""), subfield="1702", year=int(date_[:4]), date=date_,
                                 kind=item["kind"], venue=item["venue"], doi=item.get("doi", ""), url=item["url"], authors=[_signed(a) for a in item["authors"]]))
        if not records[-1]:
            raise SystemExit(f"curated/works.yml: the rules see no AI topic in '{item['title']}'. Add a topic.")
    return records


def _countries(records: list[dict], profiles: dict) -> dict[str, str]:
    """University name -> country, learned from the records that give both."""
    seen: dict[str, Counter] = defaultdict(Counter)
    for record in records:
        for a in record["authors"]:
            for org in a.get("abroad") or []:
                seen[fold(org["name"])][org["country"]] += 1
    for profile in profiles.values():
        for row in profile["education"] + profile["employment"]:
            if row.get("country"):
                seen[fold(row["org"])][row["country"]] += 1
    known = {name: c.most_common(1)[0][0] for name, c in seen.items()}
    return known | {fold(row["name"]): row["country"] for row in _yaml("schools.yml")}


def _combined(records: list[dict], by_number: list[dict], rules: list[dict]) -> tuple[list[dict], list[dict]]:
    """The works of the index, and those that only an author number brought.

    Such a record joins the first list when it can stand there by itself: signed
    from Cambodia, or about Khmer. A work we already have is not touched by it.
    """
    alone = [r for r in by_number if not (r.get("khmer") or r.get("heritage") or any(vouches([i for i in a.get("kh") or [] if i not in UNNAMED]) for a in r["authors"]))]
    skip = {id(r) for r in alone}
    first, second = [], []
    for group in cluster(records + by_number):
        base = [r for r in group if id(r) not in skip]
        work = combine(base or group)
        if not _excluded(work, rules):
            (first if base else second).append(work)
    return first, second


def _tags(work: dict) -> list[str]:
    tags = [f"doi:{work['doi']}"] if work.get("doi") else []
    tags += [f"arxiv:{work['arxiv']}"] if work.get("arxiv") else []
    return tags + work["_ids"] + [f"title:{work['kind'] == 'thesis'}:{title_key(work['title'])[:120]}"]


def _keep_ids(works: list[dict], history: dict, today: str, taken: set[str]) -> None:
    """The same id and first-seen date for a work, whatever source brings it."""
    for work in sorted(works, key=lambda w: w.get("date") or ""):
        tags = _tags(work)
        old = [history[t] for t in tags if t in history and history[t][0] not in taken]
        if old:
            key, seen = min(old, key=lambda h: h[1])
        else:
            key, seen = hashlib.sha1(tags[0].encode()).hexdigest()[:10], today
        taken.add(key)
        work["key"], work["seen"] = key, seen
        for tag in tags:
            history.setdefault(tag, [key, seen])
        if (work.get("date") or "") > today:            # a journal issue may be dated ahead; until then, show the day it was found
            work["date"], work["year"] = seen, int(seen[:4])


def _excluded(work: dict, rules: list[dict]) -> bool:
    for rule in rules:
        if rule.get("doi") and norm_doi(rule["doi"]) == work.get("doi"):
            return True
        if rule.get("title") and title_key(rule["title"]) in title_key(work["title"]):
            return True
        if rule.get("author") and name_key(rule["author"]) in {name_key(a["name"]) for a in work["authors"]}:
            return True
    return False


def _uploaded(work: dict) -> bool:
    """On a general upload site only: nobody but the author has looked at it."""
    return work["kind"] == "preprint" and not work.get("arxiv") or (work.get("venue") or "").startswith("Zenodo")


def _self_published(work: dict, who: dict) -> bool:
    """An essay on a general upload site, from an address we do not recognise."""
    return who["kh"] == ["other-kh"] and work["kind"] == "preprint" and not work.get("arxiv")


def _qualifies(person: dict) -> dict[str, int]:
    """Years from which this person's own work counts, by ORCID evidence only."""
    years = {}
    if not person["linked"]:
        return years
    for e in person["evidence"]:
        if e["type"] in ("education", "curated") and person["from_cambodia"]:
            years["from"] = min(years.get("from", 9999), e.get("start") or 0)
        elif e["type"] == "employment" and not e.get("end"):
            years["from"] = min(years.get("from", 9999), e.get("start") or 9999)
    return years


def run() -> int:
    today = date.today().isoformat()
    path = DATA / "history.json"
    history = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {"works": {}, "people": {}, "started": today}
    records = [r for name in WORK_SOURCES for r in load(name)] + _curated_theses() + _curated_works()
    rules = _yaml("excludes.yml")
    works, more = _combined(records, load("openalex_authors"), rules)
    start = len(works)                                  # from here on: found by author number alone
    works += more
    taken: set[str] = set()
    _keep_ids(works[:start], history["works"], today, taken)

    curated = _yaml("people.yml")
    profiles = {p["id"]: p for p in load("orcid")}
    countries = _countries(records, profiles)
    for w in works:
        if w.get("school") and not w["school"].get("country"):
            w["school"] = {**w["school"], "country": countries.get(fold(w["school"]["name"]), "")}
    notes = {name_key(c["name"]): c for c in curated}
    grouped = group_mentions(works[:start], profiles, curated)
    further = others_of(grouped, works, start, curated)
    people = [(g, describe(g, works, profiles, notes)) for g in grouped]

    # Why each work is in the index.
    for w in works:
        w["basis"] = "khmer" if w["khmer"] else "heritage" if w["heritage"] else ""
    for group, person in people:
        window = _qualifies(person)
        for n in group["mentions"]:
            w = works[n["work"]]
            a = n["author"]
            # Signed from an institution in Cambodia alone, or by someone we can tie to Cambodia.
            if not w["basis"] and a.get("kh") and a["kh"] != ["no-institution"] and (person["linked"] or vouches(a["kh"]) and not a.get("abroad")) and not _self_published(w, a):
                w["basis"] = "affiliation"
            # A thesis record seldom gives an address, so its author's own link decides.
            if not w["basis"] and w["kind"] == "thesis" and person["from_cambodia"]:
                w["basis"] = "person"
            if not w["basis"] and window and (w.get("year") or 0) >= window["from"]:
                w["basis"] = "person"
    kept = {i for i, w in enumerate(works) if w["basis"] and w.get("year") and w["kind"] != "dataset"}

    # The rest of each person's AI papers, with proof. Not for people outside, whose other work is no concern of this index.
    rest = []
    for (group, person), more in zip(people, further):
        known = {n["work"] for n in group["mentions"]} & kept
        found = proven(group, known, works, more, profiles.get(group["orcid"], {}), notes.get(group["key"], {})) if known and person["linked"] and not notes.get(group["key"], {}).get("hide") else set()
        rest.append({i for i in found if works[i].get("year") and works[i]["kind"] != "dataset" and not _uploaded(works[i])})
    for (_, person), found in zip(people, rest):        # the rule for ORCID records holds for these as well
        window = _qualifies(person)
        for i in found - kept if window else ():
            if works[i]["year"] >= window["from"]:
                works[i]["basis"] = "person"
                kept.add(i)

    newest = lambda i: (works[i].get("date") or "", works[i]["title"])     # the title keeps the order the same from build to build
    chosen = []
    for (group, person), more, found in zip(people, further, rest):
        mine = sorted(({n["work"] for n in group["mentions"]} | found) & kept, key=newest, reverse=True)
        about_khmer = sum(works[i]["khmer"] for i in mine)
        if not mine or notes.get(group["key"], {}).get("hide") or not (person["linked"] or about_khmer >= 2):
            continue
        person["_mine"] = mine
        # What does not belong in the index is shown on their own page only, and counted nowhere.
        person["_other"] = sorted(found - kept, key=newest, reverse=True)
        # Somebody who signed one paper here in passing keeps that paper, and no more is added.
        if all(e["type"] == "paper" for e in person["evidence"]) and visited([works[i].get("date") or "" for i in mine], [works[i].get("date") or "" for i in person["_other"]]):
            person["_other"] = []
        person["_mentions"] = group["mentions"] + more
        person["khmer_works"] = about_khmer
        areas = Counter(a for i in mine for a in works[i]["areas"])
        person["areas"] = [a for a, _ in areas.most_common(3)]
        person["years"] = [min(works[i]["year"] for i in mine), max(works[i]["year"] for i in mine)]
        chosen.append(person)
    elsewhere = {i for p in chosen for i in p["_other"]}
    _keep_ids([works[i] for i in sorted(elsewhere | kept) if i >= start], history["works"], today, taken)
    for person in chosen:
        person["works"] = [works[i]["key"] for i in person["_mine"]]
    chosen.sort(key=lambda p: (-p["khmer_works"], -len(p["works"]), p["name"]))
    assign_slugs(chosen, history["people"])
    for person in chosen:
        person.pop("from_cambodia"), person.pop("linked")
        others = person.pop("_other")
        if others:
            person["elsewhere"] = [works[i]["key"] for i in others]
        for n in person.pop("_mentions"):
            if n["work"] in kept or n["work"] in others:
                n["author"]["person"] = person["id"]
        person.pop("_mine")

    names = {i["id"]: i for i in affiliations.institutions()}
    out_works = [_public(works[i]) for i in kept]
    out_works.sort(key=lambda w: (w["date"], w["title"]), reverse=True)
    counts = _institution_counts(out_works, chosen)
    institutions = [{k: names[i][k] for k in ("id", "name", "short", "km", "kind", "city", "url") if names[i].get(k)} | c
                    for i, c in counts.items() if i in names]
    institutions.sort(key=lambda i: (-i["works"], i["name"]))

    out_other = sorted((_public(works[i]) for i in elsewhere), key=lambda w: (w["date"], w["title"]), reverse=True)
    outputs = {"works": out_works, "elsewhere": out_other, "people": chosen, "institutions": institutions,
               "resources": sorted(load("huggingface") + load("github"), key=lambda r: (-(r.get("stars") or 0), r["name"].lower())), "labs": _yaml("labs.yml")}
    status = json.loads((DATA / "status.json").read_text(encoding="utf-8"))
    outputs["meta"] = {"built": today, "started": history["started"], "sources": status,
                       "counts": {"works": len(out_works), "elsewhere": len(out_other), "khmer": sum(w.get("khmer", False) for w in out_works),
                                  "theses": sum(w["kind"] == "thesis" for w in out_works), "people": len(chosen),
                                  "abroad": sum(p["group"] == "abroad" for p in chosen), "institutions": len(institutions)}}
    problems = validate.check(outputs, DATA)
    if problems:
        print("NOT PUBLISHED. The checks found:")
        for problem in problems:
            print("  -", problem)
        return 1
    for name, value in outputs.items():
        write_json(DATA / f"{name}.json", value)
    write_json(path, history)
    print("  " + ", ".join(f"{k} {v}" for k, v in outputs["meta"]["counts"].items()))
    return 0


def _public(w: dict) -> dict:
    authors = []
    for a in w["authors"]:
        row = {"name": a["name"], "person": a.get("person"), "kh": [i for i in a.get("kh") or [] if i not in UNNAMED],
               "abroad": sorted({o["country"] for o in a.get("abroad") or []})}
        authors.append({k: v for k, v in row.items() if v})
    out = {"id": w["key"], "title": w["title"], "title_original": w.get("title_original"), "year": w["year"], "date": w["date"], "kind": w["kind"],
           "venue": w.get("venue"), "areas": w["areas"], "tasks": w["tasks"], "khmer": w["khmer"], "basis": w["basis"], "authors": authors,
           "url": w["url"], "doi": w.get("doi"), "arxiv": w.get("arxiv"), "pdf": w.get("pdf"), "cited": w.get("cited"), "level": w.get("level"),
           "status": w.get("status"), "school": w.get("school"), "sources": w["sources"], "seen": w["seen"]}
    return {k: v for k, v in out.items() if v}


def _institution_counts(works: list[dict], people: list[dict]) -> dict:
    counts: dict = defaultdict(lambda: {"works": 0, "khmer_works": 0, "people": 0, "alumni": 0})
    for w in works:
        for i in {i for a in w["authors"] for i in a.get("kh") or []}:
            counts[i]["works"] += 1
            counts[i]["khmer_works"] += bool(w.get("khmer"))
    for p in people:
        for i in p["kh"]:
            if i in counts:
                counts[i]["alumni" if p["group"] == "abroad" else "people"] += 1
    return counts
