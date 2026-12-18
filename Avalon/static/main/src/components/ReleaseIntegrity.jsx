// The engine supplies every status and the list of recorded pushes. This view
// orders them for display, without inferring branch history from commit IDs.
import React from 'react';
import { CheckCircle, GitBranch, GitCommit, Question, Warning } from '@phosphor-icons/react';
import { releaseLabel, shortCommit, toMs } from './evidenceModel.js';
import { timeSec } from './Timeline.jsx';

export function ReleaseWarning() {
  return (
    <span className="release-badge release-badge--mismatch">
      <Warning size={15} weight="fill" aria-hidden="true" /> Release mismatch
    </span>
  );
}

function Revision({ label, sha, evidence }) {
  return (
    <span className="stack-tight">
      <span className="muted">{label}</span>
      <span className="release-sha" title={sha || undefined}>{shortCommit(sha, evidence)}</span>
    </span>
  );
}

export default function ReleaseIntegrity({ evidence }) {
  // Keep a concise explanation on older runs and on changes lacking any
  // revision data. The approval and deployment timeline remains available.
  const deployments = evidence?.deployments || [];
  const pushes = evidence?.pushes || [];
  const measured = evidence?.source || deployments.some((d) => d.approvedSha || d.deployedSha) || pushes.length;
  if (!measured) {
    return (
      <div className="muted release-note">
        <strong>Release integrity · {releaseLabel(evidence)}</strong>
        {evidence?.reason && <span>{evidence.reason}</span>}
      </div>
    );
  }

  const events = [
    ...deployments.map((deployment) => ({ at: toMs(deployment.at), deployment })),
    ...pushes.map((push) => ({ at: toMs(push.at), push })),
  ].sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity));

  return (
    <section className="card release-panel" aria-label="Release integrity">
      <div className="card-head">
        <span className="card-head-icon"><GitBranch size={18} weight="duotone" aria-hidden="true" /></span>
        <h3 className="card-title">Release integrity</h3>
        {evidence.source === 'synthetic' && <span className="ref-chip release-source">Synthetic demo data</span>}
      </div>
      <div className="release-events">
        {events.map(({ at, deployment, push }, i) => {
          const time = at == null ? 'Time unknown' : timeSec(at);
          if (push) {
            return (
              <div key={push.eventId || i} className="release-push">
                <GitCommit size={18} aria-hidden="true" />
                <strong>Push to {push.ref?.replace(/^refs\/heads\//, '') || 'release branch'}</strong>
                <span className="mono">{shortCommit(push.before, evidence)} → {shortCommit(push.after, evidence)}</span>
                <span className="muted">{time}</span>
              </div>
            );
          }
          const { status, id, reason, repositoryId, approvedSha, deployedSha } = deployment;
          const Icon = status === 'match' ? CheckCircle : status === 'mismatch' ? Warning : Question;
          return (
            <div className={`release-deploy release-deploy--${status}`} key={id || i}>
              <div className="stack-tight release-when" title={[repositoryId, id].filter(Boolean).join(' · ')}>
                <strong>Production deployment</strong>
                <span className="muted">{time}</span>
              </div>
              <Revision label="Approved" sha={approvedSha} evidence={evidence} />
              <Revision label="Deployed" sha={deployedSha} evidence={evidence} />
              <span className={`release-badge release-badge--${status}`} title={reason}>
                <Icon size={16} weight="fill" aria-hidden="true" /> {releaseLabel(deployment)}
              </span>
              {status === 'unverified' && reason && <span className="muted release-reason">{reason}</span>}
            </div>
          );
        })}
      </div>
      <div className="row spread">
        <strong>{evidence.reason || releaseLabel(evidence)}</strong>
        <span className="muted">Separate from the four controls</span>
      </div>
    </section>
  );
}
