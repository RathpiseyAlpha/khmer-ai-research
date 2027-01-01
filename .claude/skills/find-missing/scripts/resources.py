"""Ask GitHub or Hugging Face again and show what would change on the Resources page.

python .claude/skills/find-missing/scripts/resources.py github               what comes in, falls out or changes its task
python .claude/skills/find-missing/scripts/resources.py github --left-out    what the search finds and our rules leave out
python .claude/skills/find-missing/scripts/resources.py github --store       keep the result; then run python -m pipeline build

Answers are cached for 20 hours, so a changed rule is tried without asking again; --fresh asks again.
"""
import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[4]))
from pipeline import fetch, http            # noqa: E402
from pipeline.sources import resources      # noqa: E402

SOURCES = {"github": resources.fetch_github, "huggingface": resources.fetch_huggingface}


class Listener:
    """Passes every question on and remembers all rows that came back."""
    def __init__(self, client):
        self.client, self.rows = client, {}

    def json(self, *args, **kw):
        answer = self.client.json(*args, **kw)
        for row in answer["items"] if isinstance(answer, dict) else answer:
            self.rows[row.get("full_name") or row["id"]] = row
        return answer


def line(r: dict) -> str:
    return f"  {r.get('stars') or 0:>5}  {r['id'].split(':', 1)[1]}  {r['tasks']}  {r.get('about', '')[:90]}"


def main() -> None:
    ask = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ask.add_argument("source", choices=SOURCES)
    ask.add_argument("--left-out", action="store_true")
    ask.add_argument("--store", action="store_true")
    ask.add_argument("--accept-drop", action="store_true")
    ask.add_argument("--fresh", action="store_true")
    a = ask.parse_args()
    client = Listener(http.Client(0 if a.fresh else 20))
    found = SOURCES[a.source](client)
    old, new = {r["id"]: r for r in fetch.load(a.source)}, {r["id"]: r for r in found}
    if a.left_out:
        listed = {r["id"].split(":")[-1] for r in found}
        rest = sorted((r for name, r in client.rows.items() if name not in listed), key=lambda r: -(r.get("stargazers_count") or r.get("likes") or 0))
        print(f"{len(client.rows)} found, {len(rest)} left out")
        for r in rest:
            print(f"  {r.get('stargazers_count', r.get('likes')) or 0:>5}  {r.get('full_name') or r['id']}  {(r.get('description') or '')[:110]}")
        return
    print(f"{a.source}: {len(old)} before, {len(new)} now")
    for title, rows in (("CAME IN", [new[k] for k in new if k not in old]), ("FELL OUT", [old[k] for k in old if k not in new])):
        print(f"{title}: {len(rows)}", *map(line, sorted(rows, key=lambda r: -(r.get("stars") or 0))), sep="\n")
    print("TASKS CHANGED", *(f"  {k}: {old[k]['tasks']} -> {new[k]['tasks']}" for k in old if k in new and old[k]["tasks"] != new[k]["tasks"]), sep="\n")
    if a.store:
        path = fetch.DATA / "status.json"
        status = json.loads(path.read_text(encoding="utf-8"))
        fetch._store(a.source, lambda: found, status, a.accept_drop)
        fetch.write_json(path, dict(sorted(status.items())))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")     # names in Khmer, also in a Windows window
    main()
