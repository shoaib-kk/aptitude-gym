import { useEffect, useRef, useState } from 'react';
import type { GameModule, ViewProps } from '../types';
import { mixSeed } from '../../lib/rng';
import { useAnimationClock, useKeys } from '../../lib/hooks';
import {
  BALLOON_MAX, BALLOON_ROUNDS, DIAL_MS, FIGURE_PROPS, PIN_PHASES, PIN_START,
  balloonResult, figureHits, generateBalloons, generateBox, generateDials, generateFigure, generateFlip, generateShift, generateTower, makePin, pinTarget, towersMatch,
  type BalloonItem, type BoxItem, type Dial, type FigureItem, type FlipItem, type ShiftItem, type TowerItem,
} from './gen';

const steps = (max: number) => (round: number, rounds: number) => Math.min(max, 1 + Math.floor((round * max) / rounds));
const SEEN = 'Optiver’s Zap-N games.';

/* ---------- Rule Flip (The Switch) ---------- */

const Arrows = ({ xs }: { xs: number[] }) => (
  <span className="flip-arrows">
    {xs.map((r, i) => (
      <svg key={i} viewBox="-16 -16 32 32" aria-hidden>
        <path d="M0-13 11 0H5V12H-5V0H-11Z" fill="currentColor" transform={`rotate(${r * 90})`} />
      </svg>
    ))}
  </span>
);
function FlipView({ item, submit, active, reveal }: ViewProps<FlipItem, boolean>) {
  const [said, setSaid] = useState<boolean | null>(null);
  const say = (v: boolean) => {
    if (!active) return;
    setSaid(v);
    submit(v);
  };
  useKeys(active, { ArrowLeft: () => say(true), ArrowRight: () => say(false), y: () => say(true), n: () => say(false) });
  const cls = (v: boolean) => 'btn btn-big' + (reveal && said === v ? (reveal.correct ? ' btn-good' : ' btn-bad') : '');
  return (
    <div className="center-col">
      <div className={'flip-block' + (item.lit === 'sum' ? ' lit' : '')}>
        <span className="small">Is the result odd?</span>
        <strong>
          {item.a} {item.op} {item.b}
        </strong>
      </div>
      <div className={'flip-block' + (item.lit === 'arrows' ? ' lit' : '')}>
        <span className="small">Are both rows the same?</span>
        <Arrows xs={item.rows[0]} />
        <Arrows xs={item.rows[1]} />
      </div>
      <div className="row gap">
        <button className={cls(true)} onClick={() => say(true)} disabled={!active}>
          Yes <kbd>←</kbd>
        </button>
        <button className={cls(false)} onClick={() => say(false)} disabled={!active}>
          No <kbd>→</kbd>
        </button>
      </div>
    </div>
  );
}
export const ruleFlip: GameModule<FlipItem, boolean> = {
  id: 'rule-flip',
  name: 'Rule Flip',
  section: 'reaction',
  family: 'trading',
  blurb: 'Two blocks, one lit: is the sum odd, or are the arrow rows the same? Copies The Switch.',
  howTo: [
    'Only answer the block that is lit up, and ignore the other.',
    'Top block: is the result odd? Bottom block: are the two rows of arrows identical?',
    'You never need the total: odd ± even is odd, and anything else is even.',
    '35 rounds, speeding up. Keys ← or Y for yes, → or N for no.',
  ],
  seenAt: SEEN,
  fidelityNote: 'The two tasks and 35 rounds come from a prep guide. The time per round (4 seconds down to 1.5) is our estimate.',
  config: { rounds: 35, perRoundSeconds: Array.from({ length: 35 }, (_, i) => +(4 - (i * 2.5) / 34).toFixed(2)), maxLevel: 4 },
  generate: generateFlip,
  View: FlipView,
  score: (item, a) => ({ points: a === item.key ? 1 : 0, correct: a === item.key, detail: { topic: item.lit } }),
  testLevel: steps(4),
  prompt: (item) => (item.lit === 'sum' ? `${item.a} ${item.op} ${item.b} odd?` : `arrows ${item.rows.map((r) => r.map((x) => '↑→↓←'[x]).join('')).join(' / ')} same?`),
  answerText: (_i, a) => (a == null ? 'no answer' : a ? 'yes' : 'no'),
  feedbackMs: 250,
};

/* ---------- Pin Code (Pincode) ---------- */

