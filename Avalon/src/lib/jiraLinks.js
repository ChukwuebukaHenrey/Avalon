// Production and development use separate Forge apps. Pair the two IDs from
// the same invocation so navigation stays on the installed app and environment.
export function jiraLinks({ appAri, environmentAri }) {
  const appId = appAri?.appId;
  const environmentId = environmentAri?.environmentId;
  if (!appId || !environmentId) return {};
  const path = `${encodeURIComponent(appId)}/${encodeURIComponent(environmentId)}`;
  return { app: `/jira/apps/${path}`, settings: `/jira/settings/apps/${path}` };
}
