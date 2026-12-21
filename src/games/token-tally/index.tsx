import { useState } from 'react';
import type { GameModule, ViewProps } from '../types';
import { useKeys } from '../../lib/hooks';
import { describePanel, generateTally, type Panel, type TallyAnswer, type TallyItem, type Token } from './gen';

const W = 260;
const H = 170;

function TokenSvg({ t, x, y }: { t: Token; x: number; y: number }) {
  const r = 22;
  return (
    <g transform={`translate(${x} ${y})`}>
      {t.dbl && <circle r={r + 7} fill="none" stroke="var(--accent)" strokeWidth={3} strokeDasharray="5 4" />}
      <circle r={r} fill={t.void ? '#e4e4e7' : '#f6c945'} stroke={t.void ? '#a1a1aa' : '#b7861c'} strokeWidth={2.5} />
      <text
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={20}
        fontWeight={700}
        fill={t.void ? '#a1a1aa' : '#5b3d00'}
      >
        {t.v}
      </text>
      {t.void && <line x1={-r + 4} y1={r - 4} x2={r - 4} y2={-r + 4} stroke="#71717a" strokeWidth={3} />}
    </g>
  );
}

export function PanelSvg({ panel, highlight }: { panel: Panel; highlight?: 'good' | 'bad' | null }) {
  const n = panel.tokens.length;
  const perRow = n <= 4 ? n : Math.ceil(n / 2);
  const rows = n <= 4 ? 1 : 2;
  const gap = 58;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="tally-panel" role="img" aria-label={`Panel: ${describePanel(panel)}`}>
      <rect
        x={3}
        y={3}
        width={W - 6}
        height={H - 6}
        rx={16}
        fill="var(--panel)"
        stroke={highlight === 'good' ? 'var(--good)' : highlight === 'bad' ? 'var(--bad)' : 'var(--line)'}
        strokeWidth={highlight ? 4 : 2}
      />
      {panel.mega && (
        <>
          <rect
            x={12}
            y={12}
            width={W - 24}
            height={H - 24}
            rx={12}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={4}
            strokeDasharray="10 6"
          />
          <text x={W - 22} y={30} textAnchor="end" fontSize={15} fontWeight={800} fill="var(--accent)">
            ×2
          </text>
        </>
      )}
      {panel.tokens.map((t, i) => {
        const row = rows === 1 ? 0 : i < perRow ? 0 : 1;
        const inRow = row === 0 ? Math.min(perRow, n) : n - perRow;
        const col = row === 0 ? i : i - perRow;
        const x = W / 2 + (col - (inRow - 1) / 2) * gap;
        const y = rows === 1 ? H / 2 : H / 2 + (row === 0 ? -30 : 30);
        return <TokenSvg key={i} t={t} x={x} y={y} />;
      })}
    </svg>
  );
}

const LABEL: Record<TallyAnswer, string> = { L: 'Left', E: 'Equal', R: 'Right' };

function View({ item, submit, active, reveal }: ViewProps<TallyItem, TallyAnswer>) {
  const [chosen, setChosen] = useState<TallyAnswer | null>(null);
  const choose = (a: TallyAnswer) => {
    if (!active) return;
    setChosen(a);
    submit(a);
  };
  useKeys(active, { ArrowLeft: () => choose('L'), ArrowDown: () => choose('E'), ArrowRight: () => choose('R') });

  const mark = (side: 'L' | 'R') => {
    if (!reveal) return null;
    return item.key === side || (item.key === 'E' && chosen === 'E') ? 'good' : chosen === side ? 'bad' : null;
  };
  const btnClass = (a: TallyAnswer) => {
    let c = 'btn btn-big';
    if (reveal) {
      if (a === item.key) c += ' btn-good';
      else if (a === chosen) c += ' btn-bad';
    } else if (a === chosen) c += ' btn-chosen';
    return c;
  };

  return (
    <div className="tally">
      <p className="game-prompt">Which set is worth more?</p>
      <div className="tally-panels">
        <div>
          <PanelSvg panel={item.left} highlight={mark('L')} />
          {reveal && <div className="tally-total">{item.lt}</div>}
        </div>
        <div>
          <PanelSvg panel={item.right} highlight={mark('R')} />
          {reveal && <div className="tally-total">{item.rt}</div>}
        </div>
      </div>
      <div className="tally-buttons">
        {(['L', 'E', 'R'] as const).map((a) => (
          <button key={a} className={btnClass(a)} onClick={() => choose(a)} disabled={!active}>
            {a === 'L' ? '◀ ' : a === 'E' ? '= ' : ''}
            {LABEL[a]}
            {a === 'R' ? ' ▶' : ''}
            <kbd>{a === 'L' ? '←' : a === 'E' ? '↓' : '→'}</kbd>
          </button>
        ))}
      </div>
    </div>
  );
}

export const tokenTally: GameModule<TallyItem, TallyAnswer> = {
  id: 'token-tally',
  name: 'Token Tally',
  section: 'numerical',
  family: 'cognitive',
  blurb: 'Two sets of tokens: pick the set worth more, or Equal. 5 seconds a round.',
  howTo: [
    'Each gold coin is worth its number. Add up each panel and pick the bigger one, or Equal.',
    'A grey coin with a line through it is void: it is worth 0, however big its number.',
    'A dashed ring round one coin doubles that coin.',
    'A dashed ring round a whole panel (marked ×2) doubles the whole panel total.',
    'Keys: ← Left, ↓ Equal, → Right. 35 rounds × 5 seconds; 3, 6 and 10 right in a row earn streak bonuses.',
  ],
  config: { rounds: 35, perRoundSeconds: 5, maxLevel: 12 },
  generate: generateTally,
  View,
  score: (item, answer) => {
    const correct = answer === item.key;
    return { points: correct ? 1 : 0, correct, detail: { key: item.key } };
  },
  bonus: (streak) => (streak >= 10 ? 3 : streak >= 6 ? 2 : streak >= 3 ? 1 : 0),
  testLevel: (round) => Math.min(12, 1 + Math.floor(round / 3)),
  prompt: (item) => `${describePanel(item.left)} | ${describePanel(item.right)}`,
  answerText: (_item, a) => (a ? LABEL[a] : 'no answer'),
  Review: ({ item, answer, outcome }) => (
    <div className="review-tally">
      <PanelSvg panel={item.left} highlight={item.key === 'L' ? 'good' : null} />
      <span className="review-vs">
        {item.lt} vs {item.rt}
        <br />
        <small>
          You: {answer ? LABEL[answer] : '—'} {outcome.correct ? '✓' : '✗'}
        </small>
      </span>
      <PanelSvg panel={item.right} highlight={item.key === 'R' ? 'good' : null} />
    </div>
  ),
  feedbackMs: 500,
};
