// Change detail (brief I3). Step 5a: header with verdict, per-control verdict
// and reason, the evidence as lists, identity notes and actions. Step 5b adds
// the evidence-chain diagram and the approval-vs-deploy timeline.
import React, { useEffect, useState } from 'react';
import Button from '@atlaskit/button/new';
import Spinner from '@atlaskit/spinner';
import SectionMessage from '@atlaskit/section-message';
import { router } from '@forge/bridge';
import Verdict from '../components/Verdict.jsx';
import EvidenceChain from '../components/EvidenceChain.jsx';
import Timeline from '../components/Timeline.jsx';
import { call } from '../api.js';
import { CONTROLS, formatTime, personName } from '../format.js';

export default function ChangeDetail({ runId, changeKey, names, requestNames, onBack }) {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let live = true;
    setState({ loading: true });
    call('runChange', { runId, changeKey })
      .then((r) => {
        if (!live) return;
        setState({ data: r.data });
        // Names for PR authors and reviewers, which the table rows do not carry.
        const prs = (r.data && r.data.input && r.data.input.pullRequests) || [];
        if (requestNames) requestNames(prs.flatMap((p) => [p.author, ...(p.reviewers || []).map((x) => x.user)]));
      })
      .catch((e) => live && setState({ error: e.message }));
    return () => {
      live = false;
    };
  }, [runId, changeKey]);

  const header = (
    <div className="row spread">
      <Button appearance="subtle" onClick={onBack}>
        ← Back to changes
      </Button>
      <Button onClick={() => router.open(`/browse/${changeKey}`)}>Open in Jira</Button>
    </div>
  );
  if (state.loading) return <div className="card">{header}<Spinner label="Loading change" /></div>;
  if (state.error || !state.data) {
    return (
      <div className="card">
        {header}
        <SectionMessage appearance="error" title="Could not load this change">
          <p>{state.error || 'No stored result for this change in this run.'}</p>
        </SectionMessage>
      </div>
    );
  }

  const { input, result, title, meta, inputHash, evaluatedAt, config } = state.data;
  const approval = (input && input.approval) || {};
  const prs = (input && input.pullRequests) || [];
  const deployments = (input && input.deployments) || [];
  const errors = (input && input.evidence && input.evidence.errors) || [];
  const unmapped = prs.filter((p) => p.author == null || (p.reviewers || []).some((r) => r.user == null));

  return (
    <>
      <div className="card">
        {header}
        <div className="row">
          <h2 className="card-title">
            {changeKey} {title ? `· ${title}` : ''}
          </h2>
          {result && <Verdict value={result.overall} bold />}
          {input && input.emergency && <span className="muted">Emergency change</span>}
        </div>
        <dl className="kv">
          <dt>Implementer</dt>
          <dd>{personName(names, input && input.implementer)}</dd>
          <dt>Approval</dt>
          <dd>
            {approval.status === 'approved'
              ? `Approved by ${personName(names, approval.approver)} at ${formatTime(approval.approvedAt)}`
              : approval.status || 'none'}
            {meta && meta.approverSource ? <span className="muted"> (source: {meta.approverSource})</span> : null}
          </dd>
          <dt>Evaluated</dt>
          <dd>{formatTime(evaluatedAt)}</dd>
          <dt>Evidence hash</dt>
          <dd className="mono">{inputHash}</dd>
        </dl>
      </div>

      <div className="card">
        <h3 className="card-title">Evidence chain</h3>
        <EvidenceChain input={input || {}} result={result} changeKey={changeKey} names={names} />
      </div>
      <div className="card">
        <h3 className="card-title">Approval vs deployment timeline</h3>
        <Timeline input={input || {}} retroHours={(config && config.retroApprovalWindowHours) || undefined} />
      </div>

      {result && (
        <div className="card">
          <h3 className="card-title">Controls</h3>
          <div className="list">
            {CONTROLS.map((c) => (
              <div key={c.id} className="list-item">
                <Verdict value={result.controls[c.id].verdict} />
                <div className="grow stack">
                  <strong>
                    {c.id} {c.name}
                  </strong>
                  <span className="muted">{result.controls[c.id].reason}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <h3 className="card-title">Pull requests ({prs.length})</h3>
          {prs.length === 0 && <span className="muted">No pull requests linked.</span>}
          <div className="list">
            {prs.map((p) => (
              <div key={p.graphId || p.id} className="list-item">
                <div className="grow stack">
                  <strong>
                    {p.id} · {p.status}
                  </strong>
                  <span className="muted">Author: {personName(names, p.author)}</span>
                  <span className="muted">
                    Reviewers:{' '}
                    {(p.reviewers || []).length
                      ? p.reviewers.map((r) => `${personName(names, r.user)} (${r.status})`).join(', ')
                      : 'none'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <h3 className="card-title">Deployments ({deployments.length})</h3>
          {deployments.length === 0 && <span className="muted">No deployments linked.</span>}
          <div className="list">
            {deployments.map((d) => (
              <div key={d.graphId || d.id} className="list-item">
                <div className="grow stack">
                  <strong>
                    {d.environmentType} · {d.state}
                  </strong>
                  <span className="muted">{formatTime(d.at)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {(unmapped.length > 0 || errors.length > 0) && (
        <SectionMessage appearance="warning" title="Evidence notes">
          {unmapped.length > 0 && <p>{unmapped.length} pull request(s) have an unmapped person, so C2/C3 cannot pass on them.</p>}
          {errors.map((e, i) => (
            <p key={i}>
              Read error{e.workItem ? ` on ${e.workItem}` : ''}: {e.code || ''} {e.message || ''}
            </p>
          ))}
        </SectionMessage>
      )}
    </>
  );
}
