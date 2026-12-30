import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { GameModule, ViewProps } from '../types';
import { clamp, makeRng } from '../../lib/rng';
import { useKeys } from '../../lib/hooks';
import { FaceSvg } from '../emotion/FaceSvg';
import { ALL8, generateFace, type FaceItem } from '../emotion/faces';
import type { Emotion } from '../emotion/FaceSvg';
import { PictureArt } from './Picture';
import {
  GLYPHS, PLATFORM_MAX_LEVEL, combine, gapsNextTo, generateLights, generateOdd, generatePick, generatePicture, generateRecall, generateRing,
  generateSpin, generateTilePath, pickIsRight, pictureSolved, recallTarget, slideTo, trace,
  type Card, type Glyph, type LightItem, type OddItem, type PickItem, type PictureItem, type RecallItem, type Ring, type RingItem, type SpinItem, type TilePathItem,
} from './gen';

const LADDER_TIP = 'Right answers move you up two levels. A wrong answer, or running out of time on a level, moves you down one. The yellow bar is this level’s clock.';
const NOTE =
  'HireVue does not publish the rules. Levels, clocks and layout follow prep sites that worked from candidate recordings. The artwork here is our own.';
const ladder = (minutes: number, levelSeconds: (level: number) => number) => ({
  rounds: 20,
  totalSeconds: Math.round(minutes * 60),
  openEnded: true,
  ladder: true,
  maxLevel: PLATFORM_MAX_LEVEL,
  levelSeconds,
});
const verdict = (correct: boolean, detail: Record<string, unknown> = {}) => ({ points: correct ? 1 : 0, correct, detail });

/** Steps 0..n on a timer with the clocks held, then stays at n and lets them run. */
function useShow(n: number, ms: number, hold: (on: boolean) => void, lead = 500): number {
  const [step, setStep] = useState(n ? -1 : 0);
  const h = useRef(hold);
  h.current = hold;
  useEffect(() => {
    if (step >= n) {
      h.current(false);
      return;
    }
    h.current(true);
    const t = window.setTimeout(() => setStep((s) => s + 1), step < 0 ? lead : ms);
    return () => window.clearTimeout(t);
  }, [step, n, ms, lead]);
  return step;
}

/* ---------- Number Pick (Numerosity) ---------- */

function PickView({ item, submit, report, active, reveal }: ViewProps<PickItem, number[]>) {
  const [chosen, setChosen] = useState<number[]>([]);
  const tap = (i: number) => {
    if (!active) return;
    const next = chosen.includes(i) ? chosen.filter((x) => x !== i) : [...chosen, i];
    setChosen(next);
    report(next);
  };
  const send = () => active && chosen.length > 1 && submit(chosen);
  const keys: Record<string, () => void> = { Enter: send };
  item.tiles.forEach((_, i) => (keys[String(i + 1)] = () => tap(i)));
  useKeys(active, keys);
  return (
    <div className="center-col">
      <div className="pick-head">
        <span className="pick-op">{item.op}</span>
        <span className="pick-target">{item.target}</span>
      </div>
      <div className="pick-tiles">
        {item.tiles.map((t, i) => {
          const good = reveal && (reveal.correct ? chosen.includes(i) : item.solution.includes(i));
          return (
            <button key={i} className={'bubble' + (good ? ' good' : reveal && chosen.includes(i) ? ' bad' : chosen.includes(i) ? ' chosen' : '')} onClick={() => tap(i)} disabled={!active} aria-pressed={chosen.includes(i)}>
              {t}
            </button>
          );
        })}
      </div>
      <button className="btn btn-primary btn-big" onClick={send} disabled={!active || chosen.length < 2}>
        Submit <kbd>Enter</kbd>
      </button>
    </div>
  );
}

export const numberPick: GameModule<PickItem, number[]> = {
  id: 'number-pick',
  name: 'Number Pick',
  section: 'arithmetic',
  family: 'platform',
  blurb: 'An operation and a target: pick the numbers that make it. Copies Numerosity.',
  howTo: [
    'The symbol tells you the operation and the big number is the target. Select the numbers that make it, then submit.',
    'Two numbers usually do it. Higher levels can need three, and the game does not tell you.',
    'For − and ÷ the biggest number goes first, whatever order you tap.',
    LADDER_TIP,
    'Work backwards from the target: for × try its factors, for + look at the last digit.',
  ],
  seenAt: 'ANZ and BHP. This is the fastest HireVue game: about nine levels a minute.',
  fidelityNote: NOTE,
  config: ladder(3, () => 25),
  generate: generatePick,
  View: PickView,
  score: (item, a) => verdict(pickIsRight(item, a), { topic: item.op }),
  prompt: (item) => `${item.op} ${item.target} from ${item.tiles.join(', ')} (${item.solution.map((i) => item.tiles[i]).join(` ${item.op} `)})`,
  answerText: (item, a) => (a?.length ? `${a.map((i) => item.tiles[i]).join(` ${item.op} `)} = ${+combine(item.op, a.map((i) => item.tiles[i])).toFixed(2)}` : 'no answer'),
  feedbackMs: 500,
  liveFeedbackInTest: true,
};

/* ---------- Shape Spin (Shapedance) ---------- */

