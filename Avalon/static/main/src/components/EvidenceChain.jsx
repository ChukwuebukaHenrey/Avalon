// Evidence chain: Change record -> Approval -> Work items -> Pull requests ->
// Production deployments, left to right (stacked on narrow screens). Each node
// carries the verdict of the control it evidences, shown as icon + text as well
// as colour. A missing or broken link is drawn dashed with the reason beside it.
// Colours come from CSS classes (design tokens), not SVG/inline colour attributes.
import React from 'react';
import {
  FileText,
  SealCheck,
  ListChecks,
  GitPullRequest,
  RocketLaunch,
  CheckCircle,
  XCircle,
  Question,
  MinusCircle,
  Warning,
} from '@phosphor-icons/react';
import { VERDICT, formatTime, personName } from '../format.js';
import { isProd, toMs } from './evidenceModel.js';

const V_ICON = { pass: CheckCircle, fail: XCircle, insufficient: Question, not_applicable: MinusCircle, warn: Warning };
const vKey = (v) => (V_ICON[v] ? v : 'none');
const cap = (s) => (s ? String(s).charAt(0).toUpperCase() + String(s).slice(1).toLowerCase() : 'Unknown');

/** "C1 Pass" chip: icon and words, so colour is never the only signal. */
function Chip({ control, verdict }) {
  if (!verdict) return null;
  const Icon = V_ICON[verdict] || Question;
  const label = (VERDICT[verdict] || { label: verdict }).label;
  return (
    <span className={`ev-chip ev-${vKey(verdict)}`}>
      <Icon size={12} weight="fill" aria-hidden="true" />
      {control} {label}
    </span>
  );
}

// Every node has the same height: title and detail are one line, the note at
// most two (CSS clamps them), and the full text is in the hover tooltip.
function Node({ icon: Icon, label, detail, verdict, chips = [], note }) {
  const full = [label, detail, note].filter(Boolean).join('\n');
  return (
    <div className={`ev-node ev-${vKey(verdict)}`} title={full}>
      <div className="ev-node-head">
        <Icon size={18} weight="duotone" aria-hidden="true" />
        <strong className="ev-title">{label}</strong>
      </div>
      {detail && <span className="ev-detail">{detail}</span>}
      {note && <span className="ev-note">{note}</span>}
      {chips.length > 0 && (
        <span className="ev-chips">
          {chips.map((c) => (
            <Chip key={c.control} control={c.control} verdict={c.verdict} />
          ))}
        </span>
      )}
    </div>
  );
}

/**
 * The connector between two columns; dashed with a reason when broken. `warn`
 * is a link the engine excused (emergency retro-approval inside the window).
 */
function Link({ reason, warn }) {
  const cls = reason ? 'ev-link--broken' : warn ? 'ev-link--warn' : '';
  return (
    <div className={`ev-link ${cls}`} aria-hidden={reason || warn ? undefined : 'true'}>
      <span className="ev-link-line" />
      {reason && <span className="ev-link-reason">Broken link: {reason}</span>}
      {!reason && warn && <span className="ev-link-reason">{warn}</span>}
    </div>
  );
}

