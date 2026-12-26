#!/usr/bin/env bash
# Workers Builds' Preview command. Deploys two previews from one build: a fresh
# <branch>-<sha7> one per push (e2e starts from empty Durable Objects) and the
# branch-named one for humans. Names follow .github/scripts/preview-slug.sh.
# Runs from web/, the build's root directory. Secrets come from Previews Base.
set -euo pipefail

SLUG="../.github/scripts/preview-slug.sh"
BRANCH_REF="${WORKERS_CI_BRANCH:?not set: not running in Workers Builds}"
SHA="${WORKERS_CI_COMMIT_SHA:?not set: not running in Workers Builds}"

# Name limits are in preview-slug.sh: 30 + "-" + 7 stays under 40
PUSH_SLUG="$("$SLUG" "$BRANCH_REF" 30)"
BRANCH_NAME="$("$SLUG" "$BRANCH_REF" 40)"
test -n "$PUSH_SLUG" -a -n "$BRANCH_NAME"
PUSH_NAME="$PUSH_SLUG-${SHA:0:7}"

# The branch-named preview goes last: Builds reads preview URLs from the output
npx cf previews deploy --preview-name "$PUSH_NAME"
npx cf previews deploy --preview-name "$BRANCH_NAME"
