import { useState } from 'react';
import type { GameModule, ViewProps } from '../types';
import { useKeys } from '../../lib/hooks';
import { mixSeed } from '../../lib/rng';
import { McqReview, McqView } from '../shared/Mcq';
import { generateCode, generateOdds, generateQuick, generateSeq, type CodeItem, type OddsItem, type QuickItem, type SeqItem } from './gen';

const steps = (max: number) => (round: number, rounds: number) => Math.min(max, 1 + Math.floor((round * max) / rounds));
const PENALTY = '+1 for a right answer, −1 for a wrong one, 0 for a skip. Skip when you would only be guessing.';
/** +1 right, −1 wrong, 0 skipped or out of time. */
const marked = (right: boolean, answered: boolean, topic: string) => ({ points: right ? 1 : answered ? -1 : 0, correct: right, detail: { topic, skipped: !answered } });

/* ---------- Next Number (NumberLogic) ---------- */

const SKIP = -1;
const isSkip = (a: number | undefined) => a === SKIP;
const minus = (t: string) => t.replace('-', '−');

function SeqView({ item, submit, active, reveal, review }: ViewProps<SeqItem, number>) {
  const [chosen, setChosen] = useState<number | null>(null);
  const choose = (i: number) => {
    if (!active) return;
    setChosen(i);
    submit(i);
  };
  useKeys(active, Object.fromEntries(item.options.map((_, i) => [String(i + 1), () => choose(i)])));
  return (
    <div className="center-col">
      <p className="game-prompt">What comes next?</p>
      <div className="seq">
        {item.shown.map((s, i) => (
          <span key={i}>{minus(s)}</span>
        ))}
        <span className="seq-q">{reveal ? minus(item.answer) : '?'}</span>
      </div>
      <div className="row gap wrap" style={{ justifyContent: 'center' }}>
        {item.options.map((o, i) => (
          <button key={i} className={'btn btn-big' + (reveal ? (i === item.key ? ' btn-good' : i === chosen ? ' btn-bad' : '') : '')} onClick={() => choose(i)} disabled={!active}>
            {minus(o)}
            <kbd>{i + 1}</kbd>
          </button>
        ))}
      </div>
      <button className="btn btn-ghost" disabled={!active} onClick={() => submit(SKIP)}>
        Skip for now
      </button>
      {review && <div className="mcq-explain">Rule: {item.rule}.</div>}
    </div>
  );
}

export const nextNumber: GameModule<SeqItem, number> = {
  id: 'next-number',
  name: 'Next Number',
  section: 'trading',
  family: 'trading',
  blurb: 'Find the rule in a number sequence and pick the next term from five. Copies NumberLogic.',
  howTo: [
    'Write the differences first. If they show nothing, take the differences of those.',
    'Growing fast? Try ratios, then “last one × something ± something”.',
    'Going up and down? Try two sequences taking turns.',
    'Skipped questions come round once more at the end, so skip early and spend your time where you can score.',
    PENALTY + ' 26 questions in 25 minutes. A calculator and paper are allowed.',
  ],
  seenAt: 'Optiver.',
  fidelityNote: 'In the real test you can also go back and change answers. Here you can only return to the ones you skipped. A prep site calls 15 a safe score.',
  config: { rounds: 26, totalSeconds: 1500, maxLevel: 5, revisit: true },
  generate: generateSeq,
  isSkip,
  View: SeqView,
  score: (item, a) => marked(a === item.key, a != null && a !== SKIP, item.kind),
  testLevel: steps(5),
  prompt: (item) => `${item.shown.join(', ')}, ? = ${item.answer} (${item.rule})`,
  answerText: (item, a) => (a == null || a === SKIP ? 'skipped' : item.options[a]),
  explainAfter: true,
  feedbackMs: 1100,
};

/* ---------- Odds On ---------- */

const recentOdds: string[] = [];
/** Some classics have no numbers to vary, so do not serve one again within the same sitting. */
function freshOdds(level: number, seed: number): OddsItem {
  let item = generateOdds(level, seed);
  for (let k = 1; k < 15 && recentOdds.includes(item.prompt); k++) item = generateOdds(level, mixSeed(seed, k));
  recentOdds.push(item.prompt);
  if (recentOdds.length > 40) recentOdds.shift();
  return item;
}
export const oddsOn: GameModule<OddsItem, number> = {
  id: 'odds-on',
  name: 'Odds On',
  section: 'trading',
  family: 'trading',
  blurb: 'Dice, cards, coins and bets: estimate the probability or value and pick the closest option. Copies Beat the Odds.',
  howTo: [
    'You want the closest option, not the exact answer, so round early.',
    '“At least one” means 1 minus the chance of none.',
    'For expected value, multiply each result by its chance and add them up.',
    'If the game can restart, call the answer E and write an equation with E on both sides.',
    PENALTY + ' 20 questions × 90 seconds. You cannot go back.',
  ],
  seenAt: 'Optiver.',
  fidelityNote: 'The latest guide says 20 questions. Older reports say up to 30.',
  config: { rounds: 20, perRoundSeconds: 90, maxLevel: 4 },
  generate: freshOdds,
  View: (p: ViewProps<OddsItem, number>) => (
    <div>
      <McqView {...p} />
      <div className="game-actions">
        <button className="btn" disabled={!p.active} onClick={() => p.submit(SKIP)}>
          Skip
        </button>
      </div>
    </div>
  ),
  score: (item, a) => marked(a === item.answer, a != null && a !== SKIP, item.topic),
  testLevel: steps(4),
  prompt: (item) => item.prompt,
  answerText: (item, a) => (a == null || a === SKIP ? 'skipped' : item.options[a]),
  Review: (p) => <McqReview {...p} answer={p.answer === SKIP ? undefined : p.answer} />,
  explainAfter: true,
  feedbackMs: 1100,
};

