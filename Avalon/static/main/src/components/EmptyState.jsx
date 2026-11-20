// Empty or first-run state with the brand mark and up to two actions.
import React from 'react';
import { LogoTile } from './Brand.jsx';

export default function EmptyState({ title, children, actions }) {
  return (
    <div className="empty">
      <LogoTile className="empty-mark" />
      <h3 className="card-title">{title}</h3>
      <div className="muted" style={{ maxWidth: 520 }}>
        {children}
      </div>
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}
