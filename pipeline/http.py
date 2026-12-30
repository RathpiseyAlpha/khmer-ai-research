"""Polite HTTP client: one queue per host, retries, and a disk cache.

Every response is cached under .cache/raw, so a rerun costs the sources
nothing and a crash never means starting again.
"""
from __future__ import annotations

import hashlib
import json
import threading
import time
from pathlib import Path
from urllib.parse import urlencode, urlsplit

import requests

CACHE = Path(__file__).resolve().parent.parent / ".cache" / "raw"
USER_AGENT = "research-index-crawler/1.0 (non-commercial; respects rate limits)"

# Shortest gap between two requests to the same host, in seconds.
MIN_GAP = {
    "api.openalex.org": 0.25,
    "export.arxiv.org": 3.0,      # arXiv asks for one request every 3 seconds
    "pub.orcid.org": 0.12,
    "api.github.com": 6.5,        # 10 searches a minute without a token
}
DEFAULT_GAP = 0.6
RETRY_STATUS = {429, 500, 502, 503, 504}


class FetchError(RuntimeError):
    pass


class Client:
    def __init__(self, ttl_hours: float = 20, offline: bool = False):
        self.ttl = ttl_hours * 3600
        self.offline = offline
        self._locks: dict[str, threading.Lock] = {}
        self._last: dict[str, float] = {}
        self._guard = threading.Lock()
        self._local = threading.local()
        self.stats = {"network": 0, "cache": 0}

    def _session(self) -> requests.Session:
        if not hasattr(self._local, "session"):
            session = requests.Session()
            session.headers["User-Agent"] = USER_AGENT
            self._local.session = session
        return self._local.session

    def _wait_turn(self, host: str) -> None:
        with self._guard:
            lock = self._locks.setdefault(host, threading.Lock())
        with lock:
            gap = MIN_GAP.get(host, DEFAULT_GAP)
            pause = self._last.get(host, 0) + gap - time.monotonic()
            if pause > 0:
                time.sleep(pause)
            self._last[host] = time.monotonic()

    def get(self, url: str, params: dict | None = None, *, headers: dict | None = None,
            secret: dict | None = None, ttl_hours: float | None = None) -> str:
        """Return the body as text. `secret` parameters are sent but never cached."""
        full = f"{url}?{urlencode(params, doseq=True)}" if params else url
        path = CACHE / f"{hashlib.sha256(full.encode()).hexdigest()[:32]}.txt"
        ttl = self.ttl if ttl_hours is None else ttl_hours * 3600
        if path.exists() and (self.offline or time.time() - path.stat().st_mtime < ttl):
            self.stats["cache"] += 1
            return path.read_text(encoding="utf-8")
        if self.offline:
            raise FetchError(f"not in cache: {full}")

        host = urlsplit(url).netloc
        problem = ""
        for attempt in range(5):
            self._wait_turn(host)
            try:
                reply = self._session().get(full, params=secret, headers=headers, timeout=40)
            except requests.RequestException as exc:
                problem = type(exc).__name__
                time.sleep(2 ** attempt)
                continue
            if reply.status_code == 200:
                reply.encoding = "utf-8"
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(reply.text, encoding="utf-8")
                self.stats["network"] += 1
                return reply.text
            problem = f"HTTP {reply.status_code}"
            # GitHub answers 403, with a reset time, when its limit is used up.
            limited = reply.status_code == 403 and reply.headers.get("X-RateLimit-Remaining") == "0"
            if reply.status_code not in RETRY_STATUS and not limited:
                break
            try:
                wait = float(reply.headers["X-RateLimit-Reset"]) - time.time() if limited else float(reply.headers.get("Retry-After", ""))
            except (KeyError, ValueError):
                wait = 3 * 2 ** attempt
            wait = max(wait, 0)
            if wait > 90:   # a daily budget, not a short burst limit
                problem += f" (asked to wait {wait:.0f}s)"
                break
            time.sleep(wait + 0.5)
        raise FetchError(f"{problem}: {full}")

    def json(self, url: str, params: dict | None = None, **kw):
        return json.loads(self.get(url, params, **kw))