const SHAPE_INK = ['#e03131', '#1c7ed6', '#f2b705'];
function CardSvg({ card }: { card: Card }) {
  return (
    <svg viewBox="-60 -60 120 120" className="spin-svg" aria-hidden>
      <g transform={`rotate(${card.angle})`}>
        <g className={card.spin ? 'spin-slow' + (card.spin < 0 ? ' back' : '') : undefined}>
          <rect x={-40} y={-40} width={80} height={80} rx={6} fill="#fff" stroke="#a9adb8" strokeWidth={1.5} />
          {card.marks.map((m) => {
            const x = ((m.c % 3) - 1) * 25;
            const y = (Math.floor(m.c / 3) - 1) * 25;
            const f = SHAPE_INK[m.shape];
            if (m.shape === 0) return <circle key={m.c} cx={x} cy={y} r={9.5} fill={f} />;
            if (m.shape === 1) return <rect key={m.c} x={x - 8.5} y={y - 8.5} width={17} height={17} fill={f} />;
            return <path key={m.c} d={`M${x} ${y - 10}L${x + 10} ${y + 8}H${x - 10}Z`} fill={f} />;
          })}
        </g>
      </g>
    </svg>
  );
}

function SpinView({ item, submit, report, active, reveal }: ViewProps<SpinItem, number[]>) {
  const [chosen, setChosen] = useState<number[]>([]);
  const tap = (i: number) => {
    if (!active) return;
    const next = chosen.includes(i) ? chosen.filter((x) => x !== i) : [...chosen, i];
    setChosen(next);
    report(next);
  };
  const check = () => active && chosen.length > 1 && submit(chosen);
  const keys: Record<string, () => void> = { Enter: check };
  item.cards.forEach((_, i) => (keys[String(i + 1)] = () => tap(i)));
  useKeys(active, keys);
  return (
    <div className="center-col">
      <p className="game-prompt">Select all the cards with the same pattern</p>
      <div className={'spin-cards n' + item.cards.length}>
        {item.cards.map((c, i) => {
          let cls = 'spin-card';
          if (reveal) cls += item.matches.includes(i) ? ' good' : chosen.includes(i) ? ' bad' : '';
          else if (chosen.includes(i)) cls += ' chosen';
          return (
            <button key={i} className={cls} onClick={() => tap(i)} disabled={!active} aria-pressed={chosen.includes(i)} aria-label={`Card ${i + 1}`}>
              <CardSvg card={c} />
            </button>
          );
        })}
      </div>
      <button className="btn btn-primary btn-big" onClick={check} disabled={!active || chosen.length < 2}>
        Compare <kbd>Enter</kbd>
      </button>
    </div>
  );
}
const sameSet = (a: number[] | undefined, b: number[]) => !!a && a.length === b.length && b.every((x) => a.includes(x));

export const shapeSpin: GameModule<SpinItem, number[]> = {
  id: 'shape-spin',
  name: 'Shape Spin',
  section: 'spatial',
  family: 'platform',
  blurb: 'Find every card with the same pattern, even when it is turned or spinning. Copies Shapedance.',
  howTo: [
    'Four to six cards. Select every card with the same pattern, then press Compare. Usually two match, sometimes three.',
    'Cards can be turned, and later some keep spinning. A mirror image is not a match.',
    'Pick one shape as an anchor, such as a lone triangle, and read the others clockwise from it on each card.',
    'Check all the cards before you press Compare: missing the third match counts as wrong.',
    LADDER_TIP,
  ],
  seenAt: 'CommBank, ANZ and BHP.',
  fidelityNote: NOTE,
  config: ladder(3.3, (l) => (l < 30 ? 15 : 20)),
  generate: generateSpin,
  View: SpinView,
  score: (item, a) => verdict(sameSet(a, item.matches), { topic: item.cards.some((c) => c.spin) ? 'spinning' : item.cards.some((c) => c.angle) ? 'turned' : 'upright' }),
  prompt: (item) => `${item.cards.length} cards, match: ${item.matches.map((i) => i + 1).join(' & ')}`,
  answerText: (_i, a) => (a?.length ? a.map((i) => i + 1).sort().join(' & ') : 'no answer'),
  Review: ({ item, answer }) => (
    <div className="row wrap gap-s">
      {item.cards.map((c, i) => (
        <span key={i} className={'spin-card mini' + (item.matches.includes(i) ? ' good' : answer?.includes(i) ? ' bad' : '')}>
          <CardSvg card={{ ...c, spin: 0 }} />
        </span>
      ))}
    </div>
  ),
  feedbackMs: 700,
  liveFeedbackInTest: true,
};

/* ---------- Digit Recall (Digitspan) ---------- */

