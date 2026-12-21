import { makeRng, type Rng } from '../../lib/rng';

export type Op = '+' | '−' | '×' | '÷';
export type Tok = number | Op | '(' | ')';

export interface Bubble {
  text: string;
  value: number;
  ok: boolean;
  /** Home position in the 720 × 400 board, plus wander parameters. */
  x: number;
  y: number;
  ax: number;
  ay: number;
  wx: number;
  wy: number;
  px: number;
  py: number;
}

export interface BubblesItem {
  target: number;
  bubbles: Bubble[];
  level: number;
}

export interface BubblesAnswer {
  pops: number[];
}

export const BOARD_W = 720;
export const BOARD_H = 400;
export const BUBBLE_R = 60;

const PREC: Record<Op, number> = { '+': 1, '−': 1, '×': 2, '÷': 2 };

function apply(op: Op, a: number, b: number): number {
  switch (op) {
    case '+':
      return a + b;
    case '−':
      return a - b;
    case '×':
      return a * b;
    case '÷':
      return a / b;
  }
}

/** Shunting-yard evaluation with normal precedence. */
export function evaluate(toks: Tok[]): number {
  const out: number[] = [];
  const ops: (Op | '(')[] = [];
  const reduce = () => {
    const op = ops.pop() as Op;
    const b = out.pop()!;
    const a = out.pop()!;
    out.push(apply(op, a, b));
  };
  for (const t of toks) {
    if (typeof t === 'number') out.push(t);
    else if (t === '(') ops.push(t);
    else if (t === ')') {
      while (ops.length && ops[ops.length - 1] !== '(') reduce();
      ops.pop();
    } else {
      while (ops.length && ops[ops.length - 1] !== '(' && PREC[ops[ops.length - 1] as Op] >= PREC[t]) reduce();
      ops.push(t);
    }
  }
  while (ops.length) reduce();
  return out[0];
}

