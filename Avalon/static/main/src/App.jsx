// Avalon main page (brief I3/I4): app shell with the black brand band, period
// selector and run status chip; tabs Overview · Changes · Exceptions ·
// Workpapers · Runs; coverage and resume banners; and the page-driven run loop.
//
// Why the page drives runs: Teamwork Graph reads only work as the signed-in
// user from UI resolvers, so a run is a series of `runStep` calls made while
// this page is open (HANDOFF §5). Results are stored in Forge SQL, so leaving
// the page only pauses a run; it can be resumed.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Tabs, { Tab, TabList, TabPanel } from '@atlaskit/tabs';
import Select from '@atlaskit/select';
import Button from '@atlaskit/button/new';
import Spinner from '@atlaskit/spinner';
import SectionMessage from '@atlaskit/section-message';
import msgActions from './components/msgActions.jsx';
import { router, view } from '@forge/bridge';
import { call, fetchDisplayNames } from './api.js';
import Band from './components/Band.jsx';
import { RUN_STATUS, periodLabel, recentQuarters } from './format.js';
import Overview from './views/Overview.jsx';
import RunProgress from './views/RunProgress.jsx';
import Changes from './views/Changes.jsx';
import ChangeDetail from './views/ChangeDetail.jsx';
import Exceptions from './views/Exceptions.jsx';
import Workpapers from './views/Workpapers.jsx';
import Runs from './views/Runs.jsx';

