#!/usr/bin/env bash
# GitHub environment secrets are available only to this step. The repository is
# public, so only report the stage and a fixed diagnostic on Forge failures.
set -euo pipefail
umask 077
fail() { printf '::error::%s\n' "$1" >&2; exit 1; }
[[ "${GITHUB_REPOSITORY:-}" == ChukwuebukaHenrey/Avalon &&
   "${GITHUB_REF:-}" == refs/heads/feature/release-integrity ]] || fail 'Unexpected repository or branch.'
[[ -n "${FORGE_EMAIL:-}" && -n "${FORGE_API_TOKEN:-}" ]] ||
  fail 'Check FORGE_EMAIL and FORGE_API_TOKEN in the forge-development environment.'
grep -Fxq '  id: ari:cloud:ecosystem::app/5fd1f336-e698-4ba0-a37f-37e30398389b' manifest.yml ||
  fail 'Expected the original development app ID in Avalon/manifest.yml.'
[[ -s static/main/build/index.html ]] || fail 'Missing Custom UI build.'

cli="${RUNNER_TEMP:?}/forge/node_modules/.bin/forge"
tmp=$(mktemp -d "$RUNNER_TEMP/release.XXXXXXXX")
trap 'rm -rf -- "$tmp"' EXIT

run_forge() {
  local step=$1
  shift
  if ! "$cli" "$@" < /dev/null >"$tmp/result" 2>"$tmp/error"; then
    local reason='Command failed. Review the Forge console.'
    if grep -Eiq '401|unauthori[sz]ed|invalid.*token|invalid.*credential|not logged in|authentication failed' "$tmp/result" "$tmp/error"; then
      reason='Check the Atlassian account email, token expiry and Forge scopes.'
    elif grep -Eiq '403|forbidden|insufficient permissions|not permitted|not a contributor' "$tmp/result" "$tmp/error"; then
      reason='Check app contributor permissions and Forge token scopes.'
    elif grep -Eiq "additional property .rovo.|app[.]rovo" "$tmp/result" "$tmp/error"; then
      reason='Forge flagged the existing app.rovo manifest metadata.'
    elif grep -Eiq 'ETIMEDOUT|ECONNRESET|EAI_AGAIN|timed out' "$tmp/result" "$tmp/error"; then
      reason='The Forge connection timed out. Retry the job.'
    elif grep -Eiq 'already installed|existing installation|duplicate installation' "$tmp/result" "$tmp/error"; then
      reason='The site reports an existing installation. No upgrade or removal attempted.'
    elif grep -Eiq 'site.*not found|site.*not exist|product.*not found' "$tmp/result" "$tmp/error"; then
      reason='Check the site and product availability.'
    elif grep -Eiq 'organi[sz]ation admin|site admin|admin permission|must be an admin' "$tmp/result" "$tmp/error"; then
      reason='This installation requires an administrator of the test site and organisation.'
    elif grep -Eiq 'MAJOR_VERSION_RULE|major version' "$tmp/result" "$tmp/error"; then
      reason='A major version needs review. No automatic approval was granted.'
    fi
    fail "$step. $reason"
  fi
  printf '%s succeeded.\n' "$step"
}
list_environments() {
  run_forge 'Forge access and environment listing' environments list --json --non-interactive
  jq -e 'type == "array" and length > 0 and all(.[]; (.name | type == "string") and (.type | type == "string"))' "$tmp/result" >/dev/null 2>&1 ||
    fail 'Unexpected Forge environment list. No deployment attempted.'
}
list_environments

# A normal push only checks access and lints. A dedicated commit trailer opts
# into a single fixed custom development target. Installation requires a second trailer.
trailer=$(git log -1 --format='%(trailers:key=Deploy-Forge,valueonly,unfold)')
if [[ "$trailer" != release-check ]]; then
  run_forge 'Forge lint' lint --environment development
  echo 'Checks only. No app or site was changed.'
  exit 0
fi

if ! jq -e 'any(.[]; .name == "release-check")' "$tmp/result" >/dev/null; then
  run_forge 'Create isolated Forge environment' environments create --environment release-check --non-interactive
  list_environments
