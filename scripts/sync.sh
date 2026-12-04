#!/usr/bin/env bash
# Commit everything in the workspace and push it to main.
# Pushing does not build on Vercel by itself (see AGENTS.md) — a production
# deployment is triggered separately after the push.
#
#   bash scripts/sync.sh                 # auto message
#   bash scripts/sync.sh "Fix chart"     # custom message
#
# Safe to run when there is nothing to do: it exits 0 without a commit.
set -euo pipefail
cd "$(dirname "$0")/.."

if git diff --quiet && git diff --cached --quiet \
  && [ -z "$(git ls-files --others --exclude-standard)" ]; then
  echo "sync: nothing to commit — already up to date"
  exit 0
fi

msg="${1:-Sync $(date +'%Y-%m-%d %H:%M')}"

git add -A
git commit -q -m "$msg"
git push -q origin HEAD:main
echo "sync: pushed $(git rev-parse --short HEAD) to main"
