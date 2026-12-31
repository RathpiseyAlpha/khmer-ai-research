"""Open datasets, models and code for Khmer: Hugging Face and GitHub."""
from __future__ import annotations

import os
import re

import yaml

from ..affiliations import CURATED
from ..classify import TASKS

HF = "https://huggingface.co/api/"
# Automatic format conversions of someone else's model.
MIRROR = re.compile(r"gguf|mradermacher|-(ct2|onnx|awq|gptq|mlx|int8|4bit|8bit)\b", re.I)
HF_TASKS = {"automatic-speech-recognition": "Speech recognition", "text-to-speech": "Speech synthesis", "translation": "Machine translation",
            "image-to-text": "Text recognition (OCR)", "token-classification": "Tagging, parsing and entities",
            "text-classification": "Classification and sentiment", "text-generation": "Language models", "fill-mask": "Language models",
            "question-answering": "Search and question answering", "summarization": "Summarisation", "sentence-similarity": "Search and question answering"}


def _tasks(text: str, tags: list[str]) -> list[str]:
    text = re.sub(r"[-_/]", " ", text)
    found = [t for t, rx in TASKS.items() if rx.search(text)]
    found += [HF_TASKS[t] for t in tags if t in HF_TASKS and HF_TASKS[t] not in found]
    return found[:3]


def _named() -> list[dict]:
    """Models and datasets that somebody added by hand."""
    return yaml.safe_load((CURATED / "resources.yml").read_text(encoding="utf-8")) or []


def fetch_huggingface(client) -> list[dict]:
    items = {}
    searches = [("khmer", None)] + [(n["search"], n["owner"]) for n in _named()]
    for word, owner in searches:
        for kind, path in (("model", "models"), ("dataset", "datasets")):
            for row in client.json(HF + path, {"search": word, "sort": "downloads", "direction": -1, "limit": 300, "full": "true"}):
                name, downloads, likes = row["id"], row.get("downloads") or 0, row.get("likes") or 0
                # An entry by hand is about one owner, and stands in for the limit on downloads and likes.
                wanted = name.split("/")[0] == owner if owner else downloads >= 100 or likes >= 3
                if MIRROR.search(name) or row.get("private") or not wanted:
                    continue
                tags = [t.split(":", 1)[-1] for t in row.get("tags") or [] if t.startswith("task_categories:")] + [row.get("pipeline_tag") or ""]
                licence = next((t.split(":", 1)[1] for t in row.get("tags") or [] if t.startswith("license:")), "")
                item = {"id": f"hf:{kind}:{name}", "kind": kind, "name": name.split("/")[-1], "owner": name.split("/")[0], "host": "Hugging Face",
                        "url": f"https://huggingface.co/{'datasets/' if kind == 'dataset' else ''}{name}", "tasks": _tasks(name, tags),
                        "downloads": downloads, "stars": likes, "licence": licence, "updated": (row.get("lastModified") or "")[:10]}
                items[item["id"]] = item
    return list(items.values())


def _about_khmer(repo: dict) -> bool:
    """In the name, a topic or the opening words, not at the end of a language list."""
    topics = repo.get("topics") or []
    named = " ".join(topics) if len(topics) <= 8 else ""     # long lists name every language a tool supports
    text = f"{repo['name']} {named} {(repo.get('description') or '')[:70]}"
    return bool(re.search(r"khmer|khPOS|\bkhm\b", text, re.I))


def fetch_github(client) -> list[dict]:
    items = []
    token = os.environ.get("GITHUB_TOKEN")
    headers = {"Accept": "application/vnd.github+json", **({"Authorization": f"Bearer {token}"} if token else {})}
    seen = set()
    for query in ("khmer nlp", "khmer ocr", "khmer speech", "khmer language"):
        for repo in client.json("https://api.github.com/search/repositories", {"q": query, "per_page": 100, "sort": "stars"}, headers=headers)["items"]:
            about = f"{repo['name']} {repo.get('description') or ''} {' '.join(repo.get('topics') or [])}"
            tasks = _tasks(about, [])
            if repo["full_name"] in seen or repo["fork"] or repo["stargazers_count"] < 3 or not tasks or not _about_khmer(repo):
                continue
            seen.add(repo["full_name"])
            items.append({"id": f"gh:{repo['full_name']}", "kind": "code", "name": repo["name"], "owner": repo["owner"]["login"], "host": "GitHub",
                          "url": repo["html_url"], "about": (repo.get("description") or "")[:160], "tasks": tasks, "stars": repo["stargazers_count"],
                          "licence": ((repo.get("license") or {}).get("spdx_id") or "").replace("NOASSERTION", ""), "updated": repo["pushed_at"][:10]})
    return items