function RecallView({ item, submit, report, active, reveal, hold }: ViewProps<RecallItem, string>) {
  const step = useShow(item.seq.length, 1000, hold, item.firstReverse ? 2200 : 600);
  const showing = step < item.seq.length;
  const [typed, setTyped] = useState('');
  const set = (t: string) => {
    if (!active || showing) return;
    setTyped(t);
    report(t);
    if (t.length >= item.seq.length) submit(t);
  };
  const keys: Record<string, () => void> = { Backspace: () => set(typed.slice(0, -1)) };
  item.keys.forEach((p) => (keys[p.toLowerCase()] = () => set(typed + p)));
  useKeys(active && !showing, keys);
  return (
    <div className="center-col">
      <p className="game-prompt">{item.reverse ? 'Backward sequence' : 'Remember the sequence'}</p>
      {item.firstReverse && step < 0 ? (
        <p className="recall-warn">From now on, enter every sequence in reverse, last one first.</p>
      ) : (
        <div className="recall-row" aria-live="off">
          {item.seq.map((c, i) => (
            <span key={i} className={'recall-slot' + (showing && i === step ? ' on' : '') + (reveal ? (reveal.correct ? ' good' : ' bad') : '')}>
              {showing ? (i === step ? c : i < step ? '•' : '') : (typed[i] ?? '')}
            </span>
          ))}
        </div>
      )}
      <p className="recall-answer">{reveal && !reveal.correct ? `Answer: ${recallTarget(item).split('').join(' ')}` : '\u00a0'}</p>
      <div className={'keypad' + (showing ? ' dim' : '') + (item.keys.length > 9 ? ' wide' : '')}>
        {item.keys.map((p) => (
          <button key={p} className="btn" onClick={() => set(typed + p)} disabled={!active || showing}>
            {p}
          </button>
        ))}
        <button className="btn keypad-del" onClick={() => set(typed.slice(0, -1))} disabled={!active || showing || !typed}>
          Delete
        </button>
      </div>
    </div>
  );
}

export const digitRecall: GameModule<RecallItem, string> = {
  id: 'digit-recall',
  demoAnswer: (item) => `Enter ${recallTarget(item).split('').join(', ')}`,
  demoMs: 3600,
  name: 'Digit Recall',
  section: 'memory',
  family: 'platform',
  blurb: 'Digits or letters appear one at a time. Enter them back, and in reverse from level 31. Copies Digitspan.',
  howTo: [
    'Each character shows for a second, then turns into a dot. When the keypad lights up, enter the sequence.',
    'It checks as soon as you enter the last character, so fix slips with Delete before then.',
    'Rounds switch between digits and letters. From level 31 you enter every sequence backwards.',
    'For backwards rounds, hold it forwards first, then read your groups from the end.',
    'The clocks stop while the sequence is showing. ' + LADDER_TIP,
  ],
  seenAt: 'CommBank candidates describe a number-memorising game that fits this one.',
  fidelityNote: NOTE,
  config: ladder(3, () => 12),
  generate: (level, seed) => generateRecall(level, seed),
  follow: generateRecall,
  View: RecallView,
  score: (item, a) => verdict(a === recallTarget(item), { topic: `${item.reverse ? 'backwards' : 'forwards'}, ${item.letters ? 'letters' : 'digits'}`, length: item.seq.length }),
  prompt: (item) => `${item.seq.join(' ')}${item.reverse ? ' (backwards)' : ''}`,
  answerText: (_i, a) => a || 'no answer',
  feedbackMs: 800,
  liveFeedbackInTest: true,
};

/* ---------- Ring Back (Flashback) ---------- */

function HexRing({ ring, size = 200 }: { ring: Ring; size?: number }) {
  const at = (i: number, r: number) => `${(Math.sin((i * Math.PI) / 3 - Math.PI / 6) * r).toFixed(1)} ${(-Math.cos((i * Math.PI) / 3 - Math.PI / 6) * r).toFixed(1)}`;
  const seg = (i: number, r1: number, r2: number) => `M${at(i, r2)}L${at(i + 1, r2)}L${at(i + 1, r1)}L${at(i, r1)}Z`;
  return (
    <svg viewBox="-100 -100 200 200" width={size} height={size} aria-hidden>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path key={i} d={seg(i, 72, 94)} fill={ring.y === i ? '#f2b705' : '#e2e4ea'} stroke="#fff" strokeWidth={3} />
      ))}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path key={i} d={seg(i, 46, 66)} fill={ring.b === i ? '#1c7ed6' : '#eff0f4'} stroke="#fff" strokeWidth={3} />
      ))}
    </svg>
  );
}

function RingView({ item, submit, active, reveal, hold }: ViewProps<RingItem, boolean>) {
  const step = useShow(item.intro.length, 1700, hold, item.intro.length ? 900 : 0);
  const showing = step < item.intro.length;
  const [said, setSaid] = useState<boolean | null>(null);
  const say = (v: boolean) => {
    if (!active || showing) return;
    setSaid(v);
    submit(v);
  };
  useKeys(active && !showing, { y: () => say(true), n: () => say(false), ArrowLeft: () => say(true), ArrowRight: () => say(false) });
  const cls = (v: boolean) => 'btn btn-big' + (reveal && said === v ? (reveal.correct ? ' btn-good' : ' btn-bad') : '');
  return (
    <div className="center-col">
      <div className="ring-n">{item.n}</div>
      <p className="game-prompt">{showing ? (step < 0 ? `Now compare with ${item.n === 1 ? 'the ring before' : `${item.n} rings back`}` : 'Remember this ring') : item.n === 1 ? 'Same as the ring before?' : `Same as ${item.n} rings back?`}</p>
      <div className="ring-box">
        {!(showing && step < 0) && (
          <div key={step} className="pop-in">
            <HexRing ring={showing ? item.intro[step] : item.ring} />
          </div>
        )}
      </div>
      <div className="row gap">
        <button className={cls(true)} onClick={() => say(true)} disabled={!active || showing}>
          Yes <kbd>Y</kbd>
        </button>
        <button className={cls(false)} onClick={() => say(false)} disabled={!active || showing}>
          No <kbd>N</kbd>
        </button>
      </div>
    </div>
  );
}
const ringText = (r: Ring) => `yellow ${r.y + 1}${r.b != null ? `, blue ${r.b + 1}` : ''}`;

