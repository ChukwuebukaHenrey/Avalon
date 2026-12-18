// Avalon settings (Jira admin page, UI Kit), brief I3 "Settings":
// scope and control rules, people (service accounts, identity mapping with the
// unmapped queue), a health check, and demo data. The developer buttons used to
// build and prove the demo stay in a section at the end of "Demo data".
import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  ButtonGroup,
  Code,
  DynamicTable,
  ErrorMessage,
  Heading,
  HelperMessage,
  Inline,
  Label,
  Lozenge,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  ModalTransition,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  TextArea,
  Textfield,
  Toggle,
  UserPicker,
  xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { RELEASE_CHECK } from '../lib/demoScope';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Calls a step resolver until `done(result)` is true or it fails; reports each result.
// `payload` goes with the first call only, unless `repeat` is true.
async function loop(name, done, onResult, payload, repeat = false) {
  for (let i = 0; i < 500; i++) {
    const r = await invoke(name, i === 0 || repeat ? payload : undefined);
    onResult(r);
    if (!r.ok || done(r)) return r;
    if (r.waitMs) await sleep(Math.min(r.waitMs + 500, 60000));
  }
  return null;
}

// Settings keys the page edits; everything is sent on save and validated server-side.
const EDITABLE = [
  'changeJql',
  'deploymentScopeJql',
  'periodField',
  'approvedByFieldId',
  'declinedStatuses',
  'emergencyLabel',
  'productionEnvironmentTypes',
  'retroApprovalWindowHours',
  'countFailedDeployments',
  'changesRequestedBlocks',
  'serviceAccounts',
  'identityMap',
  'followUpProjectKey',
];
const PERIOD_LABELS = { created: 'Created date', resolutiondate: 'Resolved date', updated: 'Updated date' };
const HEALTH_LOZENGE = { ok: ['success', 'OK'], warn: ['moved', 'Check'], fail: ['removed', 'Problem'], info: ['default', 'Info'] };

const extBox = xcss({ minWidth: '240px' });
const accBox = xcss({ minWidth: '260px' });

const pick = (s) => Object.fromEntries(EDITABLE.map((k) => [k, s[k]]));
const joinList = (v) => (Array.isArray(v) ? v.join(', ') : v || '');
const userIds = (v) => (Array.isArray(v) ? v : v ? [v] : []).map((u) => (typeof u === 'string' ? u : u && u.id)).filter(Boolean);

// One labelled text field with helper and error text.
function Field({ id, label, value, onChange, helper, error, isTextArea }) {
  const Input = isTextArea ? TextArea : Textfield;
  return (
    <Stack space="space.050">
      <Label labelFor={id}>{label}</Label>
      <Input id={id} isDisabled={RELEASE_CHECK && ['changeJql', 'deploymentScopeJql', 'approvedByFieldId', 'emergencyLabel', 'followUpProjectKey'].includes(id)} value={value} onChange={(e) => onChange(e.target.value)} />
      {error ? <ErrorMessage>{error}</ErrorMessage> : helper ? <HelperMessage>{helper}</HelperMessage> : null}
    </Stack>
  );
}

function ToggleRow({ id, label, checked, onChange, helper }) {
  return (
    <Stack space="space.050">
      <Inline space="space.100" alignBlock="center">
        <Toggle id={id} isChecked={!!checked} onChange={() => onChange(!checked)} />
        <Label labelFor={id}>{label}</Label>
      </Inline>
      {helper && <HelperMessage>{helper}</HelperMessage>}
    </Stack>
  );
}

