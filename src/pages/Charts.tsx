import { useState } from 'react';

export interface Point {
  label: string;
  value: number;
  sub?: string;
}

/** Single-series score trend: 2px line, 8px markers with a surface ring, recessive grid, crosshair tooltip. */
export function TrendChart({ points, yLabel }: { points: Point[]; yLabel: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 520;
  const H = 150;
  const L = 34;
  const R = 12;
  const T = 12;
  const B = 22;
  const max = Math.max(1, ...points.map((p) => p.value));
  const min = Math.min(0, ...points.map((p) => p.value));
  const step = Math.pow(10, Math.floor(Math.log10(max - min || 1)));
  const top = Math.ceil(max / step) * step;
  const bottom = min < 0 ? Math.floor(min / step) * step : 0;
  const x = (i: number) => (points.length === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (points.length - 1));
  const y = (v: number) => T + ((top - v) * (H - T - B)) / (top - bottom || 1);
  const ticks = [bottom, (bottom + top) / 2, top];
  const path = points.map((p, i) => `${i ? 'L' : 'M'} ${x(i)} ${y(p.value)}`).join(' ');
  const hp = hover != null ? points[hover] : null;

  return (
    <div style={{ position: 'relative' }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="chart"
        role="img"
        aria-label={`${yLabel} over ${points.length} runs`}
        onMouseMove={(e) => {
          const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((e.clientX - rect.left) / rect.width) * W;
          let best = 0;
          points.forEach((_, i) => Math.abs(x(i) - px) < Math.abs(x(best) - px) && (best = i));
          setHover(best);
        }}
        onMouseLeave={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#ececf0" strokeWidth={1} />
            <text x={L - 6} y={y(t)} textAnchor="end" dominantBaseline="central" fontSize={10} fill="var(--muted)">
              {Number.isInteger(t) ? t : t.toFixed(1)}
            </text>
          </g>
        ))}
        <text x={L} y={H - 6} fontSize={10} fill="var(--muted)">
          {points[0]?.label}
        </text>
        <text x={W - R} y={H - 6} fontSize={10} fill="var(--muted)" textAnchor="end">
          {points[points.length - 1]?.label}
        </text>
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="#c9c9d0" strokeWidth={1} />}
        <path d={path} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <circle
            key={i}
            cx={x(i)}
            cy={y(p.value)}
            r={hover === i ? 5.5 : 4}
            fill="var(--accent)"
            stroke="var(--panel)"
            strokeWidth={2}
          />
        ))}
      </svg>
      {hp && hover != null && (
        <div
          className="card"
          style={{
            position: 'absolute',
            left: `${(x(hover) / W) * 100}%`,
            top: 0,
            transform: `translate(${hover > points.length / 2 ? '-105%' : '5%'}, 0)`,
            padding: '6px 10px',
            margin: 0,
            fontSize: '0.8rem',
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          <strong>
            {yLabel} {hp.value}
          </strong>
          <div className="muted">
            {hp.label}
            {hp.sub ? ` · ${hp.sub}` : ''}
          </div>
        </div>
      )}
    </div>
  );
}

/** Single-hue sequential fill for counts (light -> dark accent). */
export function seqFill(v: number, max: number): string {
  if (!v || !max) return 'transparent';
  const t = 0.15 + 0.75 * (v / max);
  return `rgba(59, 91, 219, ${t.toFixed(2)})`;
}

export function RateBar({ value, label }: { value: number; label: string }) {
  return (
    <div className="report-row" style={{ gridTemplateColumns: 'minmax(120px, 1fr) 2fr 110px' }}>
      <span>{label}</span>
      <div className="bar">
        <div style={{ width: `${Math.max(1, value * 100)}%` }} />
      </div>
      <span className="report-num">{Math.round(value * 100)}%</span>
    </div>
  );
}
