import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { GameModule, ViewProps } from '../types';
import { useKeys } from '../../lib/hooks';
import {
  GLYPHS, PLATFORM_MAX_LEVEL, RECALL_LETTERS, combine, generateLights, generateOdd, generatePick, generateRecall, generateRings,
  generateSpin, generateTilePath, pickIsRight, recallTarget, ringHits, ringsWon, slideTile, trace,
  type Card, type Glyph, type LightItem, type OddItem, type PickItem, type RecallItem, type RingItem, type SpinItem, type TilePathItem,
} from './gen';

const INK = ['#d6336c', '#1c7ed6', '#f59f00', '#2b8a3e'];
const LADDER_TIP = 'A right answer takes you up a level and a wrong one takes you down. Your score is the highest level you win, so be accurate first and fast second.';
const LADDER_NOTE =
  'The real rules are not published. This follows candidate reports and a paper from the platform’s own researchers, which found that the top level reached matters most.';
const ladder = (minutes: number) => ({ rounds: 20, totalSeconds: minutes * 60, openEnded: true, ladder: true, maxLevel: PLATFORM_MAX_LEVEL });
const verdict = (correct: boolean, detail: Record<string, unknown> = {}) => ({ points: correct ? 1 : 0, correct, detail });

/** Steps 0..n on a timer, then stays at n. Used by the "watch, then answer" games. */
function useSequence(n: number, ms: number, lead = 500): number {
  const [step, setStep] = useState(-1);
  useEffect(() => {
    if (step >= n) return;
    const t = window.setTimeout(() => setStep((s) => s + 1), step < 0 ? lead : ms);
    return () => window.clearTimeout(t);
  }, [step, n, ms, lead]);
  return step;
}

/* ---------- Number Pick ---------- */

function PickView({ item, submit, report, active, reveal }: ViewProps<PickItem, number[]>) {
  const [chosen, setChosen] = useState<number[]>([]);
  const set = (next: number[]) => {
    setChosen(next);
    report(next);
    if (next.length === item.slots) submit(next);
  };
  const tap = (i: number) => {
    if (!active) return;
    set(chosen.includes(i) ? chosen.filter((x) => x !== i) : [...chosen, i]);
  };
  const keys: Record<string, () => void> = { Backspace: () => active && set(chosen.slice(0, -1)) };
  item.tiles.forEach((_, i) => (keys[String(i + 1)] = () => tap(i)));
  useKeys(active, keys);
  const shown = reveal && !reveal.correct ? item.solution : chosen;
  return (
    <div className="center-col">
      <div className="pick-target">{item.target}</div>
      <div className="pick-slots" aria-label="Your pick">
        {Array.from({ length: item.slots }, (_, k) => (
          <span key={k} className="row gap-s">
            {k > 0 && <b>{item.op}</b>}
            <span className={'pick-slot' + (reveal ? (reveal.correct ? ' good' : ' bad') : '')}>{shown[k] != null ? item.tiles[shown[k]] : ''}</span>
          </span>
        ))}
      </div>
      <div className="pick-tiles">
        {item.tiles.map((t, i) => (
          <button key={i} className={'btn pick-tile' + (chosen.includes(i) ? ' btn-chosen' : '')} onClick={() => tap(i)} disabled={!active}>
            {t}
            <kbd>{i + 1}</kbd>
          </button>
        ))}
      </div>
    </div>
  );
}

