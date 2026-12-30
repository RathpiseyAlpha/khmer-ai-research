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
