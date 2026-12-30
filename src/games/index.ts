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
import { digitRecall, faceName, lightSum, numberPick, oddOneOut, pathSlide, pictureSlide, redDot, ringBack, shapeSpin } from './platform';
import { dataDesk, gridGap, logicRoom, patternGrid, switchBox } from './reasoning';
import {
  balloonBank, codeMatch, dialStop, figureOut, nextNumber, numberBox, oddsOn, pinCode, quick80, ruleFlip, shapeShift, skyTower,
} from './trading';
import { twoWays } from './workplace/two-ways';
import { finePrint } from './reasoning/fine-print';
import { mostLeast, workCall } from './workplace';

export const GAME_LIST: GameModule[] = [
  numberPick, shapeSpin, digitRecall, ringBack, oddOneOut, pathSlide, pictureSlide, lightSum, faceName, redDot, twoWays,
  tokenTally, bubbleSums, turnCopy, packIt, slidePath, redPen,
  faceMatch, feelingForecast, bestResponse,
  mostLeast, workCall,
  dataDesk, finePrint, patternGrid, logicRoom, switchBox, gridGap,
  basics40, basics8,
  nextNumber, oddsOn, quick80,
  balloonBank, skyTower, shapeShift, codeMatch, pinCode, numberBox, figureOut, ruleFlip, dialStop,
];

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
  arithmetic: 'Mental arithmetic',
  memory: 'Working memory',
  spatial: 'Spatial',
  attention: 'Attention to detail',
  reasoning: 'Reasoning',
  trading: 'Trading maths',
  reaction: 'Speed and switching',
  judgement: 'Workplace judgement',
};

export const FAMILY_LABEL = {
  platform: 'Interview-platform games',
  cognitive: 'Cognitive games',
  emotional: 'Emotional intelligence games',
  workplace: 'Workplace judgement',
  reasoning: 'Reasoning tests',
  trading: 'Trading-firm tests',
  basic: 'Basic skills test',
} as const;
