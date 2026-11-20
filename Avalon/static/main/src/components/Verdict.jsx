// Verdict badge: one Lozenge per verdict, coloured per brief I4.
import React from 'react';
import Lozenge from '@atlaskit/lozenge';
import { VERDICT } from '../format.js';

export default function Verdict({ value, bold = false }) {
  if (!value) return <span className="muted">—</span>;
  const v = VERDICT[value] || { label: value, appearance: 'default' };
  return (
    <Lozenge appearance={v.appearance} isBold={bold}>
      {v.label}
    </Lozenge>
  );
}
