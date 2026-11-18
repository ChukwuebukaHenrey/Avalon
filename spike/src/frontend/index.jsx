import React, { useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  CodeBlock,
  Heading,
  Inline,
  Label,
  SectionMessage,
  Stack,
  Text,
  Textfield,
  TextArea,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const pretty = (o) => JSON.stringify(o, null, 2);

function App() {
  const [projectKey, setProjectKey] = useState('PLAT');
  const [issueKey, setIssueKey] = useState('');
  const [raw, setRaw] = useState('{ echo(myString: "hi") }');
  const [busy, setBusy] = useState(null);
  const [seedResult, setSeedResult] = useState(null);
  const [queryResult, setQueryResult] = useState(null);
  const [rawResult, setRawResult] = useState(null);

  const run = async (name, fn) => {
    setBusy(name);
    try {
      await fn();
    } finally {
      setBusy(null);
    }
  };

  const doSeed = () =>
    run('seed', async () => {
      const r = await invoke('seed', { projectKey, issueKey: issueKey || null });
      setSeedResult(r);
      if (r.ok) setIssueKey(r.issue.key);
    });

  const doQuery = () =>
    run('query', async () => {
      setQueryResult(await invoke('query', { issueKey }));
    });

  const doRaw = () =>
    run('raw', async () => {
      setRawResult(await invoke('raw', { query: raw, variables: {} }));
    });

  return (
    <Stack space="space.300">
      <Heading as="h2">Avalon: Teamwork Graph round-trip spike</Heading>
      <SectionMessage appearance="information">
        <Text>
          1. Seed creates a work item, one PR (author A, reviewer B approved, reviewer C requested changes) and one
          production deployment. 2. Query reads them back through Teamwork Graph as you. Run Query again every few
          minutes until both appear; each run is logged.
        </Text>
      </SectionMessage>

      <Box>
        <Inline space="space.200" alignBlock="end">
          <Stack>
            <Label labelFor="project">Project key</Label>
            <Textfield id="project" value={projectKey} onChange={(e) => setProjectKey(e.target.value)} />
          </Stack>
          <Stack>
            <Label labelFor="issue">Work item key (blank = create new)</Label>
            <Textfield id="issue" value={issueKey} onChange={(e) => setIssueKey(e.target.value)} />
          </Stack>
          <Button appearance="primary" onClick={doSeed} isLoading={busy === 'seed'} isDisabled={!!busy}>
            Seed
          </Button>
          <Button onClick={doQuery} isLoading={busy === 'query'} isDisabled={!!busy || !issueKey}>
            Query Teamwork Graph
          </Button>
        </Inline>
      </Box>

      {queryResult && queryResult.ok && (
        <SectionMessage appearance={queryResult.summary.prCount && queryResult.summary.deploymentCount ? 'success' : 'warning'}>
          <Text>
            {queryResult.issueKey}: {queryResult.summary.prCount} PR(s), {queryResult.summary.reviewerCount} reviewer(s){' '}
            [{queryResult.summary.reviewerStatuses.join(', ')}], {queryResult.summary.deploymentCount} deployment(s).{' '}
            {queryResult.secondsSinceSeed != null ? `${queryResult.secondsSinceSeed}s after seeding.` : ''}
          </Text>
        </SectionMessage>
      )}
      {queryResult && (
        <Stack>
          <Heading as="h3">Query result</Heading>
          <CodeBlock language="json" text={pretty(queryResult.ok ? { summary: queryResult.summary, ...queryResult } : queryResult)} />
        </Stack>
      )}
      {seedResult && (
        <Stack>
          <Heading as="h3">Seed result</Heading>
          <CodeBlock language="json" text={pretty(seedResult)} />
        </Stack>
      )}

      <Stack>
        <Heading as="h3">Raw Teamwork Graph query (as you)</Heading>
        <TextArea value={raw} onChange={(e) => setRaw(e.target.value)} />
        <Box>
          <Button onClick={doRaw} isLoading={busy === 'raw'} isDisabled={!!busy}>
            Run raw query
          </Button>
        </Box>
        {rawResult && <CodeBlock language="json" text={pretty(rawResult)} />}
      </Stack>
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
