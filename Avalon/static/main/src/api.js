// Thin wrappers around Forge resolver calls and Jira REST reads.
// Every resolver returns `{ ok: true, ... }` or `{ ok: false, error }`
// (see src/resolvers/index.js); `call` turns the second form into an exception.
import { invoke, requestJira } from '@forge/bridge';

// Read-only resolvers: safe to send again when the host never acknowledged the
// first try (a busy browser or network). Writes are never retried, so a slow
// write can't run twice.
const READS = new Set([
  'bootstrap', 'getStatus', 'runList', 'runGet', 'runTable', 'runChange', 'changeLatest', 'exceptionsGet',
  'exceptionsCsv', 'samplePreview', 'confluenceSpaces', 'workpaperList', 'workpaperCheck',
]);
const isAckTimeout = (e) => /ACK timeout/i.test(String((e && e.message) || e));

export async function call(name, payload) {
  let result;
  try {
    result = await invoke(name, payload);
  } catch (e) {
    if (!READS.has(name) || !isAckTimeout(e)) throw e;
    result = await invoke(name, payload);
  }
  if (!result || !result.ok) throw new Error((result && result.error) || `${name} failed`);
  return result;
}

/**
 * Display names for Atlassian account IDs, read as the user.
 * Unknown IDs (e.g. a synthetic person) simply stay missing from the map.
 */
export async function fetchDisplayNames(accountIds) {
  const names = {};
  const ids = [...new Set(accountIds.filter(Boolean))];
  for (let i = 0; i < ids.length; i += 90) {
    const query = ids.slice(i, i + 90).map((id) => `accountId=${encodeURIComponent(id)}`).join('&');
    try {
      const res = await requestJira(`/rest/api/3/user/bulk?maxResults=100&${query}`);
      if (!res.ok) continue;
      const body = await res.json();
      for (const u of body.values || []) names[u.accountId] = u.displayName;
    } catch {
      // Names are cosmetic; the page shows the account ID instead.
    }
  }
  return names;
}
