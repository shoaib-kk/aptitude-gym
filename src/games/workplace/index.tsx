import { useState } from 'react';
import type { GameModule, ViewProps } from '../types';
import { useKeys } from '../../lib/hooks';
import { makeRng } from '../../lib/rng';
import { pickFresh } from '../shared/Mcq';
import bank from '../../data/work-call.json';

interface BankItem {
  id: string;
  difficulty: number;
  scenario: string;
  /** Listed from most to least effective. */
  options: string[];
  reason: string;
}
export interface WorkItem {
  id: string;
  difficulty: number;
  scenario: string;
  options: string[];
  /** rank[i] = our rank for shown option i, 0 = most effective. */
  rank: number[];
  reason: string;
}
const BANK = bank as BankItem[];
const recent: string[] = [];

export function generateWork(level: number, seed: number): WorkItem {
  const rng = makeRng(seed);
  const b = pickFresh(rng, BANK.filter((x) => x.difficulty === Math.min(3, Math.max(1, level))), recent, 24);
  const order = rng.shuffle([0, 1, 2, 3]);
  return { id: b.id, difficulty: b.difficulty, scenario: b.scenario, options: order.map((i) => b.options[i]), rank: order, reason: b.reason };
}
/** Of the six pairs of options, how many are the right way round. `order` lists option indexes, best first. */
export function pairsRight(item: WorkItem, order: number[] | undefined): number {
  if (!order || order.length !== 4) return 0;
  let n = 0;
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (item.rank[order[i]] < item.rank[order[j]]) n++;
  return n;
}

function WorkView({ item, submit, report, active, reveal, review }: ViewProps<WorkItem, number[]>) {
  const [order, setOrder] = useState<number[]>([]);
  const tap = (i: number) => {
    if (!active) return;
    const next = order.includes(i) ? order.filter((x) => x !== i) : [...order, i];
    setOrder(next);
    report(next);
  };
  const send = () => active && order.length === 4 && submit(order);
  useKeys(active, { ...Object.fromEntries([0, 1, 2, 3].map((i) => [String(i + 1), () => tap(i)])), Enter: send });
  const shown = reveal ? [0, 1, 2, 3].sort((a, b) => item.rank[a] - item.rank[b]) : [0, 1, 2, 3];
  return (
    <div className="mcq">
      <p className="mcq-scenario">{item.scenario}</p>
      <p className="mcq-question">{reveal ? 'Most to least effective' : 'Tap the responses in order, from most to least effective'}</p>
      <div className="mcq-options">
        {shown.map((i) => {
          const mine = order.indexOf(i);
          const right = item.rank[i];
          return (
            <button key={i} className={'btn mcq-option' + (reveal ? (mine === right ? ' btn-good' : ' btn-bad') : mine >= 0 ? ' btn-chosen' : '')} onClick={() => tap(i)} disabled={!active}>
              <span className="rank-badge">{reveal ? right + 1 : mine >= 0 ? mine + 1 : ''}</span>
              <span>
                {item.options[i]}
                {reveal && mine !== right && <small> (you: {mine >= 0 ? mine + 1 : 'not ranked'})</small>}
              </span>
            </button>
          );
        })}
      </div>
      {!reveal && (
        <div className="game-actions">
          <button className="btn btn-primary" onClick={send} disabled={!active || order.length < 4}>
            Submit order
          </button>
        </div>
      )}
      {review && <div className="mcq-explain">{item.reason}</div>}
    </div>
  );
}

export const workCall: GameModule<WorkItem, number[]> = {
  id: 'work-call',
  name: 'Work Call',
  section: 'judgement',
  family: 'workplace',
  blurb: 'A situation at work and four ways to respond: rank them all. Copies the Cappfinity ranking format.',
  howTo: [
    'Tap the best response first, then the next, down to the worst. Tap again to undo.',
    'Strong responses act early, tell the people affected, and bring a suggestion.',
    'Weak ones hide the problem, go around someone or hand it off.',
    'Find the best and the worst first. The middle two are usually the close call.',
    'You get a point for each pair in the right order, up to 6. It counts as right at 5 or more.',
    'Read the employer’s values page before a real one: the best answer is judged against those.',
  ],
  seenAt: 'Cappfinity (EY, Grant Thornton, Urbis). It also asks you to rate each response, or to pick only the most and least effective.',
  fidelityNote: 'The rankings are our own judgement, with reasons given. Employers score against their own values, so close calls can go the other way.',
  config: { rounds: 12, maxLevel: 3 },
  generate: generateWork,
  View: WorkView,
  score: (item, a) => {
    const n = pairsRight(item, a);
    return { points: n, correct: n >= 5, detail: { id: item.id, difficulty: item.difficulty, pairs: n } };
  },
  testLevel: (round) => 1 + (round % 3),
  prompt: (item) => `${item.id}: ${item.scenario}`,
  answerText: (item, a) => (a?.length ? `${pairsRight(item, a)} of 6 pairs in order` : 'no answer'),
  Review: ({ item, answer }) => (
    <div className="small">
      <p style={{ margin: '0 0 4px' }}>{item.scenario}</p>
      <ol style={{ margin: 0 }}>
        {[0, 1, 2, 3]
          .sort((a, b) => item.rank[a] - item.rank[b])
          .map((i) => (
            <li key={i}>
              {item.options[i]} <span className="muted">(you: {answer && answer.includes(i) ? answer.indexOf(i) + 1 : '–'})</span>
            </li>
          ))}
      </ol>
      <p className="muted" style={{ margin: '4px 0 0' }}>{item.reason}</p>
    </div>
  ),
  explainAfter: true,
  feedbackMs: 3500,
};

