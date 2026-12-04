#!/usr/bin/env bash
# Build, then commit everything in the workspace and push it to main.
# The build runs before anything is staged: if `tsc` or `vite build` fails,
# the script exits non-zero and nothing is committed or pushed.
# A push to main builds and deploys on Vercel by itself (see AGENTS.md).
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

echo "sync: building first — a failing build blocks the commit"
if ! npm run build; then
  echo "sync: build failed — nothing committed, nothing pushed" >&2
  exit 1
fi

msg="${1:-Sync $(date +'%Y-%m-%d %H:%M')}"

git add -A
git commit -q -m "$msg"
git push -q origin HEAD:main
echo "sync: pushed $(git rev-parse --short HEAD) to main"
