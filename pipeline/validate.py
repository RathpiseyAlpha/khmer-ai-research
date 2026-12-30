"""The publishing gate: wrong data about real people must not go out."""
from __future__ import annotations

import json
import re
from pathlib import Path

import yaml

from .affiliations import CURATED
from .text import name_key, title_key

EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")
MAX_DROP = 0.75


def check(outputs: dict, data: Path) -> list[str]:
    problems = []
    works, people = outputs["works"], outputs["people"]
    rules = yaml.safe_load((CURATED / "checks.yml").read_text(encoding="utf-8"))
    names = {name_key(p["name"]) for p in people}
    titles = " ".join(title_key(w["title"]) for w in works)
    problems += [f"expected person is missing: {n}" for n in rules["people_present"] if name_key(n) not in names]
    problems += [f"person must not be listed: {n}" for n in rules["people_absent"] if name_key(n) in names]
    problems += [f"expected work is missing: {t}" for t in rules["works_present"] if title_key(t) not in titles]
    problems += [f"work must not be listed: {t}" for t in rules["works_absent"] if title_key(t) in titles]

    other_titles = " ".join(title_key(w["title"]) for w in outputs["elsewhere"])
    problems += [f"expected paper is missing on its author's page: {t}" for t in rules["elsewhere_present"] if title_key(t) not in other_titles]

    ids = [w["id"] for w in works]
    if len(ids) != len(set(ids)):
        problems.append("two works share an id")
    if len({p["id"] for p in people}) != len(people):
        problems.append("two people share an id")
    known, other = set(ids), {w["id"] for w in outputs["elsewhere"]}
    if known & other:
        problems.append("a work is both in the index and elsewhere")
    for w in works + outputs["elsewhere"]:
        if not str(w.get("url", "")).startswith("http"):
            problems.append(f"no link: {w['title'][:60]}")
        if not 1960 <= w["year"] <= int(outputs["meta"]["built"][:4]) + 1:
            problems.append(f"odd year {w['year']}: {w['title'][:60]}")
        if "abstract" in w:
            problems.append(f"abstract would be published: {w['title'][:60]}")
    for p in people:
        if p["group"] != "international" and not p["evidence"]:
            problems.append(f"no evidence for the Cambodian link of {p['name']}")
        if not set(p["works"]) <= known:
            problems.append(f"{p['name']} points to a work that is not published")
        if not set(p.get("elsewhere") or []) <= other:
            problems.append(f"{p['name']} points to a paper from elsewhere that is not published")
    text = json.dumps(outputs, ensure_ascii=False)
    problems += [f"e-mail address in the data: {m}" for m in sorted(set(EMAIL.findall(text)))[:5]]

    for name in ("works", "people"):
        path = data / f"{name}.json"
        if path.exists():
            before = len(json.loads(path.read_text(encoding="utf-8")))
            if len(outputs[name]) < MAX_DROP * before:
                problems.append(f"{name} fell from {before} to {len(outputs[name])}")
    return problems
