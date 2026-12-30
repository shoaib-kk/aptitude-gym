import { makeRng } from '../../lib/rng';

/** Levels run from 1 to 100, as reported for the real games. */
export const PLATFORM_MAX_LEVEL = 100;
/** Difficulty steps 1-20 spread over the first 80 or so levels; few people get past 50. */
export const tier = (level: number) => Math.min(20, 1 + Math.floor((level - 1) / 4));
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/* ---------- Number Pick: choose the tiles that make the target ---------- */

export type Op = '+' | '−' | '×' | '÷';
export interface PickItem {
  op: Op;
  tiles: number[];
  target: number;
  /** One known solution (tile indexes). Any tiles that work are accepted. */
  solution: number[];
}

/** For − and ÷ the biggest number goes first, so the order you tap them in never matters. */
export function combine(op: Op, xs: number[]): number {
  if (!xs.length) return NaN;
  const v = op === '−' || op === '÷' ? xs.slice().sort((a, b) => b - a) : xs;
  return v.slice(1).reduce((a, b) => (op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : a / b), v[0]);
}

export function generatePick(level: number, seed: number): PickItem {
  const rng = makeRng(seed);
  const t = tier(level);
  const ops: Op[] = t <= 1 ? ['+'] : t <= 2 ? ['+', '−'] : t <= 4 ? ['+', '−', '×'] : ['+', '−', '×', '÷'];
  const op = t <= 5 && rng.chance(0.45) ? ops[ops.length - 1] : rng.pick(ops);
  const n = t >= 6 && (op === '+' || (op === '×' && t >= 10)) && rng.chance(0.6) ? 3 : 2;
  const count = Math.min(9, 6 + Math.floor(t / 5));
  let sol: number[];
  if (op === '+') {
    const hi = t <= 1 ? 9 : 6 + t * 4;
    sol = range(n).map(() => rng.int(t <= 1 ? 1 : 3, hi));
  } else if (op === '−') {
    const b = rng.int(2, 6 + t * 3);
    sol = [b + rng.int(2, 8 + t * 4), b];
  } else if (op === '×') {
    const hi = t <= 6 ? 9 : 12 + Math.floor((t - 6) / 2);
    sol = n === 3 ? range(3).map(() => rng.int(2, 7)) : [rng.int(2, 12), rng.int(3, hi)];
  } else {
    const b = rng.int(2, t <= 8 ? 9 : 14);
    sol = [b * rng.int(2, t <= 8 ? 10 : 15), b];
  }
  const target = combine(op, sol);
  const lo = Math.max(1, Math.min(...sol) - 6);
  const hi = Math.max(...sol) + 8;
  const all = sol.slice();
  for (let guard = 0; all.length < count && guard < 600; guard++) {
    // Decoys sit near the real tiles, so size alone does not give the answer away.
    const v = rng.chance(0.7) ? rng.pick(sol) + rng.int(-5, 5) : rng.int(lo, hi);
    if (v >= 1 && v !== target && !all.includes(v)) all.push(v);
  }
  const order = rng.shuffle(range(all.length));
  return { op, tiles: order.map((i) => all[i]), target, solution: sol.map((_, i) => order.indexOf(i)) };
}

export function pickIsRight(item: PickItem, a: number[] | undefined): boolean {
  if (!a || a.length < 2 || new Set(a).size !== a.length) return false;
  return Math.abs(combine(item.op, a.map((i) => item.tiles[i])) - item.target) < 1e-9;
}

/* ---------- Shape Spin: find the cards that are the same pattern, turned ---------- */

export interface Mark {
  /** Cell 0-8 in a 3×3 card. */
  c: number;
  /** 0 circle, 1 square, 2 triangle. Each shape keeps one colour. */
  shape: number;
}
export interface Card {
  marks: Mark[];
  /** Degrees the whole card is turned. */
  angle: number;
  /** Keeps turning: 1 clockwise, -1 the other way, 0 still. */
  spin: number;
}
export interface SpinItem {
  cards: Card[];
  matches: number[];
}

