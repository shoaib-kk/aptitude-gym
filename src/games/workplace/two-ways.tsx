import { useState } from 'react';
import type { GameModule, ViewProps } from '../types';
import { useKeys } from '../../lib/hooks';
import { makeRng } from '../../lib/rng';

/** Five broad work styles, each with ten ways of putting it. None is better than another. */
export const STYLES = [
  { name: 'Working with people', lines: ['I bring people together', 'I enjoy meeting new people', 'I check how others are going', 'I share credit freely', 'I talk ideas through aloud', 'I make newcomers feel welcome', 'I listen before I speak', 'I ask others for their view', 'I look after customers first', 'I like working in a group'] },
  { name: 'Planning and detail', lines: ['I plan before I start', 'I check my work twice', 'I keep a tidy to-do list', 'I finish ahead of time', 'I follow the process', 'I notice small mistakes', 'I keep careful notes', 'I break big jobs into steps', 'I keep my promises on dates', 'I like clear instructions'] },
  { name: 'Ideas and learning', lines: ['I try new ways of working', 'I ask why things are done', 'I enjoy learning new tools', 'I like open-ended problems', 'I read about new ideas', 'I question old habits', 'I enjoy a blank page', 'I connect ideas from elsewhere', 'I like to experiment', 'I look for a smarter way'] },
  { name: 'Drive and leading', lines: ['I take charge when needed', 'I set myself hard goals', 'I like to compete', 'I decide quickly', 'I speak up first', 'I push for a better result', 'I enjoy being responsible', 'I keep a group moving', 'I go after new chances', 'I like to persuade people'] },
  { name: 'Staying steady', lines: ['I stay calm under pressure', 'I bounce back quickly', 'I take feedback well', 'I adapt when plans change', 'I keep going when it is hard', 'I stay patient', 'I do not dwell on mistakes', 'I keep things in proportion', 'I am the same on busy days', 'I handle surprises well'] },
] as const;

export interface PairItem {
  /** [style, line] on the left and right of each pair. */
  pairs: [[number, number], [number, number]][];
}
export function generatePairs(_level: number, seed: number): PairItem {
  const rng = makeRng(seed);
  const combos: [number, number][] = [];
  for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) combos.push([a, b]);
  const decks = STYLES.map((s) => [...rng.shuffle(s.lines.map((_, i) => i)), ...rng.shuffle(s.lines.map((_, i) => i))]);
  // Every two styles meet five times: that is what makes answers easy to check for consistency.
  const pairs = rng.shuffle([0, 1, 2, 3, 4].flatMap(() => combos)).map(([a, b]) => {
    const l: [number, number] = [a, decks[a].pop()!];
    const r: [number, number] = [b, decks[b].pop()!];
    return (rng.chance(0.5) ? [l, r] : [r, l]) as [[number, number], [number, number]];
  });
  return { pairs };
}
/** Share of meetings between the same two styles that went the usual way, from 0.6 (random) to 1. */
export function pairSummary(item: PairItem, picks: number[]): { counts: number[]; consistency: number } {
  const counts = STYLES.map(() => 0);
  const won: Record<string, number[]> = {};
  picks.forEach((side, i) => {
    const [l, r] = item.pairs[i];
    const w = side === 0 ? l[0] : r[0];
    counts[w]++;
    (won[[l[0], r[0]].sort().join('')] ??= []).push(w);
  });
  const all = Object.values(won);
  const usual = all.reduce((a, xs) => a + Math.max(...STYLES.map((_, k) => xs.filter((x) => x === k).length)), 0);
  return { counts, consistency: picks.length ? usual / picks.length : 0 };
}

