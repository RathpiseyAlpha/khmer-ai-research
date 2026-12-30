"""python -m pipeline [fetch|build|all] [--offline] [--ttl HOURS] [--accept-drop]"""
from __future__ import annotations

import argparse
import sys


def main() -> int:
    parser = argparse.ArgumentParser(prog="pipeline", description="Collect and clean the research data.")
    parser.add_argument("step", nargs="?", default="all", choices=["fetch", "build", "all"])
    parser.add_argument("--offline", action="store_true", help="use only cached responses")
    parser.add_argument("--ttl", type=float, default=20, help="hours a cached response stays fresh")
    parser.add_argument("--accept-drop", action="store_true", help="store a much smaller result, after a rule was tightened on purpose")
    args = parser.parse_args()
    if args.step in ("fetch", "all"):
        from . import fetch
        print("Fetching sources")
        status = fetch.run(args.ttl, args.offline, args.accept_drop)
        if not any(s.get("ok") for s in status.values()):
            print("Every source failed", file=sys.stderr)
            return 1
    if args.step in ("build", "all"):
        from . import build
        print("Building data")
        return build.run()
    return 0


if __name__ == "__main__":
    sys.exit(main())