const turnCell = (c: number) => {
  const r = Math.floor(c / 3);
  const k = c % 3;
  return k * 3 + (2 - r);
};
const flat = (m: Mark[]) =>
  m
    .map((x) => `${x.c}${x.shape}`)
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
  // Four to six cards, usually two matching and sometimes three.
  const n = level <= 9 ? 4 : level <= 29 ? 5 : 6;
  const markCount = Math.min(6, 3 + Math.floor(level / 12));
  const fresh = (): Mark[] => rng.shuffle(range(9)).slice(0, markCount).map((c) => ({ c, shape: rng.int(0, 2) }));
  let base = fresh();
  // A mirror-symmetric pattern would make its mirror decoy a true match.
  for (let g = 0; g < 200 && canonical(mirror(base)) === canonical(base); g++) base = fresh();
  const matchCount = level >= 7 && rng.chance(0.25) ? 3 : 2;
  const seen = new Set([canonical(base)]);
  const decoys: Mark[][] = [];
  const tryAdd = (m: Mark[]) => {
    const k = canonical(m);
    if (seen.has(k)) return;
    seen.add(k);
    decoys.push(m);
  };
  if (level >= 8) tryAdd(mirror(base));
  for (let g = 0; decoys.length < n - matchCount && g < 500; g++) {
    const m = base.map((x) => ({ ...x }));
    const t = rng.pick(m);
    if (rng.chance(0.5)) t.shape = (t.shape + rng.int(1, 2)) % 3;
    else {
      const free = range(9).filter((c) => !m.some((x) => x.c === c));
      if (free.length) t.c = rng.pick(free);
    }
    tryAdd(rng.chance(0.25) && level >= 15 ? mirror(m) : m);
  }
  const angle = () => (level <= 3 ? 0 : level <= 19 ? rng.int(0, 3) * 90 : rng.int(0, 23) * 15);
  const spin = () => (level >= 25 && rng.chance(Math.min(0.9, 0.3 + (level - 25) * 0.02)) ? rng.pick([1, -1]) : 0);
  const angles = new Set<number>();
  const cards: { card: Card; hit: boolean }[] = [
    ...range(matchCount).map(() => {
      let a = angle();
      for (let g = 0; g < 20 && angles.has(a) && level > 3; g++) a = angle();
      angles.add(a);
      return { card: { marks: base, angle: a, spin: spin() }, hit: true };
    }),
    ...decoys.slice(0, n - matchCount).map((marks) => ({ card: { marks, angle: angle(), spin: spin() }, hit: false })),
  ];
  const mixed = rng.shuffle(cards);
  return { cards: mixed.map((x) => x.card), matches: mixed.flatMap((x, i) => (x.hit ? [i] : [])) };
}

/* ---------- Digit Recall ---------- */

export interface RecallItem {
  seq: string[];
  reverse: boolean;
  letters: boolean;
  /** Keys on the keypad, in order. */
  keys: string[];
  /** The first backwards round of the run. */
  firstReverse: boolean;
}
/** From this level the sequence goes in backwards. */
export const REVERSE_FROM = 31;
const DIGIT_KEYS = ['7', '8', '9', '4', '5', '6', '1', '2', '3'];
/** No O or I, which look like 0 and 1. */
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'.split('');

export function recallLength(level: number): number {
  if (level < REVERSE_FROM) return Math.min(5, 2 + Math.floor((level - 1) / 8));
  return Math.min(8, 3 + Math.floor((level - REVERSE_FROM) / 13));
}
export function generateRecall(level: number, seed: number, prev?: RecallItem): RecallItem {
  const rng = makeRng(seed);
  const reverse = level >= REVERSE_FROM;
  // Rounds alternate between digits and letters.
  const letters = prev ? !prev.letters : false;
  const size = level < 15 ? 6 : level < REVERSE_FROM ? 9 : 12;
  const keys = letters ? rng.shuffle(LETTERS).slice(0, size).sort() : DIGIT_KEYS;
  const seq: string[] = [];
  while (seq.length < recallLength(level)) {
    const c = rng.pick(keys);
    if (c !== seq[seq.length - 1]) seq.push(c);
  }
  return { seq, reverse, letters, keys, firstReverse: reverse && !prev?.reverse };
}
export const recallTarget = (i: RecallItem) => (i.reverse ? i.seq.slice().reverse() : i.seq).join('');

