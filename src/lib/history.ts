import type { GameId, Mode } from '../games/types';
import { store, type RunLog } from './db';

/** Only full-length runs are comparable: endless drills are left out. */
export const SCORED_MODES: Mode[] = ['timed', 'test'];

/** Below this many earlier runs, no comparison is shown. */
export const MIN_HISTORY = 5;
/** Below this many, the comparison is labelled an early estimate (spec: 20+ sessions). */
export const SETTLED_HISTORY = 20;

export interface Standing {
  /** Earlier scored runs of this game. */
  n: number;
  /** Share of earlier runs this score beats (ties count half), 0-100; null when n < MIN_HISTORY. */
  percentile: number | null;
  early: boolean;
  mean: number | null;
  best: number | null;
}

export function standingFrom(prior: number[], score: number): Standing {
  const n = prior.length;
  if (n === 0) return { n, percentile: null, early: true, mean: null, best: null };
  const below = prior.filter((s) => s < score).length;
  const equal = prior.filter((s) => s === score).length;
  const mean = prior.reduce((a, b) => a + b, 0) / n;
  return {
    n,
    percentile: n >= MIN_HISTORY ? Math.round(((below + equal / 2) / n) * 100) : null,
    early: n < SETTLED_HISTORY,
    mean,
    best: Math.max(...prior),
  };
}

export async function standing(gameId: GameId, score: number, excludeRunIds: string[] = []): Promise<Standing> {
  const runs = await store.runs(gameId);
  const prior = runs
    .filter((r: RunLog) => SCORED_MODES.includes(r.mode) && !excludeRunIds.includes(r.id))
    .map((r) => r.score);
  return standingFrom(prior, score);
}
