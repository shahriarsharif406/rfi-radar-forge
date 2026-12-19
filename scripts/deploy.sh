#!/usr/bin/env bash
# Usage (repo root, after unpacking): bash scripts/deploy.sh
set -e
npm install --no-audit --no-fund yaml @forge/api @forge/resolver @forge/bridge @forge/react react >/dev/null
node scripts/patch-manifest.mjs
forge lint || true
forge deploy -e development --approve MAJOR_VERSION_RULE --non-interactive
forge install --upgrade --non-interactive --site one-atlas-s9t2t.atlassian.net --product jira --environment development
