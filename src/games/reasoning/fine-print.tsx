import { useState } from 'react';
import type { GameModule, ViewProps } from '../types';
import { useKeys } from '../../lib/hooks';
import { makeRng } from '../../lib/rng';
import { pickFresh } from '../shared/Mcq';
import bank from '../../data/fine-print.json';

type Key = 'T' | 'F' | 'C';
interface Passage {
  id: string;
  difficulty: number;
  title: string;
  passage: string;
  statements: { text: string; key: Key; why: string }[];
}
export interface PrintItem {
  id: string;
  title: string;
  passage: string;
  /** Statement order for this passage, and which one this item asks. */
  order: number[];
  at: number;
  text: string;
  key: Key;
  why: string;
}
const BANK = bank as Passage[];
const recent: string[] = [];
export const KEY_TEXT: Record<Key, string> = { T: 'True', F: 'False', C: 'Cannot say' };
const KEYS: Key[] = ['T', 'F', 'C'];

function make(p: Passage, order: number[], at: number): PrintItem {
  const s = p.statements[order[at]];
  return { id: `${p.id}.${order[at] + 1}`, title: p.title, passage: p.passage, order, at, text: s.text, key: s.key, why: s.why };
}
export function generatePrint(level: number, seed: number): PrintItem {
  const rng = makeRng(seed);
  const p = pickFresh(rng, BANK.filter((x) => x.difficulty === Math.min(3, Math.max(1, level))), recent, 12);
  return make(p, rng.shuffle([0, 1, 2, 3]), 0);
}
/** Four statements on one passage, then a new passage, as in the real tests. */
export function followPrint(level: number, seed: number, prev: PrintItem): PrintItem {
  if (prev.at >= 3) return generatePrint(level, seed);
  return make(BANK.find((p) => p.id === prev.id.split('.')[0])!, prev.order, prev.at + 1);
}

function PrintView({ item, submit, active, reveal, review }: ViewProps<PrintItem, Key>) {
  const [chosen, setChosen] = useState<Key | null>(null);
  const choose = (k: Key) => {
    if (!active) return;
    setChosen(k);
    submit(k);
  };
  useKeys(active, { '1': () => choose('T'), '2': () => choose('F'), '3': () => choose('C'), t: () => choose('T'), f: () => choose('F'), c: () => choose('C') });
  return (
    <div className="mcq">
      <div className="mcq-scenario">
        <strong>{item.title}</strong>
        <p style={{ margin: '6px 0 0' }}>{item.passage}</p>
      </div>
      <p className="muted small" style={{ margin: '0 0 2px' }}>
        Statement {item.at + 1} of 4 on this passage
      </p>
      <p className="mcq-question">{item.text}</p>
      <div className="row gap wrap">
        {KEYS.map((k, i) => (
          <button key={k} className={'btn btn-big' + (reveal ? (k === item.key ? ' btn-good' : k === chosen ? ' btn-bad' : '') : '')} onClick={() => choose(k)} disabled={!active}>
            {KEY_TEXT[k]} <kbd>{i + 1}</kbd>
          </button>
        ))}
      </div>
      {review && <div className="mcq-explain">{item.why}</div>}
    </div>
  );
}

export const finePrint: GameModule<PrintItem, Key> = {
  id: 'fine-print',
  name: 'Fine Print',
  section: 'reasoning',
  family: 'reasoning',
  blurb: 'A short banking or workplace passage, then statements: true, false, or cannot say?',
  howTo: [
    'Use only what the passage says. Forget what you know about banks.',
    'True: the passage says it, or it must follow. False: the passage rules it out. Cannot say: it could go either way.',
    'Watch for small words that change everything: all, only, most, must, always, caused.',
    'Two things happening together does not mean one caused the other. That is nearly always “cannot say”.',
    'Read the statement first, then find the line it is about. 16 statements × 45 seconds, four to a passage. Keys T, F and C.',
  ],
  seenAt: 'NAB (verbal questions set in work tasks) and Macquarie, plus any SHL verbal test.',
  fidelityNote:
    'True, false, cannot say is the classic SHL format. Talent Q, reported for Macquarie, asks multiple-choice questions about a passage instead, and NAB’s version has no countdown. The skill is the same. There are 14 passages, so they will repeat.',
  config: { rounds: 16, perRoundSeconds: 45, maxLevel: 3 },
  generate: generatePrint,
  follow: followPrint,
  View: PrintView,
  score: (item, a) => ({ points: a === item.key ? 1 : 0, correct: a === item.key, detail: { topic: KEY_TEXT[item.key], id: item.id } }),
  testLevel: (round) => Math.min(3, 1 + Math.floor(round / 5.4)),
  prompt: (item) => `${item.title}: ${item.text} (${KEY_TEXT[item.key]})`,
  answerText: (_i, a) => (a ? KEY_TEXT[a] : 'no answer'),
  Review: ({ item, answer }) => (
    <div className="small">
      <p className="muted" style={{ margin: '0 0 4px' }}>
        <strong>{item.title}.</strong> {item.passage}
      </p>
      <p style={{ margin: 0 }}>
        <strong>{item.text}</strong> {KEY_TEXT[item.key]}
        {answer !== item.key && <span style={{ color: 'var(--bad)' }}> · you: {answer ? KEY_TEXT[answer] : 'no answer'}</span>}
      </p>
      <p className="muted" style={{ margin: '4px 0 0' }}>{item.why}</p>
    </div>
  ),
  explainAfter: true,
  feedbackMs: 1500,
};