export const numberPick: GameModule<PickItem, number[]> = {
  id: 'number-pick',
  name: 'Number Pick',
  section: 'arithmetic',
  family: 'platform',
  blurb: 'A target, an operation and a handful of tiles: pick the tiles that make the target.',
  howTo: [
    'The big number is the target. Pick tiles that make it with the operation shown.',
    'For − and ÷ the first tile you pick is the one you take from, or divide.',
    'It submits as soon as the last slot is full. Tap a chosen tile, or press Backspace, to undo.',
    LADDER_TIP,
    'Work backwards from the target: for × try its factors, for + look at the last digit.',
  ],
  seenAt: 'BHP and other employers that use HireVue games (where it is called Numerosity).',
  fidelityNote: LADDER_NOTE,
  config: ladder(3),
  generate: generatePick,
  View: PickView,
  score: (item, a) => verdict(pickIsRight(item, a), { topic: item.op }),
  prompt: (item) => `${item.target} using ${item.op} from ${item.tiles.join(', ')}`,
  answerText: (item, a) =>
    a?.length ? `${a.map((i) => item.tiles[i]).join(` ${item.op} `)}${a.length === item.slots ? ` = ${+combine(item.op, a.map((i) => item.tiles[i])).toFixed(2)}` : ''}` : 'no answer',
  feedbackMs: 550,
};

/* ---------- Shape Spin ---------- */

