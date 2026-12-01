// Exceptions tab (brief I3): every failed or insufficient control, grouped by
// control, with reason, owner (implementer) and status (open, follow-up
// created, risk accepted). Bulk "Create follow-ups" makes one Jira item per
// selected exception, as the user; "Accept risk" records why; "Export CSV"
// downloads the run's exceptions. The state lives in Forge SQL per change and
// control, so it carries over to later runs (src/lib/followups.js).
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Button from '@atlaskit/button/new';
import Select from '@atlaskit/select';
import Lozenge from '@atlaskit/lozenge';
import Spinner from '@atlaskit/spinner';
import SectionMessage from '@atlaskit/section-message';
import msgActions from '../components/msgActions.jsx';
import { router } from '@forge/bridge';
import Verdict from '../components/Verdict.jsx';
import { call } from '../api.js';
import { CONTROLS, formatTime, personName, readableReason, reasonAccountIds } from '../format.js';

const STATUS = {
  open: { label: 'Open', appearance: 'new' },
  follow_up: { label: 'Follow-up created', appearance: 'inprogress' },
  risk_accepted: { label: 'Risk accepted', appearance: 'default' },
};
const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  ...Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label })),
];
const idOf = (i) => `${i.changeKey}|${i.control}`;
const canFollowUp = (i) => i.status === 'open' && !i.followUpKey;