const ART = ['#e8590c', '#1c7ed6', '#7048e8', '#c2255c', '#2b8a3e'];
/** Small scenes in place of the real game's photographs. */
function Scene({ style }: { style: number }) {
  const c = ART[style];
  const person = (x: number, f: string) => (
    <g transform={`translate(${x} 0)`}>
      <circle cy={34} r={11} fill={f} />
      <path d="M-18 76Q-18 49 0 49T18 76Z" fill={f} />
    </g>
  );
  return (
    <svg viewBox="0 0 160 90" aria-hidden>
      <rect width={160} height={90} fill={c} opacity={0.14} />
      {style === 0 && [person(48, c), person(80, '#343a46'), person(112, c)].map((p, i) => <g key={i}>{p}</g>)}
      {style === 1 && (
        <g>
          <rect x={52} y={14} width={56} height={64} rx={5} fill="#fff" stroke={c} strokeWidth={3} />
          {[28, 43, 58].map((y) => (
            <g key={y}>
              <path d={`M60 ${y}l4 4 7-8`} stroke={c} strokeWidth={3} fill="none" />
              <path d={`M77 ${y}H99`} stroke="#343a46" strokeWidth={3} />
            </g>
          ))}
        </g>
      )}
      {style === 2 && (
        <g>
          <path d="M80 14a22 22 0 0 1 13 40q-3 3-3 8H70q0-5-3-8A22 22 0 0 1 80 14Z" fill="#ffd43b" stroke={c} strokeWidth={3} />
          <path d="M71 68H89M74 75H86" stroke="#343a46" strokeWidth={4} />
        </g>
      )}
      {style === 3 && (
        <g>
          <path d="M22 80 66 28 84 50 104 22 142 80Z" fill={c} />
          <path d="M104 24V6l18 6-18 7" fill="#ffd43b" stroke="#343a46" strokeWidth={2.5} />
        </g>
      )}
      {style === 4 && (
        <g>
          <circle cx={112} cy={28} r={11} fill="#ffd43b" />
          <path d="M12 62q17-12 34 0t34 0 34 0 34 0V84H12Z" fill={c} />
          <path d="M56 56H100L91 68H65ZM78 53V26l18 24Z" fill="#343a46" />
        </g>
      )}
    </svg>
  );
}

function PairView({ item, submit, report, active, practice }: ViewProps<PairItem, number[]>) {
  const [picks, setPicks] = useState<number[]>([]);
  const n = practice ? 5 : item.pairs.length;
  const i = Math.min(picks.length, n - 1);
  const choose = (side: number) => {
    if (!active || picks.length >= n) return;
    const next = [...picks, side];
    setPicks(next);
    report(next);
    if (next.length === n) submit(next);
  };
  useKeys(active, { ArrowLeft: () => choose(0), ArrowRight: () => choose(1) });
  return (
    <div className="center-col">
      <p className="game-prompt">Which is more like you?</p>
      <div className="pair">
        {item.pairs[i].map(([style, line], side) => (
          <button key={`${i}-${side}`} onClick={() => choose(side)} disabled={!active}>
            <Scene style={style} />
            <strong>{STYLES[style].lines[line]}</strong>
          </button>
        ))}
      </div>
      <p className="muted small" style={{ margin: 0 }}>
        {picks.length} of {n} · keys ← and →
      </p>
    </div>
  );
}

export const twoWays: GameModule<PairItem, number[]> = {
  id: 'two-ways',
  demoAnswer: () => 'Either one is fine. Pick the one more like you',
  demoMs: 1800,
  name: 'Two Ways',
  section: 'judgement',
  family: 'platform',
  blurb: 'Two pictures, two ways of working: pick the one more like you, 50 times. Copies Portrait.',
  howTo: [
    'Pick the picture that is more like you. There are no right answers, and both options are always positive.',
    '50 pairs in 5 minutes gives you 6 seconds each. Go with your first reaction.',
    'Answer honestly. The same styles keep meeting each other, so guessing what the bank wants makes your answers contradict themselves.',
    'Before a real one, think of how you are at work or uni, not at home, and keep that picture for all 50.',
    'The summary shows which styles you leaned to, and how steady you were.',
  ],
  seenAt: 'ANZ, where a 2026 candidate named Portrait as one of four games. A CommBank candidate mentions it too.',
  fidelityNote: 'The real game uses photographs. The styles, wording and summary here are our own, and this is not a personality test.',
  unscored: true,
  config: { rounds: 1, totalSeconds: 300, maxLevel: 1 },
  generate: generatePairs,
  View: PairView,
  score: (item, a) => {
    const s = pairSummary(item, a ?? []);
    return { points: a?.length ?? 0, correct: (a?.length ?? 0) >= 50, detail: { ...s } };
  },
  prompt: () => '50 pairs. Score is how many you answered.',
  answerText: (item, a) => {
    if (!a?.length) return 'not started';
    const s = pairSummary(item, a);
    const top = s.counts.map((c, i) => [c, STYLES[i].name] as const).sort((x, y) => y[0] - x[0]);
    return `${a.length} answered. Leaned to ${top[0][1].toLowerCase()} and ${top[1][1].toLowerCase()}. ${Math.round(s.consistency * 100)}% consistent`;
  },
  Review: ({ item, answer }) => {
    const s = pairSummary(item, answer ?? []);
    return (
      <div>
        {STYLES.map((t, i) => (
          <div key={t.name} className="report-row">
            <strong>{t.name}</strong>
            <div className="bar">
              <div style={{ width: `${(s.counts[i] / 20) * 100}%` }} />
            </div>
            <span className="report-num">{s.counts[i]}/20</span>
          </div>
        ))}
        <p className="small muted">
          {Math.round(s.consistency * 100)}% consistent: how often the same style won when the same two met. Guessing at random lands around 70%.
        </p>
      </div>
    );
  },
};
