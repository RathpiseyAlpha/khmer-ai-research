"""Turn author mentions into people, with the evidence for each claim.

Nationality is never guessed from a name. Someone is 'linked to Cambodia' only
when a record says so: their ORCID education or employment, a paper they signed
from a Cambodian institution, a joint thesis, or a checked curated entry.
"""
from __future__ import annotations

from collections import Counter, defaultdict
from datetime import date

from .affiliations import UNNAMED, vouches
from .merge import Groups
from .text import fold, name_key, norm_doi, slug, tidy_name, title_key

THIS_YEAR = date.today().year


def _aliases(entries: list[dict]) -> dict[str, str]:
    return {name_key(n): name_key(e["name"]) for e in entries for n in e.get("also") or []}


def _nodes(works: list[dict], alias: dict[str, str], start: int = 0) -> list[dict]:
    nodes = []
    for w, work in enumerate(works[start:], start):
        keys = [alias.get(name_key(a["name"]), name_key(a["name"])) for a in work["authors"]]
        for a, key in zip(work["authors"], keys):
            orgs = set(a.get("kh") or []) | {o["name"] for o in a.get("abroad") or []}
            nodes.append({"work": w, "author": a, "key": key, "orgs": orgs - UNNAMED, "with": set(keys) - {key}, "orcid": a.get("orcid", "")})
    return nodes


def group_mentions(works: list[dict], profiles: dict[str, dict], curated: list[dict]) -> list[dict]:
    """Group the author mentions of all works into people."""
    alias = _aliases(curated)
    orcid_by_name = defaultdict(set)
    for number, profile in profiles.items():
        orcid_by_name[name_key(profile["name"])].add(number)

    nodes = _nodes(works, alias)
    groups = Groups(len(nodes))
    first: dict[str, int] = {}
    for i, node in enumerate(nodes):
        # OpenAlex sometimes files two people under one id, so names must agree too.
        tags = [f"orcid:{node['orcid']}"] if node["orcid"] else []
        if node["author"].get("openalex"):
            tags.append(f"openalex:{node['author']['openalex']}:{node['key']}")
        for tag in tags:
            if tag in first:
                groups.join(first[tag], i)
            else:
                first[tag] = i

    # Papers that curated/people.yml ties to one person. A paper by somebody else of that name stays apart.
    for entry in curated:
        listed, key = {norm_doi(d) for d in entry.get("papers") or []}, name_key(entry["name"])
        mine = [i for i, n in enumerate(nodes) if n["key"] == key and listed and works[n["work"]].get("doi") in listed]
        if len({works[nodes[i]["work"]]["doi"] for i in mine}) < len(listed):
            raise SystemExit(f"curated/people.yml: not every paper listed for '{entry['name']}' is in the index under that name.")
        for i in mine[1:]:
            groups.join(mine[0], i)

    # Same name, and something else in common.
    changed = True
    while changed:
        changed = False
        by_key = defaultdict(list)
        facts = {}
        for members in groups.lists():
            root = members[0]
            facts[root] = {"orcid": {nodes[m]["orcid"] for m in members} - {""}, "orgs": set().union(*(nodes[m]["orgs"] for m in members)),
                           "with": set().union(*(nodes[m]["with"] for m in members))}
            for key in {nodes[m]["key"] for m in members}:
                by_key[key].append(root)
        for key, roots in by_key.items():
            for x, a in enumerate(roots):
                for b in roots[x + 1:]:
                    if groups.find(a) == groups.find(b):
                        continue
                    one, two = facts[a], facts[b]
                    if one["orcid"] and two["orcid"] and not one["orcid"] & two["orcid"]:
                        continue
                    bare = (not one["orgs"] or not two["orgs"]) and len(roots) == 2 and len(key.split()) > 1
                    if one["with"] & two["with"] or one["orgs"] & two["orgs"] or bare:
                        groups.join(a, b)
                        changed = True

    people = []
    for members in groups.lists():
        mentions = [nodes[m] for m in members]
        numbers = Counter(n["orcid"] for n in mentions if n["orcid"])
        orcid = numbers.most_common(1)[0][0] if numbers else ""
        if not orcid:
            matches = orcid_by_name.get(mentions[0]["key"], set())
            if len(matches) == 1:                  # one ORCID profile has this exact name
                orcid = next(iter(matches))
        people.append({"mentions": mentions, "key": Counter(n["key"] for n in mentions).most_common(1)[0][0], "orcid": orcid})
    return _join_same_orcid(people)