const App = () => {
  const [state, setState] = useState(null);
  const [draft, setDraft] = useState(null);
  const [errors, setErrors] = useState({});
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const [pickerKey, setPickerKey] = useState(0); // remounts uncontrolled user pickers after load/save
  const [health, setHealth] = useState(null);
  const [queue, setQueue] = useState(null);
  const [busy, setBusy] = useState(null);
  const [result, setResult] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const load = async () => {
    const r = await invoke('settingsGet');
    if (!r.ok) throw new Error(r.error);
    setState(r);
    setDraft(pick(r.settings));
    setPickerKey((k) => k + 1);
  };
  useEffect(() => {
    load().catch((e) => setLoadError(String(e.message || e)));
    invoke('unmappedQueue').then((r) => r.ok && setQueue(r.people));
  }, []);

  const set = (key) => (value) => setDraft((d) => ({ ...d, [key]: value }));

  const save = async () => {
    setSaving(true);
    setNotice(null);
    try {
      const r = await invoke('settingsSave', { settings: draft });
      if (!r.ok) setNotice({ appearance: 'error', text: r.error });
      else if (!r.saved) {
        setErrors(r.errors);
        setNotice({ appearance: 'error', text: 'Not saved. Fix the fields marked below.' });
      } else {
        setErrors({});
        setState((s) => ({ ...s, settings: r.settings }));
        setDraft(pick(r.settings));
        setPickerKey((k) => k + 1);
        setNotice({ appearance: 'success', text: 'Settings saved. They apply to the next run.' });
      }
    } catch (e) {
      setNotice({ appearance: 'error', text: String(e.message || e) });
    }
    setSaving(false);
  };
  const resetDraft = () => {
    setDraft(pick(state.settings));
    setErrors({});
    setNotice(null);
    setPickerKey((k) => k + 1);
  };

  const runHealth = async () => {
    setBusy('health');
    try {
      const r = await invoke('healthCheck');
      setHealth(r.ok ? r : { checks: [{ id: 'x', label: 'Health check', status: 'fail', detail: r.error }] });
      const q = await invoke('unmappedQueue');
      if (q.ok) setQueue(q.people);
    } catch (e) {
      setHealth({ checks: [{ id: 'x', label: 'Health check', status: 'fail', detail: String(e.message || e) }] });
    }
    setBusy(null);
  };

  // Demo and developer actions: loop a step resolver and show the raw result.
  const run = (name, done = () => true, payload) => async () => {
    setBusy(name);
    setResult(null);
    try {
      await loop(name, done, setResult, payload);
      if (['demoSeed', 'demoReset', 'demoSetup', 'demoVerify', 'demoReview'].includes(name)) await load();
    } catch (e) {
      setResult({ ok: false, error: String(e) });
    }
    setBusy(null);
  };

  if (loadError) return <SectionMessage appearance="error" title="Could not load Avalon settings"><Text>{loadError}</Text></SectionMessage>;
  if (!state || !draft) return <Spinner label="Loading Avalon settings" />;

  const dirty = JSON.stringify(draft) !== JSON.stringify(pick(state.settings));
  const saveBar = (
    <Stack space="space.100">
      {notice && (
        <SectionMessage appearance={notice.appearance}>
          <Text>{notice.text}</Text>
        </SectionMessage>
      )}
      <ButtonGroup>
        <Button appearance="primary" onClick={save} isDisabled={saving || !dirty}>{saving ? 'Saving…' : 'Save settings'}</Button>
        <Button onClick={resetDraft} isDisabled={saving || !dirty}>Discard changes</Button>
      </ButtonGroup>
    </Stack>
  );

  const mapping = draft.identityMap || [];
  const setMapping = (rows) => set('identityMap')(rows);
  const addMapping = (external = '') => setMapping([...mapping, { external, accountId: '' }]);
  const mappedKeys = new Set(mapping.map((m) => String(m.external).trim().toLowerCase()));
  const seed = state.seed;

  return (
    <Stack space="space.200">
      <Text>Avalon tests each production change in a period against four controls: C1 approval before the first production deploy, C2 independent pull-request approval, C3 segregation of duties, and C4 deployments traced to a change record.</Text>
      <Tabs id="avalon-settings">
        <TabList>
          <Tab>Scope and rules</Tab>
          <Tab>People</Tab>
          <Tab>Health</Tab>
          <Tab>Demo data</Tab>
        </TabList>

        {/* ---- Scope and control rules ---- */}
        <TabPanel>
          <Box paddingBlock="space.200">
            <Stack space="space.200">
              <Heading as="h3">Scope</Heading>
              <Field
                id="changeJql"
                label="Change records (JQL)"
                value={draft.changeJql || ''}
                onChange={set('changeJql')}
                error={errors.changeJql}
                helper={`Finds the issues that are change records. Avalon adds the period. Default: ${state.defaults.changeJql}`}
              />
              <Field
                id="deploymentScopeJql"
                label="Deployment scope (JQL)"
                value={draft.deploymentScopeJql || ''}
                onChange={set('deploymentScopeJql')}
                error={errors.deploymentScopeJql}
                helper={`Work items whose production deployments must trace to a change record, for example project in (PLAT, PAY). Deployments found here with no linked change record fail C4. Default: ${state.defaults.deploymentScopeJql}`}
              />
              <Stack space="space.050">
                <Label labelFor="periodField">Place a change in a period by</Label>
                <Select
                  inputId="periodField"
                  options={state.periodFields.map((f) => ({ label: PERIOD_LABELS[f] || f, value: f }))}
                  value={{ label: PERIOD_LABELS[draft.periodField] || draft.periodField, value: draft.periodField }}
                  onChange={(o) => set('periodField')(o.value)}
                />
                {errors.periodField && <ErrorMessage>{errors.periodField}</ErrorMessage>}
              </Stack>
              <Field
                id="productionEnvironmentTypes"
                label="Production environment types"
                value={joinList(draft.productionEnvironmentTypes)}
                onChange={set('productionEnvironmentTypes')}
                error={errors.productionEnvironmentTypes}
                helper="Comma-separated deployment environment types that count as production."
              />

              <Heading as="h3">Control rules</Heading>
              <Field
                id="approvedByFieldId"
                label={'"Approved by" field id'}
                value={draft.approvedByFieldId || ''}
                onChange={set('approvedByFieldId')}
                error={errors.approvedByFieldId}
                helper="The user field holding the change approver. Its changelog gives the approval time. Runs re-find it automatically."
              />
              <Field
                id="emergencyLabel"
                label="Emergency change label"
                value={draft.emergencyLabel || ''}
                onChange={set('emergencyLabel')}
                error={errors.emergencyLabel}
                helper="Changes with this label may be approved after deployment, within the window below."
              />
              <Field
                id="retroApprovalWindowHours"
                label="Emergency approval window (hours)"
                value={String(draft.retroApprovalWindowHours ?? '')}
                onChange={set('retroApprovalWindowHours')}
                error={errors.retroApprovalWindowHours}
                helper={`Default ${state.defaults.retroApprovalWindowHours}. The window includes its end.`}
              />
              <Field
                id="declinedStatuses"
                label="Declined statuses"
                value={joinList(draft.declinedStatuses)}
                onChange={set('declinedStatuses')}
                helper="Comma-separated status names that mean the change was declined."
              />
              <Field
                id="followUpProjectKey"
                label="Project for exception follow-ups"
                value={draft.followUpProjectKey || ''}
                onChange={set('followUpProjectKey')}
                error={errors.followUpProjectKey}
                helper="A project key such as OPS. Leave empty to create each follow-up in its change record's project."
              />
              <ToggleRow
                id="countFailedDeployments"
                label="Count failed production deployments"
                checked={draft.countFailedDeployments}
                onChange={set('countFailedDeployments')}
                helper="When on, a failed attempt before approval still fails C1."
              />
              <ToggleRow
                id="changesRequestedBlocks"
                label={'Unresolved "changes requested" fails C2'}
                checked={draft.changesRequestedBlocks}
                onChange={set('changesRequestedBlocks')}
              />
              {saveBar}
            </Stack>
          </Box>
        </TabPanel>

        {/* ---- People: service accounts, identity mapping, unmapped queue ---- */}
        <TabPanel>
          <Box paddingBlock="space.200">
            <Stack space="space.200">
              <Heading as="h3">Service accounts</Heading>
              <Text>Approvals by these accounts never count as independent (C2, C3).</Text>
              <UserPicker
                key={`bots-${pickerKey}`}
                name="serviceAccounts"
                label="Service accounts"
                isMulti
                defaultValue={draft.serviceAccounts || []}
                onChange={(v) => set('serviceAccounts')(userIds(v))}
              />
              {errors.serviceAccounts && <ErrorMessage>{errors.serviceAccounts}</ErrorMessage>}

              <Heading as="h3">Identity mapping</Heading>
              <Text>Match people from the code host (login, email or name) to Atlassian accounts. Unmapped people make C2 and C3 report "insufficient", never "pass".</Text>
              {mapping.length === 0 && <Text>No mappings yet.</Text>}
              {mapping.map((row, i) => (
                <Inline key={`map-${i}-${pickerKey}`} space="space.100" alignBlock="end" shouldWrap>
                  <Box xcss={extBox}>
                    <Field
                      id={`ext-${i}`}
                      label="Code-host login, email or name"
                      value={row.external}
                      onChange={(v) => setMapping(mapping.map((m, j) => (j === i ? { ...m, external: v } : m)))}
                    />
                  </Box>
                  <Box xcss={accBox}>
                    <UserPicker
                      name={`acc-${i}`}
                      label="Atlassian account"
                      defaultValue={row.accountId || undefined}
                      onChange={(v) => setMapping(mapping.map((m, j) => (j === i ? { ...m, accountId: userIds(v)[0] || '' } : m)))}
                    />
                  </Box>
                  <Button appearance="subtle" onClick={() => setMapping(mapping.filter((_, j) => j !== i))}>Remove</Button>
                </Inline>
              ))}
              {errors.identityMap && <ErrorMessage>{errors.identityMap}</ErrorMessage>}
              <Inline>
                <Button onClick={() => addMapping()}>Add mapping</Button>
              </Inline>

              <Heading as="h3">Unmapped people</Heading>
              {queue === null ? (
                <Spinner label="Loading unmapped people" />
              ) : queue.length === 0 ? (
                <Text>Everyone in the latest run has an Atlassian account or a mapping.</Text>
              ) : (
                <DynamicTable
                  head={{ cells: [{ key: 'who', content: 'Person' }, { key: 'role', content: 'Seen as' }, { key: 'changes', content: 'Changes affected' }, { key: 'act', content: '' }] }}
                  rows={queue.map((p) => ({
                    key: p.key,
                    cells: [
                      { key: 'who', content: p.label },
                      { key: 'role', content: p.role },
                      { key: 'changes', content: p.changes.join(', ') },
                      {
                        key: 'act',
                        content: mappedKeys.has(p.key) ? (
                          <Lozenge appearance="inprogress">Mapping added</Lozenge>
                        ) : (
                          <Button onClick={() => addMapping(p.label)}>Map</Button>
                        ),
                      },
                    ],
                  }))}
                />
              )}
              <HelperMessage>From the latest run. Save, then run a new test to apply mappings.</HelperMessage>
              {saveBar}
            </Stack>
          </Box>
        </TabPanel>

        {/* ---- Health check ---- */}
        <TabPanel>
          <Box paddingBlock="space.200">
            <Stack space="space.200">
              <Text>Checks what a test run needs. It doesn't query the Teamwork Graph; it reads the latest run's evidence instead.</Text>
              <Inline>
                <Button appearance="primary" onClick={runHealth} isDisabled={!!busy}>{busy === 'health' ? 'Checking…' : 'Run health check'}</Button>
              </Inline>
              {busy === 'health' && <Spinner label="Running health check" />}
              {health && (
                <DynamicTable
                  head={{ cells: [{ key: 's', content: 'Status' }, { key: 'l', content: 'Check' }, { key: 'd', content: 'Detail' }] }}
                  rows={health.checks.map((c) => {
                    const [appearance, text] = HEALTH_LOZENGE[c.status] || HEALTH_LOZENGE.info;
                    return {
                      key: c.id,
                      cells: [
                        { key: 's', content: <Lozenge appearance={appearance}>{text}</Lozenge> },
                        { key: 'l', content: c.label },
                        { key: 'd', content: c.detail },
                      ],
                    };
                  })}
                />
              )}
              <Heading as="h3">Before you install for others</Heading>
              <Text>Avalon needs Jira, Jira Service Management and Confluence on the site, and an organization admin to install it (Teamwork Graph permissions require one).</Text>
            </Stack>
          </Box>
        </TabPanel>

        {/* ---- Demo data and developer tools ---- */}
        <TabPanel>
          <Box paddingBlock="space.200">
            <Stack space="space.200">
              {RELEASE_CHECK ? (
                <SectionMessage appearance="information" title="Avalon Release Check">
                  <Text>This test adds synthetic records to PLAT under separate labels. It uses the existing approval field. Reset is disabled on this shared site.</Text>
                </SectionMessage>
              ) : (
                <Text>Seeds synthetic change records, pull requests and deployments with planted control failures. Reset removes only tagged data.</Text>
              )}
              {seed ? (
                <SectionMessage appearance="information" title="Demo data present">
                  <Text>Seed tag {seed.seedTag} in project {seed.projectKey}: {seed.submitted} cases submitted. {seed.verified ? `${seed.matched} of ${seed.verified} verified cases match their expected verdicts.` : 'Not verified yet.'}</Text>
                </SectionMessage>
              ) : (
                <Text>No demo data in this installation.</Text>
              )}
              <ButtonGroup>
                <Button appearance="primary" onClick={run('demoSeed', (r) => r.phase === 'seeded')} isDisabled={!!busy}>Seed demo evidence</Button>
                <Button onClick={run('demoVerify', (r) => r.finished)} isDisabled={!!busy || !seed}>Verify demo</Button>
                {!RELEASE_CHECK && (<Button appearance="danger" onClick={() => setConfirmReset(true)} isDisabled={!!busy || !seed}>Reset demo</Button>)}
              </ButtonGroup>

              {seed && (
                <SectionMessage appearance={seed.releaseVerified === false ? 'warning' : 'information'} title="Release integrity · Synthetic demo data">
                  <Text>{seed.releaseDemoKey
                    ? `Open ${seed.releaseDemoKey} (CHG-102) after running the test. The first deployment matches the approved commit. The second differs. ${seed.releaseVerified === null ? 'Select Verify demo to check the stored evidence.' : seed.releaseVerified ? 'Both results and the push were verified.' : 'Release evidence did not match. Check the linked deployments and re-verify.'}`
                    : 'This seed has no commit evidence. Use a fresh demo installation to try the release comparison. Existing results remain available.'}</Text>
                </SectionMessage>
              )}

              <Heading as="h3">Try changed evidence</Heading>
              <Text>Shows that verdicts come from live evidence. "Request changes" switches the reviewer of the clean demo change (case F01, all controls pass) from approved to changes requested, through the same development-info path a code host uses. Wait about a minute for the graph to update, then select Run test on the Avalon page: C2 fails, and Runs → Compare shows exactly that change. "Restore approval" puts it back. Verify reports F01 as a mismatch while it is switched.</Text>
              <ButtonGroup>
                <Button onClick={run('demoReview', () => true, { mode: 'flip' })} isDisabled={!!busy || !seed}>Request changes on F01</Button>
                <Button onClick={run('demoReview', () => true, { mode: 'restore' })} isDisabled={!!busy || !seed}>Restore approval</Button>
              </ButtonGroup>

              <Heading as="h3">Developer tools</Heading>
              <Text>Used while building Avalon. Not needed for normal use.</Text>
              <ButtonGroup>
                <Button onClick={run('demoSetup')} isDisabled={!!busy}>{RELEASE_CHECK ? 'Find approval field' : 'Set up demo field'}</Button>
                {!RELEASE_CHECK && (<Button onClick={run('demoProbe')} isDisabled={!!busy}>Probe approval edit</Button>)}
                <Button onClick={run('demoVerify', (r) => r.finished, { restart: true })} isDisabled={!!busy}>Re-verify all</Button>
                <Button onClick={run('demoVerify', (r) => r.finished, { restart: 'mismatches' })} isDisabled={!!busy}>Re-verify mismatches</Button>
                <Button onClick={run('runList')} isDisabled={!!busy}>List runs</Button>
              </ButtonGroup>
              {busy && busy !== 'health' && <Spinner label={`Running ${busy}`} />}
              {result && <Code>{JSON.stringify(result, null, 2)}</Code>}
            </Stack>
          </Box>
        </TabPanel>
      </Tabs>

      <ModalTransition>
        {confirmReset && (
          <Modal onClose={() => setConfirmReset(false)}>
            <ModalHeader>
              <ModalTitle appearance="danger">Reset demo data?</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <Text>This deletes the demo change records, work items, pull requests and deployments tagged {seed && seed.seedTag}. Nothing else is touched. Stored test runs are kept.</Text>
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setConfirmReset(false)}>Cancel</Button>
              <Button
                appearance="danger"
                onClick={() => {
                  setConfirmReset(false);
                  run('demoReset', (r) => r.finished)();
                }}
              >
                Reset
              </Button>
            </ModalFooter>
          </Modal>
        )}
      </ModalTransition>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