export interface PinAnswer {
  /** Longest code entered right in each part. */
  best: number[];
}
function PinView({ item, submit, report, active, practice }: ViewProps<{ seed: number }, PinAnswer>) {
  const [phase, setPhase] = useState(0);
  const [turn, setTurn] = useState(0);
  const [length, setLength] = useState(PIN_START);
  const [show, setShow] = useState(-2); // -2 waiting to start, 0.. the digit on screen, code.length = typing
  const [typed, setTyped] = useState('');
  const [flash, setFlash] = useState<'' | 'good' | 'bad'>('');
  const s = useRef({ best: [0, 0, 0], right: 0, wrong: 0 }).current;
  const code = makePin(mixSeed(item.seed, phase * 1000 + turn), length);
  const typing = show >= code.length;
  useEffect(() => {
    if (show === -2 || typing) return;
    const t = window.setTimeout(() => setShow(show + 1), show < 0 ? 500 : 800);
    return () => window.clearTimeout(t);
  }, [show, typing]);
  const enter = (t: string) => {
    if (!active || !typing || flash) return;
    setTyped(t);
    if (t.length < code.length) return;
    const ok = t === pinTarget(code, phase);
    setFlash(ok ? 'good' : 'bad');
    if (ok) {
      s.best[phase] = Math.max(s.best[phase], length);
      s.right++;
    } else s.wrong++;
    report({ best: s.best.slice() });
    window.setTimeout(() => {
      setFlash('');
      setTyped('');
      if (s.wrong >= 2 || (practice && turn >= 1)) {
        // Two misses at one length end this part.
        s.right = s.wrong = 0;
        if (phase === 2) return submit({ best: s.best.slice() });
        setPhase(phase + 1);
        setTurn(0);
        setLength(PIN_START);
        setShow(-2);
        return;
      }
      if (s.right >= 2) {
        s.right = s.wrong = 0;
        setLength(length + 1);
      }
      setTurn(turn + 1);
      setShow(-1);
    }, 600);
  };
  const keys: Record<string, () => void> = { Backspace: () => typing && !flash && setTyped(typed.slice(0, -1)) };
  for (let d = 0; d <= 9; d++) keys[String(d)] = () => enter(typed + d);
  useKeys(active && typing, keys);
  if (show === -2)
    return (
      <div className="center-col">
        <h2>Part {phase + 1} of 3</h2>
        <p className="game-prompt">{PIN_PHASES[phase]}</p>
        <button className="btn btn-primary btn-big" onClick={() => setShow(-1)} disabled={!active}>
          Start
        </button>
      </div>
    );
  return (
    <div className="center-col">
      <p className="game-prompt">{typing ? PIN_PHASES[phase] : 'Watch the code'}</p>
      {typing ? (
        <div className={'recall-typed ' + flash}>{typed || '\u00a0'}</div>
      ) : (
        <div className="pin-digit" key={`${turn}-${show}`}>
          {show >= 0 ? code[show] : ''}
        </div>
      )}
      <div className={'keypad' + (typing ? '' : ' dim')}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} className="btn" onClick={() => enter(typed + d)} disabled={!typing}>
            {d}
          </button>
        ))}
        <button className="btn" onClick={() => setTyped(typed.slice(0, -1))} disabled={!typing || !typed} aria-label="Delete">
          ⌫
        </button>
        <button className="btn" onClick={() => enter(typed + '0')} disabled={!typing}>
          0
        </button>
      </div>
      <p className="muted small">
        Part {phase + 1} of 3 · {length} digits
      </p>
    </div>
  );
}
export const pinCode: GameModule<{ seed: number }, PinAnswer> = {
  id: 'pin-code',
  name: 'Pin Code',
  section: 'memory',
  family: 'trading',
  blurb: 'Codes flash one digit at a time: enter them as shown, then backwards, then sorted. Copies Pincode.',
  howTo: [
    'Part 1: enter the code as shown. Part 2: backwards. Part 3: from the lowest digit to the highest.',
    'Two right at one length makes the next code longer. Two wrong at one length ends that part.',
    'Group digits in twos and threes. For part 3, keep the list sorted in your head as each digit appears.',
    'No pen and paper in the real one. Your score is the longest code from each part, added up.',
  ],
  seenAt: SEEN,
  fidelityNote: 'Codes start at 3 digits here. The real starting length is not reported.',
  config: { rounds: 1, maxLevel: 1 },
  generate: (_l, seed) => ({ seed }),
  View: PinView,
  score: (_i, a) => {
    const points = a ? a.best.reduce((x, y) => x + y, 0) : 0;
    return { points, correct: points >= 15, detail: { best: a?.best } };
  },
  prompt: () => 'Three-part code recall',
  answerText: (_i, a) => (a ? `longest: ${a.best[0]} forwards, ${a.best[1]} backwards, ${a.best[2]} sorted` : 'not finished'),
};