export const ringBack: GameModule<RingItem, boolean> = {
  id: 'ring-back',
  demoAnswer: (item) => (item.match ? 'Yes, it is the same as the ring before' : 'No, it changed'),
  demoMs: 4600,
  name: 'Ring Back',
  section: 'memory',
  family: 'platform',
  blurb: 'A stream of hexagon rings: does this one match the ring one or more steps back? Copies Flashback.',
  howTo: [
    'The number on top says how many rings back to compare with. Answer Yes if this ring is the same, No if not.',
    'A yellow segment sits on the outside. From level 11 a blue one can appear inside, and both have to match.',
    'You have 4 seconds a ring. It starts at 1 back and moves to 2 back at level 21, after showing you the rings to remember.',
    'Name positions like a clock, such as “yellow 2, blue 6”, and repeat the last few in your head.',
    LADDER_TIP,
  ],
  seenAt: 'Listed for Shell, and for employers that do not name their HireVue games.',
  fidelityNote: NOTE + ' The switch to 2 back at level 21 comes from recordings. 3 back at level 41 and 4 back at 61 are one prep site’s guess.',
  config: ladder(3, () => 4),
  generate: (level, seed) => generateRing(level, seed),
  follow: generateRing,
  View: RingView,
  score: (item, a) => verdict(a === item.match, { topic: `${item.n} back` }),
  prompt: (item) => `${item.n} back: ${ringText(item.back[0])} → ${ringText(item.ring)} (${item.match ? 'yes' : 'no'})`,
  answerText: (_i, a) => (a == null ? 'no answer' : a ? 'yes' : 'no'),
  feedbackMs: 350,
  liveFeedbackInTest: true,
};

/* ---------- Odd One Out (Singularity) ---------- */

function GlyphSvg({ g, turning }: { g: Glyph; turning?: boolean }) {
  const p = { fill: g.color };
  const body: Record<(typeof GLYPHS)[number], ReactNode> = {
    circle: <circle r={13} {...p} />,
    square: <rect x={-12} y={-12} width={24} height={24} {...p} />,
    triangle: <path d="M0-15 10 12H-10Z" {...p} />,
    arrow: <path d="M0-16 14 0H6V14H-6V0H-14Z" {...p} />,
    corner: <path d="M-13-13H0V1H13V13H-13Z" {...p} />,
    flag: <path d="M-10-15H11L5-6 11 3H-5V15H-10Z" {...p} />,
  };
  return (
    <svg viewBox="-20 -20 40 40" aria-hidden>
      <g transform={`rotate(${g.rot})`}>
        <g className={turning ? 'spin-slow' : undefined}>{body[GLYPHS[g.shape]]}</g>
      </g>
    </svg>
  );
}

function OddView({ item, submit, active, reveal }: ViewProps<OddItem, number>) {
  const [chosen, setChosen] = useState<number | null>(null);
  return (
    <div className="center-col">
      <p className="game-prompt">Find the shape that is different</p>
      <div className="odd-grid" style={{ gridTemplateColumns: `repeat(${item.cols}, 1fr)`, maxWidth: item.cols * 88 }}>
        {item.glyphs.map((g, i) => (
          <button
            key={i}
            className={'odd-cell' + (reveal ? (i === item.odd ? ' good' : i === chosen ? ' bad' : '') : '')}
            disabled={!active}
            aria-label={`Shape ${i + 1}`}
            onClick={() => {
              setChosen(i);
              submit(i);
            }}
          >
            <GlyphSvg g={g} turning={item.turning && !reveal} />
          </button>
        ))}
      </div>
    </div>
  );
}

export const oddOneOut: GameModule<OddItem, number> = {
  id: 'odd-one-out',
  name: 'Odd One Out',
  section: 'attention',
  family: 'platform',
  blurb: 'A grid of matching shapes with one that differs. Find it. Copies Singularity.',
  howTo: [
    'All the shapes are the same except one. Tap it.',
    'It can differ in colour, shape or direction. Early levels change all three, later ones only one.',
    'The grid grows from 6 shapes to 30, and differences get smaller.',
    'Look at the whole grid first. If nothing stands out, scan row by row for direction.',
    LADDER_TIP,
  ],
  seenAt: 'ANZ.',
  fidelityNote: NOTE + ' No recording of this game is public, so the 15-second level clock is our estimate.',
  config: ladder(3, () => 15),
  generate: generateOdd,
  View: OddView,
  score: (item, a) => verdict(a === item.odd, { topic: item.by.length > 1 ? `${item.by.length} differences` : item.by[0] }),
  prompt: (item) => `${item.glyphs.length} shapes, different ${item.by.join(' + ')} at row ${Math.floor(item.odd / item.cols) + 1}, column ${(item.odd % item.cols) + 1}`,
  answerText: (item, a) => (a != null ? `row ${Math.floor(a / item.cols) + 1}, column ${(a % item.cols) + 1}` : 'no answer'),
  feedbackMs: 500,
  liveFeedbackInTest: true,
};

