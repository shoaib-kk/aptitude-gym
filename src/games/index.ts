import type { GameId, GameModule, Section } from './types';
import { tokenTally } from './token-tally';
import { bubbleSums } from './bubble-sums';
import { turnCopy } from './turn-copy';
import { packIt } from './pack-it';
import { slidePath } from './slide-path';
import { redPen } from './red-pen';
import { faceMatch } from './emotion/faces';
import { feelingForecast, bestResponse } from './emotion/scenarios';
import { basics40, basics8 } from './basic';

export const GAME_LIST: GameModule[] = [tokenTally, bubbleSums, turnCopy, packIt, slidePath, redPen, faceMatch, feelingForecast, bestResponse, basics40, basics8];

export const GAMES = Object.fromEntries(GAME_LIST.map((g) => [g.id, g])) as Record<GameId, GameModule>;

export function getGame(id: string): GameModule | undefined {
  return (GAMES as Record<string, GameModule | undefined>)[id];
}

export const SECTION_LABEL: Record<Section, string> = {
  numerical: 'Numerical reasoning',
  problem: 'Problem solving',
  verbal: 'Verbal knowledge',
  perceiving: 'Perceiving emotions',
  understanding: 'Understanding emotions',
  managing: 'Managing emotions',
  basic: 'Basic skills',
};

export const FAMILY_LABEL = {
  cognitive: 'Cognitive games',
  emotional: 'Emotional intelligence games',
  basic: 'Basic skills test',
} as const;
