// Workpapers tab (brief I3): sample builder (size, seed, population snapshot)
// with a preview, publish to a chosen Confluence space, and the list of
// published workpapers with an integrity status (unchanged since publishing,
// modified, or missing). The backend draws the sample and renders the page
// from the stored run (src/lib/workpapers.js); the page only chooses inputs.
import React, { useEffect, useState } from 'react';
import Button from '@atlaskit/button/new';
import Textfield from '@atlaskit/textfield';
import Select from '@atlaskit/select';
import DynamicTable from '@atlaskit/dynamic-table';
import Lozenge from '@atlaskit/lozenge';
import Spinner from '@atlaskit/spinner';
import SectionMessage from '@atlaskit/section-message';
import msgActions from '../components/msgActions.jsx';
import { router } from '@forge/bridge';
import Verdict from '../components/Verdict.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { call } from '../api.js';
import { CONTROLS, formatTime, periodLabel, personName } from '../format.js';

const INTEGRITY = {
  unchanged: { label: 'Unchanged since publishing', appearance: 'success' },
  modified: { label: 'Modified after publishing', appearance: 'removed' },
  missing: { label: 'Page missing', appearance: 'removed' },
  checking: { label: 'Checking', appearance: 'inprogress' },
  error: { label: 'Could not check', appearance: 'default' },
};
const AUTO_CHECK = 10;
const randomSeed = () => String(10000000 + Math.floor(Math.random() * 90000000));
const short = (hash) => (hash ? `${hash.slice(0, 12)}…` : '—');

function SamplePreview({ preview }) {
  const head = {
    cells: [
      // Fixed percentage widths: auto layout made C2/C3 wider than C1/C4
      // because only they ever hold an "Insufficient" lozenge.
      { key: 'draw', content: '#', width: 4 },
      { key: 'key', content: 'Change', width: 46 },
      ...CONTROLS.map((c) => ({ key: c.id, content: <span title={c.name}>{c.id}</span>, width: 10 })),
      { key: 'overall', content: 'Verdict', width: 10 },
    ],
  };
  const rows = preview.rows.map((r) => ({
    key: r.key,
    cells: [
      { key: 'draw', content: r.draw },
      {
        key: 'key',
        content: (
          <span className="cell-title">
            <span className="key">{r.key}</span>
            <span className="muted">{r.hidden ? "Hidden: you can't view this change in Jira" : r.title || ''}</span>
          </span>
        ),
      },
      ...CONTROLS.map((c) => ({ key: c.id, content: r.hidden ? '—' : <Verdict value={r.controls[c.id]} /> })),
      { key: 'overall', content: r.hidden ? '—' : <Verdict value={r.overall} bold /> },
    ],
  }));
  return <DynamicTable head={head} rows={rows} rowsPerPage={25} defaultPage={1} />;
}

function Published({ list, integrity, onCheck, names }) {
  if (!list.length) return <span className="muted">No workpapers published yet.</span>;
  const head = {
    cells: [
      { key: 'title', content: 'Workpaper' },
      { key: 'sample', content: 'Sample' },
      { key: 'by', content: 'Published' },
      { key: 'hash', content: 'Content hash' },
      { key: 'status', content: 'Integrity' },
    ],
  };
  const rows = list.map((w) => {
    const st = integrity[w.id];
    const look = INTEGRITY[st ? st.status : ''] || null;
    return {
      key: w.id,
      cells: [
        {
          key: 'title',
          content: (
            <span className="cell-title">
              {w.pageUrl ? (
                <button type="button" className="link-button" onClick={() => router.open(w.pageUrl)}>
                  {w.title}
                </button>
              ) : (
                <span>{w.title}</span>
              )}
              <span className="muted">
                {w.spaceKey} · {w.runId}
              </span>
            </span>
          ),
        },
        { key: 'sample', content: `${w.sampleSize} of ${w.frameSize} · seed ${w.seed}` },
        { key: 'by', content: `${personName(names, w.publishedBy)} · ${formatTime(w.publishedAt)}` },
        { key: 'hash', content: <span className="mono" title={w.contentHash}>{short(w.contentHash)}</span> },
        {
          key: 'status',
          content: (
            <span className="stack" style={{ alignItems: 'flex-start' }}>
              {look ? <Lozenge appearance={look.appearance}>{look.label}</Lozenge> : <span className="muted">Not checked</span>}
              {st && st.status === 'modified' && st.currentVersion != null && (
                <span className="muted">
                  version {st.publishedVersion} → {st.currentVersion}
                </span>
              )}
              <Button appearance="subtle" spacing="compact" isDisabled={st && st.status === 'checking'} onClick={() => onCheck(w.id)}>
                Check now
              </Button>
            </span>
          ),
        },
      ],
    };
  });
  return <DynamicTable head={head} rows={rows} rowsPerPage={10} defaultPage={1} />;
}

