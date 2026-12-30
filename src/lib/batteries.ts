import type { GameConfig, GameId } from '../games/types';

export interface Battery {
  id: string;
  name: string;
  games: GameId[];
  note: string;
  /** Run it the way HireVue does: section intro, game list, instructions, play. */
  platform?: boolean;
  /** No countdown: time is recorded, not limited. */
  untimed?: boolean;
}

const COG6: GameId[] = ['token-tally', 'bubble-sums', 'turn-copy', 'pack-it', 'slide-path', 'red-pen'];
/** Which 3 games the real short version uses is not published: one per section. */
const COG3: GameId[] = ['token-tally', 'turn-copy', 'red-pen'];
const EI: GameId[] = ['face-match', 'feeling-forecast', 'best-response'];

export const BATTERIES: Battery[] = [
  {
    id: 'commbank',
    platform: true,
    name: 'CommBank run',
    games: ['shape-spin', 'digit-recall', 'two-ways'],
    note: 'Three HireVue games in about 15 minutes. Candidates name Shapedance and a number-memorising game; the third is image-based and probably Portrait. The 7-question video interview follows.',
  },
  {
    id: 'anz',
    platform: true,
    name: 'ANZ run',
    games: ['number-pick', 'odd-one-out', 'shape-spin', 'two-ways'],
    note: 'The four HireVue games an ANZ graduate candidate named in April 2026: Numerosity, Singularity, Shapedance and Portrait. The video questions are in the same sitting.',
  },
  {
    id: 'nab',
    untimed: true,
    name: 'NAB run',
    games: ['most-least', 'fine-print', 'data-desk'],
    note: 'Reported as an Amberjack assessment: work scenarios, then verbal and numerical questions, then three video questions. No countdown here either, but it records how long you take, as the real one does.',
  },
  {
    id: 'westpac',
    name: 'Westpac run',
    games: ['token-tally', 'turn-copy', 'slide-path', 'face-match', 'feeling-forecast', 'best-response'],
    note: 'Problem-solving games plus emotional intelligence games, in the Criteria style. Westpac does not publish which games it picks.',
  },
  {
    id: 'macquarie',
    name: 'Macquarie run',
    games: ['data-desk', 'fine-print', 'pattern-grid'],
    note: 'Numerical, verbal and logical reasoning. Widely reported as Talent Q, which gets harder as you answer well. Allow up to two hours for the real one, including a personality questionnaire.',
  },
  {
    id: 'platform-short',
    platform: true,
    name: 'HireVue games, short set',
    games: ['shape-spin', 'digit-recall', 'number-pick'],
    note: 'For a CommBank or BHP style invite. Candidates report two or three games. If one shows pairs of pictures and asks which is more like you, that is Portrait: it has no right answers.',
  },
  {
    id: 'platform-full',
    platform: true,
    name: 'HireVue games, all ten',
    games: ['number-pick', 'shape-spin', 'digit-recall', 'ring-back', 'odd-one-out', 'path-slide', 'light-sum', 'picture-slide', 'face-name', 'red-dot'],
    note: 'For ANZ, Telstra or any invite that does not say which games you will get.',
  },
  { id: 'cog6', name: 'Cognitive, 6 games', games: COG6, note: 'The full cognitive battery: numerical, problem solving and verbal.' },
  {
    id: 'cog3',
    name: 'Cognitive, 3 games',
    games: COG3,
    note: 'The short version. The real game list is not published, so this takes one game per section.',
  },
  {
    id: 'cog-ei',
    name: 'Cognitive + emotional intelligence',
    games: [...COG6, ...EI],
    note: 'For an invite that names both and says to allow about 45 minutes including tutorials.',
  },
  {
    id: 'cog-ei-basic',
    name: 'Cognitive + EI + basic skills',
    games: [...COG6, ...EI, 'basics-40'],
    note: 'For a one-sitting invite of about 70 minutes with all three assessments. Use a mouse.',
  },
  {
    id: 'amberjack',
    untimed: true,
    name: 'Amberjack style',
    games: ['most-least', 'fine-print', 'data-desk'],
    note: 'For a CSL or AustralianSuper style invite. Follow it with the three-question video interview.',
  },
  {
    id: 'judgement',
    name: 'Cappfinity style',
    games: ['work-call', 'data-desk'],
    note: 'For an EY, Grant Thornton or Urbis style invite.',
  },
  {
    id: 'reasoning',
    name: 'Reasoning battery',
    games: ['data-desk', 'fine-print', 'pattern-grid', 'logic-room'],
    note: 'For any numerical, verbal and logical test, such as SHL.',
  },
  {
    id: 'deductive',
    name: 'Deductive games',
    games: ['switch-box', 'grid-gap'],
    note: 'For Aon (cut-e) invites.',
  },
  {
    id: 'trading',
    name: 'Optiver maths tests',
    games: ['quick-80', 'next-number', 'odds-on'],
    note: 'The three standalone tests. The real ones are separate links, so you can also run them one at a time from Drill.',
  },
  {
    id: 'zap',
    name: 'Optiver Zap-N, all nine games',
    games: ['balloon-bank', 'sky-tower', 'shape-shift', 'code-match', 'pin-code', 'number-box', 'figure-out', 'rule-flip', 'dial-stop'],
    note: 'Nine short games in the order one guide lists them. Recent candidates report as few as three of the nine.',
  },
];

/** Tutorials: 2-3 untimed practice items; long items get 2. */
export const TUTORIAL_ROUNDS: Partial<Record<GameId, number>> = {
  'pack-it': 2,
  'slide-path': 2,
  'red-pen': 2,
  'feeling-forecast': 2,
  'best-response': 2,
  'basics-40': 2,
  'basics-8': 2,
  'ring-back': 4,
  'path-slide': 2,
  'picture-slide': 1,
  'red-dot': 1,
  'pin-code': 1,
  'balloon-bank': 1,
  'dial-stop': 1,
  'figure-out': 1,
  'sky-tower': 2,
  'shape-shift': 6,
  'most-least': 1,
  'two-ways': 1,
  'fine-print': 2,
  'data-desk': 2,
  'logic-room': 2,
  'next-number': 2,
  'odds-on': 2,
  'work-call': 1,
};

export function gameSeconds(cfg: GameConfig): number {
  if (cfg.totalSeconds) return cfg.totalSeconds;
  const p = cfg.perRoundSeconds;
  if (Array.isArray(p)) return p.reduce((a, b) => a + b, 0);
  return (p ?? 30) * cfg.rounds;
}

export function eventIdFor(batteryId: string): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `AG-${batteryId.toUpperCase()}-${code}`;
}
