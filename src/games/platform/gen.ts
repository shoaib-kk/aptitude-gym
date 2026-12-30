import { makeRng, type Rng } from '../../lib/rng';

export const PLATFORM_MAX_LEVEL = 20;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/* ---------- Number Pick: choose the tiles that make the target ---------- */

export type Op = '+' | '−' | '×' | '÷';
export interface PickItem {
  op: Op;
  slots: number;
  tiles: number[];
  target: number;
  /** One known solution (tile indexes in order). Any tiles that work are accepted. */
  solution: number[];
}

export function combine(op: Op, xs: number[]): number {
  if (!xs.length) return NaN;
  return xs.slice(1).reduce((a, b) => (op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : a / b), xs[0]);
}

export function generatePick(level: number, seed: number): PickItem {
  const rng = makeRng(seed);
  const ops: Op[] = level <= 2 ? ['+'] : level <= 4 ? ['+', '−'] : level <= 6 ? ['+', '−', '×'] : ['+', '−', '×', '÷'];
  const op = level <= 7 && rng.chance(0.5) ? ops[ops.length - 1] : rng.pick(ops);
  const slots = level >= 9 && (op === '+' || (op === '×' && level >= 13)) && rng.chance(0.65) ? 3 : 2;
  const count = Math.min(9, 4 + Math.floor(level / 3));
  let sol: number[];
  if (op === '+') {
    const hi = level <= 2 ? 9 : 6 + level * 3;
    sol = range(slots).map(() => rng.int(level <= 2 ? 1 : 3, hi));
  } else if (op === '−') {
    const b = rng.int(2, 6 + level * 2);
    sol = [b + rng.int(2, 8 + level * 3), b];
  } else if (op === '×') {
    const hi = level <= 8 ? 9 : 12 + Math.floor((level - 8) / 2);
    sol = slots === 3 ? range(3).map(() => rng.int(2, 7)) : [rng.int(2, 12), rng.int(3, hi)];
  } else {
    const b = rng.int(2, level <= 10 ? 9 : 14);
    sol = [b * rng.int(2, level <= 10 ? 10 : 15), b];
  }
  const target = combine(op, sol);
  const lo = Math.max(1, Math.min(...sol) - 6);
  const hi = Math.max(...sol) + 8;
  const all = sol.slice();
  for (let guard = 0; all.length < count && guard < 400; guard++) {
    // Decoys sit near the real tiles, so size alone does not give the answer away.
    const v = rng.chance(0.7) ? rng.pick(sol) + rng.int(-5, 5) : rng.int(lo, hi);
    if (v >= 1 && !all.includes(v)) all.push(v);
  }
  const order = rng.shuffle(range(all.length));
  return { op, slots, tiles: order.map((i) => all[i]), target, solution: sol.map((_, i) => order.indexOf(i)) };
}

export function pickIsRight(item: PickItem, a: number[] | undefined): boolean {
  if (!a || a.length !== item.slots || new Set(a).size !== a.length) return false;
  return Math.abs(combine(item.op, a.map((i) => item.tiles[i])) - item.target) < 1e-9;
}

/* ---------- Shape Spin: find the cards that are the same pattern, turned ---------- */

export interface Mark {
  /** Cell 0-8 in a 3×3 card. */
  c: number;
  shape: number;
  color: number;
}
export interface Card {
  marks: Mark[];
  /** Quarter turns applied to the pattern itself. */
  angle: number;
}
export interface SpinItem {
  cards: Card[];
  matches: number[];
  spinning: boolean;
}

const turnCell = (c: number) => {
  const r = Math.floor(c / 3);
  const k = c % 3;
  return k * 3 + (2 - r);
};
const flat = (m: Mark[]) =>
  m
    .map((x) => `${x.c}${x.shape}${x.color}`)
    .sort()
    .join('|');