/* ---------- Path Slide (Pathfinder) ---------- */

const C = 80;
const EDGE: [number, number, number][] = [
  [1, 0, -C / 2],
  [2, C / 2, 0],
  [4, 0, C / 2],
  [8, -C / 2, 0],
];
function pipe(t: number): string {
  const e = EDGE.filter(([b]) => t & b);
  if (e.length === 1) return `M0 0L${e[0][1]} ${e[0][2]}`;
  return e.length === 2 ? `M${e[0][1]} ${e[0][2]}Q0 0 ${e[1][1]} ${e[1][2]}` : '';
}

export interface PathAnswer {
  board: number[];
  moves: number;
  solved: boolean;
}
function PathView({ item, submit, report, active }: ViewProps<TilePathItem, PathAnswer>) {
  const [board, setBoard] = useState(item.board);
  const [moves, setMoves] = useState(0);
  const [held, setHeld] = useState<number | null>(null);
  const { size } = item;
  const lit = trace(item, board);
  const move = (from: number, to: number) => {
    const next = slideTo(board, from, to);
    const a = { board: next, moves: moves + 1, solved: trace(item, next).done };
    setBoard(next);
    setMoves(moves + 1);
    setHeld(null);
    report(a);
    if (a.solved) submit(a);
  };
  const tap = (i: number) => {
    if (!active) return;
    if (board[i] === -1) {
      if (held != null && gapsNextTo(item, board, held).includes(i)) move(held, i);
      return;
    }
    const gaps = gapsNextTo(item, board, i);
    if (gaps.length === 1) move(i, gaps[0]);
    else setHeld(gaps.length ? i : null);
  };
  const W = size * C;
  return (
    <div className="center-col">
      <p className="game-prompt">{held != null ? 'Now tap the space to move it to' : 'Slide the blocks to join the two dots'}</p>
      <svg viewBox={`-4 -4 ${W + 8} ${W + 8}`} className="slide-svg" role="img" aria-label="Sliding path board">
        <rect x={0} y={0} width={W} height={W} rx={8} fill="#cfd3dc" />
        {board.map((t, i) => {
          const end = item.ends.includes(i);
          const can = gapsNextTo(item, board, i).length > 0;
          const on = lit.cells.length > 1 && lit.cells.includes(i);
          return (
            <g key={i} transform={`translate(${(i % size) * C + C / 2} ${Math.floor(i / size) * C + C / 2})`} onClick={() => tap(i)} style={{ cursor: can || (t === -1 && held != null) ? 'pointer' : 'default' }}>
              <rect
                x={-C / 2 + 2}
                y={-C / 2 + 2}
                width={C - 4}
                height={C - 4}
                rx={6}
                fill={t === -1 ? (held != null && gapsNextTo(item, board, held).includes(i) ? '#dbe4ff' : '#cfd3dc') : item.fixed[i] ? '#9aa0ad' : '#fff'}
                stroke={held === i ? 'var(--accent)' : 'none'}
                strokeWidth={4}
              />
              {t > 0 && <path d={pipe(t)} fill="none" stroke={on ? '#2b8a3e' : end ? '#343a46' : '#5c6270'} strokeWidth={14} />}
              {end && <circle r={16} fill={on ? '#2b8a3e' : '#343a46'} />}
            </g>
          );
        })}
      </svg>
      <span className="muted small">{moves} moves</span>
    </div>
  );
}

export const pathSlide: GameModule<TilePathItem, PathAnswer> = {
  id: 'path-slide',
  demoAnswer: () => 'Tap a white block beside a space to slide it',
  demoMs: 1800,
  name: 'Path Slide',
  section: 'spatial',
  family: 'platform',
  blurb: 'Slide blocks into the empty spaces until one path joins the two dots. Copies Pathfinder.',
  howTo: [
    'Tap a block next to an empty space to slide it in. If it has two spaces to go to, tap the block, then the space.',
    'The two dot blocks and any grey blocks never move. The level ends as soon as the path joins both dots.',
    'Boards start at 3 by 3 and grow to 4 by 4.',
    'Start at a dot: see which way its path points, decide which block must sit there, then work along.',
    '40 seconds a level, 60 from level 11. ' + LADDER_TIP,
  ],
  seenAt: 'Employers that use HireVue games. No Australian employer has been named for this one.',
  fidelityNote: NOTE + ' The level clocks for this game are one prep site’s choice, not taken from the real test.',
  config: ladder(5, (l) => (l <= 10 ? 40 : 60)),
  generate: generateTilePath,
  View: PathView,
  score: (_item, a) => verdict(!!a?.solved, { moves: a?.moves ?? 0 }),
  prompt: (item) => `${item.size}×${item.size} board, scrambled ${item.scramble} moves`,
  answerText: (_i, a) => (a?.solved ? `solved in ${a.moves} moves` : 'not solved'),
  feedbackMs: 600,
  liveFeedbackInTest: true,
};

/* ---------- Light Sum (Disconumbers) ---------- */