/* ---------- Quick 80 ---------- */

function QuickView({ item, submit, active, reveal }: ViewProps<QuickItem, number>) {
  const [chosen, setChosen] = useState<number | null>(null);
  const choose = (i: number) => {
    if (!active) return;
    setChosen(i);
    submit(i);
  };
  useKeys(active, Object.fromEntries(item.options.map((_, i) => [String(i + 1), () => choose(i)])));
  return (
    <div className="center-col">
      <div className="quick-q">{item.text}</div>
      <div className="quick-opts">
        {item.options.map((o, i) => (
          <button key={i} className={'btn btn-big' + (reveal ? (i === item.answer ? ' btn-good' : i === chosen ? ' btn-bad' : '') : '')} onClick={() => choose(i)} disabled={!active}>
            {o}
            <kbd>{i + 1}</kbd>
          </button>
        ))}
      </div>
    </div>
  );
}

export const quick80: GameModule<QuickItem, number> = {
  id: 'quick-80',
  name: 'Quick 80',
  section: 'trading',
  family: 'trading',
  blurb: '80 sums in 8 minutes: whole numbers, decimals, fractions and percentages. Copies 80 in 8.',
  howTo: [
    'Six seconds each on average. Keys 1 to 4 to answer. You cannot skip or go back.',
    'Check the last digit first: it often rules out two options.',
    '÷ 0.25 is × 4, ÷ 0.2 is × 5, and 35% of 80 is 80% of 35.',
    'When the ? comes first, undo the sum: ? − 17 = 40 means 40 + 17.',
    '+1 for a right answer, −1 for a wrong one. Questions you never reach cost nothing here. Paper is allowed, a calculator is not.',
  ],
  seenAt: 'Optiver and other trading firms (known as 80 in 8).',
  config: { rounds: 80, totalSeconds: 480, maxLevel: 5 },
  generate: generateQuick,
  View: QuickView,
  score: (item, a) => marked(a === item.answer, a != null, item.kind),
  testLevel: steps(5),
  prompt: (item) => item.text.replace('?', `[${item.options[item.answer]}]`),
  answerText: (item, a) => (a == null ? 'no answer' : item.options[a]),
  feedbackMs: 250,
};

/* ---------- Code Match ---------- */

function CodeView({ item, submit, active, reveal }: ViewProps<CodeItem, number>) {
  const [chosen, setChosen] = useState<number | null>(null);
  const choose = (i: number) => {
    if (!active) return;
    setChosen(i);
    submit(i);
  };
  useKeys(active, Object.fromEntries(item.options.map((_, i) => [String(i + 1), () => choose(i)])));
  return (
    <div className="center-col">
      <div className="code-target">{item.target}</div>
      <div className="code-opts">
        {item.options.map((o, i) => (
          <button key={o} className={'btn' + (reveal ? (i === item.answer ? ' btn-good' : i === chosen ? ' btn-bad' : '') : '')} onClick={() => choose(i)} disabled={!active}>
            {o}
            <kbd>{i + 1}</kbd>
          </button>
        ))}
      </div>
    </div>
  );
}

export const codeMatch: GameModule<CodeItem, number> = {
  id: 'code-match',
  name: 'Code Match',
  section: 'reaction',
  family: 'trading',
  blurb: 'Find the exact copy of a 7-character code among four lookalikes. Copies CodeCompare.',
  howTo: [
    'One option is identical. The rest differ by one character or by two swapped.',
    'Split the code into chunks of three and compare chunk by chunk.',
    'Watch for O and 0, B and 8, S and 5, I and 1.',
    '30 rounds. The time per round falls from 5 seconds to 3. Keys 1 to 4.',
  ],
  seenAt: 'Optiver’s Zap-N games.',
  fidelityNote: 'Reports differ on the end speed: most say 3 seconds, a few say it drops to about one.',
  config: { rounds: 30, perRoundSeconds: Array.from({ length: 30 }, (_, i) => +(5 - (i * 2) / 29).toFixed(2)), maxLevel: 8 },
  generate: generateCode,
  View: CodeView,
  score: (item, a) => ({ points: a === item.answer ? 1 : 0, correct: a === item.answer }),
  testLevel: steps(8),
  prompt: (item) => item.target,
  answerText: (item, a) => (a != null ? item.options[a] : 'no answer'),
  feedbackMs: 350,
};

export { balloonBank, dialStop, figureOut, numberBox, pinCode, ruleFlip, shapeShift, skyTower } from './zap';
