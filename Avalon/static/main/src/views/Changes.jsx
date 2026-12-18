// Changes tab (brief I3), laid out like assests/table.webp: verdict tabs with
// counts, a filter row (control, emergency, clear) with search on the right, a
// table whose first column carries the title with the keys underneath, people
// as initials avatars, the four controls as small icon marks, the verdict, and
// a View button; pagination with rows-per-page at the bottom. Filters are
// controlled by App so the band and Overview can link here.
import React, { useEffect, useMemo, useState } from 'react';
import {
  Stack,
  CheckCircle,
  XCircle,
  Question,
  MinusCircle,
  MagnifyingGlass,
  FileText,
  CaretLeft,
  CaretRight,
  CaretUpDown,
  X,
  Warning,
} from '@phosphor-icons/react';
import Verdict from '../components/Verdict.jsx';
import { ReleaseWarning } from '../components/ReleaseIntegrity.jsx';
import { releaseLabel } from '../components/evidenceModel.js';
import { CONTROLS, VERDICT, formatTime, personName } from '../format.js';
import { splitTitle } from './ChangeDetail.jsx';

const V_ICON = { pass: CheckCircle, fail: XCircle, insufficient: Question, not_applicable: MinusCircle };
const VERDICT_TABS = [
  { value: '', label: 'All', icon: Stack },
  { value: 'pass', label: 'Pass', icon: CheckCircle },
  { value: 'fail', label: 'Fail', icon: XCircle },
  { value: 'insufficient', label: 'Insufficient', icon: Question },
  { value: 'not_applicable', label: 'Not in scope', icon: MinusCircle },
];
const VERDICT_RANK = { fail: 0, insufficient: 1, pass: 2, not_applicable: 3 };
const PAGE_SIZES = [10, 25, 50];