/* ---------- Number Box ---------- */

export interface BoxAnswer {
  solved: boolean;
  gaveUp: boolean;
}
const GIVE_UP_AFTER = 45;
function BoxView({ item, submit, active, reveal }: ViewProps<BoxItem, BoxAnswer>) {
  type Tile = { id: number; v: number };
  const start: Tile[] = item.numbers.map((v, id) => ({ id, v }));
  const [history, setHistory] = useState<Tile[][]>([start]);
  const tiles = history[history.length - 1];
  const [first, setFirst] = useState<number | null>(null);
  const [op, setOp] = useState<string | null>(null);
  const [canQuit, setCanQuit] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setCanQuit(true), GIVE_UP_AFTER * 1000);
    return () => window.clearTimeout(t);
  }, []);
  const pick = (t: Tile) => {
    if (!active) return;
    if (first == null || op == null || first === t.id) {
      setFirst(first === t.id ? null : t.id);
      return;
    }
    const a = tiles.find((x) => x.id === first)!;
    const v = op === '+' ? a.v + t.v : op === '−' ? a.v - t.v : op === '×' ? a.v * t.v : t.v === 0 ? NaN : a.v / t.v;
    setOp(null);
    if (!Number.isFinite(v)) return;
    const next = [...tiles.filter((x) => x.id !== first && x.id !== t.id), { id: Math.max(...tiles.map((x) => x.id)) + 4, v }];
    setHistory([...history, next]);
    setFirst(next.length > 1 ? next[next.length - 1].id : null);
    if (next.length === 1 && Math.abs(v - item.target) < 1e-9) submit({ solved: true, gaveUp: false });
  };
  const show = (v: number) => (Number.isInteger(v) ? String(v) : String(+v.toFixed(2))).replace('-', '−');
  return (
    <div className="center-col">
      <p className="game-prompt">Use all four numbers to make the target</p>
      <div className={'pick-target' + (reveal ? (reveal.correct ? ' text-good' : ' text-bad') : '')}>{item.target}</div>
      <div className="row gap wrap" style={{ justifyContent: 'center', minHeight: 92 }}>
        {tiles.map((t) => (
          <button key={t.id} className={'bubble' + (first === t.id ? ' chosen' : '')} onClick={() => pick(t)} disabled={!active}>
            {show(t.v)}
          </button>
        ))}
      </div>
      <div className="row gap">
        {['+', '−', '×', '÷'].map((o) => (
          <button key={o} className={'btn btn-big' + (op === o ? ' btn-chosen' : '')} onClick={() => setOp(o)} disabled={!active || first == null}>
            {o}
          </button>
        ))}
      </div>
      <div className="row gap">
        <button
          className="btn"
          disabled={!active || history.length < 2}
          onClick={() => {
            setHistory(history.slice(0, -1));
            setFirst(null);
            setOp(null);
          }}
        >
          Undo
        </button>
        <button className="btn btn-ghost" disabled={!active || !canQuit} onClick={() => submit({ solved: false, gaveUp: true })}>
          {canQuit ? 'Give up' : `Give up (after ${GIVE_UP_AFTER} s)`}
        </button>
      </div>
      {reveal && !reveal.correct && <div className="mcq-explain">One way: {item.solution} = {item.target}</div>}
    </div>
  );
}
export const numberBox: GameModule<BoxItem, BoxAnswer> = {
  id: 'number-box',
  name: 'Number Box',
  section: 'trading',
  family: 'trading',
  blurb: 'Combine four numbers with + − × ÷ to hit the target. Copies NumberBox.',
  howTo: [
    'Tap a number, an operation, then another number. The result replaces both, and you keep going until one number is left.',
    'Use every number once. You can combine any pair in any order, so you never need brackets.',
    'Look for a product near the target first, then use what is left to fix the difference.',
    '10 rounds. You can give up on a round after 45 seconds.',
  ],
  seenAt: SEEN,
  fidelityNote: 'The real game also unlocks “give up” after a wait, but the length is not reported.',
  config: { rounds: 10, maxLevel: 10 },
  generate: generateBox,
  View: BoxView,
  score: (_i, a) => ({ points: a?.solved ? 1 : 0, correct: !!a?.solved }),
  testLevel: (round) => round + 1,
  prompt: (item) => `${item.numbers.join(', ')} → ${item.target}: ${item.solution}`,
  answerText: (_i, a) => (a?.solved ? 'solved' : 'gave up'),
  explainAfter: true,
  feedbackMs: 1600,
};