const APP_UUID = '5fd1f336-e698-4ba0-a37f-37e30398389b';
const TABS = ['Overview', 'Changes', 'Exceptions', 'Workpapers', 'Runs'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const samePeriod = (a, b) => Boolean(a && b && a.start === b.start && a.end === b.end);
const EMPTY_FILTERS = { search: '', verdict: '', control: '', emergency: '', integrity: '' };

export default function App() {
  const [boot, setBoot] = useState({ loading: true });
  const [period, setPeriod] = useState(null);
  const [table, setTable] = useState(null); // { run, rows } for the run being shown
  const [runs, setRuns] = useState([]);
  const [names, setNames] = useState({});
  const [tab, setTab] = useState(0);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [detailKey, setDetailKey] = useState(null);
  const [progress, setProgress] = useState(null); // set while this page drives a run
  const [error, setError] = useState(null);
  const cancelRef = useRef(false);

  // Adds display names for any account IDs not yet known.
  const requestNames = useCallback(async (ids) => {
    const missing = [...new Set(ids.filter(Boolean))].filter((id) => !(id in names));
    if (!missing.length) return;
    const found = await fetchDisplayNames(missing);
    setNames((prev) => {
      const next = { ...prev, ...found };
      // Remember misses too, so they are not requested again.
      for (const id of missing) if (!(id in next)) next[id] = null;
      return next;
    });
  }, [names]);

  const loadRuns = useCallback(async () => {
    const r = await call('runList');
    setRuns(r.runs || []);
    return r.runs || [];
  }, []);

  const loadTable = useCallback(async (runId) => {
    const r = await call('runTable', { runId });
    setTable(r.data);
    return r.data;
  }, []);

  // First load: setup state, default period and the latest run.
  useEffect(() => {
    (async () => {
      try {
        const [b, list] = await Promise.all([call('bootstrap'), call('runList')]);
        setRuns(list.runs || []);
        setTable(b.latest);
        setPeriod(b.latest ? b.latest.run.period : b.defaultPeriod);
        setBoot({ setup: b.setup, accountId: b.accountId });
      } catch (e) {
        setBoot({ error: e.message });
      }
    })();
  }, []);

  // Names for everyone in the table and run history.
  useEffect(() => {
    const ids = [];
    if (table) for (const r of table.rows) ids.push(r.implementer, r.approver);
    for (const r of runs) ids.push(r.startedBy);
    requestNames(ids);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, runs]);

  // Switching period shows the newest run for that period, if any.
  const choosePeriod = async (p) => {
    setPeriod(p);
    setDetailKey(null);
    const match = runs.find((r) => samePeriod(r.period, p));
    if (!match) {
      setTable(null);
      return;
    }
    try {
      await loadTable(match.id);
    } catch (e) {
      setError(e.message);
    }
  };

  // Steps a run until it stops, with retries on failed steps; refreshes the table as it goes.
  const drive = async (runId, runPeriod, population) => {
    cancelRef.current = false;
    setProgress({ phase: 'evaluate', runId, period: runPeriod, summary: { population } });
    let failures = 0;
    let steps = 0;
    for (;;) {
      if (cancelRef.current) {
        await call('runCancel', { runId });
        break;
      }
      try {
        const step = await call('runStep', { runId });
        failures = 0;
        steps += 1;
        setProgress((p) => ({ ...p, summary: step.summary, notice: null }));
        if (step.status !== 'running') break;
        if (steps % 2 === 0) await loadTable(runId); // live partial results
      } catch (e) {
        failures += 1;
        if (failures >= 4) throw new Error(`The run paused after repeated failures: ${e.message}`);
        const wait = 2 ** failures;
        setProgress((p) => ({ ...p, notice: `A step failed (${e.message}). Retrying in ${wait} s.` }));
        await sleep(wait * 1000);
      }
    }
    setProgress((p) => ({ ...p, phase: 'done' }));
    await Promise.all([loadTable(runId), loadRuns()]);
  };

  const startRun = async () => {
    setError(null);
    setDetailKey(null);
    setProgress({ phase: 'snapshot', period });
    try {
      const start = await call('runStart', { period });
      await drive(start.runId, period, start.population);
    } catch (e) {
      setError(e.message);
      await loadRuns().catch(() => {});
    }
    setProgress(null);
  };

  const resumeRun = async () => {
    setError(null);
    try {
      await drive(table.run.id, table.run.period, table.run.population);
    } catch (e) {
      setError(e.message);
    }
    setProgress(null);
  };

  const cancelStoredRun = async () => {
    try {
      await call('runCancel', { runId: table.run.id });
      await Promise.all([loadTable(table.run.id), loadRuns()]);
    } catch (e) {
      setError(e.message);
    }
  };

  const openSettings = async () => {
    try {
      const ctx = await view.getContext();
      router.navigate(`/jira/settings/apps/${APP_UUID}/${ctx.environmentId}`);
    } catch (e) {
      setError(e.message);
    }
  };

  const openChange = (key) => {
    setDetailKey(key);
    setTab(1);
  };
  // Band numbers: open Changes filtered to that verdict, or the Exceptions tab.
  const bandFilter = (f) => {
    setDetailKey(null);
    if (f.exceptions) {
      setTab(2);
      return;
    }
    setFilters({ ...EMPTY_FILTERS, ...f });
    setTab(1);
  };

  // "Jump to change": an exact key (PLAT-1) or change id in the title (CHG-118)
  // opens the change; anything else becomes the Changes search.
  const lookup = (text) => {
    const q = text.trim().toUpperCase();
    const all = (table && table.rows) || [];
    const token = q.replace(/[^A-Z0-9-]/g, '');
    const hit =
      all.find((r) => r.key.toUpperCase() === q) ||
      (token ? all.find((r) => new RegExp(`(^|\\W)${token}(\\W|$)`).test(String(r.title || '').toUpperCase())) : null);
    if (hit) {
      openChange(hit.key);
      return;
    }
    setDetailKey(null);
    setFilters({ ...EMPTY_FILTERS, search: text.trim() });
    setTab(1);
  };

  const openControl = (controlId) => {
    setFilters({ ...EMPTY_FILTERS, control: controlId });
    setDetailKey(null);
    setTab(1);
  };

  if (boot.loading) {
    return (
      <div className="empty">
        <Spinner size="large" label="Loading Avalon" />
      </div>
    );
  }
  if (boot.error) {
    return (
      <div className="page">
        <SectionMessage appearance="error" title="Avalon could not load">
          <p>{boot.error}</p>
        </SectionMessage>
      </div>
    );
  }

  const busy = Boolean(progress);
  const quarterOptions = recentQuarters().map((p) => ({ value: p, label: periodLabel(p) }));
  const selected = quarterOptions.find((o) => samePeriod(o.value, period)) || (period ? { value: period, label: periodLabel(period) } : null);
  const run = table && table.run;
  const status = busy ? RUN_STATUS.running : run ? RUN_STATUS[run.status] : null;
  const rows = table ? table.rows : [];
  const readProblems = rows.filter((r) => r.status === 'error' || r.readErrors > 0).length;

  return (
    <div className="page">
      <Band
        status={status}
        run={run}
        rows={rows}
        names={names}
        busy={busy}
        canRun={Boolean(boot.setup && boot.setup.approvedByFieldId)}
        onRun={startRun}
        onSettings={openSettings}
        onFilter={bandFilter}
        onLookup={lookup}
        periodSelect={
          <Select
            inputId="period"
            aria-label="Period"
            options={quarterOptions}
            value={selected}
            onChange={(o) => choosePeriod(o.value)}
            isDisabled={busy}
            spacing="compact"
          />
        }
      />

      {error && (
        <SectionMessage appearance="error" title="Something went wrong" actions={msgActions([{ key: 'dismiss', text: 'Dismiss', onClick: () => setError(null) }])}>
          <p>{error}</p>
        </SectionMessage>
      )}

      {!busy && run && run.status === 'running' && (
        <SectionMessage appearance="warning" title="This run is paused">
          <p>
            The run started {new Date(run.startedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })} has {run.summary.pending} change records left. Avalon only runs while this page is open.
          </p>
          <div className="row" style={{ marginTop: 8 }}>
            <Button appearance="primary" onClick={resumeRun}>
              Resume run
            </Button>
            <Button onClick={cancelStoredRun}>Cancel run</Button>
          </div>
        </SectionMessage>
      )}

      {readProblems > 0 && (
        <SectionMessage appearance="warning" title="Coverage is incomplete">
          <p>
            Avalon could not read all the evidence for {readProblems} change record{readProblems === 1 ? '' : 's'}. Those changes are marked insufficient
            evidence, never pass.
          </p>
        </SectionMessage>
      )}

      {table && table.hiddenRows > 0 && (
        <SectionMessage appearance="information" title="Some results are hidden from you">
          <p>
            {table.hiddenRows} change record{table.hiddenRows === 1 ? ' is' : 's are'} in this run but you can't view {table.hiddenRows === 1 ? 'it' : 'them'} in
            Jira, so {table.hiddenRows === 1 ? 'its' : 'their'} results are left out of the lists below. Run totals still count every change.
          </p>
        </SectionMessage>
      )}

      {progress && (
        <RunProgress
          progress={progress}
          onCancel={() => {
            cancelRef.current = true;
            setProgress((p) => ({ ...p, cancelling: true }));
          }}
        />
      )}

      <Tabs id="avalon-tabs" selected={tab} onChange={(i) => setTab(i)}>
        <TabList>
          {TABS.map((t) => (
            <Tab key={t}>{t}</Tab>
          ))}
        </TabList>
        <TabPanel>
          <div className="tab-body">
            <Overview
              table={table}
              names={names}
              setup={boot.setup}
              busy={busy}
              onRun={startRun}
              onOpenControl={openControl}
              onOpenMismatches={() => bandFilter({ integrity: 'mismatch' })}
              onOpenChange={openChange}
              onOpenExceptions={() => setTab(2)}
              onOpenSettings={openSettings}
            />
          </div>
        </TabPanel>
        <TabPanel>
          <div className="tab-body">
            {!table ? (
              <span className="muted">No run for {periodLabel(period)} yet.</span>
            ) : detailKey ? (
              <ChangeDetail runId={run.id} changeKey={detailKey} names={names} requestNames={requestNames} onBack={() => setDetailKey(null)} />
            ) : (
              <Changes rows={rows} names={names} filters={filters} onFilters={setFilters} onOpenChange={setDetailKey} loading={false} />
            )}
          </div>
        </TabPanel>
        <TabPanel>
          <div className="tab-body">
            {table ? <Exceptions key={run.id} runId={run.id} names={names} requestNames={requestNames} onOpenChange={openChange} deployments={table.deployments} /> : <span className="muted">No run for {periodLabel(period)} yet.</span>}
          </div>
        </TabPanel>
        <TabPanel>
          <div className="tab-body">
            <Workpapers key={run ? run.id : 'none'} run={run} names={names} requestNames={requestNames} />
          </div>
        </TabPanel>
        <TabPanel>
          <div className="tab-body">
            <Runs
              runs={runs}
              names={names}
              currentRunId={run && run.id}
              onOpenRun={async (id) => {
                try {
                  const t = await loadTable(id);
                  if (t) setPeriod(t.run.period);
                  setDetailKey(null);
                  setTab(0);
                } catch (e) {
                  setError(e.message);
                }
              }}
            />
          </div>
        </TabPanel>
      </Tabs>
    </div>
  );
}
