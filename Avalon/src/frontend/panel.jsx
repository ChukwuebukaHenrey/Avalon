// Avalon issue panel (UI Kit, brief I3 "Change panel"): shows the latest
// stored verdict for this change record. It reads stored results only; a
// fresh test is run from the Avalon page.
import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Text, Spinner, Lozenge, Stack, Inline, Strong, Link, useProductContext } from '@forge/react';
import { invoke } from '@forge/bridge';

// Status colours (brief I4): pass green, fail red, insufficient grey.
const APPEARANCE = { pass: 'success', fail: 'removed', insufficient: 'default', not_applicable: 'default' };
const LABEL = { pass: 'Pass', fail: 'Fail', insufficient: 'Insufficient evidence', not_applicable: 'Not in scope' };
const CONTROL_NAMES = {
  C1: 'Approved before production',
  C2: 'Peer-reviewed by a non-author',
  C3: 'Segregation of duties',
  C4: 'Deployment traced to change',
};

const Verdict = ({ v }) => <Lozenge appearance={APPEARANCE[v] || 'default'}>{LABEL[v] || v || 'Not tested'}</Lozenge>;

// The global page lives at /jira/apps/<app id>/<environment id>.
const APP_UUID = '5fd1f336-e698-4ba0-a37f-37e30398389b';

const App = () => {
  const context = useProductContext();
  const [state, setState] = useState(null);
  useEffect(() => {
    invoke('changeLatest').then(setState).catch((e) => setState({ ok: false, error: String(e) }));
  }, []);
  if (!state) return <Spinner label="Loading Avalon result" />;
  if (!state.ok) return <Text>Could not load the Avalon result: {state.error}</Text>;
  const r = state.data;
  if (!r) return <Text>Avalon has not tested {state.key || 'this change'} yet. Run a test from the Avalon page.</Text>;
  return (
    <Stack space="space.100">
      <Inline space="space.100" alignBlock="center">
        <Strong>Overall</Strong>
        <Verdict v={r.overall} />
      </Inline>
      {['C1', 'C2', 'C3', 'C4'].map((id) => (
        <Inline key={id} space="space.100" alignBlock="center">
          <Verdict v={r.controls[id]} />
          <Text>
            {id} {CONTROL_NAMES[id]}
          </Text>
        </Inline>
      ))}
      <Text>
        {r.prCount} PR{r.prCount === 1 ? '' : 's'} · {r.productionDeploys} production deploy{r.productionDeploys === 1 ? '' : 's'}
      </Text>
      <Text>
        Last tested {r.evaluatedAt ? new Date(r.evaluatedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'unknown'} (run {r.runId})
      </Text>
      {context && context.environmentId && <Link href={`/jira/apps/${APP_UUID}/${context.environmentId}`}>Open in Avalon</Link>}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