export interface LightAnswer {
  order: number[];
  pick: number | null;
}
function LightView({ item, submit, report, active, reveal, hold }: ViewProps<LightItem, LightAnswer>) {
  const step = useShow(item.lit.length * 2, item.onMs / 2, hold, 700);
  const showing = step < item.lit.length * 2;
  const on = showing && step >= 0 && step % 2 === 0 ? item.lit[step / 2] : -1;
  const [order, setOrder] = useState<number[]>([]);
  const [pick, setPick] = useState<number | null>(null);
  const ordered = order.length === item.lit.length;
  const tap = (i: number) => {
    if (!active || showing || ordered || order.includes(i)) return;
    const next = [...order, i];
    setOrder(next);
    report({ order: next, pick: null });
    // One wrong circle ends the level.
    if (item.lit[next.length - 1] !== i) submit({ order: next, pick: null });
  };
  const choose = (k: number) => {
    if (!active || !ordered) return;
    setPick(k);
    submit({ order, pick: k });
  };
  useKeys(active && ordered, Object.fromEntries(item.options.map((_, i) => [String(i + 1), () => choose(i)])));
  return (
    <div className="center-col">
      <p className="game-prompt">{showing ? 'Watch the circles' : ordered ? 'What do they add up to?' : 'Tap them in the same order'}</p>
      <div className="lights">
        {item.values.map((v, i) => {
          const at = order.indexOf(i);
          return (
            <button key={i} className={'light' + (i === on || at >= 0 ? ' on' : '') + (reveal && !reveal.correct && at >= 0 && item.lit[at] !== i ? ' wrong' : '')} onClick={() => tap(i)} disabled={!active || showing || ordered}>
              {v}
            </button>
          );
        })}
      </div>
      <div className="light-opts">
        {ordered &&
          item.options.map((o, i) => (
            <button key={i} className={'btn btn-big' + (reveal ? (i === item.answer ? ' btn-good' : i === pick ? ' btn-bad' : '') : '')} onClick={() => choose(i)} disabled={!active}>
              {o}
              <kbd>{i + 1}</kbd>
            </button>
          ))}
      </div>
    </div>
  );
}
const lightOrderOk = (item: LightItem, a?: LightAnswer) => !!a && a.order.length === item.lit.length && a.order.every((x, i) => x === item.lit[i]);

export const lightSum: GameModule<LightItem, LightAnswer> = {
  id: 'light-sum',
  demoAnswer: (item) => `Tap ${item.lit.map((i) => item.values[i]).join(', then ')}, then choose ${item.options[item.answer]}`,
  demoMs: 3200,
  name: 'Light Sum',
  section: 'memory',
  family: 'platform',
  blurb: 'Circles flash in turn. Tap them back in order, then pick their total. Copies Disconumbers.',
  howTo: [
    'Watch the numbered circles flash. Tap them in the same order, then pick the total from four answers.',
    'A wrong circle ends the level straight away.',
    'Remember the route, not the numbers: you can add them up as you tap.',
    'The clocks stop while the circles flash. ' + LADDER_TIP,
  ],
  seenAt: 'NATO is the main employer named for it, so it is less likely here.',
  fidelityNote: NOTE + ' Sources disagree on whether you tap the order back or only pick the total. This does both, the harder version.',
  config: ladder(3, () => 15),
  generate: generateLights,
  View: LightView,
  score: (item, a) => {
    const order = lightOrderOk(item, a);
    return verdict(order && a!.pick === item.answer, { topic: !order ? 'order missed' : a!.pick === item.answer ? 'all right' : 'sum missed' });
  },
  prompt: (item) => `${item.lit.map((i) => item.values[i]).join(' + ')} = ${item.options[item.answer]}`,
  answerText: (item, a) => (!a ? 'no answer' : lightOrderOk(item, a) ? (a.pick != null ? String(item.options[a.pick]) : 'order right, no total') : 'wrong order'),
  feedbackMs: 700,
  liveFeedbackInTest: true,
};

/* ---------- Picture Slide (Puzzle) ---------- */

export interface PictureAnswer {
  board: number[];
  moves: number;
}
function PictureView({ item, submit, report, active, hold }: ViewProps<PictureItem, PictureAnswer>) {
  const study = useShow(1, item.studyMs, hold, 0) < 1;
  const [board, setBoard] = useState(item.board);
  const [moves, setMoves] = useState(0);
  const { size } = item;
  const gap = board.indexOf(-1);
  const near = (i: number) => Math.abs((i % size) - (gap % size)) + Math.abs(Math.floor(i / size) - Math.floor(gap / size)) === 1;
  const tap = (i: number) => {
    if (!active || study || !near(i)) return;
    const next = slideTo(board, i, gap);
    setBoard(next);
    setMoves(moves + 1);
    report({ board: next, moves: moves + 1 });
    if (pictureSolved(next)) submit({ board: next, moves: moves + 1 });
  };
  const by = (d: number, ok: boolean) => () => ok && tap(gap + d);
  useKeys(active && !study, {
    ArrowUp: by(size, gap + size < size * size),
    ArrowDown: by(-size, gap - size >= 0),
    ArrowLeft: by(1, gap % size < size - 1),
    ArrowRight: by(-1, gap % size > 0),
  });
  return (
    <div className="center-col">
      <p className="game-prompt">{study ? 'Remember this picture' : 'Slide the pieces back into place'}</p>
      <div className="picture" style={{ gridTemplateColumns: `repeat(${size}, 1fr)` }}>
        {study ? (
          <div className="picture-all">
            <PictureArt seed={item.art} x={0} y={0} w={300} h={300} />
          </div>
        ) : (
          board.map((p, i) =>
            p === -1 ? (
              <span key="gap" className="picture-gap" />
            ) : (
              <button key={p} className="picture-piece" onClick={() => tap(i)} disabled={!active} aria-label={`Piece at row ${Math.floor(i / size) + 1}, column ${(i % size) + 1}`}>
                <PictureArt seed={item.art} x={(p % size) * (300 / size)} y={Math.floor(p / size) * (300 / size)} w={300 / size} h={300 / size} />
              </button>
            ),
          )
        )}
      </div>
      <button className="btn btn-ghost" onClick={() => submit({ board, moves })} disabled={!active || study}>
        Skip this picture
      </button>
    </div>
  );
}

