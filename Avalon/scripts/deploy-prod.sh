#!/usr/bin/env bash
# Production lives in a separate Forge app (HANDOFF 8k): the old app's prod
# environment is blocked by a Confluence install we can't remove. Dev stays on
# the old app (demo site data). This swaps the app id in, deploys production,
# and always restores the dev id. Extra args go to forge deploy.
set -uo pipefail
cd "$(dirname "$0")/.."
DEV_ID=5fd1f336-e698-4ba0-a37f-37e30398389b
PROD_ID=605fcb48-331c-4525-94a3-744bdee82629
restore() { sed -i "s#app/$PROD_ID#app/$DEV_ID#" manifest.yml; }
trap restore EXIT
sed -i "s#app/$DEV_ID#app/$PROD_ID#" manifest.yml
grep -q "app/$PROD_ID" manifest.yml || { echo "id swap failed"; exit 1; }
if [ "$#" -eq 0 ]; then set -- deploy -e production; fi
# Pass "-e production" yourself for commands that take it (deploy, install).
forge "$@" --non-interactive < /dev/null
