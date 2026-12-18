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
# into a single fixed custom development target. No site is installed here.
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
run_forge 'Forge lint' lint --environment release-check
run_forge 'Deploy to release-check' deploy --environment release-check --non-interactive
echo 'Deployment complete. No site was installed or reset.'
