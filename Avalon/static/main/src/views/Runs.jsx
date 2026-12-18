// Runs tab (brief I3): run history, and a comparison of two runs that lists
// every change whose verdict or evidence hash differs (the "changed input" demo).
import React, { useState } from 'react';
import DynamicTable from '@atlaskit/dynamic-table';
import Button from '@atlaskit/button/new';
import Select from '@atlaskit/select';
import Lozenge from '@atlaskit/lozenge';
import SectionMessage from '@atlaskit/section-message';
import Verdict from '../components/Verdict.jsx';
import { releaseLabel } from '../components/evidenceModel.js';
import { call } from '../api.js';
import { CONTROLS, RUN_STATUS, formatTime, formatDuration, periodLabel, personName } from '../format.js';

/** Changes whose overall verdict, a control verdict, or evidence hash differ between two runs. */
export function compareRuns(a, b) {
  const byKey = (rows) => new Map(rows.map((r) => [r.key, r]));
  const A = byKey(a.rows);
  const B = byKey(b.rows);
  const keys = [...new Set([...A.keys(), ...B.keys()])].sort();
  const out = [];
  for (const key of keys) {
    const x = A.get(key);
    const y = B.get(key);
    if (!x || !y) {
      out.push({ key, before: x || null, after: y || null, what: x ? 'left the population' : 'joined the population' });
      continue;
    }
    const controls = CONTROLS.filter((c) => x.controls[c.id] !== y.controls[c.id]).map((c) => c.id);
    const evidence = x.inputHash !== y.inputHash;
    const from = releaseLabel(x.releaseIntegrity);
    const to = releaseLabel(y.releaseIntegrity);
    if (x.overall !== y.overall || controls.length || evidence || from !== to) {
      const what = [
        controls.length ? `${controls.join(', ')} changed` : null,
        from !== to ? `Release integrity: ${from} → ${to}` : null,
        evidence ? 'evidence changed' : null,
      ].filter(Boolean).join('; ');
      out.push({ key, before: x, after: y, what: what || 'verdict changed' });
    }
  }
  return out;
}

export default function Runs({ runs, names, currentRunId, onOpenRun }) {
  const [pair, setPair] = useState({ a: null, b: null });
  const [cmp, setCmp] = useState(null);
  const options = runs.map((r) => ({ value: r.id, label: `${formatTime(r.startedAt)} · ${periodLabel(r.period)} · ${r.status}` }));

  const compare = async () => {
    setCmp({ loading: true });
    try {
      const [a, b] = await Promise.all([call('runTable', { runId: pair.a }), call('runTable', { runId: pair.b })]);
      setCmp({ diff: compareRuns(a.data, b.data) });
    } catch (e) {
      setCmp({ error: e.message });
    }
  };

  const head = {
    cells: [
      { key: 'started', content: 'Started' },
      { key: 'period', content: 'Period' },
      { key: 'by', content: 'By' },
      { key: 'status', content: 'Status' },
      { key: 'population', content: 'Population' },
      { key: 'results', content: 'Pass / fail / insufficient' },
      { key: 'duration', content: 'Duration' },
      { key: 'open', content: '' },
    ],
  };
  const rows = runs.map((r) => {
    const s = r.summary || {};
    const st = RUN_STATUS[r.status] || { label: r.status, appearance: 'default' };
    return {
      key: r.id,
      cells: [
        { key: 'started', content: formatTime(r.startedAt) },
        { key: 'period', content: periodLabel(r.period) },
        { key: 'by', content: personName(names, r.startedBy) },
        { key: 'status', content: <Lozenge appearance={st.appearance}>{st.label}</Lozenge> },
        { key: 'population', content: r.population },
        { key: 'results', content: s.tested == null ? '—' : `${s.pass} / ${s.fail} / ${s.insufficient}` },
        { key: 'duration', content: r.finishedAt ? formatDuration(r.finishedAt - r.startedAt) : '—' },
        {
          key: 'open',
          content:
            r.id === currentRunId ? (
              <span className="muted">Showing</span>
            ) : (
              <Button appearance="subtle" onClick={() => onOpenRun(r.id)}>
                Show
              </Button>
            ),
        },
      ],
    };
  });

  return (
    <>
      <div className="card">
        <h3 className="card-title">Run history</h3>
        <DynamicTable head={head} rows={rows} rowsPerPage={20} emptyView={<span className="muted">No runs yet.</span>} />
      </div>
      <div className="card">
        <h3 className="card-title">Compare two runs</h3>
        <div className="toolbar">
          <div className="filter" style={{ minWidth: 280 }}>
            <Select inputId="cmp-a" placeholder="Earlier run" options={options} value={options.find((o) => o.value === pair.a) || null} onChange={(o) => setPair({ ...pair, a: o.value })} />
          </div>
          <div className="filter" style={{ minWidth: 280 }}>
            <Select inputId="cmp-b" placeholder="Later run" options={options} value={options.find((o) => o.value === pair.b) || null} onChange={(o) => setPair({ ...pair, b: o.value })} />
          </div>
          <Button onClick={compare} isDisabled={!pair.a || !pair.b || pair.a === pair.b}>
            Compare
          </Button>
        </div>
        {cmp && cmp.loading && <span className="muted">Comparing…</span>}
        {cmp && cmp.error && (
          <SectionMessage appearance="error">
            <p>{cmp.error}</p>
          </SectionMessage>
        )}
        {cmp && cmp.diff && cmp.diff.length === 0 && <span className="muted">No verdict or evidence changed between these runs.</span>}
        {cmp && cmp.diff && cmp.diff.length > 0 && (
          <div className="list">
            {cmp.diff.map((d) => (
              <div key={d.key} className="list-item">
                <strong>{d.key}</strong>
                <Verdict value={d.before && d.before.overall} /> → <Verdict value={d.after && d.after.overall} />
                <span className="muted grow">{d.what}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
