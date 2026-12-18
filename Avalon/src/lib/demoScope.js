// The isolated build changes this literal before bundling. Neither a resolver
// payload nor editable app settings may switch an installation's profile.
export const RELEASE_CHECK = false;

export const SEED_LABEL = RELEASE_CHECK ? 'avalon-release-check' : 'avalon-demo';
export const CHANGE_LABEL = `${SEED_LABEL}-change`;
export const SEED_PREFIX = RELEASE_CHECK ? 'avalon-release-check-seed-' : 'avalon-seed-';
const project = RELEASE_CHECK ? 'project = PLAT AND ' : '';
export const CHANGE_JQL = `${project}labels = ${CHANGE_LABEL}`;
export const DEPLOYMENT_JQL = `${project}labels = ${SEED_LABEL}`;

// Jira issues are shared across Forge environments. Lock both selectors on
// every read and write, even if the settings predate this deployment.
export const FIXED_SCOPE = Object.freeze(RELEASE_CHECK ? {
  changeJql: CHANGE_JQL,
  deploymentScopeJql: DEPLOYMENT_JQL,
  emergencyLabel: `${SEED_LABEL}-emergency`,
  followUpProjectKey: 'PLAT',
} : {});

export function checkSeedState(state) {
  if (!state) return;
  const releaseTag = /^avalon-release-check-seed-\d+$/.test(state.seedTag);
  if (!RELEASE_CHECK) {
    if (releaseTag) throw new Error('This seed belongs to the release-check installation.');
    return;
  }
  if (!releaseTag || state.projectKey !== 'PLAT' || !state.cases || state.devDataDeleted) {
    throw new Error('Refusing to use a foreign or incomplete release-check seed.');
  }
  for (const rec of Object.values(state.cases)) {
    for (const kind of ['change', 'work']) {
      const key = rec[kind + 'Key'];
      if (key != null && (!/^PLAT-\d+$/.test(key) || !rec[kind + 'Id'])) {
        throw new Error('The release-check seed contains an unexpected Jira record.');
      }
    }
  }
}