/* ---------- Sky Tower (Skyscraper) ---------- */

export interface TowerAnswer {
  moves: number;
  solved: boolean;
}
const BLOCK = ['#e03131', '#1c7ed6', '#2b8a3e', '#f08c00', '#7048e8'];
function Towers({ t, lifted, onTap, small }: { t: number[][]; lifted?: number | null; onTap?: (i: number) => void; small?: boolean }) {
  return (
    <div className={'towers' + (small ? ' small-towers' : '')}>
      {t.map((x, i) => {
        const inner = x.map((b, k) => <span key={b} className={lifted === i && k === x.length - 1 ? 'up' : ''} style={{ background: BLOCK[b] }} />);
        return onTap ? (
          <button key={i} onClick={() => onTap(i)} aria-label={`Tower ${i + 1}, ${x.length} blocks`}>
            {inner}
          </button>
        ) : (
          <div key={i}>{inner}</div>
        );
      })}
    </div>
  );
}
function TowerView({ item, submit, report, active }: ViewProps<TowerItem, TowerAnswer>) {
  const [t, setT] = useState(item.start);
  const [moves, setMoves] = useState(0);
  const [from, setFrom] = useState<number | null>(null);
  const tap = (i: number) => {
    if (!active) return;
    if (from == null) return t[i].length ? setFrom(i) : undefined;
    setFrom(null);
    if (from === i) return;
    const n = t.map((x) => x.slice());
    n[i].push(n[from].pop()!);
    setT(n);
    setMoves(moves + 1);
    const a = { moves: moves + 1, solved: towersMatch(n, item.goal) };
    report(a);
    if (a.solved) submit(a);
  };
  useKeys(active, { '1': () => tap(0), '2': () => tap(1), '3': () => tap(2) });
  return (
    <div className="center-col">
      <p className="game-prompt">Copy this arrangement</p>
      <Towers t={item.goal} small />
      <p className="game-prompt">{from == null ? 'Tap a tower to lift its top block' : 'Tap where to put it'}</p>
      <Towers t={t} lifted={from} onTap={tap} />
      <div className="row gap">
        <span className="muted small">
          {moves} moves · {item.best} is the fewest possible
        </span>
        <button className="btn btn-small btn-ghost" onClick={() => submit({ moves, solved: false })} disabled={!active}>
          Give up
        </button>
      </div>
    </div>
  );
}
export const skyTower: GameModule<TowerItem, TowerAnswer> = {
  id: 'sky-tower',
  name: 'Sky Tower',
  section: 'spatial',
  family: 'trading',
  blurb: 'Rebuild three towers to match a picture, moving only the top block each time. Copies Skyscraper.',
  howTo: [
    'Only the top block of a tower can move. Tap a tower to lift it, then tap where it goes. Keys 1 to 3.',
    'Plan the whole thing before your first move: fewer moves score better, and the real game times your planning too.',
    'Work out which block has to be at the bottom of each goal tower, and clear the way for it first.',
    '10 levels. 2 points for the fewest moves possible, 1 for getting there in more.',
  ],
  seenAt: SEEN,
  fidelityNote: 'The real scoring formula is not published. Showing the fewest possible moves is our addition.',
  config: { rounds: 10, maxLevel: 10 },
  generate: generateTower,
  View: TowerView,
  score: (item, a) => ({ points: !a?.solved ? 0 : a.moves <= item.best ? 2 : 1, correct: !!a?.solved && a.moves <= item.best, detail: { topic: `${item.best} moves` } }),
  testLevel: (round) => round + 1,
  prompt: (item) => `fewest moves ${item.best}`,
  answerText: (_i, a) => (a?.solved ? `solved in ${a.moves}` : 'not solved'),
  feedbackMs: 700,
};

