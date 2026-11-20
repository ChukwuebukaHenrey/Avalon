// Changes tab (brief I3): toolbar (search; filters for verdict, control,
// emergency), a paged table with the four control cells, and a row click that
// opens Change detail. Filters are controlled by App so Overview can link here.
import React, { useMemo } from 'react';
import DynamicTable from '@atlaskit/dynamic-table';
import Textfield from '@atlaskit/textfield';
import Select from '@atlaskit/select';
import Verdict from '../components/Verdict.jsx';
import { CONTROLS, VERDICT, formatTime, personName } from '../format.js';

const VERDICT_OPTIONS = [
  { value: '', label: 'All verdicts' },
  ...['pass', 'fail', 'insufficient', 'not_applicable'].map((v) => ({ value: v, label: VERDICT[v].label })),
];
const CONTROL_OPTIONS = [{ value: '', label: 'Any control' }, ...CONTROLS.map((c) => ({ value: c.id, label: `${c.id} fails or lacks evidence` }))];
const EMERGENCY_OPTIONS = [
  { value: '', label: 'All changes' },
  { value: 'yes', label: 'Emergency only' },
  { value: 'no', label: 'Standard only' },
];

/** Applies the toolbar filters to table rows. */
export function filterRows(rows, filters, names) {
  const q = (filters.search || '').trim().toLowerCase();
  return rows.filter((r) => {
    if (filters.verdict && r.overall !== filters.verdict) return false;
    if (filters.control && !['fail', 'insufficient'].includes(r.controls[filters.control])) return false;
    if (filters.emergency === 'yes' && !r.emergency) return false;
    if (filters.emergency === 'no' && r.emergency) return false;
    if (q) {
      const hay = [r.key, r.title, personName(names, r.implementer), personName(names, r.approver)].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

const pick = (options, value) => options.find((o) => o.value === (value || '')) || options[0];

export default function Changes({ rows, names, filters, onFilters, onOpenChange, loading }) {
  const visible = useMemo(() => filterRows(rows, filters, names), [rows, filters, names]);

  const head = {
    cells: [
      { key: 'key', content: 'Change', isSortable: true },
      { key: 'implementer', content: 'Implementer', isSortable: true },
      { key: 'approver', content: 'Approver', isSortable: true },
      { key: 'prs', content: 'PRs', isSortable: true },
      { key: 'deploy', content: 'First production deploy', isSortable: true },
      ...CONTROLS.map((c) => ({ key: c.id, content: <span title={c.name}>{c.id}</span> })),
      { key: 'overall', content: 'Verdict', isSortable: true },
    ],
  };

  const tableRows = visible.map((r) => ({
    key: r.key,
    onClick: () => onOpenChange(r.key),
    cells: [
      {
        key: r.position,
        content: (
          <span className="cell-title">
            <span className="key">
              {r.key}
              {r.emergency ? ' · emergency' : ''}
            </span>
            <span className="muted">{r.title || ''}</span>
          </span>
        ),
      },
      { key: personName(names, r.implementer), content: personName(names, r.implementer) },
      { key: personName(names, r.approver), content: r.approvalStatus === 'approved' ? personName(names, r.approver) : <span className="muted">Not approved</span> },
      { key: r.prCount, content: r.prCount },
      { key: r.firstProductionDeployAt || '', content: formatTime(r.firstProductionDeployAt) },
      ...CONTROLS.map((c) => ({ key: `${c.id}-${r.controls[c.id]}`, content: <Verdict value={r.status === 'done' ? r.controls[c.id] : null} /> })),
      { key: r.overall || r.status, content: <Verdict value={r.status === 'done' ? r.overall : r.status} bold /> },
    ],
  }));

  const set = (patch) => onFilters({ ...filters, ...patch });
  return (
    <div className="card">
      <div className="toolbar">
        <div className="search">
          <Textfield
            placeholder="Search key, title or person"
            value={filters.search || ''}
            onChange={(e) => set({ search: e.target.value })}
            aria-label="Search changes"
          />
        </div>
        <div className="filter">
          <Select inputId="filter-verdict" options={VERDICT_OPTIONS} value={pick(VERDICT_OPTIONS, filters.verdict)} onChange={(o) => set({ verdict: o.value })} aria-label="Verdict filter" />
        </div>
        <div className="filter">
          <Select inputId="filter-control" options={CONTROL_OPTIONS} value={pick(CONTROL_OPTIONS, filters.control)} onChange={(o) => set({ control: o.value })} aria-label="Control filter" />
        </div>
        <div className="filter">
          <Select inputId="filter-emergency" options={EMERGENCY_OPTIONS} value={pick(EMERGENCY_OPTIONS, filters.emergency)} onChange={(o) => set({ emergency: o.value })} aria-label="Emergency filter" />
        </div>
        <span className="muted">
          {visible.length} of {rows.length}
        </span>
      </div>
      <DynamicTable
        head={head}
        rows={tableRows}
        rowsPerPage={25}
        defaultPage={1}
        isLoading={loading}
        emptyView={<span className="muted">No changes match these filters.</span>}
      />
    </div>
  );
}
