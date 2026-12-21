import { makeRng } from '../../lib/rng';

export type Rotation = 0 | 90 | 180 | 270;

export interface TurnCopyItem {
  n: number;
  colors: number;
  pattern: number[];
  rotation: Rotation;
  /** The pattern rotated clockwise by `rotation`: what the player must build. */
  expected: number[];
  level: number;
}

/** Rotate an n × n grid 90° clockwise: new[r][c] = old[n-1-c][r]. */
export function rot90(g: number[], n: number): number[] {
  const out = new Array<number>(n * n);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) out[r * n + c] = g[(n - 1 - c) * n + r];
  return out;
}

export function rotate(g: number[], n: number, deg: number): number[] {
  let out = g.slice();
  for (let k = 0; k < ((deg / 90) % 4 + 4) % 4; k++) out = rot90(out, n);
  return out;
}

export function flipH(g: number[], n: number): number[] {
  const out = new Array<number>(n * n);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) out[r * n + c] = g[r * n + (n - 1 - c)];
  return out;
}

export const same = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);

/** 3 × 3 at 0° -> 4 × 4 at 90°/180° -> 5 × 5 at 270° with more colours. */
const LEVELS: { n: number; rots: Rotation[]; colors: number; k: [number, number] }[] = [
  { n: 3, rots: [0], colors: 2, k: [3, 4] },
  { n: 3, rots: [0, 90], colors: 2, k: [4, 4] },
  { n: 4, rots: [90], colors: 2, k: [5, 5] },
  { n: 4, rots: [90, 180], colors: 2, k: [6, 6] },
  { n: 4, rots: [90, 180, 270], colors: 3, k: [6, 7] },
  { n: 5, rots: [90, 180], colors: 2, k: [7, 7] },
  { n: 5, rots: [90, 180, 270], colors: 3, k: [8, 8] },
  { n: 5, rots: [270, 90], colors: 3, k: [9, 9] },
  { n: 5, rots: [90, 180, 270], colors: 3, k: [10, 11] },
];

export const TURN_COPY_MAX_LEVEL = LEVELS.length;

export function generateTurnCopy(level: number, seed: number): TurnCopyItem {
  const rng = makeRng(seed);
  const spec = LEVELS[Math.min(LEVELS.length, Math.max(1, level)) - 1];
  const { n, colors } = spec;
  const rotation = rng.pick(spec.rots);
  for (let attempt = 0; attempt < 100; attempt++) {
    const k = rng.int(spec.k[0], spec.k[1]);
    const cells = rng.shuffle(Array.from({ length: n * n }, (_, i) => i)).slice(0, k);
    const pattern = new Array<number>(n * n).fill(0);
    cells.forEach((c, i) => (pattern[c] = i < colors ? i + 1 : rng.int(1, colors)));
    const expected = rotate(pattern, n, rotation);
    // When a rotation is asked for, it must change the pattern, or the round tests nothing.
    if (rotation !== 0 && [90, 180, 270].some((d) => same(rotate(pattern, n, d), pattern))) continue;
    return { n, colors, pattern, rotation, expected, level };
  }
  throw new Error(`turn-copy: could not generate level ${level} seed ${seed}`);
}

export type MistakeKind = 'none' | 'rotation' | 'memory';

/** Rotation error: the answer is the pattern at another angle or mirrored. Memory error: anything else. */
export function classify(item: TurnCopyItem, answer: number[] | undefined): { cellAcc: number; kind: MistakeKind } {
  const a = answer ?? new Array<number>(item.n * item.n).fill(0);
  const matches = a.filter((v, i) => v === item.expected[i]).length;
  const cellAcc = matches / a.length;
  if (same(a, item.expected)) return { cellAcc, kind: 'none' };
  const others = [0, 90, 180, 270].filter((d) => d !== item.rotation).map((d) => rotate(item.pattern, item.n, d));
  const mirrors = [0, 90, 180, 270].map((d) => rotate(flipH(item.pattern, item.n), item.n, d));
  if ([...others, ...mirrors].some((g) => same(g, a))) return { cellAcc, kind: 'rotation' };
  return { cellAcc, kind: 'memory' };
}