/* ---------- Most and Least (Amberjack) ---------- */

/** Option indexes chosen as most and least effective. */
export interface EndsAnswer {
  most: number | null;
  least: number | null;
}
function EndsView({ item, submit, report, active, reveal, review }: ViewProps<WorkItem, EndsAnswer>) {
  const [a, setA] = useState<EndsAnswer>({ most: null, least: null });
  const mark = (k: 'most' | 'least', i: number) => {
    if (!active) return;
    const other = k === 'most' ? 'least' : 'most';
    const next = { ...a, [k]: a[k] === i ? null : i, [other]: a[other] === i ? null : a[other] };
    setA(next);
    report(next);
  };
  const ready = a.most != null && a.least != null;
  const box = (k: 'most' | 'least', i: number) => {
    const key = item.rank[i] === (k === 'most' ? 0 : 3);
    const on = a[k] === i;
    return (
      <button className={'tick' + (reveal ? (key ? ' good' : on ? ' bad' : '') : on ? ' on' : '')} onClick={() => mark(k, i)} disabled={!active} aria-pressed={on} aria-label={`${k === 'most' ? 'Most' : 'Least'} effective: response ${i + 1}`}>
        {on || (reveal && key) ? '✓' : ''}
      </button>
    );
  };
  return (
    <div className="ends">
      <p className="mcq-scenario">{item.scenario}</p>
      <div>
        <div className="ends-row ends-head">
          <span>Response</span>
          <span>Most effective</span>
          <span>Least effective</span>
        </div>
        {item.options.map((o, i) => (
          <div key={i} className="ends-row">
            <span>{o}</span>
            {box('most', i)}
            {box('least', i)}
          </div>
        ))}
        {!reveal && (
          <div className="game-actions">
            <button className="btn btn-primary" onClick={() => active && ready && submit(a)} disabled={!active || !ready}>
              Next question
            </button>
          </div>
        )}
        {review && <div className="mcq-explain">{item.reason}</div>}
      </div>
    </div>
  );
}
export const mostLeast: GameModule<WorkItem, EndsAnswer> = {
  id: 'most-least',
  name: 'Most and Least',
  section: 'judgement',
  family: 'workplace',
  blurb: 'A situation at work and four responses: mark the most and the least effective. Copies the Amberjack format.',
  howTo: [
    'Tick one response as most effective and a different one as least effective. You need both.',
    'The least effective is usually easier to spot, so rule it out first.',
    'Strong responses act early, tell the people affected, and bring a suggestion. Weak ones hide the problem or hand it off.',
    'There is no countdown, but the real one records how long you take. Aim for about a minute each.',
    'Read the employer’s values page before a real one: the best answer is judged against those.',
  ],
  seenAt: 'NAB, CSL and AustralianSuper (Amberjack).',
  fidelityNote:
    'A guide describes 12 of these, then 10 emails to answer and video questions. The emails are not here yet. The key is our own judgement, with reasons given, so close calls can go the other way.',
  config: { rounds: 12, maxLevel: 3 },
  generate: generateWork,
  View: EndsView,
  score: (item, a) => {
    const n = (a?.most != null && item.rank[a.most] === 0 ? 1 : 0) + (a?.least != null && item.rank[a.least] === 3 ? 1 : 0);
    return { points: n, correct: n === 2, detail: { id: item.id, difficulty: item.difficulty } };
  },
  testLevel: (round) => 1 + (round % 3),
  prompt: (item) => `${item.id}: ${item.scenario}`,
  answerText: (item, a) => (!a || (a.most == null && a.least == null) ? 'no answer' : `most: ranked ${a.most != null ? item.rank[a.most] + 1 : '–'}, least: ranked ${a.least != null ? item.rank[a.least] + 1 : '–'}`),
  Review: ({ item, answer }) => (
    <div className="small">
      <p style={{ margin: '0 0 4px' }}>{item.scenario}</p>
      <p style={{ margin: 0 }}>
        <strong>Most:</strong> {item.options[item.rank.indexOf(0)]} {answer?.most === item.rank.indexOf(0) ? '✓' : ''}
      </p>
      <p style={{ margin: 0 }}>
        <strong>Least:</strong> {item.options[item.rank.indexOf(3)]} {answer?.least === item.rank.indexOf(3) ? '✓' : ''}
      </p>
      <p className="muted" style={{ margin: '4px 0 0' }}>{item.reason}</p>
    </div>
  ),
  explainAfter: true,
  feedbackMs: 3000,
};
