// Overview tab (brief I3): scope bar with "Run test", six stat tiles, control
// summary, five newest exceptions, last-run panel, and a first-run state.
import React from 'react';
import Button from '@atlaskit/button/new';
import StatTile from '../components/StatTile.jsx';
import Verdict from '../components/Verdict.jsx';
import { ReleaseWarning } from '../components/ReleaseIntegrity.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Donut from '../components/Donut.jsx';
// Phosphor icons: decorative only, one weight (duotone), coloured by tokens (brief I4).
import {
  Stack as StackIcon,
  RocketLaunch,
  SealCheck,
  WarningOctagon,
  Question,
  LinkBreak,
  Stamp,
  UsersThree,
  Scales,
  TreeStructure,
} from '@phosphor-icons/react';

const CONTROL_ICONS = { C1: Stamp, C2: UsersThree, C3: Scales, C4: TreeStructure };
import { CONTROLS, formatTime, formatDuration, formatAge, periodLabel, personName, isException } from '../format.js';

/** Counts per control over the tested population. */
function controlCounts(rows, id) {
  const tested = rows.filter((r) => r.status === 'done' && r.inPopulation);
  const n = (v) => tested.filter((r) => r.controls[id] === v).length;
  return { pass: n('pass'), fail: n('fail'), insufficient: n('insufficient'), total: tested.length };
}

