"""Fetch every source and store one clean snapshot per source.

A source that fails, or suddenly returns far fewer records, keeps its last good
snapshot. The site is then a little out of date instead of wrong.
"""
from __future__ import annotations

import json
import time
import traceback
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

import yaml

from . import http
from .affiliations import CURATED, UNNAMED, vouches
from .sources import arxiv, cinii, hal, openaire, openalex, orcid, resources, theses_fr
from .text import name_key

DATA = Path(__file__).resolve().parent.parent / "data"
SNAPSHOTS = DATA / "sources"
INDEPENDENT = {"openalex": openalex.fetch, "arxiv": arxiv.fetch, "hal": hal.fetch, "theses_fr": theses_fr.fetch,
               "openaire": openaire.fetch, "cinii": cinii.fetch,
               "huggingface": resources.fetch_huggingface, "github": resources.fetch_github}
KEEP_SHARE = 0.6


def write_json(path: Path, value) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    # Write beside the file, then swap, so nobody can read half a file.
    part = path.with_suffix(".part")
    part.write_text(json.dumps(value, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    part.replace(path)


def load(name: str) -> list[dict]:
    path = SNAPSHOTS / f"{name}.json"
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else []


def _store(name: str, run, status: dict, accept_drop: bool = False) -> None:
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    old = load(name)
    began = time.monotonic()
    entry = status.setdefault(name, {})
    entry["checked"] = now
    try:
        records = run()
        if len(records) < KEEP_SHARE * len(old) and not accept_drop:
            raise RuntimeError(f"only {len(records)} records, {len(old)} last time")
    except Exception as exc:                       # noqa: BLE001 - any failure keeps the old snapshot
        entry.update(ok=False, problem=str(exc)[:200])
        print(f"  {name}: KEPT OLD SNAPSHOT ({len(old)}) - {exc}")
        if not isinstance(exc, (http.FetchError, RuntimeError)):
            traceback.print_exc()
        return
    records.sort(key=lambda r: str(r["id"]))
    write_json(SNAPSHOTS / f"{name}.json", records)
    entry.update(ok=True, count=len(records), updated=now)
    entry.pop("problem", None)
    print(f"  {name}: {len(records)} in {time.monotonic() - began:.0f}s")


def run(ttl_hours: float = 20, offline: bool = False, accept_drop: bool = False) -> dict:
    client = http.Client(ttl_hours, offline)
    path = DATA / "status.json"
    status = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    # Different hosts run side by side; each host still gets one queue.
    with ThreadPoolExecutor(len(INDEPENDENT)) as pool:
        list(pool.map(lambda kv: _store(kv[0], lambda: kv[1](client), status, accept_drop), INDEPENDENT.items()))

    known = {a["orcid"] for name in ("openalex", "openaire") for r in load(name) for a in r["authors"]
             if a.get("orcid") and (a.get("kh") or r.get("khmer"))}
    # Someone who asked to be removed is not kept in the snapshot either.
    people = yaml.safe_load((CURATED / "people.yml").read_text(encoding="utf-8")) or []
    hidden = {name_key(p["name"]) for p in people if p.get("hide")}
    _store("orcid", lambda: [p for p in orcid.fetch(client, known) if name_key(p["name"]) not in hidden], status, accept_drop)
    linked = [p["id"] for p in load("orcid") if (p["ai_works"] or p["ai_words"])
              and any(row.get("kh") for row in p["education"] + p["employment"])]
    authors = {a["openalex"].rsplit("/", 1)[-1] for r in load("openalex") for a in r["authors"] if a.get("openalex")
               and vouches([i for i in a.get("kh") or [] if i not in UNNAMED])}
    _store("openalex_people", lambda: openalex.fetch_people(client, linked), status, accept_drop)
    _store("openalex_authors", lambda: openalex.fetch_authors(client, sorted(authors)), status, accept_drop)
    write_json(path, dict(sorted(status.items())))
    print(f"  requests: {client.stats['network']} network, {client.stats['cache']} cached")
    return status
