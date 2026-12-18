// Change detail (brief I3). A header card in the soft stacked style of
// assests/cards2.webp: large title, overall verdict, four control tiles and the
// key facts as icon "pill" fields, with a ⋯ menu for copy actions. Then the
// evidence-chain diagram, the approval-vs-deploy timeline, each control's
// reason, and the PR and deployment lists.
import React, { useEffect, useRef, useState } from 'react';
import Button from '@atlaskit/button/new';
import Spinner from '@atlaskit/spinner';
import SectionMessage from '@atlaskit/section-message';
import { router } from '@forge/bridge';
import {
  ArrowLeft,
  ArrowSquareOut,
  DotsThreeVertical,
  User,
  SealCheck,
  Database,
  GitPullRequest,
  RocketLaunch,
  Clock,
  Fingerprint,
  Copy,
  Stamp,
  UsersThree,
  Scales,
  TreeStructure,
  CheckCircle,
  XCircle,
  Question,
  MinusCircle,
  FlowArrow,
  ChartLineUp,
  ListChecks,
  Warning,
} from '@phosphor-icons/react';
import Verdict from '../components/Verdict.jsx';
import EvidenceChain from '../components/EvidenceChain.jsx';
import Timeline from '../components/Timeline.jsx';
import ReleaseIntegrity, { ReleaseWarning } from '../components/ReleaseIntegrity.jsx';
import { call } from '../api.js';
import { CONTROLS, VERDICT, formatAge, formatTime, personName, readableReason, reasonAccountIds } from '../format.js';
import { isProd } from '../components/evidenceModel.js';

const CONTROL_ICON = { C1: Stamp, C2: UsersThree, C3: Scales, C4: TreeStructure };
const V_ICON = { pass: CheckCircle, fail: XCircle, insufficient: Question, not_applicable: MinusCircle };
const SOURCE_WORDS = { field: 'Approved-by field', changelog: 'Issue history', 'changelog-app': 'Issue history (app read)' };

/** "CHG-101 Clean change: …" → { ref: 'CHG-101', text: 'Clean change: …' }. */
export function splitTitle(title) {
  const m = /^([A-Z]+-\d+[a-z]?)\s+(.+)$/.exec(String(title || ''));
  return m ? { ref: m[1], text: m[2] } : { ref: null, text: title || '' };
}

// Copies text; Forge iframes can block the clipboard, so say when it didn't work.
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return 'Copied';
  } catch (e) {
    return 'Copy blocked here: select the text instead';
  }
}

export function CardHead({ icon: Icon, title, children }) {
  return (
    <div className="card-head">
      <span className="card-head-icon" aria-hidden="true">
        <Icon size={18} weight="duotone" />
      </span>
      <h3 className="card-title">{title}</h3>
      <span className="grow" />
      {children}
    </div>
  );
}

function Field({ icon: Icon, label, value, sub, wide, mono, action }) {
  return (
    <div className={`field-pill ${wide ? 'field-pill--wide' : ''}`}>
      <span className="field-pill-icon" aria-hidden="true">
        <Icon size={18} weight="duotone" />
      </span>
      <span className="field-pill-body">
        <span className="field-pill-label">{label}</span>
        <span className={`field-pill-value ${mono ? 'mono' : ''}`} title={typeof value === 'string' ? value : undefined}>
          {value}
        </span>
        {sub && <span className="field-pill-sub">{sub}</span>}
      </span>
      {action}
    </div>
  );
}