function ControlSummary({ rows, onOpenControl }) {
  return (
    <div className="card">
      <h3 className="card-title">Controls</h3>
      {CONTROLS.map((c) => {
        const k = controlCounts(rows, c.id);
        const pct = (x) => (k.total ? `${(100 * x) / k.total}%` : '0%');
        return (
          <button key={c.id} type="button" className="control-row" onClick={() => onOpenControl(c.id)} title={`Show changes failing ${c.id}`}>
            <span className="control-id">
              {React.createElement(CONTROL_ICONS[c.id], { size: 18, weight: 'duotone', 'aria-hidden': true })}
              {c.id}
            </span>
            <span>
              <span>{c.name}</span>
              <span className="control-bar" aria-hidden="true">
                <span className="seg-pass" style={{ width: pct(k.pass) }} />
                <span className="seg-fail" style={{ width: pct(k.fail) }} />
                <span className="seg-insufficient" style={{ width: pct(k.insufficient) }} />
              </span>
            </span>
            <span className="counts">
              <Verdict value="pass" /> {k.pass}
              <Verdict value="fail" /> {k.fail}
              <Verdict value="insufficient" /> {k.insufficient}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function VerdictMix({ summary }) {
  const segments = [
    { label: 'Pass', value: summary.pass || 0, className: 'seg-pass' },
    { label: 'Fail', value: summary.fail || 0, className: 'seg-fail' },
    { label: 'Insufficient', value: summary.insufficient || 0, className: 'seg-insufficient' },
    { label: 'Not in scope', value: summary.notInScope || 0, className: 'seg-na' },
  ];
  const total = segments.reduce((n, x) => n + x.value, 0);
  return (
    <div className="card">
      <h3 className="card-title">Verdict mix</h3>
      <Donut segments={segments} centre={summary.population} caption="change records" />
      <div className="legend">
        {segments.map((x) => (
          <React.Fragment key={x.label}>
            <span className={`legend-dot ${x.className}`} />
            <span>{x.label}</span>
            <span className="muted">
              {x.value} ({total ? Math.round((100 * x.value) / total) : 0}%)
            </span>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

function ExceptionsPreview({ rows, names, onOpenChange, onOpenExceptions }) {
  // "Newest" = most recent first production deployment.
  const items = rows
    .filter(isException)
    .sort((a, b) => String(b.firstProductionDeployAt || '').localeCompare(String(a.firstProductionDeployAt || '')))
    .slice(0, 5);
  return (
    <div className="card">
      <div className="row spread">
        <h3 className="card-title">Newest exceptions</h3>
        <Button appearance="subtle" onClick={onOpenExceptions}>
          View all
        </Button>
      </div>
      {items.length === 0 ? (
        <span className="muted">No exceptions in this run.</span>
      ) : (
        <div className="list">
          {items.map((r) => {
            const failing = CONTROLS.filter((c) => r.controls[c.id] === 'fail' || r.controls[c.id] === 'insufficient');
            const first = failing[0];
            return (
              <div key={r.key} className="list-item">
                <Verdict value={r.overall} />
                <div className="grow stack">
                  <button type="button" className="link-button" onClick={() => onOpenChange(r.key)}>
                    {r.key} {r.title ? `· ${r.title}` : ''}
                  </button>
                  <span className="muted">
                    {failing.map((c) => c.id).join(', ')}: {first ? r.reasons[first.id] : ''}
                  </span>
                </div>
                <span className="muted">{personName(names, r.implementer)}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// This is independent of the four controls. Count only rows already filtered
// for the viewer, without relying on the run-wide summary.
function ReleaseSummary({ rows, onOpenChange, onOpenMismatches }) {
  const tested = rows.filter((r) => r.inPopulation && r.status === 'done');
  const affected = tested.filter((r) => r.releaseIntegrity?.status === 'mismatch');
  if (!affected.length) return null;
  const compared = tested.filter((r) => ['match', 'mismatch'].includes(r.releaseIntegrity?.status));
  const one = affected.length === 1;
  return (
    <div className="row release-summary">
      <ReleaseWarning />
      <div className="grow stack-tight">
        <strong>
          {one ? affected[0].key + ' shipped a different commit from the one approved.' : affected.length + ' changes shipped a different commit from the one approved.'}
        </strong>
        <span className="muted">
          {compared.length} of {tested.length} visible changes compared
          {affected.every((r) => r.releaseIntegrity.source === 'synthetic') && ' · Synthetic demo data'}
        </span>
      </div>
      <Button onClick={one ? () => onOpenChange(affected[0].key) : onOpenMismatches}>
        {one ? 'Review ' + affected[0].key : 'View mismatches'}
      </Button>
    </div>
  );
}

function LastRunPanel({ run, names }) {
  const duration = run.finishedAt ? run.finishedAt - run.startedAt : null;
  return (
    <div className="card">
      <h3 className="card-title">Last run</h3>
      <dl className="kv">
        <dt>Period</dt>
        <dd>
          {periodLabel(run.period)} ({run.period.start} to {run.period.end}, end exclusive)
        </dd>
        <dt>Started</dt>
        <dd>
          {formatTime(run.startedAt)} by {personName(names, run.startedBy)}
        </dd>
        <dt>Duration</dt>
        <dd>{run.status === 'running' ? 'Still running' : formatDuration(duration)}</dd>
        <dt>Freshness</dt>
        <dd>{formatAge(run.finishedAt || run.startedAt)}</dd>
        <dt>Run ID</dt>
        <dd className="mono">{run.id}</dd>
        <dt>Population hash</dt>
        <dd className="mono" title={run.snapshotHash}>
          {run.snapshotHash ? `${run.snapshotHash.slice(0, 16)}…` : '—'}
        </dd>
      </dl>
    </div>
  );
}

/** Deployment-side C4: production deployments in the period with no change record. */
function OrphanTile({ deployments }) {
  const d = deployments || { measured: false };
  if (!d.measured) {
    return (
      <StatTile
        tone="neutral"
        icon={LinkBreak}
        label="Deployments with no change record"
        value={null}
        tags={[d.error ? 'Could not search' : 'Not measured in this run']}
        footer={d.error ? 'See the Exceptions tab' : 'Run the test again to measure'}
      />
    );
  }
  const s = d.summary;
  const unread = s.failedToRead + s.pending;
  return (
    <StatTile
      tone={s.orphans ? 'fail' : unread ? 'insufficient' : 'pass'}
      icon={LinkBreak}
      label="Deployments with no change record"
      value={s.orphans}
      tags={[`${s.candidates} deployed work items checked`]}
      footer={unread ? `${unread} could not be read` : `${s.traced} traced to a change`}
    />
  );
}

export default function Overview({ table, names, setup, busy, onRun, onOpenControl, onOpenChange, onOpenMismatches, onOpenExceptions, onOpenSettings }) {
  if (!table) {
    return (
      <div className="card">
        <EmptyState
          title="No test runs yet"
          actions={
            <>
              <Button appearance="primary" onClick={onRun} isDisabled={busy || !setup.approvedByFieldId}>
                Run test
              </Button>
              <Button onClick={onOpenSettings}>{setup.approvedByFieldId ? 'Settings' : 'Configure scope'}</Button>
            </>
          }
        >
          Avalon tests every production change in a period against four controls: approval before production, independent peer review,
          segregation of duties and deployment traceability.{' '}
          {setup.approvedByFieldId
            ? 'Run a test for the selected period to see results here.'
            : 'First configure the scope in Avalon settings, or seed demo evidence there.'}
        </EmptyState>
      </div>
    );
  }

  const { run, rows } = table;
  const s = run.summary || {};
  const productionDeploys = rows.reduce((n, r) => n + (r.productionDeploys || 0), 0);
  const share = (n) => (s.tested ? `${Math.round((100 * (n || 0)) / s.tested)}%` : '0%');
  return (
    <>
      <div className="card">
        <div className="row spread">
          <div className="stack">
            <span className="card-title">
              {periodLabel(run.period)} · {s.population} change records in scope
            </span>
            <span className="muted mono">{run.jql}</span>
          </div>
          <Button appearance="primary" onClick={onRun} isDisabled={busy}>
            Run test
          </Button>
        </div>
      </div>

      <div className="tiles">
        <StatTile
          tone="brand"
          icon={StackIcon}
          label="Population"
          value={s.population}
          tags={[periodLabel(run.period), `${s.tested} tested`]}
          footer={`${s.notInScope} not deployed`}
        />
        <StatTile
          tone="info"
          icon={RocketLaunch}
          label="Production deployments"
          value={productionDeploys}
          tags={[`${s.tested} changes`]}
          footer="Across tested changes"
        />
        <StatTile tone="pass" icon={SealCheck} label="Passed" value={s.pass} tags={['All 4 controls']} footer={`${share(s.pass)} of tested`} />
        <StatTile tone="fail" icon={WarningOctagon} label="Failed" value={s.fail} tags={['Needs follow-up']} footer={`${share(s.fail)} of tested`} />
        <StatTile
          tone="insufficient"
          icon={Question}
          label="Insufficient evidence"
          value={s.insufficient}
          tags={['Never a pass']}
          footer={`${share(s.insufficient)} of tested`}
        />
        <OrphanTile deployments={table.deployments} />
      </div>

      <ReleaseSummary rows={rows} onOpenChange={onOpenChange} onOpenMismatches={onOpenMismatches} />

      <div className="grid-3">
        <ControlSummary rows={rows} onOpenControl={onOpenControl} />
        <VerdictMix summary={s} />
        <LastRunPanel run={run} names={names} />
      </div>

      <ExceptionsPreview rows={rows} names={names} onOpenChange={onOpenChange} onOpenExceptions={onOpenExceptions} />
    </>
  );
}
