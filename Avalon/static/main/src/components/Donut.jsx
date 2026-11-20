// Verdict mix as a donut. Plain SVG circles with stroke-dasharray, so every
// colour comes from a CSS class using design tokens (SVG attributes can't use
// var(), which rules out passing token colours to a chart library).
import React from 'react';

export default function Donut({ segments, centre, caption }) {
  const total = segments.reduce((n, s) => n + s.value, 0);
  const r = 15.915; // circumference ≈ 100, so dash lengths are percentages
  let offset = 25; // start at 12 o'clock
  return (
    <div className="donut">
      <svg viewBox="0 0 42 42" role="img" aria-label={segments.map((s) => `${s.label} ${s.value}`).join(', ')}>
        <circle className="donut-track" cx="21" cy="21" r={r} />
        {total > 0 &&
          segments
            .filter((s) => s.value > 0)
            .map((s) => {
              const pct = (100 * s.value) / total;
              const el = <circle key={s.label} className={`donut-seg ${s.className}`} cx="21" cy="21" r={r} strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={offset} />;
              offset -= pct;
              return el;
            })}
      </svg>
      <div className="donut-centre">
        <span className="donut-value">{centre}</span>
        <span className="muted">{caption}</span>
      </div>
    </div>
  );
}