/* ---------- Ring Back: n-back on hexagon rings ---------- */

/** One yellow segment outside, and later a blue one inside. Positions 0-5. */
export interface Ring {
  y: number;
  b: number | null;
}
export interface RingItem {
  n: number;
  /** Rings to memorise before answering: at the start, and whenever n changes. */
  intro: Ring[];
  /** The last n rings before this one, oldest first. */
  back: Ring[];
  ring: Ring;
  match: boolean;
}
export const ringN = (level: number) => (level <= 20 ? 1 : level <= 40 ? 2 : level <= 60 ? 3 : 4);
const sameRing = (a: Ring, b: Ring) => a.y === b.y && a.b === b.b;

export function generateRing(level: number, seed: number, prev?: RingItem): RingItem {
  const rng = makeRng(seed);
  const n = ringN(level);
  const blue = level >= 11;
  const make = (): Ring => ({ y: rng.int(0, 5), b: blue && rng.chance(0.75) ? rng.int(0, 5) : null });
  const keep = prev && prev.n === n;
  const intro: Ring[] = [];
  while (!keep && intro.length < n) {
    const r = make();
    if (!intro.some((x) => sameRing(x, r))) intro.push(r);
  }
  const back = keep ? [...prev.back, prev.ring].slice(-n) : intro;
  const target = back[0];
  let ring: Ring;
  if (rng.chance(0.45)) ring = target;
  else {
    // Near misses: move one segment a step, or show the ring from the wrong number of steps back.
    const kinds = [
      () => ({ ...target, y: (target.y + rng.pick([1, 5])) % 6 }),
      () => (target.b == null ? make() : { ...target, b: (target.b + rng.pick([1, 5])) % 6 }),
      () => (n > 1 ? back[back.length - 1] : make()),
      make,
    ];
    ring = rng.pick(kinds)();
    for (let g = 0; g < 50 && sameRing(ring, target); g++) ring = make();
  }
  return { n, intro, back, ring, match: sameRing(ring, target) };
}

/* ---------- Odd One Out ---------- */

export interface Glyph {
  shape: number;
  color: string;
  /** Degrees. */
  rot: number;
}
export interface OddItem {
  cols: number;
  /** All the same except glyphs[odd]. */
  glyphs: Glyph[];
  odd: number;
  /** What sets the odd one apart. */
  by: ('colour' | 'shape' | 'direction')[];
  /** Every shape turns together at higher levels. */
  turning: boolean;
}
/** The last four look different when turned, so only they are used for direction. */
export const GLYPHS = ['circle', 'square', 'triangle', 'arrow', 'corner', 'flag'] as const;
export const glyphKey = (g: Glyph) => `${g.shape}-${g.color}-${g.rot}`;
const HUES = [348, 210, 40, 140, 265];
const hsl = (h: number, l = 46) => `hsl(${(h + 360) % 360} 72% ${l}%)`;