/** Same string for a pattern and all its quarter turns; different for its mirror image. */
export function canonical(marks: Mark[]): string {
  let cur = marks;
  const forms: string[] = [];
  for (let i = 0; i < 4; i++) {
    forms.push(flat(cur));
    cur = cur.map((m) => ({ ...m, c: turnCell(m.c) }));
  }
  return forms.sort()[0];
}
const mirror = (marks: Mark[]) => marks.map((m) => ({ ...m, c: Math.floor(m.c / 3) * 3 + (2 - (m.c % 3)) }));

export function generateSpin(level: number, seed: number): SpinItem {
  const rng = makeRng(seed);
  const n = Math.min(9, level <= 2 ? 4 : level <= 5 ? 6 : level <= 9 ? 8 : 9);
  const markCount = Math.min(6, 3 + Math.floor(level / 5));
  const colors = level <= 3 ? 4 : 3;
  const fresh = (): Mark[] => rng.shuffle(range(9)).slice(0, markCount).map((c) => ({ c, shape: rng.int(0, 2), color: rng.int(0, colors - 1) }));
  let base = fresh();
  // A mirror-symmetric pattern would make its mirror decoy a true match.
  for (let g = 0; g < 100 && canonical(mirror(base)) === canonical(base); g++) base = fresh();
  const matchCount = level >= 7 && rng.chance(0.5) ? 3 : 2;
  const seen = new Set([canonical(base)]);
  const decoys: Mark[][] = [];
  const tryAdd = (m: Mark[]) => {
    const k = canonical(m);
    if (seen.has(k)) return;
    seen.add(k);
    decoys.push(m);
  };
  if (level >= 3) tryAdd(mirror(base));
  for (let g = 0; decoys.length < n - matchCount && g < 500; g++) {
    const m = base.map((x) => ({ ...x }));
    const t = rng.pick(m);
    const kind = rng.int(0, 2);
    if (kind === 0) t.color = (t.color + rng.int(1, colors - 1)) % colors;
    else if (kind === 1) t.shape = (t.shape + rng.int(1, 2)) % 3;
    else {
      const free = range(9).filter((c) => !m.some((x) => x.c === c));
      if (free.length) t.c = rng.pick(free);
    }
    tryAdd(rng.chance(0.25) && level >= 5 ? mirror(m) : m);
  }
  const angle = () => (level <= 2 ? 0 : level <= 8 ? rng.int(0, 3) * 90 : rng.int(0, 23) * 15);
  const angles = new Set<number>();
  const cards: { card: Card; hit: boolean }[] = [
    ...range(matchCount).map(() => {
      let a = angle();
      for (let g = 0; g < 20 && angles.has(a) && level > 2; g++) a = angle();
      angles.add(a);
      return { card: { marks: base, angle: a }, hit: true };
    }),
    ...decoys.map((marks) => ({ card: { marks, angle: angle() }, hit: false })),
  ];
  const mixed = rng.shuffle(cards);
  return { cards: mixed.map((x) => x.card), matches: mixed.flatMap((x, i) => (x.hit ? [i] : [])), spinning: level >= 13 };
}

/* ---------- Digit Recall ---------- */

export interface RecallItem {
  seq: string[];
  reverse: boolean;
  letters: boolean;
  /** ms each character is on screen. */
  onMs: number;
}
/** [length, reversed, letters] per level. */
export const RECALL_LADDER: [number, boolean, boolean][] = [
  [3, false, false], [4, false, false], [4, false, true], [5, false, false], [4, true, false],
  [5, false, true], [6, false, false], [5, true, false], [6, false, true], [7, false, false],
  [5, true, true], [6, true, false], [8, false, false], [7, false, true], [6, true, true],
  [7, true, false], [9, false, false], [8, false, true], [8, true, false], [10, false, false],
];
/** No look-alike or sound-alike letters. */
export const RECALL_LETTERS = ['F', 'H', 'K', 'L', 'M', 'Q', 'R', 'X', 'Y'];

