import { useRef, useState } from 'react';
import type { GameModule, ViewProps } from '../types';
import { svgPoint, useKeys } from '../../lib/hooks';
import {
  ARROW,
  DX,
  DY,
  generateSlide,
  replay,
  SLIDE_MAX_LEVEL,
  slide,
  stars,
  type Dir,
  type Move,
  type SlideAnswer,
  type SlideItem,
} from './gen';

const MARBLE_COLORS = ['#e03131', '#1c7ed6', '#7048e8'];
const MARBLE_NAMES = ['Red', 'Blue', 'Purple'];

function starPath(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push(`${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`);
  }
  return pts.join(' ');
}

interface BoardProps {
  item: SlideItem;
  pos: number[];
  cs: number;
  selected?: number;
  showArrows?: boolean;
  onMarbleDown?: (m: number, e: React.PointerEvent<SVGGElement>) => void;
  onArrow?: (d: Dir) => void;
  svgRef?: React.Ref<SVGSVGElement>;
  onPointerUp?: (e: React.PointerEvent<SVGSVGElement>) => void;
  className?: string;
}

export function Board({ item, pos, cs, selected, showArrows, onMarbleDown, onArrow, svgRef, onPointerUp, className }: BoardProps) {
  const { w, h } = item;
  const sx = (c: number) => (c % w) * cs + cs / 2;
  const sy = (c: number) => Math.floor(c / w) * cs + cs / 2;
  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${w * cs} ${h * cs}`}
      className={className ?? 'slide-svg'}
      onPointerUp={onPointerUp}
      role="img"
      aria-label="Board"
    >
      <rect width={w * cs} height={h * cs} rx={10} fill="#eef1f6" />
      {Array.from({ length: w * h }, (_, c) => (
        <rect
          key={c}
          x={(c % w) * cs + 2}
          y={Math.floor(c / w) * cs + 2}
          width={cs - 4}
          height={cs - 4}
          rx={6}
          fill={item.walls[c] ? '#495057' : '#fff'}
        />
      ))}
      <polygon points={starPath(sx(item.star), sy(item.star), cs * 0.36)} fill="#fcc419" stroke="#e67700" strokeWidth={2} />
      {pos.map((p, m) => (
        <g
          key={m}
          className="marble-g"
          style={{ transform: `translate(${sx(p)}px, ${sy(p)}px)` }}
          onPointerDown={onMarbleDown ? (e) => onMarbleDown(m, e) : undefined}
        >
          {selected === m && <circle r={cs * 0.42} fill="none" stroke="#212529" strokeWidth={3} strokeDasharray="5 4" />}
          <circle r={cs * 0.32} fill={MARBLE_COLORS[m]} />
          <circle cx={-cs * 0.1} cy={-cs * 0.1} r={cs * 0.09} fill="#fff" opacity={0.6} />
        </g>
      ))}
      {showArrows &&
        selected != null &&
        ([0, 1, 2, 3] as Dir[]).map((d) => {
          const x = sx(pos[selected]) + DX[d] * cs * 0.72;
          const y = sy(pos[selected]) + DY[d] * cs * 0.72;
          const rot = d * 90;
          return (
            <g
              key={d}
              transform={`translate(${x} ${y}) rotate(${rot})`}
              style={{ cursor: 'pointer' }}
              onPointerDown={(e) => {
                e.stopPropagation();
                onArrow?.(d);
              }}
            >
              <circle r={cs * 0.2} fill="#212529" opacity={0.08} />
              <polygon points={`0,${-cs * 0.14} ${cs * 0.12},${cs * 0.08} ${-cs * 0.12},${cs * 0.08}`} fill="#212529" opacity={0.55} />
            </g>
          );
        })}
    </svg>
  );
}

function View({ item, report, submit, active, reveal }: ViewProps<SlideItem, SlideAnswer>) {
  const [history, setHistory] = useState<number[][]>([item.marbles.slice()]);
  const [moves, setMoves] = useState<Move[]>([]);
  const [sel, setSel] = useState(0);
  const [done, setDone] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ m: number; x: number; y: number } | null>(null);
  const pos = history[history.length - 1];
  const live = active && !done;

  const move = (m: number, d: Dir) => {
    if (!live) return;
    const np = slide(item.w, item.h, item.walls, pos, m, d);
    if (np === pos[m]) return;
    const next = pos.slice();
    next[m] = np;
    const nextMoves = [...moves, { m, d }];
    setHistory([...history, next]);
    setMoves(nextMoves);
    const solved = next[0] === item.star;
    const ans = { moves: nextMoves, solved, skipped: false };
    report(ans);
    if (solved) {
      setDone(true);
      window.setTimeout(() => submit(ans), 380);
    }
  };
  const undo = () => {
    if (!live || history.length < 2) return;
    const nextMoves = moves.slice(0, -1);
    setHistory(history.slice(0, -1));
    setMoves(nextMoves);
    report({ moves: nextMoves, solved: false, skipped: false });
  };
  const reset = () => {
    if (!live) return;
    setHistory([item.marbles.slice()]);
    setMoves([]);
    report({ moves: [], solved: false, skipped: false });
  };

  useKeys(live, {
    ArrowUp: () => move(sel, 0),
    ArrowRight: () => move(sel, 1),
    ArrowDown: () => move(sel, 2),
    ArrowLeft: () => move(sel, 3),
    Tab: () => setSel((s) => (s + 1) % item.marbles.length),
    z: undo,
    r: reset,
  });

  return (
    <div>
      <div className="slide-info">
        <span>Moves: {moves.length}</span>
        <span className="muted">Par: {item.optimal}</span>
        {reveal && (
          <span>
            {'★'.repeat(stars(item.optimal, moves.length, reveal.correct))}
            {'☆'.repeat(3 - stars(item.optimal, moves.length, reveal.correct))}
          </span>
        )}
      </div>
      <Board
        item={item}
        pos={pos}
        cs={64}
        selected={live ? sel : undefined}
        showArrows={live}
        svgRef={svgRef}
        onMarbleDown={(m, e) => {
          if (!live) return;
          setSel(m);
          const p = svgPoint(svgRef.current!, e.clientX, e.clientY);
          drag.current = { m, ...p };
        }}
        onArrow={(d) => move(sel, d)}
        onPointerUp={(e) => {
          const st = drag.current;
          drag.current = null;
          if (!st) return;
          const p = svgPoint(svgRef.current!, e.clientX, e.clientY);
          const dx = p.x - st.x;
          const dy = p.y - st.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
          const d: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
          move(st.m, d);
        }}
      />
      <div className="game-actions">
        <button className="btn" onClick={undo} disabled={!live || !moves.length}>
          Undo <kbd>Z</kbd>
        </button>
        <button className="btn" onClick={reset} disabled={!live || !moves.length}>
          Reset <kbd>R</kbd>
        </button>
        <button className="btn btn-ghost" onClick={() => live && submit({ moves, solved: false, skipped: true })} disabled={!live}>
          Skip
        </button>
      </div>
      {reveal && (
        <p className="muted small" style={{ textAlign: 'center' }}>
          Optimal: {item.solution.map((mv) => `${MARBLE_NAMES[mv.m]} ${ARROW[mv.d]}`).join(', ')}
        </p>
      )}
    </div>
  );
}

function SolutionReplay({ item }: { item: SlideItem }) {
  const states = replay(item, item.solution);
  const [step, setStep] = useState(0);
  return (
    <div className="row gap wrap">
      <Board item={item} pos={states[step]} cs={30} className="chart" />
      <div>
        <p className="small">
          Optimal ({item.optimal}):{' '}
          {item.solution.map((mv, i) => (
            <span key={i} style={{ fontWeight: i === step - 1 ? 800 : 400 }}>
              {MARBLE_NAMES[mv.m]} {ARROW[mv.d]}
              {i < item.solution.length - 1 ? ', ' : ''}
            </span>
          ))}
        </p>
        <div className="row gap-s">
          <button className="btn btn-small" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
            ◀
          </button>
          <span className="small">
            step {step}/{item.solution.length}
          </span>
          <button
            className="btn btn-small"
            onClick={() => setStep((s) => Math.min(item.solution.length, s + 1))}
            disabled={step === item.solution.length}
          >
            ▶
          </button>
        </div>
      </div>
    </div>
  );
}

export const slidePath: GameModule<SlideItem, SlideAnswer> = {
  id: 'slide-path',
  name: 'Slide Path',
  section: 'problem',
  family: 'cognitive',
  blurb: 'Get the red marble onto the star in as few moves as you can, using other marbles as blockers.',
  howTo: [
    'A marble slides in a straight line until it hits a wall, the edge or another marble. It does not stop on the star by itself.',
    'Get the red marble to stop on the star. You can move any marble, so a blue marble can become a stopper.',
    'Click a marble to select it, then use the arrow keys, the arrows beside it, or swipe it. Tab cycles marbles; Z undoes; R resets.',
    'Par is the fewest moves possible. Stars: 3 for par, 2 for par +1 or +2, 1 for any solution. 7 rounds in 7 minutes.',
  ],
  fidelityNote:
    'The real game’s movement rules are not published. Slide-until-blocked is a guess; change it once you have seen the real tutorial.',
  config: { rounds: 7, totalSeconds: 420, maxLevel: SLIDE_MAX_LEVEL },
  generate: generateSlide,
  View,
  score: (item, a) => {
    const solved = !!a?.solved;
    const n = a?.moves.length ?? 0;
    const s = stars(item.optimal, n, solved);
    return { points: s, correct: solved, detail: { moves: n, optimal: item.optimal, stars: s, skipped: !!a?.skipped } };
  },
  testLevel: (round) => Math.min(SLIDE_MAX_LEVEL, round + 1),
  prompt: (item) => `${item.w}x${item.h} par ${item.optimal}`,
  answerText: (item, a) =>
    a?.solved ? `solved in ${a.moves.length} (par ${item.optimal})` : a?.skipped ? 'skipped' : 'not solved',
  Review: ({ item }) => <SolutionReplay item={item} />,
  feedbackMs: 1800,
};
