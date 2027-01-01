"""What a build changed for people: python .claude/skills/correct-record/scripts/people_diff.py [--abroad] [commit]

Compares with the last commit, or with the one you name. One correction can move somebody else, and so can a new year. --abroad also prints the whole list of people abroad.
"""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
PLAIN = ("name", "group", "kh", "khmer_works", "years", "orcid")


def committed(commit: str) -> list[dict]:
    return json.loads(subprocess.run(["git", "show", f"{commit}:data/people.json"], cwd=ROOT, capture_output=True, check=True).stdout)


def now(p: dict) -> str:
    return json.dumps(p.get("now"), ensure_ascii=False)


def degrees(p: dict) -> list[str]:
    return sorted(" ".join(str(d.get(k)) for k in ("degree", "org", "country", "status", "end") if d.get(k)) for d in p.get("degrees") or [])


def main() -> None:
    old = {p["id"]: p for p in committed(next((a for a in sys.argv[1:] if not a.startswith("-")), "HEAD"))}
    rows = json.loads((ROOT / "data/people.json").read_text(encoding="utf-8"))
    new = {p["id"]: p for p in rows}
    print(f"{len(old)} people before, {len(new)} now")
    print("CAME IN", *(f"  {new[k]['name']} ({k}) {json.dumps(new[k]['evidence'], ensure_ascii=False)[:200]}" for k in new if k not in old), sep="\n")
    print("FELL OUT", *(f"  {old[k]['name']} ({k})" for k in old if k not in new), sep="\n")
    print("CHANGED")
    for k in new:
        if k not in old:
            continue
        a, b, notes = old[k], new[k], []
        notes += [f"{f}: {a.get(f)} -> {b.get(f)}" for f in PLAIN if a.get(f) != b.get(f)]
        if now(a) != now(b):
            notes.append(f"now: {now(a)} -> {now(b)}")
        if degrees(a) != degrees(b):
            notes.append(f"degrees: {degrees(a)} -> {degrees(b)}")
        if set(a["works"]) != set(b["works"]):
            notes.append(f"works: {len(set(b['works']) - set(a['works']))} more, {len(set(a['works']) - set(b['works']))} fewer")
        if notes:
            print(f"  {b['name']} ({k})", *notes, sep="\n      ")
    # Two people with one name are told apart by the order of their papers, so their addresses can swap.
    for k in new:
        if k in old and old[k].get("orcid") and new[k].get("orcid") and old[k]["orcid"] != new[k]["orcid"]:
            print(f"  LOOK: {k} now belongs to another person ({old[k]['orcid']} -> {new[k]['orcid']})")
    if "--abroad" in sys.argv:
        print("ABROAD", *(f"  {p['name']}: {now(p)} {degrees(p)}" for p in rows if p["group"] == "abroad"), sep="\n")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")     # names in Khmer, also in a Windows window
    main()