fi
jq -e '[.[] | select(.name == "release-check")] | length == 1 and .[0].type == "DEVELOPMENT"' "$tmp/result" >/dev/null ||
  fail 'The release-check target must be a unique development environment.'
# Only allow the isolated profile to reach the shared demo site.
grep -Fxq 'export const RELEASE_CHECK = true;' src/lib/demoScope.js ||
  fail 'Release Check isolation is missing.'
grep -Fxq '      title: Avalon Release Check settings' manifest.yml ||
  fail 'The test settings page must be distinct from the original.'
environment_id=$(jq -r '.[] | select(.name == "release-check") | .id' "$tmp/result")
[[ "$environment_id" =~ ^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$ ]] ||
  fail 'Unexpected Forge environment identifier.'
jq -e --arg id "$environment_id" '[.[] | select(.id == $id)] | length == 1' "$tmp/result" >/dev/null ||
  fail 'Ambiguous Forge environment identifier.'
run_forge 'Forge lint' lint --environment release-check
run_forge 'Deploy to release-check' deploy --environment release-check --non-interactive
install_target=$(git log -1 --format='%(trailers:key=Install-Forge,valueonly,unfold)')
if [[ "$install_target" != release-check ]]; then
  echo 'Deployment complete. No site was installed or reset.'
  exit 0
fi

# Only this site and environment can be installed. Never replace an existing
# installation or use the CLI's automatic demo site selection.
site=one-atlas-cznl.atlassian.net
inventory() {
  run_forge 'Read installation inventory' install list --json --non-interactive
  jq -e 'type == "array" and all(.[]; (.id | type == "string") and (.environment | type == "string"))' "$tmp/result" >/dev/null 2>&1 ||
    fail 'Unexpected Forge installation inventory.'
  jq -S '[.[] | select(.environment != "release-check")] | sort_by(.id)' "$tmp/result" >"$tmp/other"
  if [[ -f "$tmp/before" ]]; then
    cmp -s "$tmp/before" "$tmp/other" || fail 'A non-target installation changed. Further operations stopped.'
  else
    cp "$tmp/other" "$tmp/before"
  fi
  jq -e --arg site "$site" 'all(.[] | select(.environment == "release-check"); .site == $site)' "$tmp/result" >/dev/null ||
    fail 'The isolated environment has an installation outside the approved site.'
  jq --arg site "$site" '[.[] | select(.environment == "release-check" and .site == $site)]' "$tmp/result" >"$tmp/target"
  jq -e 'length <= 1 and all(.[]; (.product == "Jira" or .product == "Jira (Required), Confluence"))' "$tmp/target" >/dev/null ||
    fail 'Existing test installation has an unexpected product configuration.'
}
wait_for_product() {
  local product=$1
  for delay in 0 4 8 12 16; do
    sleep "$delay"
    inventory
    if jq -e --arg product "$product" 'length == 1 and (.[0].product | contains($product)) and .[0].status == "Up-to-date"' "$tmp/target" >/dev/null; then
      return
    fi
  done
  fail "Forge did not confirm the $product installation as up to date."
}
inventory
if jq -e 'length == 0' "$tmp/target" >/dev/null; then
  run_forge 'Install Release Check in Jira' install --environment release-check --site "$site" --product Jira --confirm-scopes --non-interactive
fi
wait_for_product Jira
jira_id=$(jq -r '.[0].id' "$tmp/target")
[[ -n "$jira_id" ]] || fail 'Empty Jira installation ID.'
if jq -e '.[0].product == "Jira"' "$tmp/target" >/dev/null; then
  run_forge 'Connect Confluence to Release Check' install --environment release-check --site "$site" --product Confluence --confirm-scopes --non-interactive
fi
wait_for_product Confluence
jq -e --arg original "$jira_id" '.[0].id == $original and .[0].product == "Jira (Required), Confluence"' "$tmp/target" >/dev/null ||
  fail 'The connected installation did not preserve the Jira installation ID.'
echo 'Verified the combined Jira and Confluence installation. Other installations are unchanged.'
printf 'Release Check page environment ID %s\n' "$environment_id"