export const pictureSlide: GameModule<PictureItem, PictureAnswer> = {
  id: 'picture-slide',
  demoAnswer: () => 'Slide the pieces until the picture is whole again',
  demoMs: 6200,
  name: 'Picture Slide',
  section: 'spatial',
  family: 'platform',
  blurb: 'Study a picture for 5 seconds, then slide its scrambled pieces back into place. Copies Puzzle Picture.',
  howTo: [
    'The picture shows once and does not come back. The bottom-right piece is the one left out.',
    'Tap a piece next to the space to slide it in, or use the arrow keys.',
    'While you study, note what is in each corner and where the horizon sits.',
    'Fix the top row first, then the left column, then turn the last few pieces around the space.',
    'Boards start at 3 by 3 and lightly scrambled. Skipping counts as a miss.',
  ],
  seenAt: 'Shell. CommBank’s third game is described only as image-based, so it could be this one, though Portrait is likelier.',
  fidelityNote: NOTE + ' Study time and board sizes are our estimate, and one source gives this game 3 minutes rather than 7.',
  config: ladder(7, () => 120),
  generate: generatePicture,
  View: PictureView,
  score: (_i, a) => verdict(!!a && pictureSolved(a.board), { moves: a?.moves ?? 0 }),
  prompt: (item) => `${item.size}×${item.size} picture, scrambled ${item.scramble} moves`,
  answerText: (_i, a) => (a && pictureSolved(a.board) ? `solved in ${a.moves} moves` : 'not solved'),
  feedbackMs: 700,
  liveFeedbackInTest: true,
};

/* ---------- Face Name (E-Motions) ---------- */

const EMOTION_WORD: Record<Emotion, string> = {
  happiness: 'Happiness', sadness: 'Sadness', anger: 'Anger', fear: 'Fear', surprise: 'Surprise', disgust: 'Disgust', contempt: 'Contempt', neutral: 'Neutral',
};
function FaceNameView({ item, submit, active, reveal }: ViewProps<FaceItem, Emotion>) {
  const [t, setT] = useState(0);
  const [chosen, setChosen] = useState<Emotion | null>(null);
  useEffect(() => {
    // Neutral for half a second, then the expression builds.
    const start = performance.now();
    const id = window.setInterval(() => {
      const k = clamp((performance.now() - start - 500) / 500, 0, 1);
      setT(k);
      if (k === 1) window.clearInterval(id);
    }, 40);
    return () => window.clearInterval(id);
  }, []);
  const choose = (e: Emotion) => {
    if (!active) return;
    setChosen(e);
    submit(e);
  };
  useKeys(active, Object.fromEntries(ALL8.map((e, i) => [String(i + 1), () => choose(e)])));
  return (
    <div className="center-col">
      <div className="face-frame">
        {item.photo ? <img src={item.photo.url} alt="A face" /> : <FaceSvg emotion={t ? item.emotion : 'neutral'} intensity={t ? item.intensity * t : 1} look={item.look} size={210} />}
      </div>
      <div className="emotion-opts">
        {ALL8.map((e, i) => (
          <button key={e} className={'btn' + (reveal ? (e === item.emotion ? ' btn-good' : e === chosen ? ' btn-bad' : '') : '')} onClick={() => choose(e)} disabled={!active}>
            {EMOTION_WORD[e]} <kbd>{i + 1}</kbd>
          </button>
        ))}
      </div>
    </div>
  );
}

export const faceName: GameModule<FaceItem, Emotion> = {
  id: 'face-name',
  name: 'Face Name',
  section: 'perceiving',
  family: 'platform',
  blurb: 'A neutral face changes expression. Name the emotion from eight. Copies E-Motions.',
  howTo: [
    'The face starts neutral, then shows an expression. Pick the emotion that fits best.',
    'Fear and surprise both widen the eyes. Fear pulls the brows together and stretches the mouth sideways.',
    'Disgust wrinkles the nose and lifts the top lip. Contempt lifts one corner of the mouth.',
    '40 faces, 6 seconds each. Keys 1 to 8.',
  ],
  seenAt: 'Employers that use HireVue games.',
  fidelityNote: 'The 40 faces, 4 minutes and eight labels come from prep sites. Faces here are drawn, which is easier than real ones. You can import your own labelled photos from the Face Match page.',
  config: { rounds: 40, perRoundSeconds: 6, maxLevel: 6 },
  generate: generateFace,
  View: FaceNameView,
  score: (item, a) => verdict(a === item.emotion, { topic: EMOTION_WORD[item.emotion] }),
  testLevel: (round) => Math.min(6, 1 + Math.floor(round / 7)),
  prompt: (item) => EMOTION_WORD[item.emotion],
  answerText: (_i, a) => (a ? EMOTION_WORD[a] : 'no answer'),
  feedbackMs: 500,
};