/* ---------- Shape Shift ---------- */

function ShiftView({ item, submit, active }: ViewProps<ShiftItem, 'left' | 'right'>) {
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setSeen(false), 350);
    return () => window.clearTimeout(t);
  }, []);
  const go = (a: 'left' | 'right') => active && submit(a);
  useKeys(active, { ArrowLeft: () => go('left'), ArrowRight: () => go('right') });
  return (
    <div className="center-col">
      <div className="shift-field">
        {(['left', 'right'] as const).map((s) => (
          <span key={s}>{seen && active && item.side === s && <i className={item.shape} />}</span>
        ))}
      </div>
      <div className="row gap">
        <button className="btn btn-big" onClick={() => go('left')} disabled={!active}>
          ← Square
        </button>
        <button className="btn btn-big" onClick={() => go('right')} disabled={!active}>
          Circle →
        </button>
      </div>
    </div>
  );
}
export const shapeShift: GameModule<ShiftItem, 'left' | 'right'> = {
  id: 'shape-shift',
  name: 'Shape Shift',
  section: 'reaction',
  family: 'trading',
  blurb: 'Circle means right, square means left, whichever side it flashes on. Copies Shapeshift.',
  howTo: [
    'Circle: press the right arrow. Square: press the left arrow.',
    'Ignore which side it appears on. That is the trap.',
    'Shapes flash for about a third of a second. 60 rounds, and like the real game it does not tell you if you are right.',
    'Say “circle right” to yourself for the first few until your hands know it.',
  ],
  seenAt: SEEN,
  fidelityNote: 'The mapping and 60 rounds come from a prep guide. Flash length and pace are our estimate.',
  config: { rounds: 60, perRoundSeconds: Array.from({ length: 60 }, (_, i) => +(1.8 - (i * 0.8) / 59).toFixed(2)), maxLevel: 1 },
  generate: generateShift,
  View: ShiftView,
  score: (item, a) => {
    const ok = a === (item.shape === 'circle' ? 'right' : 'left');
    return { points: ok ? 1 : 0, correct: ok, detail: { topic: (item.shape === 'circle') === (item.side === 'right') ? 'same side' : 'opposite side' } };
  },
  prompt: (item) => `${item.shape} on the ${item.side}`,
  answerText: (_i, a) => a ?? 'no answer',
  feedbackMs: 200,
};

/* ---------- Figure Out (Figure It Out) ---------- */

