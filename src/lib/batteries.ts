import type { GameConfig, GameId } from '../games/types';

export interface Battery {
  id: string;
  name: string;
  games: GameId[];
  note: string;
}

const COG6: GameId[] = ['token-tally', 'bubble-sums', 'turn-copy', 'pack-it', 'slide-path', 'red-pen'];
/** Which 3 games the real short version uses is not published: one per section. */
const COG3: GameId[] = ['token-tally', 'turn-copy', 'red-pen'];
const EI: GameId[] = ['face-match', 'feeling-forecast', 'best-response'];

export const BATTERIES: Battery[] = [
  {
    id: 'platform-short',
    name: 'HireVue games, short set',
    games: ['shape-spin', 'digit-recall', 'number-pick'],
    note: 'For a CommBank or BHP style invite. Candidates report two or three games. If one shows pairs of pictures and asks which is more like you, that is Portrait: it has no right answers.',
  },
  {
    id: 'platform-full',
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
    name: 'Amberjack style',
    games: ['most-least', 'data-desk'],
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
    games: ['data-desk', 'pattern-grid', 'logic-room'],
    note: 'For numerical and logical tests, such as Macquarie’s. Add a verbal set from elsewhere: there is no verbal reasoning here yet.',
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
