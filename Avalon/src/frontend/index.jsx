// Placeholder page until the Custom UI page (brief I3/I4) lands in step 5.
import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Heading, Text, Spinner, Button, Inline, Stack, Code } from '@forge/react';
import { invoke } from '@forge/bridge';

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

const App = () => {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [result, setResult] = useState(null);
  useEffect(() => {
    invoke('getStatus').then(setStatus).catch((e) => setError(String(e)));
  }, []);
  const run = (name, done = () => true, payload) => async () => {
    setBusy(name);
    setResult(null);
    try {
      await loop(name, done, setResult, payload);
    } catch (e) {
      setResult({ ok: false, error: String(e) });
    }
    setBusy(null);
  };
  // Starts a run for the current quarter, then steps it until finished.
  const testRun = async () => {
    setBusy('test run');
    setResult(null);
    try {
      const start = await invoke('runStart', {});
      setResult(start);
      if (start.ok) {
        const end = await loop('runStep', (r) => r.status !== 'running', setResult, { runId: start.runId }, true);
        if (end && end.ok) {
          const detail = await invoke('runGet', { runId: start.runId });
          const rows = (detail.data && detail.data.rows) || [];
          setResult({ ...end, rows: rows.map((r) => `${r.change_key} ${r.overall} C1:${r.c1} C2:${r.c2} C3:${r.c3} C4:${r.c4}`) });
        }
      }
    } catch (e) {
      setResult({ ok: false, error: String(e) });
    }
    setBusy(null);
  };
  if (error) return <Text>Could not load Avalon: {error}</Text>;
  if (!status) return <Spinner label="Loading Avalon" />;
  return (
    <Stack space="space.150">
      <Heading as="h2">Avalon</Heading>
      <Text>Control engine loaded. Verdicts: {status.engine.verdicts.join(', ')}.</Text>
      <Text>Approved by field: {status.settings.approvedByFieldId || 'not set'}</Text>
      <Inline space="space.100">
        <Button onClick={run('demoSetup')} isDisabled={!!busy}>1. Set up demo field</Button>
        <Button onClick={run('demoProbe')} isDisabled={!!busy}>2. Probe approval edit</Button>
      </Inline>
      <Inline space="space.100">
        <Button appearance="primary" onClick={run('demoSeed', (r) => r.phase === 'seeded')} isDisabled={!!busy}>3. Seed demo</Button>
        <Button onClick={run('demoVerify', (r) => r.finished)} isDisabled={!!busy}>4. Verify live</Button>
        <Button onClick={run('demoVerify', (r) => r.finished, { restart: true })} isDisabled={!!busy}>Re-verify all</Button>
        <Button onClick={run('demoVerify', (r) => r.finished, { restart: 'mismatches' })} isDisabled={!!busy}>Re-verify mismatches</Button>
        <Button appearance="danger" onClick={run('demoReset', (r) => r.finished)} isDisabled={!!busy}>Reset demo</Button>
      </Inline>
      <Inline space="space.100">
        <Button appearance="primary" onClick={testRun} isDisabled={!!busy}>Run test (this quarter)</Button>
        <Button onClick={run('runList')} isDisabled={!!busy}>List runs</Button>
      </Inline>
      {busy && <Spinner label={`Running ${busy}`} />}
      {result && <Code>{JSON.stringify(result, null, 2)}</Code>}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