export function generateRecall(level: number, seed: number): RecallItem {
  const rng = makeRng(seed);
  const [len, reverse, letters] = RECALL_LADDER[Math.min(RECALL_LADDER.length, level) - 1];
  const pool = letters ? RECALL_LETTERS : range(9).map((i) => String(i + 1));
  const seq: string[] = [];
  while (seq.length < len) {
    const c = rng.pick(pool);
    if (c !== seq[seq.length - 1]) seq.push(c);
  }
  return { seq, reverse, letters, onMs: 750 };
}
export const recallTarget = (i: RecallItem) => (i.reverse ? i.seq.slice().reverse() : i.seq).join('');

/* ---------- Ring Back: n-back on segmented rings ---------- */

export interface RingItem {
  n: number;
  /** Each ring is a 6-bit mask of filled segments. */
  rings: number[];
  /** Expected answer for ring i (null for the first n, which have nothing to compare with). */
  key: (boolean | null)[];
  ringMs: number;
}

export function generateRings(level: number, seed: number): RingItem {
  const rng = makeRng(seed);
  const n = level <= 4 ? 1 : level <= 11 ? 2 : 3;
  const step = level - (n === 1 ? 1 : n === 2 ? 5 : 12);
  const trials = 6 + Math.min(4, Math.floor(step / 2));
  // 2-, 3- and 4-segment rings; near misses (one segment moved) get more common as levels rise.
  const make = () => {
    const k = rng.int(2, 4);
    return rng.shuffle(range(6)).slice(0, k).reduce((m, i) => m | (1 << i), 0);
  };
  const near = (m: number) => {
    const on = range(6).filter((i) => m & (1 << i));
    const off = range(6).filter((i) => !(m & (1 << i)));
    return (m & ~(1 << rng.pick(on))) | (1 << rng.pick(off));
  };
  const matches = rng.shuffle(range(trials).map((i) => i < Math.round(trials * 0.42)));
  const rings: number[] = [];
  const key: (boolean | null)[] = [];
  for (let i = 0; i < trials + n; i++) {
    if (i < n) {
      let r = make();
      for (let g = 0; g < 20 && rings.includes(r); g++) r = make();
      rings.push(r);
      key.push(null);
      continue;
    }
    const back = rings[i - n];
    if (matches[i - n]) rings.push(back);
    else {
      const lure = n > 1 && rng.chance(0.3) ? rings[i - 1] : rng.chance(Math.min(0.75, 0.2 + step * 0.1)) ? near(back) : make();
      rings.push(lure === back ? near(back) : lure);
    }
    key.push(rings[i] === back);
  }
  return { n, rings, key, ringMs: Math.max(1700, 2800 - step * 120) };
}
export function ringHits(item: RingItem, a: (boolean | null)[] | undefined): { right: number; of: number } {
  const scored = item.key.map((k, i) => [k, a?.[i] ?? null] as const).filter(([k]) => k !== null);
  return { right: scored.filter(([k, v]) => k === v).length, of: scored.length };
}
/** A block is won with at most one slip. */
export const ringsWon = (h: { right: number; of: number }) => h.right >= h.of - 1;

/* ---------- Odd One Out ---------- */

export interface Glyph {
  shape: number;
  color: number;
  solid: boolean;
  /** Quarter turns; always 0 for shapes that look the same turned. */
  rot: number;
}
export interface OddItem {
  cols: number;
  glyphs: Glyph[];
  odd: number;
}
export const GLYPHS = ['circle', 'square', 'diamond', 'triangle', 'arrow', 'corner'] as const;
export const glyphKey = (g: Glyph) => `${g.shape}-${g.color}-${g.solid}-${g.rot}`;
const TURNABLE = [3, 4, 5];

