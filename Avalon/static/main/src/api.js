// Thin wrappers around Forge resolver calls and Jira REST reads.
// Every resolver returns `{ ok: true, ... }` or `{ ok: false, error }`
// (see src/resolvers/index.js); `call` turns the second form into an exception.
import { invoke, requestJira } from '@forge/bridge';

export async function call(name, payload) {
  const result = await invoke(name, payload);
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
