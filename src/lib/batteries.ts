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