export function generateOdd(level: number, seed: number): OddItem {
  const rng = makeRng(seed);
  const count = Math.min(48, 6 + level * 3);
  const cols = count <= 9 ? 3 : count <= 16 ? 4 : count <= 30 ? 6 : 8;
  const groups = level <= 2 ? 1 : Math.min(8, 1 + Math.floor(level / 2));
  const glyph = (): Glyph => {
    const shape = rng.int(0, 5);
    return { shape, color: rng.int(0, 2), solid: level < 5 || rng.chance(0.5), rot: TURNABLE.includes(shape) && level >= 4 ? rng.int(0, 3) : 0 };
  };
  const tweak = (g: Glyph): Glyph => {
    const o = { ...g };
    const kinds = ['color', 'shape', ...(level >= 5 ? ['solid'] : []), ...(TURNABLE.includes(g.shape) && level >= 4 ? ['rot', 'rot'] : [])];
    const k = rng.pick(kinds);
    if (k === 'color') o.color = (o.color + rng.int(1, 2)) % 3;
    else if (k === 'solid') o.solid = !o.solid;
    else if (k === 'rot') o.rot = (o.rot + rng.int(1, 3)) % 4;
    else {
      o.shape = (o.shape + rng.int(1, 5)) % 6;
      if (!TURNABLE.includes(o.shape)) o.rot = 0;
    }
    return o;
  };
  const kinds: Glyph[] = [glyph()];
  // Crowd groups are themselves near-copies, so the odd one shares every feature with something.
  for (let g = 0; kinds.length < groups && g < 200; g++) {
    const c = rng.chance(0.7) ? tweak(rng.pick(kinds)) : glyph();
    if (!kinds.some((k) => glyphKey(k) === glyphKey(c))) kinds.push(c);
  }
  let odd = tweak(rng.pick(kinds));
  for (let g = 0; g < 200 && kinds.some((k) => glyphKey(k) === glyphKey(odd)); g++) odd = tweak(rng.pick(kinds));
  const crowd: Glyph[] = [];
  kinds.forEach((k) => crowd.push(k, k));
  while (crowd.length < count - 1) crowd.push(rng.pick(kinds));
  const mixed = rng.shuffle([...crowd.map((g) => ({ g, odd: false })), { g: odd, odd: true }]);
  return { cols, glyphs: mixed.map((m) => m.g), odd: mixed.findIndex((m) => m.odd) };
}

/* ---------- Path Slide ---------- */

