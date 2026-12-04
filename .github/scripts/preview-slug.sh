#!/usr/bin/env bash
# Prints a branch name as a preview-name slug: lowercase letters, digits and
# single dashes, at most $2 characters. A preview name is a DNS label with
# "-skub" appended, so the full name stays under 63.
set -euo pipefail
printf '%s' "$1" | tr 'A-Z' 'a-z' | tr -c 'a-z0-9' '-' \
  | tr -s '-' | cut -c1-"$2" | sed -e 's/^-*//' -e 's/-*$//'