export function fmtNum(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

export function toText(toks: Tok[]): string {
  let s = '';
  toks.forEach((t, i) => {
    if (t === '(') s += (i ? ' ' : '') + '(';
    else if (t === ')') s += ')';
    else {
      const prev = toks[i - 1];
      s += (i && prev !== '(' ? ' ' : '') + (typeof t === 'number' ? fmtNum(t) : t);
    }
  });
  return s;
}

function divisors(n: number): number[] {
  const out: number[] = [];
  for (let d = 2; d <= 12 && d < n; d++) if (n % d === 0) out.push(d);
  return out;
}

function single(rng: Rng, t: number): Tok[] | null {
  switch (rng.pick(['+', '−', '×', '÷'] as const)) {
    case '+': {
      if (t < 3) return null;
      const a = rng.int(1, t - 1);
      return [a, '+', t - a];
    }
    case '−': {
      const b = rng.int(2, Math.min(30, Math.max(3, t)));
      return [t + b, '−', b];
    }
    case '×': {
      const ds = divisors(t);
      if (!ds.length) return null;
      const b = rng.pick(ds);
      return [t / b, '×', b];
    }
    case '÷': {
      const b = rng.int(2, 9);
      return [t * b, '÷', b];
    }
  }
}

function twoStep(rng: Rng, t: number): Tok[] | null {
  switch (rng.int(0, 4)) {
    case 0: {
      const b = rng.int(2, 9);
      const a = Math.floor(t / b) + rng.int(1, 3);
      const c = a * b - t;
      return c >= 1 ? [a, '×', b, '−', c] : null;
    }
    case 1: {
      const b = rng.int(2, 9);
      const maxA = Math.floor((t - 1) / b);
      if (maxA < 2) return null;
      const a = rng.int(2, maxA);
      return [a, '×', b, '+', t - a * b];
    }
    case 2: {
      const c = rng.int(2, 9);
      const maxB = Math.floor((t - 1) / c);
      if (maxB < 2) return null;
      const b = rng.int(2, maxB);
      return [t - b * c, '+', b, '×', c];
    }
    case 3: {
      if (t < 3) return null;
      const b = rng.int(2, 9);
      const q = rng.int(2, Math.min(t - 1, 15));
      return [q * b, '÷', b, '+', t - q];
    }
    default: {
      const ds = divisors(t).filter((d) => d <= 9 && t / d >= 2);
      if (!ds.length) return null;
      const c = rng.pick(ds);
      const s = t / c;
      const a = rng.int(1, s - 1);
      return ['(', a, '+', s - a, ')', '×', c];
    }
  }
}

function decimal(rng: Rng, t: number): Tok[] | null {
  switch (rng.int(0, 2)) {
    case 0: {
      if (t < 3) return null;
      const x = rng.int(1, t - 2);
      return [x + 0.5, '+', t - x - 0.5];
    }
    case 1:
      return [2 * t, '×', 0.5];
    default: {
      const b = rng.int(1, 9) + 0.5;
      return [t + b, '−', b];
    }
  }
}

type Maker = (rng: Rng, t: number) => Tok[] | null;

function makeFor(rng: Rng, t: number, makers: Maker[]): Tok[] | null {
  for (let i = 0; i < 30; i++) {
    const toks = rng.pick(makers)(rng, t);
    if (toks && Math.abs(evaluate(toks) - t) < 1e-9 && toks.every((x) => typeof x !== 'number' || x > 0)) return toks;
  }
  return null;
}

/** A decoy from a true expression with one operator flipped (3 + 4 -> 3 × 4). */
function flipped(rng: Rng, toks: Tok[], t: number): Tok[] | null {
  const opIdx = toks.map((x, i) => (x === '+' || x === '−' || x === '×' || x === '÷' ? i : -1)).filter((i) => i >= 0);
  const i = rng.pick(opIdx);
  const swaps: Record<Op, Op[]> = { '+': ['−', '×'], '−': ['+'], '×': ['+', '÷'], '÷': ['×'] };
  const copy = toks.slice();
  copy[i] = rng.pick(swaps[toks[i] as Op]);
  const v = evaluate(copy);
  if (!Number.isFinite(v) || v <= 0 || Math.abs(v - t) < 1e-9 || !Number.isInteger(v * 2)) return null;
  return copy;
}

interface LevelSpec {
  minT: number;
  maxT: number;
  count: number;
  trueMakers: Maker[];
  decoyMakers: Maker[];
  halfDecoys: boolean;
}

function spec(level: number): LevelSpec {
  if (level <= 3)
    return {
      minT: 10,
      maxT: 20 + level * 10,
      count: [6, 7, 7][level - 1],
      trueMakers: [single],
      decoyMakers: [single],
      halfDecoys: false,
    };
  if (level <= 6)
    return {
      minT: 10,
      maxT: 100,
      count: [8, 8, 9][level - 4],
      trueMakers: [single, twoStep],
      decoyMakers: [single, twoStep, twoStep],
      halfDecoys: false,
    };
  return {
    minT: 12,
    maxT: 100,
    count: [9, 10, 10][Math.min(level, 9) - 7],
    trueMakers: [twoStep, twoStep, decimal],
    decoyMakers: [twoStep, decimal],
    halfDecoys: true,
  };
}

export function generateBubbles(level: number, seed: number): BubblesItem {
  const rng = makeRng(seed);
  const s = spec(level);
  for (let attempt = 0; attempt < 50; attempt++) {
    const target = rng.int(s.minT, s.maxT);
    const nTrue = rng.int(2, 3);
    const seen = new Set<string>();
    const exprs: { toks: Tok[]; ok: boolean }[] = [];
    const add = (toks: Tok[] | null, ok: boolean) => {
      if (!toks) return false;
      const text = toText(toks);
      if (seen.has(text)) return false;
      seen.add(text);
      exprs.push({ toks, ok });
      return true;
    };
    for (let i = 0; i < 20 && exprs.length < nTrue; i++) add(makeFor(rng, target, s.trueMakers), true);
    if (exprs.length < nTrue) continue;
    const trues = exprs.slice();
    let guard = 0;
    while (exprs.length < s.count && guard++ < 200) {
      const kind = rng.int(0, s.halfDecoys ? 2 : 1);
      if (kind === 0) {
        // near miss: an expression that equals target ± 1..3
        const off = rng.pick([-3, -2, -1, 1, 2, 3]);
        if (target + off < 2) continue;
        add(makeFor(rng, target + off, s.decoyMakers), false);
      } else if (kind === 1) {
        add(flipped(rng, rng.pick(trues).toks, target), false);
      } else {
        // a sneaky half: target ± 0.5
        const half = rng.chance(0.5) ? 0.5 : -0.5;
        add([2 * target + 2 * half, '÷', 2], false);
      }
    }
    if (exprs.length < s.count) continue;
    const order = rng.shuffle(exprs);
    // Lay bubbles on a jittered grid; each wanders on a small Lissajous path, so they never overlap.
    const cols = order.length <= 8 ? 4 : 5;
    const rows = Math.ceil(order.length / cols);
    const cw = BOARD_W / cols;
    const ch = BOARD_H / rows;
    const bubbles: Bubble[] = order.map((e, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const inRow = row === rows - 1 ? order.length - row * cols : cols;
      const offset = (cols - inRow) * cw * 0.5;
      const ax = Math.max(4, cw / 2 - BUBBLE_R - 4);
      const ay = Math.max(6, ch / 2 - BUBBLE_R - 4);
      return {
        text: toText(e.toks),
        value: evaluate(e.toks),
        ok: e.ok,
        x: offset + cw * (col + 0.5),
        y: ch * (row + 0.5),
        ax: ax * (0.5 + rng.next() * 0.5),
        ay: ay * (0.5 + rng.next() * 0.5),
        wx: 0.0006 + rng.next() * 0.0008,
        wy: 0.0006 + rng.next() * 0.0008,
        px: rng.next() * Math.PI * 2,
        py: rng.next() * Math.PI * 2,
      };
    });
    return { target, bubbles, level };
  }
  throw new Error(`bubble-sums: could not generate level ${level} seed ${seed}`);
}
