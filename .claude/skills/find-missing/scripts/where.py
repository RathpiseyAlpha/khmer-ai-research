"""Which of our lists holds this? Usage: python .claude/skills/find-missing/scripts/where.py "akara" "Socret Lee"

Looks through the data, the hand-made files and both articles, without minding capitals, accents, spaces or hyphens.
When a word is nowhere, it shows names that look alike, because people often spell a name from memory.
"""
import difflib
import json
import re
import sys
import unicodedata
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[4]
SITE = "https://rathpiseyalpha.github.io/khmer-ai-research/"
BLOG = ROOT / "site/src/blog"


def fold(text) -> str:
    text = "".join(c for c in unicodedata.normalize("NFD", str(text or "")) if not unicodedata.combining(c) or "\u1780" <= c <= "\u17ff")
    return re.sub(r"[\s\-_.·]+", "", text).lower()


def read(path: str):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def entries():
    """(list, name, the words to search, details)"""
    for r in read("data/resources.json"):
        yield "Resources", r["name"], [r["name"], r["owner"], r.get("about")], f"{r['kind']} by {r['owner']}, {r.get('stars') or 0} stars, {', '.join(r['tasks']) or 'no task'}, {r['url']}"
    for p in read("data/people.json"):
        yield "People", p["name"], [p["name"], *(p.get("also") or [])], f"{SITE}people/{p['id']}/"
    for name, title in (("works", "Papers and theses"), ("elsewhere", "Other AI papers on a person's page")):
        for w in read(f"data/{name}.json"):
            yield title, w["title"], [w["title"], *(a["name"] for a in w["authors"])], f"{w['kind']}, {w['year']}, {', '.join(a['name'] for a in w['authors'][:4])}, {w['url']}"
    for i in read("data/institutions.json"):
        yield "Institutions", i["name"], [i["name"], i.get("short"), i.get("km")], f"{SITE}institutions/{i['id']}/"
    catalogue = json.loads((BLOG / "khmer-ai-2026/catalogue.json").read_text(encoding="utf-8"))
    for w in catalogue["works"]:
        yield "2026 article, papers", w["title"], [w["title"], *(a if isinstance(a, str) else a.get("name") for a in w["authors"])], f"{w['date']}, id {w['id']}"
    for t in catalogue["things"]:
        yield "2026 article, catalogue", t["name"], [t["name"], t["owner"], t["by"]], f"{t['kind']} by {t['by']}, {t['date']}, {t['url']}"
    for block in (BLOG / "khmer-ai-startups-2026/list.ts").read_text(encoding="utf-8").split("\n  {\n")[1:]:
        name, maker = (re.search(rf"\b{key}: '((?:[^'\\]|\\.)*)'", block) for key in ("name", "maker"))
        ident = re.search(r"\bid: '([^']+)'", block)
        yield "Makers list", name[1], [name[1], maker[1] if maker else "", ident[1], *re.findall(r"https?://[^']+", block)], f"maker {maker[1] if maker else 'unknown'}, e:{ident[1]}"
    for path in sorted((ROOT / "curated").glob("*.yml")):
        for item in yaml.safe_load(path.read_text(encoding="utf-8")) or []:
            text = json.dumps(item, ensure_ascii=False, default=str)
            yield f"curated/{path.name}", text[:90], [text], ""


def main(words: list[str]) -> None:
    rows = [(where, name, [fold(x) for x in texts if x], more) for where, name, texts, more in entries()]
    for word in words:
        hits = [r for r in rows if any(fold(word) in x for x in r[2])]
        print(f"\n{word}: {len(hits)} found")
        for where, name, _, more in hits[:40]:
            print(f"  [{where}] {name[:110]}  {more}")
        if not hits:
            names = {x: (where, name) for where, name, texts, _ in rows for x in texts if len(x) < 40}
            close = difflib.get_close_matches(fold(word), names, 6, 0.55)
            print("  Nothing. Looks alike:", "; ".join(f"{names[c][1]} [{names[c][0]}]" for c in close) or "no name")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")     # names in Khmer, also in a Windows window
    main(sys.argv[1:] or sys.exit(__doc__))
