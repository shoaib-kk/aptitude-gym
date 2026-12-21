import { useMemo, useRef, useState } from 'react';
import type { GameModule, ViewProps } from '../types';
import { svgPoint } from '../../lib/hooks';
import { fits, generatePack, PACK_MAX_LEVEL, rotateCells, type Cell, type PackAnswer, type PackItem } from './gen';

const CS = 48;
const PAD = 12;
const TRAY_SCALE = 0.6;
const SLOT = 150;
const COLORS = ['#74c0fc', '#ffa94d', '#8ce99a', '#e599f7', '#ffd43b', '#ff8787'];

interface Drag {
  i: number;
  /** Grab point inside the piece, in cell units. */
  gx: number;
  gy: number;
  sx: number;
  sy: number;
  px: number;
  py: number;
  moved: boolean;
}

function Shape({ cells, x, y, scale, color, opacity = 1 }: { cells: Cell[]; x: number; y: number; scale: number; color: string; opacity?: number }) {
  const s = CS * scale;
  return (
    <g transform={`translate(${x} ${y})`} opacity={opacity}>
      {cells.map(([cx, cy], k) => (
        <rect key={k} x={cx * s + 1} y={cy * s + 1} width={s - 2} height={s - 2} rx={4 * scale} fill={color} stroke="rgba(0,0,0,0.25)" strokeWidth={1.5} />
      ))}
    </g>
  );
}