def _join_same_orcid(people: list[dict]) -> list[dict]:
    merged: dict[str, dict] = {}
    out = []
    for person in people:
        if person["orcid"] and person["orcid"] in merged:
            merged[person["orcid"]]["mentions"] += person["mentions"]
            continue
        if person["orcid"]:
            merged[person["orcid"]] = person
        out.append(person)
    return out


def proven(person: dict, known: set[int], works: list[dict], more: list[dict], profile: dict, note: dict) -> set[int]:
    """Other works that are this person's beyond doubt: their earlier papers, or those written abroad.

    An author number of OpenAlex, or an ORCID it filled in, is not enough: one
    number sometimes covers two people of one name. The person's own ORCID record
    must list the work, or an institution or a co-author must lead back, step by
    step, to that record or to a work we know. curated/people.yml can also settle it.
    """
    mentions = person["mentions"] + more
    own, sure = set((profile.get("own") or "").split()), set(note.get("openalex") or [])

    def listed(n: dict) -> bool:
        w = works[n["work"]]
        return n["work"] in known or w.get("doi") in own or title_key(w["title"])[:120] in own or n["author"].get("openalex") in sure
    places = {fold(r["org"]) for r in (profile.get("education") or []) + (profile.get("employment") or [])}
    people: set[str] = set()
    mine, rest = [n for n in mentions if listed(n)], [n for n in mentions if not listed(n)]
    fresh = mine
    while True:
        people |= set().union(*(n["with"] for n in fresh))
        places |= {fold(o) for n in fresh for o in n["orgs"]}
        fresh = [n for n in rest if n["with"] & people or {fold(o) for o in n["orgs"]} & places]
        if not fresh:
            return {n["work"] for n in mine} - known
        mine, rest = mine + fresh, [n for n in rest if n not in fresh]


def visited(signed: list[str], elsewhere: list[str]) -> bool:
    """One paper signed from Cambodia, then many from elsewhere, later ones too: a visit. Dates of the papers."""
    return len(signed) == 1 and len(elsewhere) >= 5 and max(elsewhere) > signed[0]


def others_of(people: list[dict], works: list[dict], start: int, curated: list[dict]) -> list[list[dict]]:
    """For each person, the mentions in works[start:] that carry their OpenAlex number and name.

    These works came from the author number alone, so they are looked at only
    after everything else about a person is settled, and can change none of it.
    """
    index = defaultdict(list)
    for n in _nodes(works, _aliases(curated), start):
        if n["author"].get("openalex"):
            index[n["author"]["openalex"], n["key"]].append(n)
    return [[n for tag in {(m["author"].get("openalex"), m["key"]) for m in person["mentions"]} for n in index.get(tag, [])] for person in people]


def _foreign_thesis(work: dict) -> bool:
    return work["kind"] == "thesis" and bool(work.get("level")) and (work.get("school") or {}).get("country") not in (None, "", "KH")


