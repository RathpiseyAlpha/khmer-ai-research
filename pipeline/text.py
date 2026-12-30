"""Small text helpers shared by every step."""
from __future__ import annotations

import hashlib
import html
import re
import unicodedata

_TAG = re.compile(r"<[^>]+>")


def clean(value: str | None) -> str:
    """Plain, single-spaced text without markup."""
    if not value:
        return ""
    text = html.unescape(html.unescape(value))
    text = _TAG.sub("", text).replace("\u200b", "")
    return re.sub(r"\s+", " ", text).strip()


def fold(value: str) -> str:
    """Lower case, without accents."""
    text = unicodedata.normalize("NFKD", value or "")
    return "".join(c for c in text if not unicodedata.combining(c)).lower()


def title_key(title: str) -> str:
    return re.sub(r"[^\w]+", "", fold(clean(title)))


def name_tokens(name: str) -> list[str]:
    return [t for t in re.split(r"[^\w]+", fold(name)) if t]


def name_key(name: str) -> str:
    """Khmer names flip between 'Family Given' and 'Given Family', so sort them."""
    return " ".join(sorted(name_tokens(name)))


def tidy_name(name: str) -> str:
    """'VALY, Dona' and 'dona valy' both become 'Dona Valy'."""
    # 'Eng' and 'Ir' are left alone: Eng is a Khmer family name.
    name = re.sub(r"^((assoc|asst|prof|dr|mr|mrs|ms)\b\.?\s*)+", "", clean(name), flags=re.I)
    if name.count(",") == 1:
        family, given = (p.strip() for p in name.split(","))
        name = f"{given} {family}" if given else family
    words = []
    for word in name.split():
        if len(word) > 2 and (word.isupper() or word.islower()):
            word = "-".join(p[:1].upper() + p[1:].lower() for p in word.split("-"))
        words.append(word)
    return " ".join(words)


def slug(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", fold(value)).strip("-")[:80] or "item-" + hashlib.sha1(value.encode()).hexdigest()[:6]


def abstract_from_index(index: dict | None) -> str:
    """OpenAlex stores abstracts as {word: [positions]}."""
    if not index:
        return ""
    places = [(pos, word) for word, spots in index.items() for pos in spots]
    return clean(" ".join(word for _, word in sorted(places)))


def norm_doi(value: str | None) -> str:
    if not value:
        return ""
    doi = re.sub(r"^https?://(dx\.)?doi\.org/", "", value.strip(), flags=re.I).lower()
    return doi if doi.startswith("10.") else ""


def arxiv_id(*values: str | None) -> str:
    for value in values:
        hit = re.search(r"(?:arxiv[.:/]|arxiv\.org/(?:abs|pdf)/)(\d{4}\.\d{4,5})", value or "", re.I)
        if hit:
            return hit.group(1)
    return ""