export function generateOdd(level: number, seed: number): OddItem {
  const rng = makeRng(seed);
  const count = [6, 9, 12, 16, 20, 25, 30][Math.min(6, Math.floor((level - 1) / 8))];
  const cols = [6, 9].includes(count) ? 3 : count === 12 || count === 16 ? 4 : count === 30 ? 6 : 5;
  // Early levels change three things at once, middle levels two, later levels one.
  const how = level <= 10 ? 3 : level <= 25 ? 2 : 1;
  const by = rng.shuffle<OddItem['by'][number]>(['colour', 'shape', 'direction']).slice(0, how);
  const shape = rng.int(2, 5);
  const hue = rng.pick(HUES);
  const rot = rng.int(0, 3) * 90;
  const same: Glyph = { shape, color: hsl(hue), rot };
  const odd: Glyph = { ...same };
  if (by.includes('colour')) odd.color = level <= 25 ? hsl(rng.pick(HUES.filter((h) => h !== hue))) : level <= 50 ? hsl(hue + rng.pick([-1, 1]) * 38) : hsl(hue + rng.pick([-1, 1]) * 20);
  if (by.includes('shape')) odd.shape = 2 + ((shape - 2 + rng.int(1, 3)) % 4);
  if (by.includes('direction')) odd.rot = (rot + (level >= 46 ? rng.pick([45, 315]) : rng.int(1, 3) * 90)) % 360;
  const at = rng.int(0, count - 1);
  return { cols, glyphs: range(count).map((i) => (i === at ? odd : same)), odd: at, by, turning: level >= 60 };
}

/* ---------- Path Slide ---------- */