// Starts a browser download; returns false when the frame blocks it.
function download(filename, text) {
  try {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

function RiskForm({ item, onSave, onCancel, saving }) {
  const [note, setNote] = useState(item.note || '');
  return (
    <div className="stack exc-form">
      <label className="muted" htmlFor={`note-${idOf(item)}`}>
        Why is this risk accepted? (recorded with your name and the time)
      </label>
      <textarea id={`note-${idOf(item)}`} className="exc-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="row">
        <Button appearance="primary" isDisabled={saving || note.trim().length < 10} onClick={() => onSave(note)}>
          Accept risk
        </Button>
        <Button appearance="subtle" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function ExceptionRow({ item, names, selected, onToggle, editing, onEdit, onSave, onReopen, saving, onOpenChange }) {
  const s = STATUS[item.status] || STATUS.open;
  return (
    <div className="list-item">
      <input
        type="checkbox"
        className="exc-check"
        aria-label={`Select ${item.changeKey} ${item.control}`}
        checked={selected}
        disabled={!canFollowUp(item)}
        onChange={onToggle}
      />
      <Verdict value={item.verdict} />
      <div className="grow stack">
        <button type="button" className="link-button" onClick={() => onOpenChange(item.changeKey)}>
          {item.changeKey} {item.title ? `· ${item.title}` : ''}
        </button>
        <span className="muted" title={`Stored reason: ${item.reason}`}>
          {readableReason(item.reason, names)}
        </span>
        {item.status === 'risk_accepted' && item.note && (
          <span className="exc-noted">
            “{item.note}” · {personName(names, item.updatedBy)}, {formatTime(item.updatedAt)}
          </span>
        )}
        {editing && <RiskForm item={item} saving={saving} onSave={onSave} onCancel={() => onEdit(false)} />}
      </div>
      <div className="stack exc-side">
        <span>{personName(names, item.implementer)}</span>
        <Lozenge appearance={s.appearance}>{s.label}</Lozenge>
        {item.followUpKey && (
          <button type="button" className="link-button" onClick={() => router.open(`/browse/${item.followUpKey}`)}>
            {item.followUpKey}
          </button>
        )}
        {item.status === 'open' && !editing && (
          <Button appearance="subtle" spacing="compact" onClick={() => onEdit(true)}>
            Accept risk
          </Button>
        )}
        {item.status === 'risk_accepted' && (
          <Button appearance="subtle" spacing="compact" isDisabled={saving} onClick={onReopen}>
            Reopen
          </Button>
        )}
      </div>
    </div>
  );
}

/** Deployment-side C4: production deployments in the period with no change record. */
function OrphanDeployments({ deployments }) {
  const d = deployments;
  if (!d) return null;
  const open = (key) => router.open(`/browse/${key}`);
  return (
    <div className="card">
      <h3 className="card-title">C4 · Production deployments with no change record</h3>
      {!d.measured ? (
        <span className="muted">
          {d.error ? `Avalon could not search for deployed work items: ${d.error}` : 'Not measured in this run. Run the test again to measure it.'}
        </span>
      ) : (
        <>
          <span className="muted">
            {d.summary.candidates} deployed work items in the deployment scope were checked: {d.summary.traced} trace to a change record,{' '}
            {d.summary.untracedWorkItems} don't. Scope: <span className="mono">{d.jql}</span>
          </span>
          {d.orphans.length === 0 ? (
            <p>No production deployment in the period is missing a change record.</p>
          ) : (
            <table className="orphans">
              <thead>
                <tr>
                  <th>Work item</th>
                  <th>Deployment</th>
                  <th>Environment</th>
                  <th>Deployed</th>
                  <th>C4</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {d.orphans.map((o) => (
                  <tr key={`${o.workKey}-${o.id}`}>
                    <td>
                      <Button appearance="link" spacing="none" onClick={() => open(o.workKey)}>
                        {o.workKey}
                      </Button>
                      <div className="muted">{o.workTitle || ''}</div>
                    </td>
                    <td>{o.name}</td>
                    <td>{o.environmentType}</td>
                    <td>{formatTime(o.at)}</td>
                    <td>
                      <Verdict value={o.verdict} />
                    </td>
                    <td>{o.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {d.errors && d.errors.length > 0 && (
            <SectionMessage appearance="warning" title="Some deployed work items could not be read">
              <p>{d.errors.map((e) => `${e.workKey}: ${e.error}`).join(' · ')}</p>
            </SectionMessage>
          )}
        </>
      )}
    </div>
  );
}

export default function Exceptions({ runId, names, requestNames, onOpenChange, deployments }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [creating, setCreating] = useState(null); // { done, total }
  const [outcome, setOutcome] = useState(null);
  const [csv, setCsv] = useState(null); // { filename, csv, count, downloaded, show }

  const load = useCallback(async () => {
    try {
      const r = await call('exceptionsGet', { runId });
      setData(r);
      setError(null);
      if (requestNames) requestNames(r.items.flatMap((i) => [i.implementer, i.updatedBy, ...reasonAccountIds(i.reason)]));
    } catch (e) {
      setError(e.message);
    }
    // requestNames changes identity as names load; reloading on that would loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId]);

  useEffect(() => {
    setData(null);
    setSelected(new Set());
    setOutcome(null);
    setCsv(null);
    load();
  }, [load]);

  const items = data ? data.items : [];
  const shown = useMemo(() => items.filter((i) => !statusFilter || i.status === statusFilter), [items, statusFilter]);
  const openItems = items.filter(canFollowUp);
  const chosen = items.filter((i) => selected.has(idOf(i)) && canFollowUp(i));

  const toggle = (item) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(idOf(item))) next.delete(idOf(item));
      else next.add(idOf(item));
      return next;
    });

  const saveState = async (item, status, note) => {
    setSaving(true);
    try {
      await call('exceptionUpdate', { changeKey: item.changeKey, control: item.control, status, note });
      setEditing(null);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const createFollowUps = async () => {
    setConfirming(false);
    setOutcome(null);
    let remaining = chosen.map((i) => ({ changeKey: i.changeKey, control: i.control }));
    const total = remaining.length;
    const all = { created: [], skipped: [], failed: [] };
    setCreating({ done: 0, total });
    try {
      while (remaining.length) {
        const r = await call('followUpCreate', { runId, targets: remaining });
        all.created.push(...r.created);
        all.skipped.push(...r.skipped);
        all.failed.push(...r.failed);
        // Guard against a call that made no progress.
        if (r.remaining.length >= remaining.length) break;
        remaining = r.remaining;
        setCreating({ done: total - remaining.length, total });
      }
    } catch (e) {
      all.failed.push({ changeKey: '', control: '', error: e.message });
    }
    setCreating(null);
    setSelected(new Set());
    setOutcome(all);
    await load();
  };

  const exportCsv = async () => {
    try {
      const r = await call('exceptionsCsv', { runId, names });
      setCsv({ ...r, downloaded: download(r.filename, r.csv), show: false });
    } catch (e) {
      setError(e.message);
    }
  };

  if (error && !data) return <SectionMessage appearance="error" title="Could not load exceptions">{error}</SectionMessage>;
  if (!data) return <Spinner label="Loading exceptions" />;

  const counts = data.counts;
  const groups = CONTROLS.map((c) => ({ control: c, items: shown.filter((i) => i.control === c.id) })).filter((g) => g.items.length);

  return (
    <div className="stack exc">
      {error && (
        <SectionMessage appearance="error" title="That didn't work">
          {error}
        </SectionMessage>
      )}

      <OrphanDeployments deployments={deployments} />

      <div className="card">
        <div className="toolbar">
          <span className="exc-count">
            <strong>{counts.total}</strong> exceptions · {counts.open} open · {counts.follow_up} follow-up created · {counts.risk_accepted} risk accepted
          </span>
          <div className="filter">
            <Select
              inputId="exc-status"
              aria-label="Filter by status"
              options={STATUS_OPTIONS}
              value={STATUS_OPTIONS.find((o) => o.value === statusFilter)}
              onChange={(o) => setStatusFilter(o.value)}
            />
          </div>
          <span className="grow-space" />
          <Button
            isDisabled={!openItems.length || Boolean(creating)}
            onClick={() => setSelected(selected.size === openItems.length ? new Set() : new Set(openItems.map(idOf)))}
          >
            {selected.size && selected.size === openItems.length ? 'Clear selection' : 'Select all open'}
          </Button>
          <Button appearance="primary" isDisabled={!chosen.length || Boolean(creating)} onClick={() => setConfirming(true)}>
            Create follow-ups{chosen.length ? ` (${chosen.length})` : ''}
          </Button>
          <Button isDisabled={!counts.total} onClick={exportCsv}>
            Export CSV
          </Button>
        </div>

        {confirming && (
          <SectionMessage
            appearance="information"
            title={`Create ${chosen.length} Jira follow-up item${chosen.length === 1 ? '' : 's'}?`}
            actions={msgActions([
              { key: 'yes', text: 'Create', onClick: createFollowUps },
              { key: 'no', text: 'Cancel', onClick: () => setConfirming(false) },
            ])}
          >
            Each item is created as you, labelled avalon-followup, linked to its change record, and holds the verdict
            and reason word for word. They go to the project set in Avalon settings, or to each change record's project.
          </SectionMessage>
        )}
        {creating && <Spinner label={`Creating follow-ups ${creating.done} of ${creating.total}`} />}
        {outcome && (
          <SectionMessage
            appearance={outcome.failed.length ? 'warning' : 'success'}
            title={`${outcome.created.length} follow-up${outcome.created.length === 1 ? '' : 's'} created`}
          >
            <div className="stack">
              {outcome.created.length > 0 && <span>{outcome.created.map((c) => `${c.key} (${c.changeKey} ${c.control})`).join(', ')}</span>}
              {outcome.created.filter((c) => c.linkError).map((c) => (
                <span key={c.key}>{c.key} was created but not linked: {c.linkError}</span>
              ))}
              {outcome.skipped.map((s) => (
                <span key={`${s.changeKey}${s.control}`}>Skipped {s.changeKey} {s.control}: {s.reason}</span>
              ))}
              {outcome.failed.map((f, n) => (
                <span key={n}>Failed {f.changeKey} {f.control}: {f.error}</span>
              ))}
            </div>
          </SectionMessage>
        )}
        {csv && (
          <SectionMessage
            appearance="success"
            title={`${csv.count} exceptions exported as ${csv.filename}`}
            actions={msgActions([{ key: 'show', text: csv.show ? 'Hide CSV' : 'Show CSV to copy', onClick: () => setCsv({ ...csv, show: !csv.show }) }])}
          >
            {csv.downloaded ? 'If the download did not start, show the CSV and copy it.' : 'Your browser blocked the download. Show the CSV and copy it.'}
            {csv.show && <textarea className="exc-csv" readOnly rows={8} value={csv.csv} onFocus={(e) => e.target.select()} />}
          </SectionMessage>
        )}
      </div>

      {counts.total === 0 ? (
        <div className="card">
          <span className="muted">No exceptions in this run.</span>
        </div>
      ) : groups.length === 0 ? (
        <div className="card">
          <span className="muted">No exceptions with this status.</span>
        </div>
      ) : (
        groups.map(({ control, items: list }) => (
          <div key={control.id} className="card">
            <h3 className="card-title">
              {control.id} {control.name} · {list.length}
            </h3>
            <div className="list">
              {list.map((item) => (
                <ExceptionRow
                  key={idOf(item)}
                  item={item}
                  names={names}
                  selected={selected.has(idOf(item))}
                  onToggle={() => toggle(item)}
                  editing={editing === idOf(item)}
                  onEdit={(on) => setEditing(on ? idOf(item) : null)}
                  saving={saving}
                  onSave={(note) => saveState(item, 'risk_accepted', note)}
                  onReopen={() => saveState(item, 'open', null)}
                  onOpenChange={onOpenChange}
                />
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
