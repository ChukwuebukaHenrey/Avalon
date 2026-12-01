// Run in progress (brief I3): progress bar, current step, live partial counts,
// retry notices, cancel, and a "keep this page open" notice. Runs are driven
// by this page because Teamwork Graph reads only work as the signed-in user.
import React from 'react';
import Button from '@atlaskit/button/new';
import ProgressBar from '@atlaskit/progress-bar';
import SectionMessage from '@atlaskit/section-message';
import Verdict from '../components/Verdict.jsx';
import { periodLabel } from '../format.js';

const STEPS = [
  { id: 'snapshot', label: '1 Snapshot population' },
  { id: 'evaluate', label: '2 Read evidence and evaluate' },
  { id: 'done', label: '3 Results stored' },
];

export default function RunProgress({ progress, onCancel }) {
  const { phase, period, summary, notice, cancelling } = progress;
  const s = summary || {};
  const d = s.deployments || null;
  const dTotal = d ? d.candidates : 0;
  const dDone = d ? d.candidates - d.pending : 0;
  // Changes first, then deployed work items (deployment-side C4).
  const total = (s.population || 0) + dTotal;
  const done = (s.evaluated || 0) + (s.failedToRead || 0) + dDone;
  const value = phase === 'snapshot' || !total ? 0 : done / total;
  const changesDone = (s.evaluated || 0) + (s.failedToRead || 0) >= (s.population || 0);
  const activeIndex = STEPS.findIndex((x) => x.id === phase);
  return (
    <div className="card">
      <div className="row spread">
        <h3 className="card-title">Testing {periodLabel(period)}</h3>
        <Button onClick={onCancel} isDisabled={cancelling}>
          {cancelling ? 'Cancelling…' : 'Cancel'}
        </Button>
      </div>
      <div className="run-steps" aria-label="Run steps">
        {STEPS.map((step, i) => (
          <span key={step.id} className={`run-step ${i === activeIndex ? 'active' : ''} ${i < activeIndex ? 'done' : ''}`}>
            {step.label}
          </span>
        ))}
      </div>
      <ProgressBar value={value} isIndeterminate={phase === 'snapshot'} ariaLabel="Run progress" />
      <span className="muted">
        {phase === 'snapshot'
          ? 'Finding change records in the period…'
          : changesDone && d && d.pending > 0
            ? `${s.population || 0} change records evaluated. Checking deployed work items for deployments with no change record: ${dDone} of ${dTotal}`
            : `${(s.evaluated || 0) + (s.failedToRead || 0)} of ${s.population || 0} change records evaluated`}
      </span>
      {phase !== 'snapshot' && (
        <div className="row">
          <Verdict value="pass" /> {s.pass || 0}
          <Verdict value="fail" /> {s.fail || 0}
          <Verdict value="insufficient" /> {s.insufficient || 0}
          <Verdict value="not_applicable" /> {s.notInScope || 0}
          {s.failedToRead ? (
            <>
              <Verdict value="error" /> {s.failedToRead}
            </>
          ) : null}
        </div>
      )}
      {notice && (
        <SectionMessage appearance="warning" title="Retrying">
          <p>{notice}</p>
        </SectionMessage>
      )}
      <SectionMessage appearance="information">
        <p>Keep this page open until the run finishes. Avalon reads evidence as you, so the run pauses if you leave; you can resume it later.</p>
      </SectionMessage>
    </div>
  );
}
