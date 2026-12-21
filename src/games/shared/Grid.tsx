import { useRef, type ReactNode } from 'react';
import { svgPoint } from '../../lib/hooks';

export const PALETTE = ['#ffffff', '#3b5bdb', '#f08c00', '#2b8a3e', '#c2255c'];

export interface GridSvgProps {
  cols: number;
  rows: number;
  cell: number;
  fill: (i: number) => string;
  stroke?: (i: number) => string | undefined;
  /** Cell under the pointer when pressed / dragged across (painting). */
  onPaintStart?: (i: number) => void;
  onPaintMove?: (i: number) => void;
  label?: string;
  children?: ReactNode;
  className?: string;
}

/** Shared square-grid renderer (Turn & Copy, previews). Painting uses pointer capture, so drags work on touch too. */
export function GridSvg({ cols, rows, cell, fill, stroke, onPaintStart, onPaintMove, label, children, className }: GridSvgProps) {
  const ref = useRef<SVGSVGElement>(null);
  const painting = useRef(false);
  const pad = 3;
  const w = cols * cell + pad * 2;
  const h = rows * cell + pad * 2;

  const cellAt = (e: React.PointerEvent): number => {
    const p = svgPoint(ref.current!, e.clientX, e.clientY);
    const c = Math.floor((p.x - pad) / cell);
    const r = Math.floor((p.y - pad) / cell);
    return c >= 0 && c < cols && r >= 0 && r < rows ? r * cols + c : -1;
  };

  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${w} ${h}`}
      width={w}
      height={h}
      className={className ?? 'grid-svg'}
      role="img"
      aria-label={label}
      onPointerDown={
        onPaintStart
          ? (e) => {
              const i = cellAt(e);
              if (i < 0) return;
              painting.current = true;
              (e.target as Element).setPointerCapture?.(e.pointerId);
              onPaintStart(i);
            }
          : undefined
      }
      onPointerMove={
        onPaintMove
          ? (e) => {
              if (!painting.current) return;
              const i = cellAt(e);
              if (i >= 0) onPaintMove(i);
            }
          : undefined
      }
      onPointerUp={() => (painting.current = false)}
      onPointerCancel={() => (painting.current = false)}
    >
      <rect x={0} y={0} width={w} height={h} rx={8} fill="#d4d4d8" />
      {Array.from({ length: cols * rows }, (_, i) => {
        const c = i % cols;
        const r = Math.floor(i / cols);
        const s = stroke?.(i);
        return (
          <rect
            key={i}
            x={pad + c * cell + 1.5}
            y={pad + r * cell + 1.5}
            width={cell - 3}
            height={cell - 3}
            rx={5}
            fill={fill(i)}
            stroke={s}
            strokeWidth={s ? 3 : 0}
          />
        );
      })}
      {children}
    </svg>
  );
}
