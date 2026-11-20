// Workpapers tab (brief I3). The sample builder and Confluence publishing are
// step 6; until then this tab says so plainly.
import React from 'react';
import EmptyState from '../components/EmptyState.jsx';

export default function Workpapers() {
  return (
    <div className="card">
      <EmptyState title="Workpapers are not available yet">
        Avalon will build a reproducible sample (size, seed and population snapshot) from a finished run and publish it as a Confluence workpaper with an
        integrity hash.
      </EmptyState>
    </div>
  );
}
