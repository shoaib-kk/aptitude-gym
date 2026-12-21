import type { GameModule } from '../types';
import { makeRng } from '../../lib/rng';
import { McqReview, McqView, pickFresh, scoreMcq, shuffleOptions, type McqItem } from '../shared/Mcq';
import tiesBank from '../../data/feeling-forecast.json';
import actionBank from '../../data/best-response.json';

interface BankItem {
  id: string;
  difficulty: number;
  scenario: string;
  question: string;
  options: string[];
  answer: number;
  reason: string;
}

const TIES = tiesBank as BankItem[];
const ACTION = actionBank as BankItem[];

function fromBank(bank: BankItem[], recent: string[]) {
  return (level: number, seed: number): McqItem => {
    const rng = makeRng(seed);
    const d = Math.min(3, Math.max(1, level));
    const pool = bank.filter((b) => b.difficulty === d);
    const b = pickFresh(rng, pool.length ? pool : bank, recent);
    const { options, answer } = shuffleOptions(rng, b.options, b.answer);
    return { id: b.id, scenario: b.scenario, prompt: b.question, options, answer, explain: b.reason, difficulty: b.difficulty };
  };
}

/** Difficulty rises through the run in thirds. */
const thirds = (round: number, rounds: number) => 1 + Math.min(2, Math.floor((round * 3) / rounds));

const recentTies: string[] = [];
const recentAction: string[] = [];

export const feelingForecast: GameModule<McqItem, number> = {
  id: 'feeling-forecast',
  name: 'Feeling Forecast',
  section: 'understanding',
  family: 'emotional',
  blurb: 'Read an everyday situation and pick the emotion the person is most likely to feel.',
  howTo: [
    'Read the situation, then pick the feeling it most likely leads to.',
    'Think about what the situation means to the person: a loss leads to sadness, being unfairly blocked to anger, a threat to fear, your own wrongdoing to guilt.',
    'Some items ask how a feeling changes over time or which mix of feelings fits best.',
    'You see right or wrong straight away. Keys 1 to 6 or A to F. 20 items × 20 seconds.',
  ],
  fidelityNote: 'The real game’s item count and timing are not published: 20 items × 20 s is a guess.',
  config: { rounds: 20, perRoundSeconds: 20, maxLevel: 3 },
  generate: fromBank(TIES, recentTies),
  View: McqView,
  score: scoreMcq,
  testLevel: thirds,
  prompt: (item) => `${item.id}: ${item.scenario}`,
  answerText: (item, a) => (a != null ? item.options[a] : 'no answer'),
  Review: McqReview,
  liveFeedbackInTest: true,
  explainAfter: true,
  feedbackMs: 900,
};

export const bestResponse: GameModule<McqItem, number> = {
  id: 'best-response',
  name: 'Best Response',
  section: 'managing',
  family: 'emotional',
  blurb: 'Read a scenario with an emotion at stake and pick the most effective thing to do.',
  howTo: [
    'Read the scenario and pick the response that best handles both the feeling and the problem.',
    'Strong answers acknowledge the emotion, then act on the problem. Avoiding it, bottling it up, or venting at someone are weaker.',
    'In drills, each answer shows why the best one works: read it, that is where the learning is.',
    'Keys 1 to 4 or A to D. 15 items × 30 seconds.',
  ],
  fidelityNote: 'The real game’s item count and timing are not published: 15 items × 30 s is a guess.',
  config: { rounds: 15, perRoundSeconds: 30, maxLevel: 3 },
  generate: fromBank(ACTION, recentAction),
  View: McqView,
  score: scoreMcq,
  testLevel: thirds,
  prompt: (item) => `${item.id}: ${item.scenario}`,
  answerText: (item, a) => (a != null ? item.options[a] : 'no answer'),
  Review: McqReview,
  liveFeedbackInTest: true,
  explainAfter: true,
  feedbackMs: 900,
};