def _from_cambodia(profile: dict, mentions: list[dict], works: list[dict], note: dict) -> bool:
    """Did this person study in Cambodia, or start a research career there?

    A visiting title or one shared address does not count, and nor does a remote
    doctorate on its own. The person's name is never looked at.
    """
    if note.get("links"):
        return True
    school = profile["education"]
    here = [r for r in school if r.get("kh")]
    earlier = min((r["start"] for r in school if not r.get("kh") and r.get("start")), default=9999)
    if any(r.get("degree") != "phd" and (r.get("start") or 0) <= earlier for r in here):
        return True
    if here and any(r.get("kh") for r in profile["employment"]):
        return True
    signed = [n for n in mentions if n["author"].get("kh")]
    if any(_foreign_thesis(works[n["work"]]) for n in mentions) and (signed or any(r.get("kh") for r in profile["employment"])):
        return True
    return not school and sum(works[n["work"]]["khmer"] for n in signed) >= 2


def _open(row: dict) -> bool:
    return not row.get("end") or row["end"] >= THIS_YEAR


def describe(person: dict, works: list[dict], profiles: dict[str, dict], curated: dict[str, dict]) -> dict:
    """Work out affiliation, degrees and the Cambodian link of one person."""
    profile = profiles.get(person["orcid"]) or {"education": [], "employment": []}
    note = curated.get(person["key"]) or {}
    mentions = sorted(person["mentions"], key=lambda n: works[n["work"]].get("date") or "")
    names = Counter(tidy_name(n["author"]["name"]) for n in mentions)
    out = {"name": note.get("name") or tidy_name(profile.get("name") or "") or names.most_common(1)[0][0], "orcid": person["orcid"]}

    # A Cambodian address counts when the person signs from there alone. Beside a
    # foreign one it may only be a visiting title, so it counts when the person also
    # has a thesis on record (joint PhDs look like this) or works on Khmer.
    # Where the address is weak evidence, work on Khmer is the second sign.
    signed = [n for n in mentions if n["author"].get("kh") and (vouches(n["author"]["kh"]) or works[n["work"]]["khmer"])]
    alone = [n for n in signed if not n["author"].get("abroad")]
    foreign_only = [n for n in mentions if n["author"].get("abroad") and not n["author"].get("kh")]
    if not alone and any(works[n["work"]]["kind"] == "thesis" or works[n["work"]]["khmer"] for n in mentions):
        alone = signed
    # A visit is not a link, unless the paper is about Khmer.
    dated = lambda rows: [works[n["work"]].get("date") or "" for n in rows]
    visit = visited(dated(alone), dated(foreign_only)) and not works[alone[0]["work"]]["khmer"]
    paper_link = bool(alone) and not visit

    evidence = []
    for kind in ("education", "employment"):
        for row in profile[kind]:
            if row.get("kh") and (vouches([row["kh"]]) or row.get("degree") == "bachelor"):
                evidence.append({"type": kind, "org": row["org"], "start": row.get("start"), "end": row.get("end"),
                                 "url": f"https://orcid.org/{person['orcid']}"})
    if paper_link:
        by_org = defaultdict(list)
        for n in alone:
            for org in n["author"]["kh"]:
                by_org[org].append(n)
        for org, found in by_org.items():
            work = works[found[0]["work"]]
            evidence.append({"type": "paper", "kh": org, "start": work.get("year"), "url": work["url"]})
    evidence += [{**row, "by": "hand"} for row in note.get("links") or []]
    out["evidence"] = [{k: v for k, v in e.items() if v} for e in evidence]
    out["linked"] = bool(evidence)

    degrees = [{"degree": r["degree"], "org": r["org"], "country": r.get("country", ""), "start": r.get("start"), "end": r.get("end"),
                "unit": r.get("unit", ""), "status": "ongoing" if _open(r) and (r.get("start") or 0) >= THIS_YEAR - 7 else "completed"}
               for r in profile["education"] if r.get("degree")]
    for n in mentions:
        work = works[n["work"]]
        if work["kind"] != "thesis" or not work.get("level"):
            continue
        same = [d for d in degrees if d["degree"] == work["level"]]
        if same:
            if len(same) == 1:
                same[0]["thesis"] = work["key"]
                if work.get("status") == "completed":
                    same[0]["status"] = "completed"
        else:
            school = work.get("school") or {}
            degrees.append({"degree": work["level"], "org": school.get("name", ""), "country": school.get("country", ""),
                            "end" if work.get("status") == "completed" else "start": work.get("year"),
                            "status": work.get("status") or "completed", "thesis": work["key"]})
    for extra in note.get("degrees") or []:
        if not any(d["degree"] == extra["degree"] and d["org"] == extra["org"] for d in degrees):
            degrees.append(extra)
    rank = {"phd": 0, "master": 1, "bachelor": 2}
    degrees.sort(key=lambda d: (rank.get(d["degree"], 3), -(d.get("end") or 9999)))
    out["degrees"] = [{k: v for k, v in d.items() if v} for d in degrees]

    out["from_cambodia"] = _from_cambodia(profile, mentions, works, note)
    out["now"], out["group"] = _where(profile, mentions, works, degrees, out["linked"], note)
    if out["group"] == "abroad" and not out["from_cambodia"]:
        out["group"], out["linked"] = "international", False
    out["kh"] = list(dict.fromkeys([r["kh"] for r in profile["education"] + profile["employment"] if r.get("kh") and r["kh"] not in UNNAMED]
                                   + [o for n in alone for o in n["author"]["kh"] if o not in UNNAMED] + [r["kh"] for r in note.get("links") or []]))
    out["pages"] = note.get("pages") or []
    return out