function Menu({ items }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  return (
    <div className="menu" ref={ref}>
      <button type="button" className="icon-btn" aria-label="More actions" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <DotsThreeVertical size={18} weight="bold" />
      </button>
      {open && (
        <div className="menu-pop" role="menu">
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              role="menuitem"
              className="menu-item"
              onClick={() => {
                setOpen(false);
                it.onClick();
              }}
            >
              <it.icon size={16} aria-hidden="true" />
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ChangeDetail({ runId, changeKey, names, requestNames, onBack }) {
  const [state, setState] = useState({ loading: true });
  const [notice, setNotice] = useState(null);
  useEffect(() => {
    let live = true;
    setState({ loading: true });
    call('runChange', { runId, changeKey })
      .then((r) => {
        if (!live) return;
        setState({ data: r.data });
        // Names for PR authors and reviewers, which the table rows do not carry.
        const prs = (r.data && r.data.input && r.data.input.pullRequests) || [];
        // Also anyone named by account ID inside a control reason.
        const controls = (r.data && r.data.result && r.data.result.controls) || {};
        const inReasons = Object.values(controls).flatMap((c) => reasonAccountIds(c && c.reason));
        if (requestNames) requestNames([...prs.flatMap((p) => [p.author, ...(p.reviewers || []).map((x) => x.user)]), ...inReasons]);
      })
      .catch((e) => live && setState({ error: e.message }));
    return () => {
      live = false;
    };
  }, [runId, changeKey]);

  const openJira = () => router.open(`/browse/${changeKey}`);
  const copy = async (text) => {
    setNotice(await copyText(text));
    setTimeout(() => setNotice(null), 2500);
  };

  const top = (
    <div className="hero-top">
      <button type="button" className="ghost-btn" onClick={onBack}>
        <ArrowLeft size={16} aria-hidden="true" />
        Back to changes
      </button>
      <span className="grow" />
      {notice && <span className="muted">{notice}</span>}
      <Button onClick={openJira} iconAfter={() => <ArrowSquareOut size={14} aria-hidden="true" />}>
        Open in Jira
      </Button>
      {state.data && (
        <Menu
          items={[
            { label: 'Copy change key', icon: Copy, onClick: () => copy(changeKey) },
            { label: 'Copy evidence hash', icon: Fingerprint, onClick: () => copy(state.data.inputHash || '') },
            { label: 'Open in Jira', icon: ArrowSquareOut, onClick: openJira },
          ]}
        />
      )}
    </div>
  );
  if (state.loading) {
    return (
      <div className="hero">
        <div className="hero-inner">
          {top}
          <Spinner label="Loading change" />
        </div>
      </div>
    );
  }
  if (state.error || !state.data) {
    return (
      <div className="hero">
        <div className="hero-inner">
          {top}
          <SectionMessage appearance="error" title="Could not load this change">
            <p>{state.error || 'No stored result for this change in this run.'}</p>
          </SectionMessage>
        </div>
      </div>
    );
  }

  const { input, result, title, meta, inputHash, evaluatedAt, config } = state.data;
  const approval = (input && input.approval) || {};
  const prs = (input && input.pullRequests) || [];
  const deployments = (input && input.deployments) || [];
  const prod = deployments.filter(isProd);
  const errors = (input && input.evidence && input.evidence.errors) || [];
  const unmapped = prs.filter((p) => p.author == null || (p.reviewers || []).some((r) => r.user == null));
  const { ref, text } = splitTitle(title);
  const overall = result && result.overall;
  const OverallIcon = V_ICON[overall] || Question;
  const integrity = result?.releaseIntegrity;
  const mismatch = integrity?.status === 'mismatch';
  const firstProd = prod.map((d) => d.at).filter(Boolean).sort()[0];

  return (
    <>
      <section className="hero">
        <div className="hero-inner">
          {top}
          <div className="hero-title">
            <div className="hero-refs">
              <span className="ref-chip">{changeKey}</span>
              {ref && <span className="ref-chip">{ref}</span>}
              {input && input.emergency && (
                <span className="ref-chip ref-chip--warn">
                  <Warning size={12} weight="fill" aria-hidden="true" /> Emergency change
                </span>
              )}
            </div>
            <div className="hero-heading">
              <h2 className="hero-h">{text || changeKey}</h2>
              {overall && (
                <span className={`verdict-pill verdict-pill--${overall}`}>
                  <OverallIcon size={18} weight="fill" aria-hidden="true" />
                  {mismatch && overall === 'pass' ? '4 controls passed' : (VERDICT[overall] || { label: overall }).label}
                </span>
              )}
              {mismatch && <ReleaseWarning />}
            </div>
          </div>

          {result && (
            <div className="ctl-tiles">
              {CONTROLS.map((c) => {
                const v = result.controls[c.id].verdict;
                const Icon = CONTROL_ICON[c.id];
                const VIcon = V_ICON[v] || Question;
                return (
                  <div key={c.id} className={`ctl-tile ctl-tile--${v}`} title={result.controls[c.id].reason}>
                    <span className="ctl-tile-icon" aria-hidden="true">
                      <Icon size={18} weight="duotone" />
                    </span>
                    <span className="ctl-tile-body">
                      <span className="ctl-tile-name">
                        {c.id} {c.short}
                      </span>
                      <span className="ctl-tile-verdict">
                        <VIcon size={14} weight="fill" aria-hidden="true" />
                        {(VERDICT[v] || { label: v }).label}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {result && <ReleaseIntegrity evidence={integrity} />}
        <div className="field-grid">
          <Field icon={User} label="Implementer" value={personName(names, input && input.implementer)} />
          <Field
            icon={SealCheck}
            label="Approved by"
            value={approval.status === 'approved' ? personName(names, approval.approver) : `Not approved (${approval.status || 'none'})`}
            sub={approval.status === 'approved' ? formatTime(approval.approvedAt) : null}
          />
          <Field icon={Database} label="Approval read from" value={(meta && SOURCE_WORDS[meta.approverSource]) || (meta && meta.approverSource) || 'Not recorded'} />
          <Field icon={GitPullRequest} label="Pull requests" value={`${prs.length} linked`} sub={`${prs.filter((p) => p.status === 'MERGED').length} merged`} />
          <Field icon={RocketLaunch} label="Production deployments" value={`${prod.length}`} sub={firstProd ? `First ${formatTime(firstProd)}` : 'None'} />
          <Field icon={Clock} label="Evaluated" value={formatTime(evaluatedAt)} sub={formatAge(evaluatedAt)} />
          <Field
            wide
            mono
            icon={Fingerprint}
            label="Evidence hash (SHA-256 of the engine input)"
            value={inputHash}
            action={
              <button type="button" className="icon-btn" aria-label="Copy evidence hash" onClick={() => copy(inputHash || '')}>
                <Copy size={16} />
              </button>
            }
          />
        </div>
      </section>

      <div className="card">
        <CardHead icon={FlowArrow} title="Evidence chain" />
        <div className="card-inset">
          <EvidenceChain input={input || {}} result={result} changeKey={changeKey} names={names} />
        </div>
      </div>
      <div className="card">
        <CardHead icon={ChartLineUp} title="Approval vs deployment timeline" />
        <div className="card-inset">
          <Timeline input={input || {}} releaseIntegrity={integrity} names={names} retroHours={(config && config.retroApprovalWindowHours) || undefined} />
        </div>
      </div>

      {result && (
        <div className="card">
          <CardHead icon={ListChecks} title="Controls" />
          <div className="list">
            {CONTROLS.map((c) => (
              <div key={c.id} className="list-item">
                <Verdict value={result.controls[c.id].verdict} />
                <div className="grow stack">
                  <strong>
                    {c.id} {c.name}
                  </strong>
                  <span className="muted" title={`Stored reason: ${result.controls[c.id].reason}`}>
                    {readableReason(result.controls[c.id].reason, names)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <CardHead icon={GitPullRequest} title={`Pull requests (${prs.length})`} />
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
          <CardHead icon={RocketLaunch} title={`Deployments (${deployments.length})`} />
          {deployments.length === 0 && <span className="muted">No deployments linked.</span>}
          <div className="list">
            {deployments.map((d) => (
              <div key={d.graphId || d.id} className="list-item">
                <div className="grow stack">
                  <strong>{d.name || 'Deployment'}</strong>
                  <span className="muted">
                    {d.environmentName || d.environmentType} · {d.state} · {formatTime(d.at)}
                  </span>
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
