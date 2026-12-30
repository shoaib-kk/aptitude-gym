import { useState } from 'react';
import type { GameModule, ReviewProps, ViewProps } from '../types';
import { useKeys } from '../../lib/hooks';
import { McqReview, McqView, scoreMcq } from '../shared/Mcq';
import {
  FIG_SHAPES, generateData, generateGap, generateGrid, generateLogic, generateSwitch,
  type DataItem, type Fig, type GapItem, type GridItem, type LogicItem, type SwitchItem,
} from './gen';

const steps = (max: number) => (round: number, rounds: number) => Math.min(max, 1 + Math.floor((round * max) / rounds));

/* ---------- Data Desk ---------- */

function DataTable({ item }: { item: DataItem }) {
  return (
    <div className="data-wrap">
      <table className="data-table">
        <caption>
          {item.title} ({item.unit})
        </caption>
        <thead>
          <tr>
            <th />
            {item.cols.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {item.rows.map((r) => (
            <tr key={r.name}>
              <th>{r.name}</th>
              {r.v.map((v, i) => (
                <td key={i}>{v.toLocaleString('en-AU')}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const dataDesk: GameModule<DataItem, number> = {
  id: 'data-desk',
  name: 'Data Desk',
  section: 'reasoning',
  family: 'reasoning',
  blurb: 'Read a table and work out changes, shares, ratios, GST and forecasts. Calculator allowed.',
  howTo: [
    'Keep a calculator and scrap paper next to you, as most employers allow both.',
    'Read the question before the table, then find only the figures it needs.',
    'Percentage change is always ÷ the starting value. “X% higher than last year” means divide by 1.X to go back.',
    'Check the units in the table heading: thousands and millions are the usual trap.',
    '12 questions × 75 seconds. Keys 1 to 5 or A to E.',
  ],
  seenAt: 'the numerical parts of Macquarie, CSL and AustralianSuper style tests (SHL, Talent Q, Amberjack).',
  fidelityNote: 'All figures are made up. Real tests differ by provider: some give 75 to 90 seconds a question, some set one clock for the whole test.',
  config: { rounds: 12, perRoundSeconds: 75, maxLevel: 4 },
  generate: generateData,
  View: (p: ViewProps<DataItem, number>) => (
    <div>
      <DataTable item={p.item} />
      <McqView {...p} />
    </div>
  ),
  score: (item, a) => {
    const o = scoreMcq(item, a);
    return { ...o, detail: { topic: item.topic, difficulty: item.difficulty } };
  },
  testLevel: steps(4),
  prompt: (item) => item.prompt,
  answerText: (item, a) => (a != null ? item.options[a] : 'no answer'),
  Review: (p: ReviewProps<DataItem, number>) => (
    <div>
      <DataTable item={p.item} />
      <McqReview {...p} />
    </div>
  ),
  explainAfter: true,
  feedbackMs: 900,
};

/* ---------- Pattern Grid ---------- */

const FIG_PATH: Record<(typeof FIG_SHAPES)[number], string> = {
  arrow: 'M0-11 10 1H4V11H-4V1H-10Z',
  triangle: 'M0-11 8 10H-8Z',
  flag: 'M-8-11H8L3-5 8 1H-4V11H-8Z',
  tee: 'M-10-10H10V-3H4V10H-4V-3H-10Z',
  heart: 'M0 10C-16-2-9-12 0-5C9-12 16-2 0 10Z',
};
const SPOTS = [[[0, 0]], [[-15, 0], [15, 0]], [[-15, -14], [15, -14], [0, 14]], [[-15, -14], [15, -14], [-15, 14], [15, 14]]];

function FigSvg({ f }: { f: Fig }) {
  const fill = ['none', '#a5b4fc', '#2c3e9e'][f.fill];
  return (
    <svg viewBox="-34 -34 68 68" aria-hidden>
      {SPOTS[f.count].map(([x, y], i) => (
        <path key={i} d={FIG_PATH[FIG_SHAPES[f.shape]]} transform={`translate(${x} ${y}) rotate(${f.rot * 90})${f.count === 0 ? ' scale(1.5)' : ''}`} fill={fill} stroke="#2c3e9e" strokeWidth={2} strokeLinejoin="round" />
      ))}
    </svg>
  );
}
const figText = (f: Fig) => `${f.count + 1} ${FIG_SHAPES[f.shape]}${f.count ? 's' : ''}, ${['empty', 'light', 'dark'][f.fill]}, pointing ${['up', 'right', 'down', 'left'][f.rot]}`;

function Matrix({ item, fill }: { item: GridItem; fill?: Fig }) {
  return (
    <div className="matrix-grid">
      {item.cells.map((f, i) => (
        <span key={i} role="img" aria-label={figText(f)}>
          <FigSvg f={f} />
        </span>
      ))}
      <span className="matrix-q">{fill ? <FigSvg f={fill} /> : '?'}</span>
    </div>
  );
}
function GridView({ item, submit, active, reveal, review }: ViewProps<GridItem, number>) {
  const [chosen, setChosen] = useState<number | null>(null);
  const choose = (i: number) => {
    if (!active) return;
    setChosen(i);
    submit(i);
  };
  useKeys(active, Object.fromEntries(item.options.map((_, i) => [String(i + 1), () => choose(i)])));
  return (
    <div className="center-col">
      <p className="game-prompt">Which one completes the grid?</p>
      <Matrix item={item} fill={reveal ? item.options[item.answer] : undefined} />
      <div className="matrix-options">
        {item.options.map((f, i) => (
          <button key={i} className={'btn' + (reveal ? (i === item.answer ? ' btn-good' : i === chosen ? ' btn-bad' : '') : '')} onClick={() => choose(i)} disabled={!active} aria-label={`Option ${i + 1}: ${figText(f)}`}>
            <FigSvg f={f} />
          </button>
        ))}
      </div>
      {review && <div className="mcq-explain">{item.rules.map((r) => r[0].toUpperCase() + r.slice(1)).join('. ')}.</div>}
    </div>
  );
}

export const patternGrid: GameModule<GridItem, number> = {
  id: 'pattern-grid',
  name: 'Pattern Grid',
  section: 'reasoning',
  family: 'reasoning',
  blurb: 'A 3×3 grid of figures with one missing: work out the rules and pick the piece that fits.',
  howTo: [
    'Up to four things can follow a rule: shape, how many, shading and direction. Check them one at a time.',
    'Read along the rows first, then down the columns.',
    'After each rule you find, cross out the options that break it. Often two rules are enough.',
    'If something repeats three different ways, look for “one of each in every row and column”.',
    '15 grids × 40 seconds. Keys 1 to 6.',
  ],
  seenAt: 'abstract reasoning tests from Criteria, SHL, Talent Q and others.',
  fidelityNote: 'A general trainer for this question type, not a copy of one test. The 40 seconds is a typical pace.',
  config: { rounds: 15, perRoundSeconds: 40, maxLevel: 6 },
  generate: generateGrid,
  View: GridView,
  score: (item, a) => ({ points: a === item.answer ? 1 : 0, correct: a === item.answer, detail: { topic: `${item.rules.length} rule${item.rules.length > 1 ? 's' : ''}` } }),
  testLevel: steps(6),
  prompt: (item) => item.rules.join('; '),
  answerText: (item, a) => (a != null ? figText(item.options[a]) : 'no answer'),
  Review: ({ item, answer }) => (
    <div className="row gap wrap">
      <div style={{ width: 170 }}>
        <Matrix item={item} fill={item.options[item.answer]} />
      </div>
      <div className="small" style={{ flex: 1, minWidth: 200 }}>
        {item.rules.map((r, i) => (
          <div key={i}>{r}</div>
        ))}
        {answer !== item.answer && <div style={{ color: 'var(--bad)' }}>You: {answer != null ? figText(item.options[answer]) : 'no answer'}</div>}
      </div>
    </div>
  ),
  explainAfter: true,
  feedbackMs: 1000,
};

/* ---------- Logic Room ---------- */

const Clues = ({ item }: { item: LogicItem }) => (
  <div className="mcq-scenario clues">
    <p>{item.scenario}</p>
    <ul>
      {item.clues.map((c, i) => (
        <li key={i}>{c}</li>
      ))}
    </ul>
  </div>
);
export const logicRoom: GameModule<LogicItem, number> = {
  id: 'logic-room',
  name: 'Logic Room',
  section: 'reasoning',
  family: 'reasoning',
  blurb: 'Put people in order, find who is telling the truth, and spot what must follow.',
  howTo: [
    'Ordering: draw blanks 1 to 5, place the fixed clues first, then test what is left.',
    'Truth puzzles: assume each person did it in turn and count the true statements.',
    'What must be true: hunt for one case that breaks each conclusion. If you find one, it is out.',
    'Every puzzle has exactly one answer, so stop as soon as you reach it.',
    '10 puzzles × 90 seconds. Use scrap paper.',
  ],
  seenAt: 'deductive reasoning tests, custom logic quizzes such as Kogan’s, and puzzle rounds in tech and trading interviews.',
  config: { rounds: 10, perRoundSeconds: 90, maxLevel: 5 },
  generate: generateLogic,
  View: (p: ViewProps<LogicItem, number>) => (
    <div>
      <div className="mcq">
        <Clues item={p.item} />
      </div>
      <McqView {...p} item={{ ...p.item, scenario: undefined }} />
    </div>
  ),
  score: (item, a) => ({ points: a === item.answer ? 1 : 0, correct: a === item.answer, detail: { topic: item.topic } }),
  testLevel: steps(5),
  prompt: (item) => `${item.clues.join(' ')} ${item.prompt}`,
  answerText: (item, a) => (a != null ? item.options[a] : 'no answer'),
  Review: (p: ReviewProps<LogicItem, number>) => (
    <div>
      <Clues item={p.item} />
      <McqReview {...p} item={{ ...p.item, scenario: undefined }} />
    </div>
  ),
  explainAfter: true,
  feedbackMs: 1200,
};

/* ---------- Switch Box ---------- */

function Sym({ i }: { i: number }) {
  const c = ['#d6336c', '#1c7ed6', '#f08c00', '#2b8a3e', '#7048e8', '#0c8599'][i];
  const shapes = [
    <circle key="0" r={12} fill={c} />,
    <rect key="1" x={-11} y={-11} width={22} height={22} fill={c} />,
    <path key="2" d="M0-13 13 10H-13Z" fill={c} />,
    <path key="3" d="M-4-13H4V-4H13V4H4V13H-4V4H-13V-4H-4Z" fill={c} />,
    <path key="4" d="M0-14 14 0 0 14-14 0Z" fill={c} />,
    <circle key="5" r={9} fill="none" stroke={c} strokeWidth={6} />,
  ];
  return (
    <svg viewBox="-18 -18 36 36" className="sym" aria-label={['circle', 'square', 'triangle', 'cross', 'diamond', 'ring'][i]} role="img">
      {shapes[i]}
    </svg>
  );
}
const SymRow = ({ xs }: { xs: number[] }) => (
  <div className="sym-row">
    {xs.map((x) => (
      <Sym key={x} i={x} />
    ))}
  </div>
);
function SwitchView({ item, submit, active, reveal }: ViewProps<SwitchItem, number>) {
  const [chosen, setChosen] = useState<number | null>(null);
  const choose = (i: number) => {
    if (!active) return;
    setChosen(i);
    submit(i);
  };
  useKeys(active, Object.fromEntries(item.options.map((_, i) => [String(i + 1), () => choose(i)])));
  return (
    <div className="center-col">
      <p className="game-prompt">Which code belongs in the empty box?</p>
      <div className="switch-chain">
        <SymRow xs={item.input} />
        {item.chain.map((c, i) => (
          <div key={i} className={'switch-code' + (c ? '' : ' hole')}>
            {c ?? (reveal ? item.options[item.answer] : '?')}
          </div>
        ))}
        <SymRow xs={item.output} />
      </div>
      <div className="row gap wrap" style={{ justifyContent: 'center' }}>
        {item.options.map((o, i) => (
          <button key={o} className={'btn btn-big' + (reveal ? (i === item.answer ? ' btn-good' : i === chosen ? ' btn-bad' : '') : '')} onClick={() => choose(i)} disabled={!active}>
            {o}
            <kbd>{i + 1}</kbd>
          </button>
        ))}
      </div>
    </div>
  );
}

export const switchBox: GameModule<SwitchItem, number> = {
  id: 'switch-box',
  name: 'Switch Box',
  section: 'reasoning',
  family: 'reasoning',
  blurb: 'Four symbols go in, get shuffled by number codes and come out in a new order. Find the missing code.',
  howTo: [
    'A code says which symbol comes out in each place. 3142 means the third symbol comes out first, then the first, the fourth and the second.',
    'With several boxes, the symbols pass through them from top to bottom.',
    'If the missing box is last, apply the known codes first. If it is first, work back up from the bottom.',
    'Check only the first digit, then rule out options. You rarely need all four.',
    '6 minutes, as many as you can. Keys 1 to 4.',
  ],
  seenAt: 'employers using Aon (cut-e), whose version is called switchChallenge. Griffith University uses Aon’s deductive test.',
  fidelityNote: 'The real test gives 3 or 6 minutes depending on the employer.',
  config: { rounds: 24, totalSeconds: 360, openEnded: true, maxLevel: 7 },
  generate: generateSwitch,
  View: SwitchView,
  score: (item, a) => ({ points: a === item.answer ? 1 : 0, correct: a === item.answer, detail: { topic: `${item.chain.length} box${item.chain.length > 1 ? 'es' : ''}` } }),
  testLevel: steps(7),
  prompt: (item) => `${item.chain.map((c) => c ?? '?').join(' → ')}, answer ${item.options[item.answer]}`,
  answerText: (item, a) => (a != null ? item.options[a] : 'no answer'),
  feedbackMs: 900,
};

/* ---------- Grid Gap ---------- */

function GapGrid({ item, fill }: { item: GapItem; fill?: number }) {
  return (
    <div className="gap-grid" style={{ gridTemplateColumns: `repeat(${item.size}, 1fr)`, maxWidth: item.size * 62 }}>
      {item.cells.map((c, i) => (
        <span key={i} className={i === item.target ? 'gap-target' : ''}>
          {c != null ? <Sym i={c} /> : i === item.target ? fill != null ? <Sym i={fill} /> : '?' : ''}
        </span>
      ))}
    </div>
  );
}
function GapView({ item, submit, active, reveal }: ViewProps<GapItem, number>) {
  const [chosen, setChosen] = useState<number | null>(null);
  const choose = (i: number) => {
    if (!active) return;
    setChosen(i);
    submit(i);
  };
  const opts = Array.from({ length: item.size }, (_, i) => i);
  useKeys(active, Object.fromEntries(opts.map((i) => [String(i + 1), () => choose(i)])));
  return (
    <div className="center-col">
      <p className="game-prompt">Which symbol belongs in the ? cell?</p>
      <GapGrid item={item} fill={reveal ? item.answer : undefined} />
      <div className="row gap wrap" style={{ justifyContent: 'center' }}>
        {opts.map((i) => (
          <button key={i} className={'btn gap-opt' + (reveal ? (i === item.answer ? ' btn-good' : i === chosen ? ' btn-bad' : '') : '')} onClick={() => choose(i)} disabled={!active}>
            <Sym i={i} />
            <kbd>{i + 1}</kbd>
          </button>
        ))}
      </div>
    </div>
  );
}
const SYM_NAME = ['circle', 'square', 'triangle', 'cross', 'diamond', 'ring'];

export const gridGap: GameModule<GapItem, number> = {
  id: 'grid-gap',
  name: 'Grid Gap',
  section: 'reasoning',
  family: 'reasoning',
  blurb: 'Every symbol appears once in each row and column. Work out the one behind the question mark.',
  howTo: [
    'It works like a small sudoku without boxes: no symbol repeats in a row or a column.',
    'Rule out everything already in the ? cell’s row and column first.',
    'If two are left, find another blank in the same row or column that can only be one of them.',
    'You only need the ? cell, not the whole grid.',
    '6 minutes, as many as you can. Keys 1 to 5.',
  ],
  seenAt: 'employers using Aon (cut-e) deductive tests.',
  config: { rounds: 24, totalSeconds: 360, openEnded: true, maxLevel: 7 },
  generate: generateGap,
  View: GapView,
  score: (item, a) => ({ points: a === item.answer ? 1 : 0, correct: a === item.answer, detail: { topic: `${item.size}×${item.size}` } }),
  testLevel: steps(7),
  prompt: (item) => `${item.size}×${item.size} grid, answer ${SYM_NAME[item.answer]}`,
  answerText: (_i, a) => (a != null ? SYM_NAME[a] : 'no answer'),
  Review: ({ item, answer }) => (
    <div className="row gap wrap">
      <GapGrid item={item} fill={item.answer} />
      {answer !== item.answer && <span className="small">You: {answer != null ? SYM_NAME[answer] : 'no answer'}</span>}
    </div>
  ),
  feedbackMs: 900,
};