/** Openings bitmask: N 1, E 2, S 4, W 8. 0 = plain tile; -1 = empty space. */
export interface TilePathItem {
  size: number;
  /** Cells of the two end blocks. */
  ends: [number, number];
  /** Blocks that never move: both ends and any grey ones. */
  fixed: boolean[];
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
/** Cells joined to the first end so far, and whether they reach the other end. */
export function trace(item: Pick<TilePathItem, 'size' | 'ends'>, board: number[]): { cells: number[]; done: boolean } {
  const { size, ends } = item;
  const cells = [ends[0]];
  let at = ends[0];
  let out = DIRS.find((d) => d.bit === board[at])!;
  for (let g = 0; g < size * size; g++) {
    const r = Math.floor(at / size) + out.dr;
    const c = (at % size) + out.dc;
    if (r < 0 || r >= size || c < 0 || c >= size) return { cells, done: false };
    at = r * size + c;
    const t = board[at];
    if (t <= 0 || !(t & out.opp)) return { cells, done: false };
    cells.push(at);
    if (at === ends[1]) return { cells, done: true };
    if (t === out.opp) return { cells, done: false };
    out = DIRS.find((d) => d.bit === (t & ~out.opp))!;
  }
  return { cells, done: false };
}
/** Empty spaces a block can slide into. */
export const gapsNextTo = (item: Pick<TilePathItem, 'size' | 'fixed'>, board: number[], i: number) =>
  board[i] === -1 || item.fixed[i] ? [] : neighbours(item.size, i).filter((j) => board[j] === -1);
export function slideTo(board: number[], from: number, to: number): number[] {
  const b = board.slice();
  b[to] = b[from];
  b[from] = -1;
  return b;
}

export function generateTilePath(level: number, seed: number): TilePathItem {
  const rng = makeRng(seed);
  // 3×3 to start, then 4×4 with grey blocks that do not move.
  const size = level <= 10 ? 3 : 4;
  const gaps = level <= 4 ? 2 : level <= 10 ? 1 : level <= 24 ? 2 : 1;
  const grey = size === 3 ? 0 : level <= 20 ? 1 : 2;
  const cells = size * size;
  const [lo, hi] = size === 3 ? [level <= 4 ? 3 : 4, 6] : [5, 9];
  for (;;) {
    const route = [rng.int(0, cells - 1)];
    const want = rng.int(lo, hi);
    while (route.length < want) {
      const next = neighbours(size, route[route.length - 1]).filter((n) => !route.includes(n));
      if (!next.length) break;
      route.push(rng.pick(next));
    }
    if (route.length < want) continue;
    const solved: number[] = Array(cells).fill(0);
    route.forEach((cell, k) => {
      const bit = (o: number | undefined) => (o == null ? 0 : DIRS.find((d) => cell + d.dr * size + d.dc === o && neighbours(size, cell).includes(o))!.bit);
      solved[cell] = bit(route[k - 1]) | bit(route[k + 1]);
    });
    const ends: [number, number] = [route[0], route[route.length - 1]];
    const fixed = Array(cells).fill(false);
    fixed[ends[0]] = fixed[ends[1]] = true;
    const spare = rng.shuffle(range(cells).filter((i) => !route.includes(i)));
    if (spare.length < gaps + grey) continue;
    spare.forEach((i, k) => {
      if (k < gaps) solved[i] = -1;
      else if (k < gaps + grey) fixed[i] = true;
      else if (level >= 7 && rng.chance(0.6)) solved[i] = rng.pick([5, 10, 3, 6, 12, 9]);
    });
    const item = { size, ends, fixed };
    const moves = Math.min(60, 3 + Math.floor(level * 0.9));
    let board = solved;
    let last = -1;
    let made = 0;
    for (let m = 0; m < moves; m++) {
      const can = range(cells).filter((i) => i !== last && gapsNextTo(item, board, i).length);
      if (!can.length) break;
      const from = rng.pick(can);
      const to = rng.pick(gapsNextTo(item, board, from));
      board = slideTo(board, from, to);
      last = to;
      made++;
    }
    if (made >= Math.min(3, moves) && !trace(item, board).done) return { ...item, board, scramble: made };
  }
}

/* ---------- Light Sum ---------- */

export interface LightItem {
  values: number[];
  /** Circles in the order they flash; none flashes twice. */
  lit: number[];
  options: number[];
  answer: number;
  onMs: number;
}
export function generateLights(level: number, seed: number): LightItem {
  const rng = makeRng(seed);
  // Six tiers, adding one more flash each time.
  const step = Math.min(6, 1 + Math.floor((level - 1) / 8));
  const lit = 1 + step;
  const circles = Math.min(9, 4 + step);
  const top = step <= 2 ? 9 : step <= 4 ? 15 : 20;
  const values = range(circles).map(() => rng.int(1, top));
  const order = rng.shuffle(range(circles)).slice(0, lit);
  const total = order.reduce((a, i) => a + values[i], 0);
  const opts = new Set([total]);
  // Typical slips: one circle missed, or off by a carry.
  const slips = rng.shuffle([...order.map((i) => total - values[i]), total + 1, total - 1, total + 2, total - 2, total + 10]);
  for (const s of slips) if (opts.size < 4 && s > 0) opts.add(s);
  for (let d = 3; opts.size < 4; d++) opts.add(total + d);
  const options = rng.shuffle([...opts]);
  return { values, lit: order, options, answer: options.indexOf(total), onMs: Math.max(500, 900 - step * 60) };
}

/* ---------- Picture Slide ---------- */

export interface PictureItem {
  size: number;
  /** board[position] = picture piece there; -1 is the gap. The missing piece is the last one. */
  board: number[];
  /** Seed for drawing the picture. */
  art: number;
  studyMs: number;
  scramble: number;
}
export const pictureSolved = (board: number[]) => board.every((p, i) => p === i || (p === -1 && i === board.length - 1));

export function generatePicture(level: number, seed: number): PictureItem {
  const rng = makeRng(seed);
  const size = level <= 12 ? 3 : 4;
  const cells = size * size;
  const scramble = size === 3 ? 2 + level * 2 : Math.min(90, 6 + (level - 12) * 2);
  for (;;) {
    let board = range(cells).map((i) => (i === cells - 1 ? -1 : i));
    let last = -1;
    for (let m = 0; m < scramble; m++) {
      const gap = board.indexOf(-1);
      const from = rng.pick(neighbours(size, gap).filter((i) => i !== last));
      board = slideTo(board, from, gap);
      last = gap;
    }
    if (!pictureSolved(board)) return { size, board, art: rng.int(1, 1e9), studyMs: 5000, scramble };
  }
}
