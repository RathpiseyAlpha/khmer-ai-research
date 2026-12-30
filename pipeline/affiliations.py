"""Match raw affiliation text to Cambodian institutions.

Each raw string is judged on its own. Joining an author's strings would let one
Cambodian address vouch for a different institution. Names that exist in other
countries too ("International University") need Cambodia in the same string.
"""
from __future__ import annotations

import re
from functools import lru_cache
from pathlib import Path

import yaml

from .text import fold

CURATED = Path(__file__).resolve().parent.parent / "curated"
_PLACE = re.compile(r"\bcambod(ia|ge|ian)\b|\bphnom[- ]?penh\b|\bbattambang\b|\bsiem ?reap\b|\bkampuchea\b|\bkampong\b|\bsihanoukville\b|\bkratie\b|\bsvay rieng\b")
_KH = re.compile(r"\bKH\b")          # case-sensitive: 'Sheikh' must not match


@lru_cache(maxsize=1)
def institutions() -> list[dict]:
    items = yaml.safe_load((CURATED / "institutions.yml").read_text(encoding="utf-8"))
    for item in items:
        patterns = [fold(p) for p in item["match"]]
        item["_rx"] = re.compile("|".join(sorted(patterns, key=len, reverse=True)))
        item["_here"] = re.compile("|".join(item["here"])) if item.get("here") else None
        item["_len"] = max(map(len, patterns))
    # Longest first, so 'Phnom Penh International University' wins over 'International University'.
    return sorted(items, key=lambda i: (bool(i.get("generic")), -i["_len"]))


# A Cambodian address that names no institution we list, and one that names none at all.
UNNAMED = {"other-kh", "no-institution"}


def strongest(ids: list[str]) -> list[str]:
    """Known institutions if there are any, else an unlisted one, else a bare place."""
    return [i for i in ids if i not in UNNAMED] or [i for i in ("other-kh", "no-institution") if i in ids][:1]


@lru_cache(maxsize=1)
def _weak() -> dict[str, re.Pattern]:
    rules = yaml.safe_load((CURATED / "addresses.yml").read_text(encoding="utf-8"))
    return {kind: re.compile("|".join(f"(?:{r['match']})" for r in rows)) for kind, rows in rules.items()}


def places(raw: str, country: str = "") -> list[str]:
    """What one address is worth: institution ids, or one of UNNAMED, or nothing."""
    text, weak = fold(raw), _weak()
    if weak["not_found"].search(text):
        return []
    return match(raw, country) or ([] if not in_cambodia(raw) else ["no-institution" if weak["no_institution"].search(text) else "other-kh"])


def vouches(ids: list[str]) -> bool:
    """Do these addresses show, by themselves, that the author is in Cambodia?

    Not when the only one is a university marked `second_sign`.
    """
    weak = {i["id"] for i in institutions() if i.get("second_sign")}
    return any(i not in weak for i in ids)


def in_cambodia(raw: str) -> bool:
    return bool(_PLACE.search(fold(raw)) or _KH.search(raw or ""))


def match(raw: str, country: str = "") -> list[str]:
    """Institution ids named in one affiliation string."""
    return list(_match(raw or "", country))


@lru_cache(maxsize=None)                           # the same address appears on many papers
def _match(raw: str, country: str) -> tuple[str, ...]:
    text = fold(raw)
    here = country == "KH" or in_cambodia(raw)
    if country and country != "KH" and not here:
        return ()
    found = []
    for item in institutions():
        if item.get("generic") and not here:
            continue
        if item["_rx"].search(text):
            found.append(item["id"])
            text = item["_rx"].sub(" ", text)      # consume the text it explained
        elif here and item["_here"] and item["_here"].search(text):
            found.append(item["id"])
    return tuple(found)
