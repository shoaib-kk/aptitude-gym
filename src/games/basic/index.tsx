import type { GameModule } from '../types';
import { makeRng } from '../../lib/rng';
import { McqReview, McqView, pickFresh, scoreMcq, shuffleOptions, type McqItem } from '../shared/Mcq';
import { MATH_BY_DIFFICULTY, mathOptions } from './math';
import verbalBank from '../../data/verbal.json';

interface VerbalItem {
  id: string;
  type: 'grammar' | 'spelling' | 'punctuation' | 'meaning';
  difficulty: number;
  prompt: string;
  options: string[];
  answer: number;
  explain: string;
}

export const VERBAL = verbalBank as VerbalItem[];

export interface BasicItem extends McqItem {
  kind: 'math' | 'verbal';
  topic: string;
}

const recent: string[] = [];

export function generateBasic(level: number, seed: number): BasicItem {
  const rng = makeRng(seed);
  const d = Math.min(3, Math.max(1, level)) as 1 | 2 | 3;
  if (rng.chance(0.5)) {
    const q = rng.pick(MATH_BY_DIFFICULTY[d])(rng);
    const { options, answer } = mathOptions(rng, q);
    return { id: `math:${q.type}`, kind: 'math', topic: q.type, prompt: q.prompt, options, answer, explain: q.explain, difficulty: d };
  }
  const pool = VERBAL.filter((v) => v.difficulty === d);
  const v = pickFresh(rng, pool, recent, 60);
  const { options, answer } = shuffleOptions(rng, v.options, v.answer);
  return { id: v.id, kind: 'verbal', topic: v.type, prompt: v.prompt, options, answer, explain: v.explain, difficulty: d };
}

const thirds = (round: number, rounds: number) => 1 + Math.min(2, Math.floor((round * 3) / rounds));

const shared = {
  section: 'basic' as const,
  family: 'basic' as const,
  generate: generateBasic,
  View: McqView,
  score: (item: BasicItem, a: number | undefined) => {
    const s = scoreMcq(item, a);
    return { ...s, detail: { ...s.detail, kind: item.kind, topic: item.topic } };
  },
  testLevel: thirds,
  prompt: (item: BasicItem) => `[${item.kind}/${item.topic}] ${item.prompt}`,
  answerText: (item: BasicItem, a: number | undefined) => (a != null ? item.options[a] : 'no answer'),
  Review: McqReview,
  explainAfter: true,
  feedbackMs: 900,
};

export const basics40: GameModule<BasicItem, number> = {
  ...shared,
  id: 'basics-40',
  name: 'Basics 40',
  blurb: '40 multiple-choice maths and verbal questions in 20 minutes, getting harder as you go.',
  howTo: [
    'Mixed maths (percentages, ratios, rates, order of operations, word problems) and verbal (grammar, spelling, punctuation, word meaning).',
    'About 30 seconds a question. Questions get harder through the set, so bank the early ones quickly.',
    'No calculator in the spirit of the real test: work on paper if you need to.',
    'Keys 1 to 4 or A to D.',
  ],
  config: { rounds: 40, totalSeconds: 1200, maxLevel: 3 },
};

export const basics8: GameModule<BasicItem, number> = {
  ...shared,
  id: 'basics-8',
  name: 'Basics 8-minute',
  blurb: 'The newer format’s maths and verbal module: 16 questions in 8 minutes.',
  howTo: [
    'Same question types as Basics 40, in a shorter module.',
    'The real module’s question count is not published; 16 in 8 minutes keeps the same pace as the 40-in-20 test.',
    'Keys 1 to 4 or A to D.',
  ],
  config: { rounds: 16, totalSeconds: 480, maxLevel: 3 },
};
