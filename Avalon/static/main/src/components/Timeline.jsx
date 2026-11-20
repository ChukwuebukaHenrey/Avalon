// Approval-vs-deploy timeline: one inline SVG with three lanes (approval, PR
// merges, production deployments) on a shared time axis. Production deployments
// before the approval time are ringed and the area before approval is shaded:
// that is the C1 problem. Emergency changes also show the retro-approval window.
// SVG attributes can't use var(), so all colours come from CSS classes (tl-*).
// The SVG is drawn at the real container width so text stays readable on phones.
import React, { useEffect, useRef, useState } from 'react';
import { formatTime } from '../format.js';
import { isProd, toMs, firstProdMs, RETRO_HOURS } from './evidenceModel.js';

const LANES = [
  { id: 'approval', label: 'Approval' },
  { id: 'pr', label: 'PR last update (merged)' },
  { id: 'deploy', label: 'Production deployments' },
];
const LANE_H = 44;
const TOP = 8;
const AXIS_H = 24;

// `retroHours`: the run's emergency window; defaults to the CONTROLS.md value.
export default function Timeline({ input, retroHours = RETRO_HOURS }) {
  const box = useRef(null);
  const [w, setW] = useState(640);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver((e) => e[0] && setW(Math.max(280, Math.floor(e[0].contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const approval = input.approval || {};
  const approvedMs = approval.status === 'approved' ? toMs(approval.approvedAt) : null;
  const prod = (input.deployments || []).filter(isProd);
  const merged = (input.pullRequests || []).filter((p) => p.status === 'MERGED');

  // Events with a usable time; the rest are listed as "time unknown".
  const deploys = prod.map((d) => ({ d, t: toMs(d.at) }));
  const prs = merged.map((p) => ({ p, t: toMs(p.updatedAt) }));
  const unknown = [
    ...(approval.status === 'approved' && approvedMs == null ? ['approval'] : []),
    ...deploys.filter((x) => x.t == null).map((x) => `deployment ${x.d.id}`),
    ...prs.filter((x) => x.t == null).map((x) => `merge of ${x.p.id}`),
  ];

  const first = firstProdMs(prod);
  const emergency = !!input.emergency;
  const winEnd = emergency && first != null ? first + retroHours * 3600e3 : null;

  const times = [approvedMs, ...deploys.map((x) => x.t), ...prs.map((x) => x.t), first, winEnd].filter((t) => t != null);
  const early = (t) => approvedMs != null && t != null && t < approvedMs;

  const H = TOP + LANES.length * LANE_H + AXIS_H;
  const pad = 14;
  let body;
  let x = () => 0;
  if (times.length === 0) {
    body = null;
  } else {
    let lo = Math.min(...times);
    let hi = Math.max(...times);
    if (hi - lo < 3600e3) {
      lo -= 1800e3;
      hi += 1800e3;
    }
    const span = hi - lo;
    lo -= span * 0.04;
    hi += span * 0.04;
    x = (t) => pad + ((t - lo) / (hi - lo)) * (w - 2 * pad);
    const laneY = (id) => TOP + LANES.findIndex((l) => l.id === id) * LANE_H + LANE_H / 2 + 6;
    const ticks = [lo + (hi - lo) * 0.04, hi - (hi - lo) * 0.04];

    body = (
      <>
        {/* Shaded: everything before approval counts against C1. */}
        {approvedMs != null && (
          <rect className="tl-before" x={pad} y={TOP} width={Math.max(0, x(approvedMs) - pad)} height={LANES.length * LANE_H} />
        )}
        {winEnd != null && (
          <rect className="tl-window" x={x(first)} y={TOP} width={Math.max(2, x(winEnd) - x(first))} height={LANES.length * LANE_H} />
        )}
        {LANES.map((l, i) => (
          <g key={l.id}>
            <text className="tl-lane" x={pad} y={TOP + i * LANE_H + 12}>
              {l.label}
            </text>
            <line className="tl-track" x1={pad} x2={w - pad} y1={laneY(l.id)} y2={laneY(l.id)} />
          </g>
        ))}
        {approvedMs != null && (
          <line className="tl-approve-line" x1={x(approvedMs)} x2={x(approvedMs)} y1={TOP} y2={TOP + LANES.length * LANE_H} />
        )}
        {approvedMs != null && (
          <g className="tl-approve" transform={`translate(${x(approvedMs)} ${laneY('approval')})`}>
            <title>{`Approved ${formatTime(approvedMs)}`}</title>
            <rect x="-6" y="-6" width="12" height="12" transform="rotate(45)" />
          </g>
        )}
        {prs.filter((e) => e.t != null).map((e) => (
          <g key={e.p.graphId || e.p.id} className="tl-pr" transform={`translate(${x(e.t)} ${laneY('pr')})`}>
            <title>{`${e.p.id} merged, last updated ${formatTime(e.t)}`}</title>
            <rect x="-5" y="-5" width="10" height="10" rx="2" />
          </g>
        ))}
        {deploys.filter((e) => e.t != null).map((e) => {
          const bad = early(e.t);
          const failed = e.d.state === 'failed';
          const cls = `tl-dep ${failed ? 'tl-dep--failed' : e.d.state === 'successful' ? 'tl-dep--ok' : 'tl-dep--other'} ${bad ? 'tl-dep--early' : ''}`;
          return (
            <g key={e.d.graphId || e.d.id} className={cls} transform={`translate(${x(e.t)} ${laneY('deploy')})`}>
              <title>{`${e.d.id} ${e.d.state}, ${formatTime(e.t)}${bad ? ' (before approval)' : ''}`}</title>
              {bad && <circle className="tl-ring" r="11" />}
              {failed ? <path d="M-5 -5 L5 5 M5 -5 L-5 5" /> : <circle r="6" />}
            </g>
          );
        })}
        <line className="tl-axis" x1={pad} x2={w - pad} y1={H - AXIS_H} y2={H - AXIS_H} />
        {ticks.map((t, i) => (
          <text key={i} className="tl-tick" x={i === 0 ? pad : w - pad} y={H - 6} textAnchor={i === 0 ? 'start' : 'end'}>
            {formatTime(t)}
          </text>
        ))}
      </>
    );
  }

  // Text alternative: every event in time order, also the visible legend.
  const rows = [
    ...(approvedMs != null ? [{ t: approvedMs, text: 'Approved', kind: 'approve' }] : []),
    ...prs.filter((e) => e.t != null).map((e) => ({ t: e.t, text: `${e.p.id} merged (last update)`, kind: 'pr' })),
    ...deploys
      .filter((e) => e.t != null)
      .map((e) => ({
        t: e.t,
        text: `${e.d.id} ${e.d.state}${early(e.t) ? ' - before approval' : ''}`,
        kind: early(e.t) ? 'bad' : e.d.state === 'failed' ? 'failed' : 'dep',
      })),
  ].sort((a, b) => a.t - b.t);
  const earlyN = deploys.filter((e) => early(e.t)).length;
  const label = `Timeline. ${rows.map((r) => `${formatTime(r.t)}: ${r.text}`).join('; ') || 'No dated events'}.${earlyN ? ` ${earlyN} production deployment(s) happened before approval.` : ''}`;

  return (
    <div className="tl" ref={box}>
      {body ? (
        <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} role="img" aria-label={label}>
          {body}
        </svg>
      ) : (
        <p className="muted">Time unknown: no dated approval, merge or deployment to plot.</p>
      )}
      {body && (
        <ul className="tl-legend">
          {rows.map((r, i) => (
            <li key={i} className={`tl-leg tl-leg--${r.kind}`}>
              <span className="tl-leg-mark" aria-hidden="true" />
              <span>
                {r.text} <span className="muted">{formatTime(r.t)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {earlyN > 0 && (
        <p className="tl-warn">
          {earlyN} production deployment{earlyN > 1 ? 's' : ''} before approval (C1)
          {emergency ? '. Emergency change: C1 can still pass if approved within the retro-approval window.' : '.'}
        </p>
      )}
      {winEnd != null && (
        <p className="muted">
          Emergency window: {formatTime(first)} to {formatTime(winEnd)} ({retroHours} h retro-approval).
        </p>
      )}
      {unknown.length > 0 && <p className="muted">Time unknown for: {unknown.join(', ')}.</p>}
      {approval.status !== 'approved' && <p className="muted">No approval time to plot: approval is {approval.status || 'none'}.</p>}
      {prod.length === 0 && <p className="muted">No production deployment to plot.</p>}
      <p className="muted">Pull request merge times use the graph's last-updated time, which is the nearest merge time available.</p>
    </div>
  );
}
