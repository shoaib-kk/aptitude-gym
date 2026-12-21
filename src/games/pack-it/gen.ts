import { makeRng, type Rng } from '../../lib/rng';

export type Cell = [number, number];

export interface PackPiece {
  /** Shape as cut from the target, normalised to (0,0). Rotation 0 fits at `solution`. */
  cells: Cell[];
  /** Rotation (quarter turns clockwise) the piece is first shown at. */
  rot: number;
  solution: { x: number; y: number };
}

export interface PackItem {
  w: number;
  h: number;
  target: boolean[];
  pieces: PackPiece[];
  level: number;
}

export interface PackAnswer {
  complete: boolean;
  skipped: boolean;
  placed: number;
}

export function normalise(cells: Cell[]): Cell[] {
  const mx = Math.min(...cells.map((c) => c[0]));
  const my = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my] as Cell).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

/** Rotate a shape r quarter turns clockwise (screen coordinates, y down): (x, y) -> (-y, x). */
export function rotateCells(cells: Cell[], r: number): Cell[] {
  let out = cells;
  for (let k = 0; k < ((r % 4) + 4) % 4; k++) out = out.map(([x, y]) => [-y, x] as Cell);
  return normalise(out);
}

const N4: Cell[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

function connected(w: number, h: number, on: boolean[]): boolean {
  const start = on.findIndex(Boolean);
  if (start < 0) return false;
  const seen = new Set([start]);
  const stack = [start];
  while (stack.length) {
    const c = stack.pop()!;
    const x = c % w;
    const y = Math.floor(c / w);
    for (const [dx, dy] of N4) {
      const nx = x + dx;
      const ny = y + dy;
      const n = ny * w + nx;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h && on[n] && !seen.has(n)) {
        seen.add(n);
        stack.push(n);
      }
    }
  }
  return seen.size === on.filter(Boolean).length;
}

/** 3 pieces on a 4 × 4 area -> 6 pieces on a 6 × 6 area with a ragged outline. */
const LEVELS = [
  { w: 4, h: 4, k: 3, holes: 0 },
  { w: 4, h: 4, k: 4, holes: 0 },
  { w: 5, h: 4, k: 4, holes: 1 },
  { w: 5, h: 5, k: 4, holes: 2 },
  { w: 5, h: 5, k: 5, holes: 2 },
  { w: 6, h: 5, k: 5, holes: 3 },
  { w: 6, h: 6, k: 6, holes: 3 },
  { w: 6, h: 6, k: 6, holes: 4 },
];

export const PACK_MAX_LEVEL = LEVELS.length;

function carve(rng: Rng, w: number, h: number, holes: number): boolean[] {
  const on = new Array<boolean>(w * h).fill(true);
  let removed = 0;
  for (let tries = 0; removed < holes && tries < 200; tries++) {
    const border = on
      .map((v, i) => (v && (i % w === 0 || i % w === w - 1 || i < w || i >= w * (h - 1)) ? i : -1))
      .filter((i) => i >= 0);
    const c = rng.pick(border);
    on[c] = false;
    if (connected(w, h, on)) removed++;
    else on[c] = true;
  }
  return on;
}

/** Cut the target into k connected pieces by balanced random region growing. */
function partition(rng: Rng, w: number, h: number, on: boolean[], k: number): number[] | null {
  const owner = new Array<number>(w * h).fill(-1);
  const cells = on.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
  const seeds = rng.shuffle(cells).slice(0, k);
  seeds.forEach((c, r) => (owner[c] = r));
  const sizes = new Array<number>(k).fill(1);
  let left = cells.length - k;
  while (left > 0) {
    const frontier = (r: number) => {
      const out: number[] = [];
      owner.forEach((o, c) => {
        if (o !== r) return;
        const x = c % w;
        const y = Math.floor(c / w);
        for (const [dx, dy] of N4) {
          const nx = x + dx;
          const ny = y + dy;
          const n = ny * w + nx;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h && on[n] && owner[n] < 0) out.push(n);
        }
      });
      return out;
    };
    const order = rng.shuffle(Array.from({ length: k }, (_, r) => r)).sort((a, b) => sizes[a] - sizes[b]);
    let grew = false;
    for (const r of order) {
      const f = frontier(r);
      if (!f.length) continue;
      owner[rng.pick(f)] = r;
      sizes[r]++;
      left--;
      grew = true;
      break;
    }
    if (!grew) return null;
  }
  if (sizes.some((s) => s < 2 || s > 8)) return null;
  return owner;
}

export function generatePack(level: number, seed: number): PackItem {
  const rng = makeRng(seed);
  const spec = LEVELS[Math.min(LEVELS.length, Math.max(1, level)) - 1];
  const { w, h, k } = spec;
  for (let attempt = 0; attempt < 200; attempt++) {
    const on = carve(rng, w, h, spec.holes);
    const owner = partition(rng, w, h, on, k);
    if (!owner) continue;
    const pieces: PackPiece[] = [];
    for (let r = 0; r < k; r++) {
      const abs: Cell[] = [];
      owner.forEach((o, c) => o === r && abs.push([c % w, Math.floor(c / w)]));
      const mx = Math.min(...abs.map((c) => c[0]));
      const my = Math.min(...abs.map((c) => c[1]));
      pieces.push({ cells: normalise(abs), rot: rng.int(0, 3), solution: { x: mx, y: my } });
    }
    return { w, h, target: on, pieces: rng.shuffle(pieces), level };
  }
  throw new Error(`pack: could not generate level ${level} seed ${seed}`);
}

/** Can `cells` sit at (ax, ay) on the target without overlapping `covered`? */
export function fits(item: PackItem, cells: Cell[], ax: number, ay: number, covered: boolean[]): boolean {
  return cells.every(([cx, cy]) => {
    const x = ax + cx;
    const y = ay + cy;
    if (x < 0 || y < 0 || x >= item.w || y >= item.h) return false;
    const i = y * item.w + x;
    return item.target[i] && !covered[i];
  });
}
