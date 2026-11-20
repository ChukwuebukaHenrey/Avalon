// Exceptions tab (brief I3): every failed or insufficient control, grouped by
// control, with the reason, owner (implementer) and status. Follow-up creation,
// risk acceptance and export arrive with the follow-up work (step 5c).
import React from 'react';
import Verdict from '../components/Verdict.jsx';
import { CONTROLS, personName } from '../format.js';

export default function Exceptions({ rows, names, onOpenChange }) {
  const tested = rows.filter((r) => r.status === 'done' && r.inPopulation);
  const groups = CONTROLS.map((c) => ({
    control: c,
    items: tested.filter((r) => r.controls[c.id] === 'fail' || r.controls[c.id] === 'insufficient'),
  }));
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  if (total === 0) {
    return (
      <div className="card">
        <span className="muted">No exceptions in this run.</span>
      </div>
    );
  }
  return groups
    .filter((g) => g.items.length)
    .map(({ control, items }) => (
      <div key={control.id} className="card">
        <h3 className="card-title">
          {control.id} {control.name} · {items.length}
        </h3>
        <div className="list">
          {items.map((r) => (
            <div key={r.key} className="list-item">
              <Verdict value={r.controls[control.id]} />
              <div className="grow stack">
                <button type="button" className="link-button" onClick={() => onOpenChange(r.key)}>
                  {r.key} {r.title ? `· ${r.title}` : ''}
                </button>
                <span className="muted">{r.reasons[control.id]}</span>
              </div>
              <div className="stack" style={{ alignItems: 'flex-end' }}>
                <span>{personName(names, r.implementer)}</span>
                <span className="muted">Open</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    ));
}
