// Approval-vs-deploy timeline, drawn as a sequence: every dated event (approval,
// merged PRs, production deployments, the emergency window's end) is one stop on
// a track, in time order and evenly spaced. Each stop says how long before or
// after the approval it happened. A time-scaled axis was dropped because events
// often fall seconds apart (demo data, fast pipelines) and collapse into one dot.
// A headline sentence states the C1 comparison in words. Production deployments
// before the approval are tinted and ringed red: that is the C1 problem (amber
// when an emergency change was retro-approved inside the window).
// Colours come from CSS classes (tl-*) using design tokens.
import React from 'react';
import { formatDuration } from '../format.js';
import { isProd, toMs, firstProdMs, RETRO_HOURS, shortCommit, releaseLabel } from './evidenceModel.js';

const KIND_ORDER = { approve: 0, pr: 1, push: 1, dep: 2, failed: 2, bad: 2, late: 2, window: 3 };

/** Date and time to the second: demo events are often seconds apart. */
export function timeSec(ms) {
  const d = new Date(Number(ms));
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' });
}

/** "3 s", "2 h 14 min", "3 d 4 h". */
function gap(ms) {
  const a = Math.abs(ms);
  if (a < 86400e3) return formatDuration(a);
  const h = Math.round(a / 3600e3);
  return `${Math.floor(h / 24)} d ${h % 24} h`;
}

function relToApproval(t, approvedMs, kind) {
  if (approvedMs == null) return null;
  if (kind === 'approve') return 'Approval';
  const d = t - approvedMs;
  if (d === 0) return 'Same time as approval';
  return d < 0 ? `${gap(d)} before approval` : `${gap(d)} after approval`;
}

// `retroHours`: the run's emergency window; defaults to the CONTROLS.md value.
export default function Timeline({ input, releaseIntegrity, retroHours = RETRO_HOURS, names = {} }) {
  const approval = input.approval || {};
  const approvedMs = approval.status === 'approved' ? toMs(approval.approvedAt) : null;
  const prod = (input.deployments || []).filter(isProd);
  const merged = (input.pullRequests || []).filter((p) => p.status === 'MERGED');

  const versions = new Map((releaseIntegrity?.deployments || []).filter((d) => d.id).map((d) => [d.id, d]));
  const deploys = prod.map((d) => ({ d, t: toMs(d.at) }));
  const prs = merged.map((p) => ({ p, t: toMs(p.updatedAt) }));
  const pushes = (releaseIntegrity?.pushes || []).map((p) => ({ p, t: toMs(p.at) }));
  const unknown = [
    ...pushes.filter((e) => e.t == null).map(() => 'recorded push'),
    ...(approval.status === 'approved' && approvedMs == null ? ['approval'] : []),
    ...deploys.filter((x) => x.t == null).map((x) => `deployment ${x.d.name || x.d.id}`),
    ...prs.filter((x) => x.t == null).map((x) => `merge of ${x.p.id}`),
  ];

  const first = firstProdMs(prod);
  const emergency = !!input.emergency;
  const winEnd = emergency && first != null ? first + retroHours * 3600e3 : null;
  const early = (t) => approvedMs != null && t != null && t < approvedMs;
  // Emergency change approved before the window closed: early deploys are amber, not red.
  const inWindow = winEnd != null && approvedMs != null && approvedMs <= winEnd;
  const approverName = approval.approver ? names[approval.approver] || 'Approver' : 'Approver';

  const stops = [
    ...(approvedMs != null ? [{ t: approvedMs, kind: 'approve', label: 'Approved', name: approverName }] : []),
    ...prs
      .filter((e) => e.t != null)
      .map((e) => ({ t: e.t, kind: 'pr', label: 'PR merged', name: e.p.id, hint: 'last update' })),
    ...pushes
      .filter((e) => e.t != null)
      .map(({ p, t }) => ({
        t,
        kind: 'push',
        label: 'Code pushed',
        name: shortCommit(p.before, releaseIntegrity) + ' → ' + shortCommit(p.after, releaseIntegrity),
      })),
    ...deploys
      .filter((e) => e.t != null)
      .map((e) => ({
        t: e.t,
        kind: early(e.t) ? (inWindow ? 'late' : 'bad') : e.d.state === 'failed' ? 'failed' : 'dep',
        label: e.d.state === 'failed' ? 'Deploy failed' : 'Deployed',
        name: e.d.name || e.d.id,
        version: versions.get(e.d.graphId || e.d.id),
      })),
    ...(winEnd != null ? [{ t: winEnd, kind: 'window', label: 'Window closes', name: `${retroHours} h retro-approval` }] : []),
  ].sort((a, b) => a.t - b.t || KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);

  // One sentence with the comparison C1 makes.
  let headline;
  let tone = 'none';
  if (approvedMs == null) {
    headline = approval.status === 'approved' ? 'Approval time unknown, so it cannot be compared with deployments.' : `No approval to compare with: approval is ${approval.status || 'none'}.`;
  } else if (first == null) {
    headline = 'No dated production deployment to compare with the approval.';
  } else if (first === approvedMs) {
    headline = 'Approved at the same time as the first production deployment.';
    tone = 'ok';
  } else if (first > approvedMs) {
    headline = `Approved ${gap(first - approvedMs)} before the first production deployment.`;
    tone = 'ok';
  } else {
    headline = `First production deployment ${gap(first - approvedMs)} before approval${inWindow ? `, inside the ${retroHours} h emergency window` : ''}.`;
    tone = inWindow ? 'warn' : 'bad';
  }

  const label = `Timeline. ${headline} ${stops.map((s) => `${timeSec(s.t)}: ${s.label} ${s.name}`).join('; ')}.`;

  return (
    <div className="tl">
      <p className={`tl-headline tl-headline--${tone}`}>{headline}</p>
      {releaseIntegrity?.source === 'synthetic' && <p className="muted">Commit and push history · Synthetic demo data</p>}
      {stops.length > 0 ? (
        <ol className={`tl-seq ${stops.length > 6 ? 'tl-seq--many' : ''}`} style={{ '--n': stops.length }} aria-label={label}>
          {stops.map((s, i) => {
            const rel = relToApproval(s.t, approvedMs, s.kind);
            return (
              <li key={i} className={`tl-stop tl-stop--${s.kind}`}>
                <span className="tl-kind">{s.label}</span>
                <span className="tl-dot" aria-hidden="true" />
                <span className="tl-text">
                  <span className="tl-name" title={s.name}>
                    {s.name}
                  </span>
                  <span className="tl-time">
                    {timeSec(s.t)}
                    {s.hint ? ` (${s.hint})` : ''}
                  </span>
                  {s.version?.deployedSha && (
                    <span className={`release-badge release-badge--${s.version.status}`}>
                      {shortCommit(s.version.deployedSha, releaseIntegrity)} · {releaseLabel(s.version)}
                    </span>
                  )}
                  {rel && <span className="tl-rel">{rel}</span>}
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="muted">Time unknown: no dated approval, merge or deployment to show.</p>
      )}
      {unknown.length > 0 && <p className="muted">Time unknown for: {unknown.join(', ')}.</p>}
      {prod.length === 0 && <p className="muted">No production deployment to show.</p>}
      {merged.length > 0 && <p className="muted">Pull request merge times use the graph's last-updated time, which is the nearest merge time available.</p>}
    </div>
  );
}