export default function EvidenceChain({ input, result, changeKey, names }) {
  const approval = input.approval || {};
  const workItems = input.workItems || [];
  const prs = input.pullRequests || [];
  const deployments = input.deployments || [];
  const prod = deployments.filter(isProd);
  const verdictOf = (c) => result && result.controls && result.controls[c] && result.controls[c].verdict;
  const [c1, c2, c3, c4] = ['C1', 'C2', 'C3', 'C4'].map(verdictOf);

  const approved = approval.status === 'approved';
  const approvedMs = toMs(approval.approvedAt);
  const readErrors = ((input.evidence && input.evidence.errors) || []).length;

  // A production deployment before the approval time is the C1 problem.
  const early = (d) => approvedMs != null && toMs(d.at) != null && toMs(d.at) < approvedMs;
  const earlyCount = prod.filter(early).length;
  // The engine's C1 verdict decides whether an early deployment is a failure:
  // C1 passes with an early deployment only for an emergency change
  // retro-approved inside the window (CONTROLS.md C1.5), so show it as a warning.
  const excused = earlyCount > 0 && c1 === 'pass';
  const plural = earlyCount > 1 ? 's' : '';
  const mergedPrs = prs.filter((p) => p.status === 'MERGED');

  // Reason each link is broken, or null when it is fine.
  const links = [
    approved ? null : approval.status === 'declined' ? 'approval was declined' : 'no approval recorded',
    workItems.length ? null : 'no linked work items',
    prs.length ? null : 'no pull requests linked',
    prod.length === 0
      ? 'no production deployment linked'
      : earlyCount && !excused
        ? `${earlyCount} deployment${plural} before approval`
        : null,
  ];
  const warnDeploy = excused ? 'Before approval, inside emergency window' : null;

  const summary = [
    `Evidence chain for ${changeKey}.`,
    `Approval: ${approved ? 'approved' : approval.status || 'none'}.`,
    `${workItems.length} work items, ${prs.length} pull requests, ${prod.length} production deployments.`,
    ...links.filter(Boolean).map((l) => `Broken link: ${l}.`),
    ...(warnDeploy ? [`Excused: ${warnDeploy}.`] : []),
  ].join(' ');

  return (
    <div className="ev-wrap">
    <div className="ev-chain" role="group" aria-label={summary}>
      <div className="ev-col">
        <Node icon={FileText} label="Change record" detail={changeKey} note={`Implementer: ${personName(names, input.implementer)}`} />
      </div>
      <Link reason={links[0]} />
      <div className="ev-col">
        <Node
          icon={SealCheck}
          label="Approval"
          verdict={c1}
          detail={approved ? personName(names, approval.approver) : approval.status || 'none'}
          note={approved ? (approvedMs != null ? formatTime(approvedMs) : 'Approval time unknown') : undefined}
          chips={[{ control: 'C1', verdict: c1 }, { control: 'C3', verdict: c3 }]}
        />
      </div>
      <Link reason={links[1]} />
      <div className="ev-col">
        {workItems.length === 0 && <Node icon={ListChecks} label="Work items" detail="None linked" verdict="insufficient" />}
        {workItems.map((w) => (
          <Node
            key={w.key}
            icon={ListChecks}
            label={w.key}
            detail={w.visible === false ? 'Hidden from this tester' : 'Work item'}
            verdict={w.visible === false ? 'insufficient' : undefined}
            note={w.visible === false ? 'Evidence may be missing' : undefined}
          />
        ))}
        {readErrors > 0 && <span className="ev-note">{readErrors} read error(s), see evidence notes</span>}
      </div>
      <Link reason={links[2]} />
      <div className="ev-col">
        {prs.length === 0 && (
          <Node icon={GitPullRequest} label="Pull requests" detail="None linked" verdict={c2} chips={[{ control: 'C2', verdict: c2 }]} />
        )}
        {prs.map((p) => {
          const revs = p.reviewers || [];
          const merged = p.status === 'MERGED';
          return (
            <Node
              key={p.graphId || p.id}
              icon={GitPullRequest}
              label={p.id}
              detail={`${cap(p.status)} · by ${personName(names, p.author)}`}
              note={revs.length ? `Reviewers: ${revs.map((r) => `${personName(names, r.user)} (${r.status})`).join(', ')}` : 'No reviewers'}
              verdict={merged ? c2 : 'not_applicable'}
              chips={merged ? [{ control: 'C2', verdict: c2 }] : []}
            />
          );
        })}
        {mergedPrs.length === 0 && prs.length > 0 && <span className="ev-note">No merged PR, so C2 has nothing to test.</span>}
      </div>
      <Link reason={links[3]} warn={warnDeploy} />
      <div className="ev-col">
        {prod.length === 0 && (
          <Node icon={RocketLaunch} label="Production" detail="No deployment" verdict={c4} chips={[{ control: 'C4', verdict: c4 }]} />
        )}
        {prod.map((d) => (
          <Node
            key={d.graphId || d.id}
            icon={RocketLaunch}
            label={d.name || 'Deployment'}
            detail={`${cap(d.state)} · ${toMs(d.at) != null ? formatTime(d.at) : 'time unknown'}`}
            note={early(d) ? (excused ? 'Before approval, retro-approved in emergency window' : 'Deployed before approval (C1)') : undefined}
            verdict={early(d) ? (excused ? 'warn' : 'fail') : c4}
            chips={[{ control: 'C4', verdict: c4 }, ...(early(d) ? [{ control: 'C1', verdict: c1 || 'fail' }] : [])]}
          />
        ))}
        {deployments.length > prod.length && <span className="ev-note">{deployments.length - prod.length} non-production deployment(s) not shown.</span>}
      </div>
    </div>
    </div>
  );
}
