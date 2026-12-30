import { useEffect, useRef, useState } from 'react';
import type { GameModule, ViewProps } from '../types';
import { useKeys } from '../../lib/hooks';
import { mixSeed } from '../../lib/rng';
import { McqReview, McqView } from '../shared/Mcq';
import { generateCode, generateFlip, generateOdds, generateQuick, generateSeq, parseNumber, seqIsRight, type CodeItem, type FlipItem, type OddsItem, type QuickItem, type SeqItem } from './gen';

const steps = (max: number) => (round: number, rounds: number) => Math.min(max, 1 + Math.floor((round * max) / rounds));
const PENALTY = '+1 for a right answer, −1 for a wrong one, 0 for a skip. Skip when you would only be guessing.';
/** +1 right, −1 wrong, 0 skipped or out of time. */
const marked = (right: boolean, answered: boolean, topic: string) => ({ points: right ? 1 : answered ? -1 : 0, correct: right, detail: { topic, skipped: !answered } });

/* ---------- Next Number ---------- */

function SeqView({ item, submit, report, active, reveal, review }: ViewProps<SeqItem, string>) {
  const [text, setText] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const ok = parseNumber(text) != null;
  return (
    <form
      className="center-col"
      onSubmit={(e) => {
        e.preventDefault();
        if (active && ok) submit(text.trim());
      }}
    >
      <p className="game-prompt">What comes next?</p>
      <div className="seq">
        {item.shown.map((s, i) => (
          <span key={i}>{s.replace('-', '−')}</span>
        ))}
        <span className="seq-q">{reveal ? item.answer.replace('-', '−') : '?'}</span>
      </div>
      <div className="row gap wrap" style={{ justifyContent: 'center' }}>
        <input
          id="seq-answer"
          ref={ref}
          className="answer-input"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            report(parseNumber(e.target.value) != null ? e.target.value.trim() : '');
          }}
          disabled={!active}
          inputMode="text"
          autoComplete="off"
          aria-label="Next number"
          placeholder="e.g. 42 or 5/8"
        />
        <button className="btn btn-primary" disabled={!active || !ok}>
          Submit <kbd>Enter</kbd>
        </button>
        <button type="button" className="btn" disabled={!active} onClick={() => submit('')}>
          Skip
        </button>
      </div>
      {review && <div className="mcq-explain">Rule: {item.rule}.</div>}
    </form>
  );
}

export const nextNumber: GameModule<SeqItem, string> = {
  id: 'next-number',
  name: 'Next Number',
  section: 'trading',
  family: 'trading',
  blurb: 'Find the rule in a number sequence and type the next term. Wrong answers cost a point.',
  howTo: [
    'Write the differences first. If they show nothing, take the differences of those.',
    'Growing fast? Try ratios, then “last one × something ± something”.',
    'Going up and down, or eight terms long? Try two sequences taking turns.',
    'Still stuck? See if each term is built from the two before it.',
    PENALTY + ' 26 questions in 25 minutes.',
  ],
  seenAt: 'Optiver (where it is called NumberLogic).',
  fidelityNote: 'The 26 questions, 25 minutes and −1 marking come from candidate reports. The real test lets you move between questions; this one serves them in order.',
  config: { rounds: 26, totalSeconds: 1500, maxLevel: 5 },
  generate: generateSeq,
  View: SeqView,
  score: (item, a) => marked(seqIsRight(item, a), !!a, item.kind),
  testLevel: steps(5),
  prompt: (item) => `${item.shown.join(', ')}, ? = ${item.answer} (${item.rule})`,
  answerText: (_i, a) => a || 'skipped',
  explainAfter: true,
  feedbackMs: 1100,
};

/* ---------- Odds On ---------- */

const SKIP = -1;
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
  blurb: 'Dice, cards, coins and bets: estimate the probability or value and pick the closest option.',
  howTo: [
    'You want the closest option, not the exact answer, so round early.',
    '“At least one” means 1 minus the chance of none.',
    'For expected value, multiply each result by its chance and add them up.',
    'If the game can restart, call the answer E and write an equation with E on both sides.',
    PENALTY + ' 30 questions × 90 seconds. No calculator.',
  ],
  seenAt: 'Optiver (where it is called Beat the Odds). IMC, SIG and Akuna ask similar questions in interviews.',
  fidelityNote: 'Reports vary between 20 and 30 questions, and between 50 and 90 seconds each.',
  config: { rounds: 30, perRoundSeconds: 90, maxLevel: 4 },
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
  useKeys(active, { ...Object.fromEntries(item.options.map((_, i) => [String(i + 1), () => choose(i)])), ' ': () => active && submit(SKIP) });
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
      <button className="btn btn-ghost" onClick={() => submit(SKIP)} disabled={!active}>
        Skip <kbd>Space</kbd>
      </button>
    </div>
  );
}