function View({ item, report, submit, active }: ViewProps<PackItem, PackAnswer>) {
  const n = item.pieces.length;
  const [rot, setRot] = useState<number[]>(() => item.pieces.map((p) => p.rot));
  const [placed, setPlaced] = useState<({ x: number; y: number } | null)[]>(() => new Array(n).fill(null));
  const [drag, setDrag] = useState<Drag | null>(null);
  const [done, setDone] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const live = active && !done;

  const shapes = useMemo(() => item.pieces.map((p, i) => rotateCells(p.cells, rot[i])), [item, rot]);
  const boardW = item.w * CS;
  const boardH = item.h * CS;
  const trayX = PAD * 2 + boardW + 10;
  const trayCols = 2;
  const trayRows = Math.ceil(n / trayCols);
  const vbW = trayX + trayCols * SLOT + PAD;
  const vbH = Math.max(boardH + PAD * 2, trayRows * SLOT + PAD * 2);

  const slotOrigin = (i: number, cells: Cell[]) => {
    const col = i % trayCols;
    const row = Math.floor(i / trayCols);
    const pw = (Math.max(...cells.map((c) => c[0])) + 1) * CS * TRAY_SCALE;
    const ph = (Math.max(...cells.map((c) => c[1])) + 1) * CS * TRAY_SCALE;
    return { x: trayX + col * SLOT + (SLOT - pw) / 2, y: PAD + row * SLOT + (SLOT - ph) / 2 };
  };

  const coverage = (except: number, pl = placed, sh = shapes) => {
    const cov = new Array<boolean>(item.w * item.h).fill(false);
    pl.forEach((p, j) => {
      if (!p || j === except) return;
      sh[j].forEach(([cx, cy]) => (cov[(p.y + cy) * item.w + p.x + cx] = true));
    });
    return cov;
  };

  const commit = (nextPlaced: ({ x: number; y: number } | null)[], nextShapes = shapes) => {
    setPlaced(nextPlaced);
    const cov = coverage(-1, nextPlaced, nextShapes);
    const complete = item.target.every((t, i) => !t || cov[i]);
    const ans = { complete, skipped: false, placed: nextPlaced.filter(Boolean).length };
    report(ans);
    if (complete) {
      setDone(true);
      window.setTimeout(() => submit(ans), 350);
    }
  };

  const anchorFor = (d: Drag) => ({
    x: Math.round((d.px - d.gx * CS - PAD) / CS),
    y: Math.round((d.py - d.gy * CS - PAD) / CS),
  });

  const onPieceDown = (i: number, e: React.PointerEvent) => {
    if (!live) return;
    e.stopPropagation();
    svgRef.current?.setPointerCapture(e.pointerId);
    const p = svgPoint(svgRef.current!, e.clientX, e.clientY);
    const pl = placed[i];
    let gx: number;
    let gy: number;
    if (pl) {
      gx = (p.x - (PAD + pl.x * CS)) / CS;
      gy = (p.y - (PAD + pl.y * CS)) / CS;
    } else {
      const o = slotOrigin(i, shapes[i]);
      gx = (p.x - o.x) / (CS * TRAY_SCALE);
      gy = (p.y - o.y) / (CS * TRAY_SCALE);
    }
    setDrag({ i, gx, gy, sx: p.x, sy: p.y, px: p.x, py: p.y, moved: false });
  };

  const onMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const p = svgPoint(svgRef.current!, e.clientX, e.clientY);
    const moved = drag.moved || Math.hypot(p.x - drag.sx, p.y - drag.sy) > 6;
    setDrag({ ...drag, px: p.x, py: p.y, moved });
  };

  const onUp = () => {
    if (!drag) return;
    const { i } = drag;
    setDrag(null);
    if (!live) return;
    if (!drag.moved) {
      // Click: rotate 90° clockwise; a placed piece that no longer fits goes back to the tray.
      const nextRot = rot.slice();
      nextRot[i] = (nextRot[i] + 1) % 4;
      setRot(nextRot);
      const nextShapes = shapes.slice();
      nextShapes[i] = rotateCells(item.pieces[i].cells, nextRot[i]);
      const pl = placed[i];
      if (pl) {
        const nextPlaced = placed.slice();
        if (!fits(item, nextShapes[i], pl.x, pl.y, coverage(i, placed, nextShapes))) nextPlaced[i] = null;
        commit(nextPlaced, nextShapes);
      }
      return;
    }
    const a = anchorFor(drag);
    const nextPlaced = placed.slice();
    nextPlaced[i] = fits(item, shapes[i], a.x, a.y, coverage(i)) ? a : null;
    commit(nextPlaced);
  };

  const ghost = drag?.moved ? anchorFor(drag) : null;
  const ghostOk = drag && ghost ? fits(item, shapes[drag.i], ghost.x, ghost.y, coverage(drag.i)) : false;

  return (
    <div>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${vbW} ${vbH}`}
        className="packit-svg"
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => setDrag(null)}
      >
        <rect x={PAD - 6} y={PAD - 6} width={boardW + 12} height={boardH + 12} rx={10} fill="#e9ecef" />
        {item.target.map((t, c) => (
          <rect
            key={c}
            x={PAD + (c % item.w) * CS + 1}
            y={PAD + Math.floor(c / item.w) * CS + 1}
            width={CS - 2}
            height={CS - 2}
            rx={4}
            fill={t ? '#fff' : 'transparent'}
            stroke={t ? '#adb5bd' : 'none'}
            strokeDasharray="4 3"
          />
        ))}
        <line x1={trayX - 8} y1={PAD} x2={trayX - 8} y2={vbH - PAD} stroke="#dee2e6" strokeWidth={2} />
        {ghost && drag && ghostOk && (
          <Shape cells={shapes[drag.i]} x={PAD + ghost.x * CS} y={PAD + ghost.y * CS} scale={1} color={COLORS[drag.i % COLORS.length]} opacity={0.35} />
        )}
        {item.pieces.map((_, i) => {
          if (drag?.moved && drag.i === i) return null;
          const pl = placed[i];
          const o = pl ? { x: PAD + pl.x * CS, y: PAD + pl.y * CS } : slotOrigin(i, shapes[i]);
          return (
            <g key={i} onPointerDown={(e) => onPieceDown(i, e)} style={{ cursor: live ? 'grab' : 'default' }}>
              <Shape cells={shapes[i]} x={o.x} y={o.y} scale={pl ? 1 : TRAY_SCALE} color={COLORS[i % COLORS.length]} />
            </g>
          );
        })}
        {drag?.moved && (
          <g pointerEvents="none">
            <Shape
              cells={shapes[drag.i]}
              x={drag.px - drag.gx * CS}
              y={drag.py - drag.gy * CS}
              scale={1}
              color={COLORS[drag.i % COLORS.length]}
              opacity={0.85}
            />
          </g>
        )}
      </svg>
      <div className="game-actions">
        <span className="muted small">Click a piece to rotate it. Drag it onto the board; drag it off to take it back.</span>
        <button className="btn btn-ghost" onClick={() => live && submit({ complete: false, skipped: true, placed: placed.filter(Boolean).length })} disabled={!live}>
          Skip puzzle
        </button>
      </div>
    </div>
  );
}

function Solution({ item }: { item: PackItem }) {
  const s = 18;
  return (
    <svg viewBox={`0 0 ${item.w * s + 4} ${item.h * s + 4}`} width={item.w * s + 4} height={item.h * s + 4}>
      {item.pieces.map((p, i) =>
        p.cells.map(([cx, cy], k) => (
          <rect
            key={`${i}-${k}`}
            x={2 + (p.solution.x + cx) * s}
            y={2 + (p.solution.y + cy) * s}
            width={s - 1}
            height={s - 1}
            fill={COLORS[i % COLORS.length]}
          />
        )),
      )}
    </svg>
  );
}

export const packIt: GameModule<PackItem, PackAnswer> = {
  id: 'pack-it',
  name: 'Pack It',
  section: 'problem',
  family: 'cognitive',
  blurb: 'Rotate and fit a tray of shaped blocks into the outline. As many puzzles as you can in 3 minutes.',
  howTo: [
    'Fill every dashed square of the outline using all the pieces in the tray.',
    'Click a piece to turn it 90° clockwise. Drag it onto the board; it snaps to the grid if it fits.',
    'Drag a placed piece off the board to take it back out.',
    'Pieces turn but never flip. 3 minutes; score = puzzles completed. Skipping gives up that puzzle.',
  ],
  config: { rounds: 99, totalSeconds: 180, openEnded: true, maxLevel: PACK_MAX_LEVEL },
  generate: generatePack,
  View,
  score: (_item, a) => ({ points: a?.complete ? 1 : 0, correct: !!a?.complete, detail: { placed: a?.placed ?? 0, skipped: !!a?.skipped } }),
  testLevel: (round) => Math.min(PACK_MAX_LEVEL, round + 1),
  prompt: (item) => `${item.w}x${item.h}, ${item.pieces.length} pieces`,
  answerText: (_item, a) => (a?.complete ? 'complete' : a?.skipped ? 'skipped' : `${a?.placed ?? 0} placed`),
  Review: ({ item }) => (
    <div className="row gap">
      <span className="muted small">One solution:</span>
      <Solution item={item} />
    </div>
  ),
  feedbackMs: 500,
};