function CardSvg({ card, spinning }: { card: Card; spinning?: boolean }) {
  return (
    <svg viewBox="-60 -60 120 120" className="spin-svg" aria-hidden>
      <g transform={`rotate(${card.angle})`}>
        <g className={spinning ? 'spin-slow' : undefined}>
          <rect x={-39} y={-39} width={78} height={78} rx={8} fill="#fff" stroke="#c9c9d1" strokeWidth={1.5} />
          {card.marks.map((m) => {
            const x = ((m.c % 3) - 1) * 24;
            const y = (Math.floor(m.c / 3) - 1) * 24;
            const f = INK[m.color];
            return m.shape === 0 ? (
              <circle key={m.c} cx={x} cy={y} r={9} fill={f} />
            ) : m.shape === 1 ? (
              <rect key={m.c} x={x - 8.5} y={y - 8.5} width={17} height={17} fill={f} />
            ) : (
              <path key={m.c} d={`M${x - 10} ${y}H${x + 10}M${x} ${y - 10}V${y + 10}`} stroke={f} strokeWidth={6} fill="none" />
            );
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
      <p className="game-prompt">Select every card with the same pattern ({item.matches.length} of them)</p>
      <div className={'spin-cards n' + item.cards.length}>
        {item.cards.map((c, i) => {
          let cls = 'spin-card';
          if (reveal) cls += item.matches.includes(i) ? ' good' : chosen.includes(i) ? ' bad' : '';
          else if (chosen.includes(i)) cls += ' chosen';
          return (
            <button key={i} className={cls} onClick={() => tap(i)} disabled={!active} aria-pressed={chosen.includes(i)} aria-label={`Card ${i + 1}`}>
              <CardSvg card={c} spinning={item.spinning && !reveal} />
            </button>
          );
        })}
      </div>
      <button className="btn btn-primary" onClick={check} disabled={!active || chosen.length < 2}>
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
  blurb: 'Find the cards showing the same coloured pattern, even when they are turned or spinning.',
  howTo: [
    'Two or three cards hold the same pattern, possibly turned. Select all of them, then press Compare.',
    'A mirror image is not a match: turning a card never flips it.',
    'Pick one odd-coloured mark as an anchor and read the marks clockwise from it on each card.',
    LADDER_TIP,
  ],
  seenAt: 'CommBank and BHP (HireVue games, where it is called Shapedance).',
  fidelityNote: LADDER_NOTE,
  config: ladder(3.3),
  generate: generateSpin,
  View: SpinView,
  score: (item, a) => verdict(sameSet(a, item.matches)),
  prompt: (item) => `${item.cards.length} cards, match: ${item.matches.map((i) => i + 1).join(' & ')}`,
  answerText: (_i, a) => (a?.length ? a.map((i) => i + 1).sort().join(' & ') : 'no answer'),
  Review: ({ item, answer }) => (
    <div className="row wrap gap-s">
      {item.cards.map((c, i) => (
        <span key={i} className={'spin-card mini' + (item.matches.includes(i) ? ' good' : answer?.includes(i) ? ' bad' : '')}>
          <CardSvg card={c} />
        </span>
      ))}
    </div>
  ),
  feedbackMs: 900,
};

/* ---------- Digit Recall ---------- */

function RecallView({ item, submit, report, active, reveal }: ViewProps<RecallItem, string>) {
  const step = useSequence(item.seq.length, item.onMs + 200);
  const showing = step < item.seq.length;
  const [typed, setTyped] = useState('');
  const set = (t: string) => {
    if (!active || showing) return;
    const next = t.slice(0, item.seq.length);
    setTyped(next);
    report(next);
  };
  const pool = item.letters ? RECALL_LETTERS : ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  const done = () => active && !showing && typed.length > 0 && submit(typed);
  const keys: Record<string, () => void> = { Enter: done, Backspace: () => set(typed.slice(0, -1)) };
  pool.forEach((p) => (keys[p.toLowerCase()] = () => set(typed + p)));
  useKeys(active && !showing, keys);
  return (
    <div className="center-col">
      <p className="game-prompt">{showing ? 'Watch' : item.reverse ? 'Enter it backwards (last one first)' : 'Enter it in the same order'}</p>
      {showing ? (
        <div className="recall-char" key={step}>
          {step >= 0 ? item.seq[step] : ''}
        </div>
      ) : (
        <>
          <div className={'recall-typed' + (reveal ? (reveal.correct ? ' good' : ' bad') : '')}>
            {typed || <span className="muted">·</span>}
          </div>
          {reveal && !reveal.correct && <p>It was {recallTarget(item)}</p>}
          <div className="keypad">
            {pool.map((p) => (
              <button key={p} className="btn" onClick={() => set(typed + p)} disabled={!active}>
                {p}
              </button>
            ))}
            <button className="btn" onClick={() => set(typed.slice(0, -1))} disabled={!active} aria-label="Delete last">
              ⌫
            </button>
            <button className="btn btn-primary keypad-wide" onClick={done} disabled={!active || !typed}>
              Done <kbd>Enter</kbd>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export const digitRecall: GameModule<RecallItem, string> = {
  id: 'digit-recall',
  name: 'Digit Recall',
  section: 'memory',
  family: 'platform',
  blurb: 'Digits or letters flash up one at a time. Enter them back, forwards or in reverse.',
  howTo: [
    'Watch the whole sequence, then type it or use the keypad. Press Done or Enter.',
    'Read the instruction every time: some rounds want it backwards, and it only tells you after the sequence.',
    'Group as you go: 4 7 1 – 9 3 is easier to hold than five separate digits.',
    'For reverse rounds, hold it forwards first, then read off the groups from the end.',
    LADDER_TIP,
  ],
  seenAt: 'CommBank candidates describe a number-memorising game (HireVue games, where it is called Digitspan).',
  fidelityNote: LADDER_NOTE,
  config: ladder(3),
  generate: generateRecall,
  View: RecallView,
  score: (item, a) => verdict(a === recallTarget(item), { topic: item.reverse ? 'backwards' : 'forwards', length: item.seq.length }),
  prompt: (item) => `${item.seq.join(' ')}${item.reverse ? ' (backwards)' : ''}`,
  answerText: (_i, a) => a || 'no answer',
  feedbackMs: 1000,
};

/* ---------- Ring Back ---------- */

function RingSvg({ mask, size = 190 }: { mask: number; size?: number }) {
  const seg = (i: number) => {
    const at = (deg: number, r: number) => `${(Math.sin((deg * Math.PI) / 180) * r).toFixed(2)} ${(-Math.cos((deg * Math.PI) / 180) * r).toFixed(2)}`;
    const a = i * 60 + 3;
    const b = i * 60 + 57;
    return `M${at(a, 90)}A90 90 0 0 1 ${at(b, 90)}L${at(b, 48)}A48 48 0 0 0 ${at(a, 48)}Z`;
  };
  return (
    <svg viewBox="-95 -95 190 190" width={size} height={size} aria-hidden>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path key={i} d={seg(i)} fill={mask & (1 << i) ? 'var(--accent)' : '#e6e6ec'} />
      ))}
    </svg>
  );
}

function RingView({ item, submit, report, active, feedback }: ViewProps<RingItem, (boolean | null)[]>) {
  const [i, setI] = useState(0);
  const [mark, setMark] = useState<boolean | null>(null);
  const answers = useRef<(boolean | null)[]>(item.rings.map(() => null));
  const last = i >= item.rings.length;
  const said = useRef(false);
  const say = (v: boolean) => {
    if (!active || last || said.current || item.key[i] === null) return;
    said.current = true;
    answers.current[i] = v;
    report(answers.current.slice());
    setMark(v === item.key[i]);
  };
  useEffect(() => {
    if (!active) return;
    said.current = false;
    setMark(null);
    if (last) {
      submit(answers.current.slice());
      return;
    }
    const t = window.setTimeout(() => setI((x) => x + 1), item.ringMs);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);
  useKeys(active && !last, { ArrowLeft: () => say(false), ArrowRight: () => say(true) });
  const lead = i < item.n;
  const hits = ringHits(item, answers.current);
  return (
    <div className="center-col">
      <p className="game-prompt">
        {last ? `${hits.right} of ${hits.of} right` : lead ? 'Remember this ring' : `Same as ${item.n === 1 ? 'the last ring' : `${item.n} rings ago`}?`}
      </p>
      <div className="ring-box">{!last && <div key={i} className="pop-in"><RingSvg mask={item.rings[i]} /></div>}</div>
      <p className="ring-mark" role="status">{feedback && mark != null ? (mark ? '✓' : '✗') : ' '}</p>
      <div className="row gap">
        <button className="btn btn-big" onClick={() => say(false)} disabled={!active || lead || last}>
          Different <kbd>←</kbd>
        </button>
        <button className="btn btn-big" onClick={() => say(true)} disabled={!active || lead || last}>
          Same <kbd>→</kbd>
        </button>
      </div>
    </div>
  );
}

export const ringBack: GameModule<RingItem, (boolean | null)[]> = {
  id: 'ring-back',
  name: 'Ring Back',
  section: 'memory',
  family: 'platform',
  blurb: 'A stream of segmented rings: does this one match the ring one, two or three steps back?',
  howTo: [
    'Each block tells you how far back to compare. Say Same or Different before the ring changes.',
    'A level is a block of 6 to 10 rings, won with at most one slip.',
    'Give each ring a quick label, such as “top three” or “left pair”, and say the last few labels in your head.',
    'Beware near misses, and rings that match the wrong step back.',
    LADDER_TIP,
  ],
  seenAt: 'Employers that use HireVue games (where it is called Flashback).',
  fidelityNote: LADDER_NOTE + ' How answers turn into levels is our guess.',
  config: ladder(3),
  generate: generateRings,
  View: RingView,
  score: (item, a) => {
    const h = ringHits(item, a);
    return verdict(ringsWon(h), { topic: `${item.n}-back`, ...h });
  },
  prompt: (item) => `${item.n}-back, ${item.rings.length - item.n} rings to judge`,
  answerText: (item, a) => {
    const h = ringHits(item, a);
    return `${h.right} of ${h.of} right`;
  },
  feedbackMs: 900,
};

/* ---------- Odd One Out ---------- */

function GlyphSvg({ g }: { g: Glyph }) {
  const c = INK[g.color];
  const p = { fill: g.solid ? c : 'none', stroke: c, strokeWidth: 3.5, strokeLinejoin: 'round' as const };
  const kind = GLYPHS[g.shape];
  const body: Record<(typeof GLYPHS)[number], ReactNode> = {
    circle: <circle r={13} {...p} />,
    square: <rect x={-12} y={-12} width={24} height={24} {...p} />,
    diamond: <path d="M0-16 16 0 0 16-16 0Z" {...p} />,
    triangle: <path d="M0-14 14 11H-14Z" {...p} />,
    arrow: <path d="M0-16 14 0H6V14H-6V0H-14Z" {...p} />,
    corner: <path d="M-13-13H0V1H13V13H-13Z" {...p} />,
  };
  return (
    <svg viewBox="-20 -20 40 40" aria-hidden>
      <g transform={`rotate(${g.rot * 90})`}>{body[kind]}</g>
    </svg>
  );
}

function OddView({ item, submit, active, reveal }: ViewProps<OddItem, number>) {
  const [chosen, setChosen] = useState<number | null>(null);
  return (
    <div className="center-col">
      <p className="game-prompt">One shape appears only once. Tap it.</p>
      <div className="odd-grid" style={{ gridTemplateColumns: `repeat(${item.cols}, 1fr)`, maxWidth: item.cols * 72 }}>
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
            <GlyphSvg g={g} />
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
  blurb: 'A crowd of shapes where everything has a twin except one. Find it.',
  howTo: [
    'Every shape appears at least twice, except one. Tap that one.',
    'It can differ by colour, shape, being outlined instead of filled, or which way it points.',
    'Scan in rows and check one feature at a time: colour first, then fill, then direction.',
    LADDER_TIP,
  ],
  seenAt: 'Employers that use HireVue games (where it is called Singularity).',
  fidelityNote: LADDER_NOTE,
  config: ladder(3),
  generate: generateOdd,
  View: OddView,
  score: (item, a) => verdict(a === item.odd, { size: item.glyphs.length }),
  prompt: (item) => `${item.glyphs.length} shapes, odd one at row ${Math.floor(item.odd / item.cols) + 1}, column ${(item.odd % item.cols) + 1}`,
  answerText: (item, a) => (a != null ? `row ${Math.floor(a / item.cols) + 1}, column ${(a % item.cols) + 1}` : 'no answer'),
  feedbackMs: 700,
};

/* ---------- Path Slide ---------- */

const C = 80;
function pipe(t: number): string {
  const ends = [
    [1, 0, -C / 2],
    [2, C / 2, 0],
    [4, 0, C / 2],
    [8, -C / 2, 0],
  ].filter(([b]) => t & b);
  return ends.length === 2 ? `M${ends[0][1]} ${ends[0][2]}Q0 0 ${ends[1][1]} ${ends[1][2]}` : '';
}

export interface PathAnswer {
  board: number[];
  moves: number;
  solved: boolean;
}
function PathView({ item, submit, report, active }: ViewProps<TilePathItem, PathAnswer>) {
  const [board, setBoard] = useState(item.board);
  const [moves, setMoves] = useState(0);
  const { size } = item;
  const lit = trace(item, board);
  const slide = (i: number) => {
    if (!active) return;
    const next = slideTile(size, board, i);
    if (!next) return;
    const a = { board: next, moves: moves + 1, solved: trace(item, next).done };
    setBoard(next);
    setMoves(moves + 1);
    report(a);
    if (a.solved) submit(a);
  };
  const W = size * C;
  return (
    <div className="center-col">
      <p className="game-prompt">Slide tiles into the gap to join the two ends</p>
      <svg viewBox={`-34 -4 ${W + 68} ${W + 8}`} className="slide-svg" role="img" aria-label="Sliding tile board">
        <rect x={0} y={0} width={W} height={W} rx={8} fill="#dcdce3" />
        <circle cx={-16} cy={item.start * C + C / 2} r={13} fill="var(--good)" />
        <circle cx={W + 16} cy={item.end * C + C / 2} r={13} fill={lit.done ? 'var(--good)' : 'var(--bad)'} />
        {board.map((t, i) =>
          t === -1 ? null : (
            <g key={i} transform={`translate(${(i % size) * C + C / 2} ${Math.floor(i / size) * C + C / 2})`} onClick={() => slide(i)} style={{ cursor: slideTile(size, board, i) ? 'pointer' : 'default' }}>
              <rect x={-C / 2 + 2} y={-C / 2 + 2} width={C - 4} height={C - 4} rx={7} fill="#fff" stroke={slideTile(size, board, i) ? 'var(--accent)' : '#c9c9d1'} strokeWidth={1.5} />
              {t > 0 && <path d={pipe(t)} fill="none" stroke={lit.cells.includes(i) ? 'var(--good)' : '#5c5f66'} strokeWidth={15} />}
            </g>
          ),
        )}
      </svg>
      <div className="game-actions">
        <button className="btn" disabled={!active || !moves} onClick={() => setBoard(item.board)}>
          Reset board
        </button>
        <button className="btn btn-ghost" disabled={!active} onClick={() => submit({ board, moves, solved: false })}>
          Give up on this one
        </button>
        <span className="muted small">{moves} moves</span>
      </div>
    </div>
  );
}

export const pathSlide: GameModule<TilePathItem, PathAnswer> = {
  id: 'path-slide',
  name: 'Path Slide',
  section: 'spatial',
  family: 'platform',
  blurb: 'Slide tiles into the empty space until one unbroken path joins the two ends.',
  howTo: [
    'Tap a blue-edged tile next to the gap to slide it in.',
    'You win the level as soon as the path runs from the left dot to the right dot. Spare tiles do not matter.',
    'Start at the two ends: decide which tile must sit beside each dot, then join the middle.',
    'Giving up counts as a loss and drops you a level.',
    LADDER_TIP,
  ],
  seenAt: 'Employers that use HireVue games (where it is called Pathfinder).',
  fidelityNote: LADDER_NOTE,
  config: ladder(5),
  generate: generateTilePath,
  View: PathView,
  score: (_item, a) => verdict(!!a?.solved, { moves: a?.moves ?? 0 }),
  prompt: (item) => `${item.size}×${item.size} board, scrambled ${item.scramble} moves`,
  answerText: (_i, a) => (a?.solved ? `solved in ${a.moves} moves` : 'not solved'),
  feedbackMs: 800,
};

/* ---------- Light Sum ---------- */

function LightView({ item, submit, active, reveal }: ViewProps<LightItem, number>) {
  const step = useSequence(item.lit.length * 2, item.onMs / 2, 600);
  const showing = step < item.lit.length * 2;
  const on = showing && step >= 0 && step % 2 === 0 ? item.lit[step / 2] : -1;
  const [chosen, setChosen] = useState<number | null>(null);
  const choose = (i: number) => {
    if (!active || showing) return;
    setChosen(i);
    submit(i);
  };
  useKeys(active && !showing, Object.fromEntries(item.options.map((_, i) => [String(i + 1), () => choose(i)])));
  return (
    <div className="center-col">
      <p className="game-prompt">{showing ? 'Add up the circles as they light' : 'What was the total?'}</p>
      <div className="lights">
        {item.values.map((v, i) => (
          <span key={i} className={'light' + (i === on ? ' on' : '')}>
            {showing || reveal ? v : ''}
          </span>
        ))}
      </div>
      {!showing && (
        <div className="row gap wrap" style={{ justifyContent: 'center' }}>
          {item.options.map((o, i) => (
            <button
              key={i}
              className={'btn btn-big' + (reveal ? (i === item.answer ? ' btn-good' : i === chosen ? ' btn-bad' : '') : '')}
              onClick={() => choose(i)}
              disabled={!active}
            >
              {o}
              <kbd>{i + 1}</kbd>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export const lightSum: GameModule<LightItem, number> = {
  id: 'light-sum',
  name: 'Light Sum',
  section: 'memory',
  family: 'platform',
  blurb: 'Numbered circles light up one after another. Keep a running total and pick the answer.',
  howTo: [
    'Add each circle as it lights. If a circle lights twice, count it twice.',
    'Then pick the total. Keys 1 to 4 work.',
    'Keep only the running total in your head, not the list.',
    LADDER_TIP,
  ],
  seenAt: 'Listed by one prep site as a HireVue game (Disconumbers). Less common than the others.',
  fidelityNote: LADDER_NOTE,
  config: ladder(3),
  generate: generateLights,
  View: LightView,
  score: (item, a) => verdict(a === item.answer),
  prompt: (item) => `${item.lit.map((i) => item.values[i]).join(' + ')} = ${item.options[item.answer]}`,
  answerText: (item, a) => (a != null ? String(item.options[a]) : 'no answer'),
  feedbackMs: 800,
};