export default function Workpapers({ run, names, requestNames }) {
  const tested = run && run.summary ? run.summary.tested : 0;
  const [size, setSize] = useState(String(Math.min(25, tested || 25)));
  const [seed, setSeed] = useState(randomSeed);
  const [preview, setPreview] = useState(null);
  const [spaces, setSpaces] = useState(null);
  const [space, setSpace] = useState(null);
  const [busy, setBusy] = useState(null); // 'preview' | 'publish'
  const [error, setError] = useState(null);
  const [published, setPublished] = useState(null);
  const [list, setList] = useState([]);
  const [integrity, setIntegrity] = useState({});

  const check = async (id) => {
    setIntegrity((prev) => ({ ...prev, [id]: { status: 'checking' } }));
    try {
      const r = await call('workpaperCheck', { id });
      setIntegrity((prev) => ({ ...prev, [id]: r }));
    } catch (e) {
      setIntegrity((prev) => ({ ...prev, [id]: { status: 'error', error: e.message } }));
    }
  };

  const loadList = async (autoCheck) => {
    const r = await call('workpaperList');
    setList(r.workpapers);
    if (requestNames) requestNames(r.workpapers.map((w) => w.publishedBy));
    if (autoCheck) r.workpapers.slice(0, AUTO_CHECK).forEach((w) => check(w.id));
  };

  useEffect(() => {
    loadList(true).catch((e) => setError(e.message));
    call('confluenceSpaces')
      .then((r) => {
        setSpaces(r.spaces);
        if (r.spaces.length === 1) setSpace(r.spaces[0]);
      })
      .catch((e) => {
        setSpaces([]);
        setError(`Could not list Confluence spaces: ${e.message}`);
      });
    // Runs once per mount; App remounts this tab for a new run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A preview belongs to one size and seed; editing either clears it.
  const edit = (setter) => (e) => {
    setter(e.target.value);
    setPreview(null);
    setPublished(null);
  };

  const doPreview = async () => {
    setBusy('preview');
    setError(null);
    setPublished(null);
    try {
      const r = await call('samplePreview', { runId: run.id, size: Number(size), seed });
      setSeed(r.seed);
      setPreview(r);
      requestNames && requestNames(r.rows.flatMap((x) => [x.implementer, x.approver]));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  const doPublish = async () => {
    setBusy('publish');
    setError(null);
    try {
      const r = await call('workpaperPublish', { runId: run.id, size: preview.size, seed: preview.seed, spaceId: space.id });
      setPublished(r.workpaper);
      await loadList(false);
      check(r.workpaper.id);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  if (!run) {
    return (
      <div className="card">
        <EmptyState title="No run to sample yet">Run the test for a period first. A workpaper samples a finished run.</EmptyState>
      </div>
    );
  }
  const finished = run.status === 'finished';
  const spaceOptions = (spaces || []).map((s) => ({ value: s.id, label: `${s.name} (${s.key})`, space: s }));

  return (
    <div className="stack">
      {error && (
        <SectionMessage appearance="error" title="That didn't work">
          {error}
        </SectionMessage>
      )}

      <div className="card">
        <h3 className="card-title">Sample builder</h3>
        <dl className="kv">
          <dt>Run</dt>
          <dd>
            <span className="mono">{run.id}</span> · {periodLabel(run.period)} · {formatTime(run.finishedAt)}
          </dd>
          <dt>Tested population</dt>
          <dd>{tested} changes</dd>
          <dt>Population snapshot</dt>
          <dd className="mono" title={run.snapshotHash}>
            {short(run.snapshotHash)}
          </dd>
        </dl>
        {!finished && (
          <SectionMessage appearance="warning" title="This run is not finished">
            Finish or rerun the test before sampling it.
          </SectionMessage>
        )}
        <div className="toolbar wp-inputs">
          <div className="wp-field">
            <label className="muted" htmlFor="wp-size">
              Sample size
            </label>
            <Textfield id="wp-size" type="number" min={1} max={tested || 1} value={size} onChange={edit(setSize)} />
          </div>
          <div className="wp-field">
            <label className="muted" htmlFor="wp-seed">
              Seed
            </label>
            <Textfield id="wp-seed" value={seed} onChange={edit(setSeed)} />
          </div>
          <Button
            onClick={() => {
              setSeed(randomSeed());
              setPreview(null);
              setPublished(null);
            }}
          >
            New seed
          </Button>
          <Button appearance="primary" isDisabled={!finished || busy !== null} onClick={doPreview}>
            Preview sample
          </Button>
          {busy === 'preview' && <Spinner size="small" label="Drawing sample" />}
        </div>
        <span className="muted">
          Each tested change is ranked by SHA-256 of "seed:change key"; the lowest ranks form the sample. The same seed and run always give the same
          sample.
        </span>
      </div>

      {preview && (
        <div className="card">
          <div className="row spread">
            <h3 className="card-title">
              Sample: {preview.size} of {preview.frameSize} · seed <span className="mono">{preview.seed}</span>
            </h3>
            <span className="muted mono" title={preview.frameHash}>
              population {short(preview.frameHash)}
            </span>
          </div>
          <SamplePreview preview={preview} />
          <div className="toolbar">
            <div className="filter wp-space">
              <Select
                inputId="wp-space"
                aria-label="Confluence space"
                placeholder={spaces === null ? 'Loading spaces…' : 'Choose a Confluence space'}
                options={spaceOptions}
                value={space ? spaceOptions.find((o) => o.value === space.id) : null}
                onChange={(o) => setSpace(o.space)}
              />
            </div>
            <Button appearance="primary" isDisabled={!space || busy !== null} onClick={doPublish}>
              Publish workpaper
            </Button>
            {busy === 'publish' && <Spinner size="small" label="Publishing" />}
          </div>
          {published && (
            <SectionMessage
              appearance="success"
              title="Workpaper published"
              actions={msgActions(published.pageUrl ? [{ key: 'open', text: 'Open in Confluence', onClick: () => router.open(published.pageUrl) }] : [])}
            >
              {published.title}. Content hash <span className="mono">{published.contentHash}</span>.
            </SectionMessage>
          )}
        </div>
      )}

      <div className="card">
        <h3 className="card-title">Published workpapers</h3>
        <Published list={list} integrity={integrity} onCheck={check} names={names} />
      </div>
    </div>
  );
}
