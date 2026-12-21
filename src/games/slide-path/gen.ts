import { makeRng } from '../../lib/rng';

/** 0 up, 1 right, 2 down, 3 left. */
export type Dir = 0 | 1 | 2 | 3;
export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];
export const ARROW = ['↑', '→', '↓', '←'];

export interface Move {
  m: number;
  d: Dir;
}

export interface SlideItem {
  w: number;
  h: number;
  walls: boolean[];
  /** Cell index of each marble; marble 0 is the red one that must reach the star. */
  marbles: number[];
  star: number;
  optimal: number;
  solution: Move[];
  level: number;
}

export interface SlideAnswer {
  moves: Move[];
  solved: boolean;
  skipped: boolean;
}

/**
 * Movement rule (a guess; the real rules are not published): a marble slides until the next cell is
 * the edge, a wall or another marble. It does not stop on the star by itself.
 */
export function slide(w: number, h: number, walls: boolean[], pos: number[], m: number, d: Dir): number {
  let x = pos[m] % w;
  let y = Math.floor(pos[m] / w);
  for (;;) {
    const nx = x + DX[d];
    const ny = y + DY[d];
    if (nx < 0 || ny < 0 || nx >= w || ny >= h) break;
    const c = ny * w + nx;
    if (walls[c] || pos.some((p, k) => k !== m && p === c)) break;
    x = nx;
    y = ny;
  }
  return y * w + x;
}

const encode = (pos: number[]) => pos.reduce((k, p, i) => k | (p << (6 * i)), 0);
const decode = (key: number, n: number) => Array.from({ length: n }, (_, i) => (key >> (6 * i)) & 63);

interface Search {
  /** Fewest moves for the red marble to come to rest on each cell. */
  best: Map<number, number>;
  /** First state (key) in which red rested on each cell. */
  first: Map<number, number>;
  parent: Map<number, number>;
}

/** Breadth-first search over board states (all marbles, or red only). */
export function search(
  w: number,
  h: number,
  walls: boolean[],
  start: number[],
  maxDepth: number,
  redOnly = false,
  maxStates = 200_000,
): Search {
  const n = start.length;
  const startKey = encode(start);
  const best = new Map<number, number>([[start[0], 0]]);
  const first = new Map<number, number>([[start[0], startKey]]);
  const parent = new Map<number, number>([[startKey, -1]]);
  let frontier = [startKey];
  for (let depth = 0; depth < maxDepth && frontier.length && parent.size < maxStates; depth++) {
    const nextFrontier: number[] = [];
    for (const key of frontier) {
      const pos = decode(key, n);
      for (let m = 0; m < (redOnly ? 1 : n); m++) {
        for (let dd = 0; dd < 4; dd++) {
          const d = dd as Dir;
          const np = slide(w, h, walls, pos, m, d);
          if (np === pos[m]) continue;
          const next = pos.slice();
          next[m] = np;
          const nk = encode(next);
          if (parent.has(nk)) continue;
          parent.set(nk, key * 16 + m * 4 + d);
          nextFrontier.push(nk);
          if (!best.has(next[0])) {
            best.set(next[0], depth + 1);
            first.set(next[0], nk);
          }
        }
      }
    }
    frontier = nextFrontier;
  }
  return { best, first, parent };
}

export function pathTo(s: Search, key: number): Move[] {
  const moves: Move[] = [];
  let k = key;
  for (;;) {
    const p = s.parent.get(k);
    if (p == null || p < 0) break;
    moves.unshift({ m: Math.floor((p % 16) / 4), d: (p % 4) as Dir });
    k = Math.floor(p / 16);
  }
  return moves;
}

/** Apply moves from the start; returns positions after each move (index 0 = start). */
export function replay(item: Pick<SlideItem, 'w' | 'h' | 'walls' | 'marbles'>, moves: Move[]): number[][] {
  const states = [item.marbles.slice()];
  for (const mv of moves) {
    const pos = states[states.length - 1].slice();
    pos[mv.m] = slide(item.w, item.h, item.walls, pos, mv.m, mv.d);
    states.push(pos);
  }
  return states;
}

/** Optimum 2-3 moves with the red marble alone -> 5-7 moves that need another marble as a blocker. */
const LEVELS = [
  { size: 6, others: 1, walls: [5, 7], opt: [2, 2], blocker: false, redAlone: true },
  { size: 6, others: 1, walls: [5, 8], opt: [2, 3], blocker: false, redAlone: true },
  { size: 6, others: 1, walls: [6, 9], opt: [3, 3], blocker: false, redAlone: true },
  { size: 7, others: 2, walls: [7, 10], opt: [3, 4], blocker: false, redAlone: false },
  { size: 7, others: 2, walls: [7, 10], opt: [4, 5], blocker: true, redAlone: false },
  { size: 7, others: 2, walls: [8, 11], opt: [5, 6], blocker: true, redAlone: false },
  { size: 7, others: 2, walls: [8, 11], opt: [5, 7], blocker: true, redAlone: false },
] as const;

export const SLIDE_MAX_LEVEL = LEVELS.length;

export function generateSlide(level: number, seed: number): SlideItem {
  const rng = makeRng(seed);
  const spec = LEVELS[Math.min(LEVELS.length, Math.max(1, level)) - 1];
  const w = spec.size;
  const h = spec.size;
  for (let attempt = 0; attempt < 400; attempt++) {
    const cells = rng.shuffle(Array.from({ length: w * h }, (_, i) => i));
    const nWalls = rng.int(spec.walls[0], spec.walls[1]);
    const walls = new Array<boolean>(w * h).fill(false);
    cells.slice(0, nWalls).forEach((c) => (walls[c] = true));
    const marbles = cells.slice(nWalls, nWalls + 1 + spec.others);
    const all = search(w, h, walls, marbles, spec.opt[1]);
    const red = search(w, h, walls, marbles, 12, true);
    const cands: number[] = [];
    for (const [cell, depth] of all.best) {
      if (depth < spec.opt[0] || depth > spec.opt[1] || walls[cell] || marbles.includes(cell)) continue;
      const redDepth = red.best.get(cell) ?? Infinity;
      if (spec.blocker && redDepth <= depth) continue;
      if (spec.redAlone && redDepth !== depth) continue;
      cands.push(cell);
    }
    if (!cands.length) continue;
    const star = rng.pick(cands);
    const solution = pathTo(all, all.first.get(star)!);
    return { w, h, walls, marbles, star, optimal: solution.length, solution, level };
  }
  throw new Error(`slide-path: could not generate level ${level} seed ${seed}`);
}

export function stars(optimal: number, moves: number, solved: boolean): number {
  if (!solved) return 0;
  if (moves <= optimal) return 3;
  if (moves <= optimal + 2) return 2;
  return 1;
}
