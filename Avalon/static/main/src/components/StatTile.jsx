// A dashboard number, drawn as a stacked card (card reference in assests/cards.webp):
// a raised inner card (icon, label, value, small tags) sitting on a tinted
// back layer whose bottom strip carries a short footer line.
//
// `tone` picks the back layer: 'brand' (yellow back, black inner card with a
// yellow value: the one hero tile), 'pass', 'fail', 'insufficient' (status
// colours, brief I4), 'info' or 'neutral'.
import React from 'react';

export default function StatTile({ label, value, icon: Icon, tone = 'neutral', tags = [], footer }) {
  return (
    <div className={`stat stat--${tone}`}>
      <div className="stat-inner">
        <div className="stat-head">
          {Icon && (
            <span className="stat-icon" aria-hidden="true">
              <Icon size={20} weight="duotone" />
            </span>
          )}
          <span className="stat-label">{label}</span>
        </div>
        <span className="stat-value">{value == null ? '—' : value}</span>
        {tags.length > 0 && (
          <span className="stat-tags">
            {tags.map((t) => (
              <span key={t} className="stat-tag">
                {t}
              </span>
            ))}
          </span>
        )}
      </div>
      {footer && <span className="stat-foot">{footer}</span>}
    </div>
  );
}