/** Applies the filters to table rows. */
export function filterRows(rows, filters, names) {
  const q = (filters.search || '').trim().toLowerCase();
  return rows.filter((r) => {
    if (filters.verdict && r.overall !== filters.verdict) return false;
    if (filters.control && !['fail', 'insufficient'].includes(r.controls[filters.control])) return false;
    if (filters.integrity && filters.integrity !== r.releaseIntegrity?.status) return false;
    if (filters.emergency === 'yes' && !r.emergency) return false;
    if (filters.emergency === 'no' && r.emergency) return false;
    if (q) {
      const hay = [r.key, r.title, personName(names, r.implementer), personName(names, r.approver)].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

const ACCENTS = ['blue', 'green', 'purple', 'orange', 'teal', 'magenta'];
function Avatar({ name, role }) {
  const label = name || 'Unmapped';
  const initials = label === 'Unmapped' ? '?' : label.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  let h = 0;
  for (const ch of label) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <span className={`avatar avatar--${ACCENTS[h % ACCENTS.length]}`} title={`${role}: ${label}`}>
      {initials}
    </span>
  );
}

// Page numbers with ellipses: 1 … 4 5 6 … 10.
function pageList(page, pages) {
  const out = [];
  for (let p = 1; p <= pages; p += 1) {
    if (p === 1 || p === pages || Math.abs(p - page) <= 1) out.push(p);
    else if (out[out.length - 1] !== '…') out.push('…');
  }
  return out;
}

export default function Changes({ rows, names, filters, onFilters, onOpenChange }) {
  const [sort, setSort] = useState({ by: 'key', dir: 1 });
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const set = (patch) => onFilters({ ...filters, ...patch });

  // Counts per verdict tab ignore the verdict filter itself.
  const base = useMemo(() => filterRows(rows, { ...filters, verdict: '' }, names), [rows, filters, names]);
  const visible = useMemo(() => {
    const list = filters.verdict ? base.filter((r) => r.overall === filters.verdict) : base;
    const key = {
      key: (r) => r.position ?? r.key,
      deploy: (r) => r.firstProductionDeployAt || '',
      verdict: (r) => VERDICT_RANK[r.overall] ?? 9,
      prs: (r) => r.prCount || 0,
    }[sort.by];
    return [...list].sort((a, b) => (key(a) > key(b) ? 1 : key(a) < key(b) ? -1 : 0) * sort.dir);
  }, [base, filters.verdict, sort]);

  useEffect(() => setPage(1), [filters, size]);
  const pages = Math.max(1, Math.ceil(visible.length / size));
  const current = Math.min(page, pages);
  const shown = visible.slice((current - 1) * size, current * size);
  const active = Boolean(filters.control || filters.emergency || filters.integrity || filters.search);

  const Th = ({ by, children, className }) => (
    <th className={className} aria-sort={sort.by === by ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
      {by ? (
        <button type="button" className="th-sort" onClick={() => setSort({ by, dir: sort.by === by ? -sort.dir : 1 })}>
          {children}
          <CaretUpDown size={12} aria-hidden="true" />
        </button>
      ) : (
        children
      )}
    </th>
  );

  return (
    <div className="card tbl-card">
      <div className="tbl-head">
        <h2 className="tbl-title">Changes</h2>
        <span className="muted">
          {visible.length} of {rows.length} change records
        </span>
      </div>

      <div className="seg-tabs" role="tablist" aria-label="Verdict">
        {VERDICT_TABS.map((t) => {
          const n = t.value ? base.filter((r) => r.overall === t.value).length : base.length;
          const on = (filters.verdict || '') === t.value;
          return (
            <button key={t.value || 'all'} type="button" role="tab" aria-selected={on} className={`seg-tab ${on ? 'is-on' : ''}`} onClick={() => set({ verdict: t.value })}>
              <t.icon size={16} weight={on ? 'fill' : 'regular'} aria-hidden="true" />
              {t.label}
              <span className="seg-count">{n}</span>
            </button>
          );
        })}
      </div>

      <div className="filter-row">
        <label className={`chip-select ${filters.control ? 'is-on' : ''}`}>
          <span className="sr-only">Control</span>
          <select value={filters.control || ''} onChange={(e) => set({ control: e.target.value })}>
            <option value="">Any control</option>
            {CONTROLS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.id} {c.short}: fails or lacks evidence
              </option>
            ))}
          </select>
        </label>
        <label className={`chip-select ${filters.emergency ? 'is-on' : ''}`}>
          <span className="sr-only">Change type</span>
          <select value={filters.emergency || ''} onChange={(e) => set({ emergency: e.target.value })}>
            <option value="">All change types</option>
            <option value="yes">Emergency only</option>
            <option value="no">Standard only</option>
          </select>
        </label>
        {(filters.integrity || rows.some((r) => r.releaseIntegrity)) && (
          <label className={`chip-select ${filters.integrity ? 'is-on' : ''}`}>
            <span className="sr-only">Release integrity</span>
            <select value={filters.integrity || ''} onChange={(e) => set({ integrity: e.target.value })}>
              <option value="">Release integrity</option>
              {['mismatch', 'match', 'unverified', 'not_applicable'].map((status) => (
                <option key={status} value={status}>{releaseLabel({ status })}</option>
              ))}
            </select>
          </label>
        )}
        {active && (
          <button type="button" className="chip chip--clear" onClick={() => onFilters({ verdict: filters.verdict || '', search: '', control: '', emergency: '', integrity: '' })}>
            Clear filters <X size={12} aria-hidden="true" />
          </button>
        )}
        <span className="grow" />
        <label className="tbl-search">
          <MagnifyingGlass size={16} aria-hidden="true" />
          <input value={filters.search || ''} onChange={(e) => set({ search: e.target.value })} placeholder="Search key, title or person" aria-label="Search changes" />
        </label>
      </div>

      <div className="tbl-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <Th by="key">Change</Th>
              <Th>People</Th>
              <Th by="prs" className="num">
                PRs
              </Th>
              <Th by="deploy">First production deploy</Th>
              <Th>Controls</Th>
              <Th by="verdict">Verdict</Th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const { ref, text } = splitTitle(r.title);
              const done = r.status === 'done';
              return (
                <tr key={r.key} onClick={() => onOpenChange(r.key)}>
                  <td>
                    <span className="doc-cell">
                      <span className="doc-icon" aria-hidden="true">
                        <FileText size={18} />
                      </span>
                      <span className="doc-text">
                        <span className="doc-title" title={text}>
                          {text || r.key}
                        </span>
                        <span className="doc-sub">
                          {r.key}
                          {ref ? ` · ${ref}` : ''}
                          {r.emergency && (
                            <span className="tag-warn">
                              <Warning size={11} weight="fill" aria-hidden="true" /> Emergency
                            </span>
                          )}
                        </span>
                      </span>
                    </span>
                  </td>
                  <td>
                    <span className="avatars">
                      <Avatar name={names[r.implementer]} role="Implementer" />
                      {r.approvalStatus === 'approved' ? <Avatar name={names[r.approver]} role="Approver" /> : <span className="avatar avatar--none" title="Not approved">–</span>}
                    </span>
                  </td>
                  <td className="num">{r.prCount}</td>
                  <td>
                    {r.firstProductionDeployAt ? (
                      <span className="stack-tight">
                        <span>{new Date(r.firstProductionDeployAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}</span>
                        <span className="doc-sub">{new Date(r.firstProductionDeployAt).toLocaleTimeString(undefined, { timeStyle: 'short' })}</span>
                      </span>
                    ) : (
                      <span className="muted">None</span>
                    )}
                  </td>
                  <td>
                    <span className="ctl-marks">
                      {CONTROLS.map((c) => {
                        const v = done ? r.controls[c.id] : null;
                        const Icon = V_ICON[v] || MinusCircle;
                        return (
                          <span key={c.id} className={`ctl-mark ctl-mark--${v || 'none'}`} title={`${c.id} ${c.name}: ${v ? VERDICT[v].label : 'not evaluated'}`}>
                            <Icon size={14} weight="fill" aria-hidden="true" />
                            {c.id}
                          </span>
                        );
                      })}
                    </span>
                  </td>
                  <td>
                    {done && r.releaseIntegrity?.status === 'mismatch' ? (
                      <span className="stack-tight release-verdict">
                        {r.overall === 'pass' ? <strong>4 controls passed</strong> : <Verdict value={r.overall} />}
                        <ReleaseWarning />
                      </span>
                    ) : (
                      <Verdict value={done ? r.overall : r.status} />
                    )}
                  </td>
                  <td className="act">
                    <button
                      type="button"
                      className="view-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenChange(r.key);
                      }}
                    >
                      View
                    </button>
                  </td>
                </tr>
              );
            })}
            {shown.length === 0 && (
              <tr className="tbl-empty">
                <td colSpan={7}>No changes match these filters.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="tbl-foot">
        <label className="chip-select">
          <span className="sr-only">Rows per page</span>
          <select value={size} onChange={(e) => setSize(Number(e.target.value))}>
            {PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n} per page
              </option>
            ))}
          </select>
        </label>
        <span className="pager">
          {pageList(current, pages).map((p, i) =>
            p === '…' ? (
              <span key={`e${i}`} className="muted">
                …
              </span>
            ) : (
              <button key={p} type="button" className={`page-btn ${p === current ? 'is-on' : ''}`} aria-current={p === current ? 'page' : undefined} onClick={() => setPage(p)}>
                {p}
              </button>
            ),
          )}
        </span>
        <span className="pager-nav">
          <button type="button" className="nav-btn" disabled={current <= 1} onClick={() => setPage(current - 1)}>
            <CaretLeft size={14} aria-hidden="true" /> Previous
          </button>
          <button type="button" className="nav-btn" disabled={current >= pages} onClick={() => setPage(current + 1)}>
            Next <CaretRight size={14} aria-hidden="true" />
          </button>
        </span>
      </div>
    </div>
  );
}
