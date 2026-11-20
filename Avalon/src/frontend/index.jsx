// Placeholder page until the Custom UI page (brief I3/I4) lands in step 5.
import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Heading, Text, Spinner, Button, Inline, Stack, Code } from '@forge/react';
import { invoke } from '@forge/bridge';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Calls a step resolver until `done(result)` is true or it fails; reports each result.
async function loop(name, done, onResult, payload) {
  for (let i = 0; i < 200; i++) {
    const r = await invoke(name, i === 0 ? payload : undefined);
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