export interface FigureAnswer {
  guesses: number[][];
  solved: boolean;
}
const FIG_COLOR = ['#e03131', '#1c7ed6', '#2b8a3e', '#f08c00'];
function Figure({ g }: { g: number[] }) {
  const c = FIG_COLOR[g[1]];
  const id = `f${g.join('')}`;
  const r = [16, 23, 30][g[3] ?? 1];
  const fill = g[2] === 0 ? c : g[2] === 3 ? '#fff' : `url(#${id})`;
  const p = { fill, stroke: (g[4] ?? 1) === 0 && g[2] !== 3 ? 'none' : g[4] != null && g[4] > 0 ? '#1a1b1e' : c, strokeWidth: [1.5, 2, 6][g[4] ?? 1] };
  const star = Array.from({ length: 10 }, (_, i) => `${(Math.sin((i * Math.PI) / 5) * (i % 2 ? r * 0.45 : r)).toFixed(1)} ${(-Math.cos((i * Math.PI) / 5) * (i % 2 ? r * 0.45 : r)).toFixed(1)}`).join('L');
  return (
    <svg viewBox="-36 -36 72 72" className="figure-svg" aria-hidden>
      <defs>
        <pattern id={id} width={8} height={8} patternUnits="userSpaceOnUse">
          <rect width={8} height={8} fill="#fff" />
          {g[2] === 1 ? <rect width={8} height={4} fill={c} /> : <circle cx={4} cy={4} r={2.4} fill={c} />}
        </pattern>
      </defs>
      {g[0] === 0 && <circle r={r} {...p} />}
      {g[0] === 1 && <rect x={-r * 0.9} y={-r * 0.9} width={r * 1.8} height={r * 1.8} {...p} />}
      {g[0] === 2 && <path d={`M0 ${-r}L${r} ${r * 0.8}H${-r}Z`} {...p} />}
      {g[0] === 3 && <path d={`M${star}Z`} {...p} />}
    </svg>
  );
}
const PAR = [0, 0, 0, 6, 7, 8];
function FigureView({ item, submit, report, active, reveal }: ViewProps<FigureItem, FigureAnswer>) {
  const props = FIGURE_PROPS.slice(0, item.secret.length);
  const [guess, setGuess] = useState<number[]>(props.map(() => 0));
  const [past, setPast] = useState<number[][]>([]);
  const send = () => {
    if (!active) return;
    const guesses = [...past, guess];
    setPast(guesses);
    const a = { guesses, solved: figureHits(item.secret, guess) === item.secret.length };
    report(a);
    if (a.solved || guesses.length >= 15) submit(a);
  };
  return (
    <div className="figure-out">
      <div>
        <p className="game-prompt" style={{ marginTop: 0 }}>
          Work out the hidden figure
        </p>
        {props.map((p, k) => (
          <div key={p.name} className="figure-row">
            <span className="small">{p.name}</span>
            <div className="row gap-s wrap">
              {p.values.map((v, i) => (
                <button key={v} className={'btn btn-small' + (guess[k] === i ? ' btn-chosen' : '')} onClick={() => setGuess(guess.map((g, x) => (x === k ? i : g)))} disabled={!active}>
                  {v}
                </button>
              ))}
            </div>
          </div>
        ))}
        <div className="row gap">
          <Figure g={reveal ? item.secret : guess} />
          <button className="btn btn-primary btn-big" onClick={send} disabled={!active}>
            Guess
          </button>
        </div>
      </div>
      <div>
        <p className="small muted" style={{ marginTop: 0 }}>
          Guesses: {past.length}
        </p>
        <div className="figure-past">
          {past.map((g, i) => (
            <span key={i}>
              <Figure g={g} />
              <strong>
                {figureHits(item.secret, g)} of {props.length}
              </strong>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
export const figureOut: GameModule<FigureItem, FigureAnswer> = {
  id: 'figure-out',
  name: 'Figure Out',
  section: 'reasoning',
  family: 'trading',
  blurb: 'Guess a hidden figure. Each guess tells you how many properties are right. Copies Figure It Out.',
  howTo: [
    'Choose a value for each property and guess. You learn how many are right, but not which ones.',
    'Fewest guesses wins. Time does not count, so think.',
    'Change one or two properties at a time, so that a change in the number tells you something.',
    'A guess that scores 0 is great news: it rules out a value for every property at once.',
    '5 figures, with more properties as you go.',
  ],
  seenAt: SEEN,
  fidelityNote: 'The exact properties beyond shape, colour and pattern are our own.',
  config: { rounds: 5, maxLevel: 5 },
  generate: generateFigure,
  View: FigureView,
  score: (item, a) => {
    const par = PAR[item.secret.length];
    const n = a?.guesses.length ?? 0;
    return { points: a?.solved ? Math.max(1, par + 3 - n) : 0, correct: !!a?.solved && n <= par, detail: { topic: `${item.secret.length} properties`, guesses: n } };
  },
  testLevel: (round) => round + 1,
  prompt: (item) => item.secret.map((v, i) => FIGURE_PROPS[i].values[v]).join(', '),
  answerText: (_i, a) => (a?.solved ? `${a.guesses.length} guesses` : 'not found'),
  feedbackMs: 1200,
};

/* ---------- Balloon Bank (Balloon) ---------- */

export interface BalloonAnswer {
  cents: number;
  pumps: number;
  kept: number;
  burst: number;
}
const money = (c: number) => `${c < 0 ? '−' : ''}$${(Math.abs(c) / 100).toFixed(2)}`;
function BalloonView({ item, submit, report, active, practice }: ViewProps<BalloonItem, BalloonAnswer>) {
  const [round, setRound] = useState(0);
  const [n, setN] = useState(0);
  const [pumps, setPumps] = useState(0);
  const [msg, setMsg] = useState('');
  const [popped, setPopped] = useState(false);
  const s = useRef<BalloonAnswer>({ cents: 0, pumps: 0, kept: 0, burst: 0 }).current;
  const total = practice ? 3 : BALLOON_ROUNDS[round].balloons;
  const settle = (burst: boolean, p: number) => {
    const d = balloonResult(round, p, burst);
    s.cents += d;
    s.pumps += p;
    if (burst) s.burst++;
    else s.kept++;
    report({ ...s });
    setMsg(burst ? (d ? `Burst: ${money(d)}` : 'Burst: nothing banked') : `Banked ${money(d)}`);
    setPopped(burst);
    window.setTimeout(() => {
      setPopped(false);
      setPumps(0);
      if (n + 1 < total) setN(n + 1);
      else if (round === 0) {
        setRound(1);
        setN(0);
        setMsg('Round 2: 20c a pump, and a burst now takes half that balloon’s money out of your bank');
      } else submit({ ...s });
    }, burst ? 550 : 220);
  };
  const pump = () => {
    if (!active || popped) return;
    const p = pumps + 1;
    setPumps(p);
    if (p >= item.bursts[round][n]) settle(true, p);
  };
  const bank = () => active && !popped && pumps > 0 && settle(false, pumps);
  useKeys(active, { ' ': pump, Enter: bank });
  const r = 24 + pumps * 3.2;
  return (
    <div className="center-col">
      <p className="muted small" style={{ margin: 0 }}>
        Round {round + 1} · balloon {n + 1} of {total} · {BALLOON_ROUNDS[round].cents}c a pump
      </p>
      <svg viewBox="-110 -110 220 230" className="balloon" aria-hidden>
        {popped ? (
          <path d="M-50-30-12-14 0-56 14-14 54-34 24 4 50 40 8 22-14 58-16 18-56 30-26 0Z" fill="#ffc9c9" />
        ) : (
          <g>
            <path d={`M0 ${r * 1.1}q9 16-3 30t4 26`} stroke="#868e96" strokeWidth={2} fill="none" />
            <ellipse rx={r} ry={r * 1.12} fill="#e03131" />
            <path d={`M-6 ${r * 1.1 + 7}H6L0 ${r * 1.06}Z`} fill="#c92a2a" />
            <ellipse cx={-r * 0.35} cy={-r * 0.45} rx={r * 0.16} ry={r * 0.24} fill="#fff" opacity={0.5} />
          </g>
        )}
      </svg>
      <div className="row gap">
        <button className="btn btn-primary btn-big" onClick={pump} disabled={!active || popped}>
          Pump <kbd>Space</kbd>
        </button>
        <button className="btn btn-big" onClick={bank} disabled={!active || popped || !pumps}>
          Bank {money(pumps * BALLOON_ROUNDS[round].cents)} <kbd>Enter</kbd>
        </button>
      </div>
      <strong>In the bank: {money(s.cents)}</strong>
      <p className="muted small" style={{ margin: 0, minHeight: 20 }}>
        {msg}
      </p>
    </div>
  );
}
export const balloonBank: GameModule<BalloonItem, BalloonAnswer> = {
  id: 'balloon-bank',
  name: 'Balloon Bank',
  section: 'reaction',
  family: 'trading',
  blurb: 'Pump for money, and bank it before the balloon bursts. Copies Balloon.',
  howTo: [
    'Each pump adds money to the balloon. Bank it before it bursts.',
    'Round 1: 30 balloons at 10c a pump. A burst loses that balloon’s money.',
    'Round 2: 20 balloons at 20c a pump. A burst also takes half that balloon’s money out of your bank.',
    `Here a balloon bursts at a random pump from 1 to ${BALLOON_MAX}, so banking at about ${BALLOON_MAX / 2} pays best in round 1. Round 2 calls for a little less.`,
    'It measures your attitude to risk. Pick a number of pumps and keep to it: chasing losses is what it looks for.',
  ],
  seenAt: SEEN,
  fidelityNote: 'The real burst odds are not published, so do not carry the number 12 over. Practise finding a steady target.',
  config: { rounds: 1, maxLevel: 1 },
  generate: generateBalloons,
  View: BalloonView,
  score: (_i, a) => ({ points: a?.cents ?? 0, correct: (a?.cents ?? 0) >= 2400, detail: { ...a } }),
  prompt: () => 'Two rounds, 50 balloons',
  answerText: (_i, a) => (a ? `${money(a.cents)}, ${a.kept} banked, ${a.burst} burst, ${(a.pumps / Math.max(1, a.kept + a.burst)).toFixed(1)} pumps each` : 'not finished'),
};

/* ---------- Dial Stop (Stock Master) ---------- */

export interface DialAnswer {
  hits: number;
  wrong: number;
  missed: number;
}
function arc(from: number, to: number, r: number) {
  const at = (f: number) => `${(Math.sin(f * 2 * Math.PI) * r).toFixed(2)} ${(-Math.cos(f * 2 * Math.PI) * r).toFixed(2)}`;
  return `M${at(from)}A${r} ${r} 0 ${to - from > 0.5 ? 1 : 0} 1 ${at(to)}`;
}
function DialView({ item, submit, report, active, practice }: ViewProps<{ dials: Dial[] }, DialAnswer>) {
  const end = practice ? 20_000 : DIAL_MS;
  const t = useAnimationClock(active);
  const s = useRef({ done: new Map<number, boolean>(), sent: false }).current;
  const [, bump] = useState(0);
  const result = (): DialAnswer => {
    const vals = [...s.done.values()];
    const gone = item.dials.filter((d, i) => d.at + d.turn <= Math.min(t, end) && !s.done.has(i)).length;
    return { hits: vals.filter(Boolean).length, wrong: vals.filter((v) => !v).length, missed: gone };
  };
  useEffect(() => {
    if (t >= end && !s.sent) {
      s.sent = true;
      submit(result());
    }
  });
  const tap = (i: number) => {
    if (!active || s.done.has(i)) return;
    const d = item.dials[i];
    const f = (t - d.at) / d.turn;
    s.done.set(i, f >= d.from && f <= d.to);
    report(result());
    bump((x) => x + 1);
  };
  const r = result();
  return (
    <div className="center-col">
      <p className="game-prompt">Tap each dial while its needle is in the green</p>
      <div className="dials">
        {[0, 1, 2, 3, 4, 5].map((slot) => {
          const i = item.dials.findIndex((d) => d.slot === slot && t >= d.at && t < d.at + d.turn + 250);
          const d = item.dials[i];
          const f = d ? Math.min(1, (t - d.at) / d.turn) : 0;
          const hit = s.done.get(i);
          return (
            <button key={slot} onPointerDown={() => d && tap(i)} className={d ? (hit === true ? 'good' : hit === false || f >= 1 ? 'bad' : '') : 'empty'} disabled={!active} aria-label={`Dial ${slot + 1}`}>
              {d && (
                <svg viewBox="-50 -50 100 100" aria-hidden>
                  <circle r={42} fill="#fff" stroke="#c3c8d4" strokeWidth={3} />
                  <path d={arc(d.from, d.to, 34)} stroke="#2f9e44" strokeWidth={13} fill="none" />
                  <path d="M0 6V-38" stroke="#1a1b1e" strokeWidth={4} strokeLinecap="round" transform={`rotate(${f * 360})`} />
                  <circle r={6} fill="#1a1b1e" />
                </svg>
              )}
            </button>
          );
        })}
      </div>
      <p className="muted small" style={{ margin: 0 }}>
        {r.hits} stopped · {r.wrong + r.missed} missed · {Math.max(0, Math.ceil((end - t) / 1000))} s left
      </p>
    </div>
  );
}
export const dialStop: GameModule<{ dials: Dial[] }, DialAnswer> = {
  id: 'dial-stop',
  name: 'Dial Stop',
  section: 'reaction',
  family: 'trading',
  blurb: 'Dials appear and vanish at different speeds. Tap each while its needle is in the green. Copies Stock Master.',
  howTo: [
    'Each needle goes round once. Tap the dial while it points into the green zone.',
    'You get one tap per dial. Too early, too late or never all count as misses.',
    'More dials open at once as it goes on. Look for the needle that will reach green next, not the newest dial.',
    '2 minutes.',
  ],
  seenAt: SEEN + ' Older guides describe it as meat on a grill.',
  fidelityNote: 'The 2 minutes and the rule are reported. Speeds, zone sizes and scoring are our own.',
  config: { rounds: 1, maxLevel: 1 },
  generate: generateDials,
  View: DialView,
  score: (_i, a) => {
    const points = a ? Math.max(0, a.hits - a.wrong) : 0;
    return { points, correct: !!a && a.hits >= 4 * (a.wrong + a.missed), detail: { ...a } };
  },
  prompt: (item) => `${item.dials.length} dials`,
  answerText: (_i, a) => (a ? `${a.hits} stopped, ${a.wrong} mistimed, ${a.missed} let go` : 'not finished'),
};
