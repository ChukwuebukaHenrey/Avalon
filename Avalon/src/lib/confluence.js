// Confluence REST (v2) calls for workpapers, made as the signed-in user so
// Confluence's own space permissions apply. Scopes: read:space:confluence,
// read:page:confluence, write:page:confluence.
import api, { route } from '@forge/api';
import { call, jsonRequest } from './http.js';

/** Current non-personal spaces the user can see: [{ id, key, name }].
 *  No type filter: newer team-managed spaces are not type "global". */
export async function listSpaces() {
  const spaces = [];
  let next = route`/wiki/api/v2/spaces?status=current&limit=100&sort=name`;
  for (let pages = 0; next && pages < 5; pages++) {
    const r = await call('list Confluence spaces', api.asUser().requestConfluence(next));
    for (const s of (r.body && r.body.results) || []) if (s.type !== 'personal') spaces.push({ id: String(s.id), key: s.key, name: s.name });
    const cursor = r.body && r.body._links && r.body._links.next && new URLSearchParams(r.body._links.next.split('?')[1]).get('cursor');
    next = cursor ? route`/wiki/api/v2/spaces?status=current&limit=100&sort=name&cursor=${cursor}` : null;
  }
  return spaces;
}

/** Creates a page; returns { id, version, url }. */
export async function createPage(spaceId, title, storage) {
  const r = await call(
    'create Confluence page',
    api.asUser().requestConfluence(
      route`/wiki/api/v2/pages`,
      jsonRequest('POST', { spaceId, status: 'current', title, body: { representation: 'storage', value: storage } }),
    ),
  );
  const b = r.body || {};
  const links = b._links || {};
  return { id: String(b.id), version: b.version ? b.version.number : null, url: links.base && links.webui ? `${links.base}${links.webui}` : null };
}

/** Reads a page's storage body and version; null when it no longer exists or is not visible. */
export async function readPage(pageId) {
  const res = await api.asUser().requestConfluence(route`/wiki/api/v2/pages/${pageId}?body-format=storage`);
  if (res.status === 404) return null;
  const r = await call(`read Confluence page ${pageId}`, Promise.resolve(res));
  const b = r.body || {};
  return {
    version: b.version ? b.version.number : null,
    status: b.status,
    body: (b.body && b.body.storage && b.body.storage.value) || '',
  };
}
