// Avalon settings (brief I3 "Settings"): defaults, validation, and the engine
// config a run uses. Pure functions with no Forge imports, so they can be
// unit-tested with Node. Storage (KVS) stays in demo.js getSettings/saveSettings.
import { DEFAULT_CHANGE_SETTINGS } from './changes.js';
import { DEFAULT_CONFIG } from '../engine/evaluate.js';
import { DEPLOYMENT_JQL, FIXED_SCOPE } from './demoScope.js';

// Every editable setting with its default. Engine rules default to the engine's
// own DEFAULT_CONFIG so an untouched install behaves exactly like the fixtures.
export const SETTINGS_DEFAULTS = Object.freeze({
  ...DEFAULT_CHANGE_SETTINGS,
  productionEnvironmentTypes: [...DEFAULT_CONFIG.productionEnvironmentTypes],
  retroApprovalWindowHours: DEFAULT_CONFIG.retroApprovalWindowHours,
  countFailedDeployments: DEFAULT_CONFIG.countFailedDeployments,
  changesRequestedBlocks: DEFAULT_CONFIG.changesRequestedBlocks,
  serviceAccounts: [],
  // [{ external, accountId }]: a code-host login, email or name → Atlassian account.
  identityMap: [],
  // Project for exception follow-up items; empty = the change record's project.
  followUpProjectKey: FIXED_SCOPE.followUpProjectKey || '',
  // Work items whose production deployments must trace to a change record
  // (deployment-side C4, orphans.js). Usually the projects that ship to
  // production, e.g. "project in (PLAT, PAY)". The default matches demo data.
  deploymentScopeJql: DEPLOYMENT_JQL,
});

export const PERIOD_FIELDS = Object.freeze(['created', 'resolutiondate', 'updated']);
const FIELD_ID = /^customfield_\d+$/;
const ACCOUNT_ID = /^[A-Za-z0-9:_-]{6,128}$/;

// Splits "a, b\nc" or ['a','b'] into a clean, de-duplicated list.
export function toList(value) {
  const raw = Array.isArray(value) ? value : String(value == null ? '' : value).split(/[,\n]/);
  return [...new Set(raw.map((s) => String(s).trim()).filter(Boolean))];
}

const toBool = (v) => v === true || v === 'true' || v === 1;

/**
 * Validates a settings patch from the admin page. Only known keys are kept.
 * Returns `{ patch, errors }`; `errors` maps a key to a message and the caller
 * must not save when it is non-empty.
 */
export function normalizeSettings(input) {
  const src = input || {};
  const patch = {};
  const errors = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(src, k);

  if (has('changeJql')) {
    const jql = String(src.changeJql || '').trim();
    if (!jql) errors.changeJql = 'Enter a JQL query that finds change records.';
    else if (/\border\s+by\b/i.test(jql)) errors.changeJql = 'Leave out ORDER BY; Avalon adds the period and order itself.';
    else patch.changeJql = jql;
  }
  if (has('deploymentScopeJql')) {
    const jql = String(src.deploymentScopeJql || '').trim();
    if (!jql) errors.deploymentScopeJql = 'Enter a JQL query that finds the work items that ship to production, e.g. project in (PLAT).';
    else if (/\border\s+by\b/i.test(jql)) errors.deploymentScopeJql = 'Leave out ORDER BY.';
    else patch.deploymentScopeJql = jql;
  }
  if (has('periodField')) {
    if (PERIOD_FIELDS.includes(src.periodField)) patch.periodField = src.periodField;
    else errors.periodField = `Use one of: ${PERIOD_FIELDS.join(', ')}.`;
  }
  if (has('approvedByFieldId')) {
    const id = String(src.approvedByFieldId || '').trim();
    if (!id) patch.approvedByFieldId = null;
    else if (FIELD_ID.test(id)) patch.approvedByFieldId = id;
    else errors.approvedByFieldId = 'Expected a custom field id like customfield_10050.';
  }
  if (has('declinedStatuses')) patch.declinedStatuses = toList(src.declinedStatuses);
  if (has('emergencyLabel')) {
    const label = String(src.emergencyLabel || '').trim();
    if (!label || /\s/.test(label)) errors.emergencyLabel = 'Enter one Jira label (no spaces).';
    else patch.emergencyLabel = label;
  }
  if (has('productionEnvironmentTypes')) {
    const types = toList(src.productionEnvironmentTypes).map((t) => t.toLowerCase());
    if (!types.length) errors.productionEnvironmentTypes = 'Name at least one production environment type.';
    else patch.productionEnvironmentTypes = types;
  }
  if (has('retroApprovalWindowHours')) {
    const h = Number(src.retroApprovalWindowHours);
    if (!Number.isInteger(h) || h < 1 || h > 720) errors.retroApprovalWindowHours = 'Use whole hours from 1 to 720.';
    else patch.retroApprovalWindowHours = h;
  }
  if (has('countFailedDeployments')) patch.countFailedDeployments = toBool(src.countFailedDeployments);
  if (has('changesRequestedBlocks')) patch.changesRequestedBlocks = toBool(src.changesRequestedBlocks);
  if (has('serviceAccounts')) {
    const ids = toList(src.serviceAccounts);
    const bad = ids.filter((id) => !ACCOUNT_ID.test(id));
    if (bad.length) errors.serviceAccounts = `Not an account id: ${bad.join(', ')}`;
    else patch.serviceAccounts = ids;
  }
  if (has('identityMap')) {
    const rows = Array.isArray(src.identityMap) ? src.identityMap : [];
    const seen = new Set();
    const clean = [];
    for (const row of rows) {
      const external = String((row && row.external) || '').trim();
      const accountId = String((row && row.accountId) || '').trim();
      if (!external && !accountId) continue;
      if (!external || !ACCOUNT_ID.test(accountId)) {
        errors.identityMap = 'Each mapping needs a login, email or name and an Atlassian account.';
        break;
      }
      const k = external.toLowerCase();
      if (seen.has(k)) {
        errors.identityMap = `"${external}" is mapped twice.`;
        break;
      }
      seen.add(k);
      clean.push({ external, accountId });
    }
    if (!errors.identityMap) patch.identityMap = clean;
  }
  if (has('followUpProjectKey')) {
    const key = String(src.followUpProjectKey || '').trim().toUpperCase();
    if (key && !/^[A-Z][A-Z0-9_]{1,9}$/.test(key)) errors.followUpProjectKey = 'Enter a Jira project key like OPS, or leave it empty.';
    else patch.followUpProjectKey = key;
  }
  for (const [key, value] of Object.entries(FIXED_SCOPE)) {
    if (has(key) && patch[key] !== value) errors[key] = 'This setting is locked for the release-check demo.';
  }
  return { patch, errors };
}

/** Engine config for a run, built from settings (engine/CONTROLS.md knobs). */
export function engineConfig(settings) {
  const s = { ...SETTINGS_DEFAULTS, ...(settings || {}) };
  return {
    ...DEFAULT_CONFIG,
    productionEnvironmentTypes: s.productionEnvironmentTypes,
    retroApprovalWindowHours: s.retroApprovalWindowHours,
    countFailedDeployments: s.countFailedDeployments,
    changesRequestedBlocks: s.changesRequestedBlocks,
    serviceAccounts: s.serviceAccounts || [],
  };
}