export const quick80: GameModule<QuickItem, number> = {
  id: 'quick-80',
  name: 'Quick 80',
  section: 'trading',
  family: 'trading',
  blurb: '80 sums in 8 minutes: whole numbers, decimals, fractions and percentages. No calculator.',
  howTo: [
    'Six seconds each on average. Keys 1 to 4 to answer, Space to skip.',
    'Check the last digit first: it often rules out two options.',
    '÷ 0.25 is × 4, ÷ 0.2 is × 5, and 35% of 80 is 80% of 35.',
    'When the ? comes first, undo the sum: ? − 17 = 40 means 40 + 17.',
    PENALTY,
  ],
  seenAt: 'Optiver and other trading firms (known as 80 in 8).',
  fidelityNote: 'The −1 for a wrong answer follows candidate reports. Check the marking rules in your invite.',
  config: { rounds: 80, totalSeconds: 480, maxLevel: 5 },
  generate: generateQuick,
  View: QuickView,
  score: (item, a) => marked(a === item.answer, a != null && a !== SKIP, item.kind),
  testLevel: steps(5),
  prompt: (item) => `${item.text.replace('?', `[${item.options[item.answer]}]`)}`,
  answerText: (item, a) => (a == null || a === SKIP ? 'skipped' : item.options[a]),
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
  blurb: 'Find the exact copy of a code among five near-identical ones, faster every round.',
  howTo: [
    'One option is identical. The rest differ by one character or by two swapped.',
    'Split the code into chunks of three and compare chunk by chunk.',
    'Watch for O and 0, B and 8, S and 5, I and 1.',
    '30 rounds. The time per round falls from 8 seconds to 3. Keys 1 to 5.',
  ],
  seenAt: 'Optiver’s Zap-N games (Code Compare).',
  fidelityNote: 'Candidates say the real one gets faster still by the end.',
  config: { rounds: 30, perRoundSeconds: Array.from({ length: 30 }, (_, i) => +(8 - (i * 5) / 29).toFixed(1)), maxLevel: 8 },
  generate: generateCode,
  View: CodeView,
  score: (item, a) => ({ points: a === item.answer ? 1 : 0, correct: a === item.answer }),
  testLevel: steps(8),
  prompt: (item) => item.target,
  answerText: (item, a) => (a != null ? item.options[a] : 'no answer'),
  feedbackMs: 350,
};

/* ---------- Rule Flip ---------- */

const RULE = { arrow: 'ARROW: which way does it point?', number: 'NUMBER: odd ← or even →', opposite: 'OPPOSITE: press against the arrow' };
function FlipView({ item, submit, active, reveal }: ViewProps<FlipItem, 'L' | 'R'>) {
  const choose = (a: 'L' | 'R') => active && submit(a);
  useKeys(active, { ArrowLeft: () => choose('L'), ArrowRight: () => choose('R') });
  return (
    <div className="center-col">
      <div className={'flip-rule ' + item.rule}>{RULE[item.rule]}</div>
      <div className={'flip-card' + (reveal ? (reveal.correct ? ' good' : ' bad') : '')}>
        <span className="flip-arrow">{item.arrow === 'L' ? '⬅' : '➡'}</span>
        <span className="flip-num">{item.text}</span>
      </div>
      <div className="row gap">
        <button className="btn btn-big" onClick={() => choose('L')} disabled={!active}>
          ← Left / odd
        </button>
        <button className="btn btn-big" onClick={() => choose('R')} disabled={!active}>
          Right / even →
        </button>
      </div>
    </div>
  );
}

export const ruleFlip: GameModule<FlipItem, 'L' | 'R'> = {
  id: 'rule-flip',
  name: 'Rule Flip',
  section: 'reaction',
  family: 'trading',
  blurb: 'An arrow and a number, and a rule that keeps changing. Answer before the clock does.',
  howTo: [
    'Read the coloured rule first, every time.',
    'ARROW: press the way it points. NUMBER: press left for odd, right for even. OPPOSITE: press against the arrow.',
    'For sums, odd + even is odd, and anything else is even. You never need the total.',
    '40 rounds. The time per round falls from 3.5 to 1.6 seconds. Keys ← and →.',
  ],
  seenAt: 'Optiver’s Zap-N games (The Switch) and task-switching games in other batteries.',
  config: { rounds: 40, perRoundSeconds: Array.from({ length: 40 }, (_, i) => +(3.5 - (i * 1.9) / 39).toFixed(2)), maxLevel: 5 },
  generate: generateFlip,
  View: FlipView,
  score: (item, a) => ({ points: a === item.key ? 1 : 0, correct: a === item.key, detail: { topic: item.rule } }),
  testLevel: steps(5),
  prompt: (item) => `${item.rule}: ${item.arrow === 'L' ? '←' : '→'} ${item.text}`,
  answerText: (_i, a) => (a ? (a === 'L' ? 'left' : 'right') : 'no answer'),
  feedbackMs: 300,
};
