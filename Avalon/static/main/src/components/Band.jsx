// Brand band (brief I4): black with the yellow logo and wordmark. Row 1 holds
// identity, run status, settings and the period. Row 2 holds what people use
// most: the headline numbers of the run being shown (each opens the Changes
// tab filtered to it), a "jump to change" box, and Run test.
import React, { useState } from 'react';
import Lozenge from '@atlaskit/lozenge';
import { GearSix, MagnifyingGlass, Play, ClockCounterClockwise } from '@phosphor-icons/react';
import { LogoTile, Wordmark } from './Brand.jsx';
import { formatAge, isException, personName } from '../format.js';

function Stat({ value, label, tone, onClick, title }) {
  return (
    <button type="button" className={`band-stat band-stat--${tone}`} onClick={onClick} title={title} disabled={!onClick}>
      <span className="band-stat-value">{value}</span>
      <span className="band-stat-label">{label}</span>
    </button>
  );
}

export default function Band({ status, periodSelect, run, rows, names, busy, canRun, onRun, onSettings, onFilter, onLookup }) {
  const [q, setQ] = useState('');
  const s = (run && run.summary) || null;
  const exceptions = rows.filter(isException).length;
  const when = run ? run.finishedAt || run.startedAt : null;

  const submit = (e) => {
    e.preventDefault();
    if (q.trim()) onLookup(q.trim());
  };

  return (
    <header className="band">
      <div className="band-row">
        <LogoTile />
        <div className="band-id">
          <Wordmark />
          <span className="band-tagline">Change-control testing for production changes</span>
        </div>
        <span className="band-spacer" />
        <div className="band-controls">
          {status && <Lozenge appearance={status.appearance}>{status.label}</Lozenge>}
          <button type="button" className="band-link" onClick={onSettings} title="Avalon settings (Jira admin)">
            <GearSix size={16} weight="duotone" aria-hidden="true" />
            Settings
          </button>
          <div className="period-select">{periodSelect}</div>
        </div>
      </div>

      <div className="band-row band-row--work">
        <div className="band-stats" role="group" aria-label="Results of the run shown">
          {s ? (
            <>
              <Stat value={s.tested ?? 0} label="Tested" tone="plain" onClick={() => onFilter({})} title="All changes in this run" />
              <Stat value={s.pass ?? 0} label="Pass" tone="pass" onClick={() => onFilter({ verdict: 'pass' })} title="Show passing changes" />
              <Stat value={s.fail ?? 0} label="Fail" tone="fail" onClick={() => onFilter({ verdict: 'fail' })} title="Show failing changes" />
              <Stat value={s.insufficient ?? 0} label="Insufficient" tone="insufficient" onClick={() => onFilter({ verdict: 'insufficient' })} title="Show changes with insufficient evidence" />
              <Stat value={exceptions} label="Need attention" tone="brand" onClick={() => onFilter({ exceptions: true })} title="Open the Exceptions tab" />
            </>
          ) : (
            <span className="band-empty">No run for this period yet. Run test to start.</span>
          )}
          {run && (
            <span className="band-fresh" title={new Date(when).toLocaleString()}>
              <ClockCounterClockwise size={14} aria-hidden="true" />
              {run.status === 'running' ? 'Started' : 'Last run'} {formatAge(when)}
              {run.startedBy ? ` by ${personName(names, run.startedBy)}` : ''}
            </span>
          )}
        </div>
        <span className="band-spacer" />
        <form className="band-lookup" onSubmit={submit} role="search">
          <MagnifyingGlass size={16} aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Jump to change, e.g. PLAT-33513 or CHG-118" aria-label="Jump to change" />
        </form>
        <button type="button" className="band-run" onClick={onRun} disabled={busy || !canRun} title={canRun ? 'Test every change in the period now' : 'Finish setup in Avalon settings first'}>
          <Play size={16} weight="fill" aria-hidden="true" />
          {busy ? 'Running…' : 'Run test'}
        </button>
      </div>
    </header>
  );
}