def _where(profile, mentions, works, degrees, linked, note) -> tuple[dict, str]:
    """Current place, and one of: cambodia, abroad, international."""
    now: dict = {}
    study = next((d for d in degrees if d["status"] == "ongoing" and d["degree"] in ("phd", "master") and d.get("country") not in ("KH", "", None)), None)
    jobs = sorted((r for r in profile["employment"] if _open(r)), key=lambda r: -(r.get("start") or 0))
    if note.get("now"):
        now = dict(note["now"])
    elif study:
        now = {"org": study["org"], "country": study["country"], "role": "PhD student" if study["degree"] == "phd" else "Master's student",
               "since": study.get("start"), "basis": "orcid" if profile["education"] else "thesis"}
    elif jobs:
        job = next((j for j in jobs if j.get("kh")), jobs[0]) if any(j.get("kh") and (j.get("start") or 0) >= (jobs[0].get("start") or 0) for j in jobs) else jobs[0]
        now = {"org": job["org"], "country": job.get("country", ""), "role": job.get("role", ""), "kh": job.get("kh"), "since": job.get("start"), "basis": "orcid"}
    else:
        for n in reversed(mentions):
            a = n["author"]
            year = works[n["work"]].get("year")
            if a.get("kh"):
                now = {"kh": "other-kh" if a["kh"][0] in UNNAMED else a["kh"][0], "country": "KH", "since": year, "basis": "paper"}
                break
            if a.get("abroad"):
                now = {"org": a["abroad"][0]["name"], "country": a["abroad"][0]["country"], "since": year, "basis": "paper"}
                break
    now = {k: v for k, v in now.items() if v}
    if not linked:
        return now, "international"
    return now, "abroad" if now.get("country") and now["country"] != "KH" else "cambodia"


def assign_slugs(people: list[dict], history: dict[str, str]) -> None:
    """Keep each person's web address stable between runs."""
    taken, same_name = set(), Counter()
    for person in people:
        tags = [f"orcid:{person['orcid']}"] if person["orcid"] else []
        key = name_key(person["name"])
        same_name[key] += 1                      # the second person of one name has a tag of their own
        tags.append(f"name:{key}" + (f"#{same_name[key]}" if same_name[key] > 1 else ""))
        name = next((history[t] for t in tags if t in history and history[t] not in taken and history[t] != "item"), "")
        if not name:
            base = slug(person["name"])
            name, n = base, 2
            used = set(history.values())
            while name in taken or name in used:
                name, n = f"{base}-{n}", n + 1
        taken.add(name)
        person["id"] = name
        for tag in tags:
            history[tag] = name
