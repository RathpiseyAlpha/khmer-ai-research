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
    """What somebody added or left out by hand."""
    return yaml.safe_load((CURATED / "resources.yml").read_text(encoding="utf-8")) or []


def fetch_huggingface(client) -> list[dict]:
    items = {}
    searches = [("khmer", None)] + [(n["search"], n["owner"]) for n in _named() if "search" in n]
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


# Repositories have short names in small letters, so they need more words than the titles of papers.
REPO_TASKS = {task: re.compile(words, re.I) for task, words in {
    "Text recognition (OCR)": r"\bocr\b",
    "Speech recognition": r"\b(asr|stt)\b|acoustic model|forced align",
    "Speech synthesis": r"\btts\b|word to speech",
    "Machine translation": r"\bnmt\b|\btranslator\b|(to|for) \w+ \([\w ]+\) translation",
    "Word segmentation": r"segmenter\b|\bsplit khmer\b|\bzwsp\b",
    "Tagging, parsing and entities": r"\bner\b|\bpos tag|\bname entity",
    "Spelling and normalisation": r"(?<!digital )normali[sz]|\bg2p\b|romani[sz]e|pronou?nc|punctuat|\b(word|auto) suggest|syllable reorder"
                                  r"|roman to khmer|unicode convert|conver(t|sion)\b.*\blimon",
    "Classification and sentiment": r"classif\w+ of khmer (sms|text|message|news)",
    "Language models": r"\bllm\b|\balpaca\b",
    "Sign language": r"finger ?spelling"}.items()}
REPO_NLP = re.compile(r"\bnlp\b|natural language processing", re.I)
# Language work in a paper, but a font, a keyboard, a menu in two languages or a shop's till in a repository.
REPO_NOISE = re.compile(r"\bunicode\b|\bencoding\b|\bbilingual\b|\bPOS\b", re.I)


def _repo_text(repo: dict) -> str:
    topics = repo.get("topics") or []
    named = " ".join(topics) if len(topics) <= 8 else ""     # long lists name every language a tool supports
    name = re.sub(r"(?<=[a-z0-9])(?=[A-Z])", " ", repo["name"])
    return re.sub(r"[-_/]", " ", f"{name} {named} {repo.get('description') or ''}")


def _repo_tasks(repo: dict) -> list[str]:
    text = _repo_text(repo)
    plain = REPO_NOISE.sub(" ", text)
    return [t for t, rx in TASKS.items() if rx.search(plain) or t in REPO_TASKS and REPO_TASKS[t].search(text)][:3]


def _about_khmer(repo: dict) -> bool:
    """In the name, a topic or the opening words, or further on as the language itself; not in a list of languages."""
    topics = repo.get("topics") or []
    about = repo.get("description") or ""
    text = f"{repo['name']} {' '.join(topics) if len(topics) <= 8 else ''} {about[:70]}"
    return bool(re.search(r"khmer|khPOS|\bkhm\b", text, re.I) or re.search(r"\bto khmer\b|\bkhmer (word|text|speech|script|language|palm leaf)", about, re.I))


def fetch_github(client) -> list[dict]:
    """Every project with "khmer" in its name, description or topics and at least 3 stars, and those added by hand."""
    token = os.environ.get("GITHUB_TOKEN")
    headers = {"Accept": "application/vnd.github+json", **({"Authorization": f"Bearer {token}"} if token else {})}
    wanted = {n["repo"]: n for n in _named() if "repo" in n}
    skipped = {n["skip"] for n in _named() if "skip" in n}
    repos = {}
    # A hand-added project that is gone is left out by GitHub, and the others are still found.
    for query in ["khmer stars:>=3"] + ([" ".join(f"repo:{name}" for name in wanted)] if wanted else []):
        for page in range(1, 11):                            # GitHub shows 1,000 results at most
            answer = client.json("https://api.github.com/search/repositories", {"q": query, "per_page": 100, "sort": "stars", "page": page}, headers=headers)
            repos |= {r["full_name"]: r for r in answer["items"]}
            if 100 * page >= answer["total_count"]:
                break
    items = []
    for name, repo in repos.items():
        mine = wanted.get(name)
        tasks = (mine or {}).get("tasks") or _repo_tasks(repo)
        language = tasks or REPO_NLP.search(f"{_repo_text(repo)} {' '.join(repo.get('topics') or [])}".replace("-", " "))
        if name in skipped or not mine and (repo["fork"] or not language or not _about_khmer(repo)):
            continue
        items.append({"id": f"gh:{name}", "kind": "code", "name": repo["name"], "owner": repo["owner"]["login"], "host": "GitHub",
                      "url": repo["html_url"], "about": (repo.get("description") or (mine or {}).get("about") or "")[:160], "tasks": tasks,
                      "stars": repo["stargazers_count"],
                      "licence": ((repo.get("license") or {}).get("spdx_id") or "").replace("NOASSERTION", ""), "updated": repo["pushed_at"][:10]})
    return items