/* ---------- Red Dot (Pulse) ---------- */

export interface DotItem {
  /** Hues shown in turn; 0 is red. */
  dots: { kind: number; showMs: number; gapMs: number }[];
}
export interface DotAnswer {
  hits: number;
  misses: number;
  falseTaps: number;
  avgMs: number;
}
const DOT = [
  { color: '#e03131', square: false }, { color: '#1c7ed6', square: false }, { color: '#2b8a3e', square: false },
  { color: '#f08c00', square: false }, { color: '#e03131', square: true }, { color: '#c2255c', square: false },
];
export function generateDots(_level: number, seed: number): DotItem {
  const rng = makeRng(seed);
  const dots: DotItem['dots'] = [];
  let total = 0;
  while (total < 118_000) {
    const k = total / 118_000;
    // Red about one time in four, and the pace picks up all the way through.
    const d = { kind: rng.chance(0.26) ? 0 : rng.int(1, 5), showMs: Math.round(950 - 480 * k), gapMs: Math.round(650 - 370 * k) };
    dots.push(d);
    total += d.showMs + d.gapMs;
  }
  return { dots };
}
function DotView({ item, submit, report, active, practice }: ViewProps<DotItem, DotAnswer>) {
  const [i, setI] = useState(-1);
  const [visible, setVisible] = useState(false);
  const [flash, setFlash] = useState('');
  const s = useRef({ hits: 0, misses: 0, falseTaps: 0, ms: 0, tapped: false, at: 0 }).current;
  const last = practice ? 10 : item.dots.length;
  const result = (): DotAnswer => ({ hits: s.hits, misses: s.misses, falseTaps: s.falseTaps, avgMs: s.hits ? Math.round(s.ms / s.hits) : 0 });
  useEffect(() => {
    if (!active) return;
    if (i < 0) {
      const t = window.setTimeout(() => setI(0), 900);
      return () => window.clearTimeout(t);
    }
    if (i >= last) {
      submit(result());
      return;
    }
    s.tapped = false;
    s.at = performance.now();
    setVisible(true);
    setFlash('');
    const d = item.dots[i];
    const t1 = window.setTimeout(() => setVisible(false), d.showMs);
    const t2 = window.setTimeout(() => {
      if (d.kind === 0 && !s.tapped) s.misses++;
      report(result());
      setI(i + 1);
    }, d.showMs + d.gapMs);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);
  const tap = () => {
    if (!active || i < 0 || i >= last || s.tapped) return;
    s.tapped = true;
    if (item.dots[i].kind === 0) {
      s.hits++;
      s.ms += performance.now() - s.at;
      setFlash('good');
    } else {
      s.falseTaps++;
      setFlash('bad');
    }
  };
  useKeys(active, { ' ': tap });
  const d = item.dots[Math.max(0, Math.min(i, item.dots.length - 1))];
  return (
    <div className="center-col">
      <p className="game-prompt">Tap only for a red dot</p>
      <button className={'dot-pad ' + flash} onPointerDown={tap} disabled={!active}>
        {i >= 0 && visible && <span style={{ background: DOT[d.kind].color, borderRadius: DOT[d.kind].square ? 10 : '50%' }} />}
      </button>
      <p className="muted small">Tap the panel or press Space</p>
    </div>
  );
}

export const redDot: GameModule<DotItem, DotAnswer> = {
  id: 'red-dot',
  demoAnswer: () => 'Tap when a red dot appears. Leave everything else alone',
  demoMs: 6000,
  demoActive: true,
  name: 'Red Dot',
  section: 'attention',
  family: 'platform',
  blurb: 'Items flash faster and faster. Tap for a red dot and hold back for everything else. Copies Pulse.',
  howTo: [
    'Tap or press Space only when a red dot appears.',
    'Everything else is a trap: other colours, and a red square.',
    'Missing a red dot and tapping a wrong item both cost you, so settle into a rhythm rather than racing.',
    '2 minutes without a break.',
  ],
  seenAt: 'Newer HireVue sets. No Australian employer has been named for it.',
  fidelityNote: 'The rule and the 2 minutes come from prep sites. The items, pace and scoring are our own.',
  config: { rounds: 1, maxLevel: 1 },
  generate: generateDots,
  View: DotView,
  score: (_i, a) => {
    const points = a ? Math.max(0, a.hits - a.misses - a.falseTaps) : 0;
    return { points, correct: !!a && a.hits > 0 && a.misses + a.falseTaps <= a.hits * 0.15, detail: a ? { ...a } : {} };
  },
  prompt: (item) => `${item.dots.filter((d) => d.kind === 0).length} red dots in ${item.dots.length} items`,
  answerText: (_i, a) => (a ? `${a.hits} caught, ${a.misses} missed, ${a.falseTaps} wrong taps, ${a.avgMs} ms` : 'not finished'),
  feedbackMs: 600,
};