/** Openings bitmask: N 1, E 2, S 4, W 8. 0 = blank tile; -1 = empty space. */
export interface TilePathItem {
  size: number;
  start: number;
  end: number;
  board: number[];
  scramble: number;
}
const DIRS = [
  { bit: 1, dr: -1, dc: 0, opp: 4 },
  { bit: 2, dr: 0, dc: 1, opp: 8 },
  { bit: 4, dr: 1, dc: 0, opp: 1 },
  { bit: 8, dr: 0, dc: -1, opp: 2 },
];
export function neighbours(size: number, i: number): number[] {
  const r = Math.floor(i / size);
  const c = i % size;
  return DIRS.filter((d) => r + d.dr >= 0 && r + d.dr < size && c + d.dc >= 0 && c + d.dc < size).map((d) => (r + d.dr) * size + c + d.dc);
}
/** Cells on the route from the left entry, and whether it reaches the right-hand exit. */
export function trace(item: Pick<TilePathItem, 'size' | 'start' | 'end'>, board: number[]): { cells: number[]; done: boolean } {
  const { size } = item;
  let r = item.start;
  let c = 0;
  let from = 8;
  const cells: number[] = [];
  for (let g = 0; g < size * size + 1; g++) {
    if (r < 0 || r >= size || c < 0 || c >= size) return { cells, done: c === size && r === item.end };
    const t = board[r * size + c];
    if (t <= 0 || !(t & from)) return { cells, done: false };
    cells.push(r * size + c);
    const out = DIRS.find((d) => d.bit === (t & ~from))!;
    r += out.dr;
    c += out.dc;
    from = out.opp;
  }
  return { cells, done: false };
}
export function slideTile(size: number, board: number[], i: number): number[] | null {
  if (board[i] === -1) return null;
  const hole = neighbours(size, i).find((j) => board[j] === -1);
  if (hole == null) return null;
  const b = board.slice();
  b[hole] = b[i];
  b[i] = -1;
  return b;
}
function randomRoute(rng: Rng, size: number, start: number, end: number, maxLen: number): number[] {
  for (;;) {
    const path = [start * size];
    while (path.length <= maxLen) {
      const cur = path[path.length - 1];
      if (cur === end * size + size - 1) return path;
      const next = neighbours(size, cur).filter((n) => !path.includes(n));
      if (!next.length) break;
      path.push(rng.pick(next));
    }
  }
}
export function generateTilePath(level: number, seed: number): TilePathItem {
  const rng = makeRng(seed);
  const size = level <= 6 ? 3 : 4;
  const holes = level <= 3 ? 2 : level <= 6 ? 1 : level <= 9 ? 2 : 1;
  const start = rng.int(0, size - 1);
  const end = rng.int(0, size - 1);
  const route = randomRoute(rng, size, start, end, size * size - holes - (level <= 3 ? 2 : 1));
  const solved: number[] = Array(size * size).fill(0);
  route.forEach((cell, k) => {
    const bitTo = (o: number | undefined, edge: number) =>
      o == null ? edge : DIRS.find((d) => cell + d.dr * size + d.dc === o)!.bit;
    solved[cell] = bitTo(route[k - 1], 8) | bitTo(route[k + 1], 2);
  });
  const spare = rng.shuffle(range(size * size).filter((i) => !route.includes(i)));
  spare.forEach((i, k) => {
    if (k < holes) solved[i] = -1;
    else if (level >= 4 && rng.chance(0.6)) solved[i] = rng.pick([5, 10, 3, 6, 12, 9]);
  });
  const scramble = 2 + Math.floor(level * 1.6);
  const item = { size, start, end };
  for (let attempt = 0; ; attempt++) {
    let board = solved;
    let last = -1;
    for (let m = 0; m < scramble + attempt; m++) {
      const movable = range(size * size).filter((i) => i !== last && slideTile(size, board, i));
      const i = rng.pick(movable);
      const hole = neighbours(size, i).find((j) => board[j] === -1)!;
      board = slideTile(size, board, i)!;
      last = hole;
    }
    if (!trace(item, board).done) return { ...item, board, scramble };
  }
}

/* ---------- Light Sum ---------- */

export interface LightItem {
  values: number[];
  lit: number[];
  options: number[];
  answer: number;
  onMs: number;
}
export function generateLights(level: number, seed: number): LightItem {
  const rng = makeRng(seed);
  const circles = Math.min(9, 5 + Math.floor(level / 3));
  const litN = Math.min(8, 2 + Math.floor((level - 1) / 2.5));
  const hi = level <= 4 ? 9 : level <= 10 ? 15 : 25;
  const values = range(circles).map(() => rng.int(1, hi));
  const lit: number[] = [];
  while (lit.length < litN) {
    const i = rng.int(0, circles - 1);
    if (i !== lit[lit.length - 1]) lit.push(i);
  }
  const total = lit.reduce((a, i) => a + values[i], 0);
  const opts = new Set([total]);
  // Typical slips: one light missed, or off by a carry.
  const slips = rng.shuffle([...lit.map((i) => total - values[i]), total + 1, total - 1, total + 2, total - 2, total + 10]);
  for (const s of slips) if (opts.size < 4 && s > 0) opts.add(s);
  for (let d = 3; opts.size < 4; d++) opts.add(total + d);
  const options = rng.shuffle([...opts]);
  return { values, lit, options, answer: options.indexOf(total), onMs: Math.max(450, 1000 - level * 30) };
}
