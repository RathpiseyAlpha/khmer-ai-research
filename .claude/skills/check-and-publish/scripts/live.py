"""Wait for the publish job of main, then look for words on the published pages, in both languages.

python .claude/skills/check-and-publish/scripts/live.py --wait resources/ Socret360/claws -- people/vannkinh-nom/ "PhD student"
"--" starts the next page. A count of 0 is printed, not judged: some words should be gone, and some are only in one language.
"""
import itertools
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor

import requests

SITE = "https://rathpiseyalpha.github.io/khmer-ai-research/"
RUNS = "repos/rathpiseyalpha/khmer-ai-research/actions/runs"


def sh(*command: str) -> str:
    return subprocess.run(command, capture_output=True, text=True, check=True).stdout.strip()


def wait() -> bool:
    sh("git", "fetch", "-q", "origin", "main")
    head = sh("git", "rev-parse", "origin/main")
    for _ in range(30):
        state = sh("gh", "api", f"{RUNS}?branch=main&head_sha={head}&per_page=1", "--jq", '.workflow_runs[0] | "\\(.id) \\(.status) \\(.conclusion)"')
        if "completed" in state:
            break
        time.sleep(5)
    print(f"publish job of {head[:7]}: {state}")
    return state.endswith("success")


def look(lang: str, page: str, words: list[str]) -> str:
    reply = requests.get(f"{SITE}{lang}{page}", params={"v": time.time_ns()}, timeout=20)
    return f"{lang or 'en/'}{page} {reply.status_code} " + "  ".join(f"{w!r}: {reply.text.count(w)}" for w in words)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")     # names in Khmer, also in a Windows window
    args = sys.argv[1:] or sys.exit(__doc__)
    if args[0] == "--wait":
        args = args[1:]
        if not wait():
            sys.exit("The publish job did not succeed: read its log before saying that anything is live.")
    groups = [list(g) for dash, g in itertools.groupby(args, lambda a: a == "--") if not dash]
    with ThreadPoolExecutor(4) as pool:
        print(*pool.map(lambda job: look(job[0], job[1][0], job[1][1:]), itertools.product(("", "km/"), groups)), sep="\n")
