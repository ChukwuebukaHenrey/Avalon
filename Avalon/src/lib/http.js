// Small helpers for Jira REST calls made through @forge/api.

/** Reads a response body as JSON, falling back to text (or null when empty). */
export async function readBody(res) {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return text;
  }
}

/**
 * Awaits a Forge request, parses the body and throws on HTTP >= 400.
 * The thrown error carries `entry` ({ step, status, ms, body }) for logging.
 *
 * @param {string} label   short description used in logs and errors
 * @param {Promise<Response>} request  e.g. api.asUser().requestJira(route`...`)
 */
export async function call(label, request) {
  const started = Date.now();
  const res = await request;
  const body = await readBody(res);
  const entry = { step: label, status: res.status, ms: Date.now() - started, body };
  if (res.status >= 400) {
    const err = new Error(`${label} failed with HTTP ${res.status}: ${JSON.stringify(body)}`);
    err.entry = entry;
    throw err;
  }
  return entry;
}

/** Standard JSON request options for POST/PUT. */
export const jsonRequest = (method, payload) => ({
  method,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  body: JSON.stringify(payload),
});
