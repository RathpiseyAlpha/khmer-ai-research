#!/bin/sh
# In a cloud session everything runs as root, and Chrome then refuses to start with its sandbox.
# Use: cd site && CHROME="$PWD/../.claude/skills/check-and-publish/scripts/chrome.sh" npm run share
exec "${CHROMIUM:-/opt/pw-browsers/chromium}" --no-sandbox "$@"
