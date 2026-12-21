import type { Rng } from '../../lib/rng';

export interface MathQ {
  type: string;
  prompt: string;
  answer: number;
  /** Wrong answers from common slips. */
  slips: number[];
  unit: 'money' | 'pct' | 'plain' | 'kmh' | 'days';
  explain: string;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function fmt(n: number, unit: MathQ['unit']): string {
  const v = r2(n);
  const s = Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/0$/, '');
  switch (unit) {
    case 'money':
      return Number.isInteger(v) ? `$${v}` : `$${v.toFixed(2)}`;
    case 'pct':
      return `${s}%`;
    case 'kmh':
      return `${s} km/h`;
    case 'days':
      return `${s} days`;
    default:
      return s;
  }
}

type Gen = (rng: Rng) => MathQ;

const pctOf: Gen = (rng) => {
  const p = rng.pick([10, 15, 20, 25, 30, 40, 75]);
  const base = rng.int(2, 20) * 20;
  const ans = (p * base) / 100;
  return {
    type: 'percentage',
    prompt: `What is ${p}% of ${base}?`,
    answer: ans,
    slips: [base - ans, ans * 2, ans / 10, ans + 10],
    unit: 'plain',
    explain: `${p}% of ${base} = ${base} × ${p / 100} = ${r2(ans)}.`,
  };
};

const unitRate: Gen = (rng) => {
  const n = rng.int(3, 9);
  const u = rng.int(3, 18) / 2;
  const m = rng.pick([2, 4, 5, 6, 7, 10, 12].filter((x) => x !== n));
  const c = n * u;
  return {
    type: 'unit rate',
    prompt: `${n} notebooks cost ${fmt(c, 'money')}. At the same price, how much do ${m} notebooks cost?`,
    answer: m * u,
    slips: [(m - 1) * u, (m + 1) * u, r2((c * n) / m), c + (m - n)],
    unit: 'money',
    explain: `One costs ${fmt(c, 'money')} ÷ ${n} = ${fmt(u, 'money')}, so ${m} cost ${fmt(m * u, 'money')}.`,
  };
};

const orderOps: Gen = (rng) => {
  const a = rng.int(2, 12);
  const b = rng.int(2, 9);
  const c = rng.int(2, 9);
  const d = rng.int(1, Math.min(9, a + b * c - 1));
  return {
    type: 'order of operations',
    prompt: `${a} + ${b} × ${c} − ${d} = ?`,
    answer: a + b * c - d,
    slips: [(a + b) * c - d, a + b * (c - d), a + b * c + d],
    unit: 'plain',
    explain: `Multiply first: ${b} × ${c} = ${b * c}, then ${a} + ${b * c} − ${d} = ${a + b * c - d}.`,
  };
};

const fractionOf: Gen = (rng) => {
  const q = rng.pick([3, 4, 5, 6, 8]);
  const k = rng.int(1, q - 1);
  const N = q * rng.int(3, 15);
  return {
    type: 'fractions',
    prompt: `What is ${k}/${q} of ${N}?`,
    answer: (N * k) / q,
    slips: [N / q, N - (N * k) / q, (N * k) / q + k],
    unit: 'plain',
    explain: `${N} ÷ ${q} = ${N / q}, × ${k} = ${(N * k) / q}.`,
  };
};

const discount: Gen = (rng) => {
  const P = rng.int(4, 40) * 5;
  const p = rng.pick([10, 20, 25, 30, 40]);
  const off = (P * p) / 100;
  return {
    type: 'discount',
    prompt: `A jacket priced at ${fmt(P, 'money')} is reduced by ${p}%. What is the sale price?`,
    answer: P - off,
    slips: [off, P - p, P + off],
    unit: 'money',
    explain: `${p}% of ${fmt(P, 'money')} is ${fmt(off, 'money')}; ${fmt(P, 'money')} − ${fmt(off, 'money')} = ${fmt(P - off, 'money')}.`,
  };
};

const ratio: Gen = (rng) => {
  const [a, b] = rng.pick([
    [1, 2],
    [1, 3],
    [2, 3],
    [3, 4],
    [2, 5],
    [3, 5],
    [4, 5],
  ] as const);
  const T = (a + b) * rng.int(4, 30);
  const big = (T * b) / (a + b);
  return {
    type: 'ratio',
    prompt: `${fmt(T, 'money')} is shared between two people in the ratio ${a}:${b}. How much is the larger share?`,
    answer: big,
    slips: [(T * a) / (a + b), T / (a + b), T / 2, big + T / (a + b)],
    unit: 'money',
    explain: `${a} + ${b} = ${a + b} parts; one part is ${fmt(T / (a + b), 'money')}; ${b} parts = ${fmt(big, 'money')}.`,
  };
};

const pctChange: Gen = (rng) => {
  const old = rng.int(2, 15) * 20;
  const p = rng.pick([10, 20, 25, 40, 50]);
  const nw = old * (1 + p / 100);
  return {
    type: 'percentage change',
    prompt: `A monthly fee rises from ${fmt(old, 'money')} to ${fmt(nw, 'money')}. What is the percentage increase?`,
    answer: p,
    slips: [Math.round(((nw - old) / nw) * 1000) / 10, nw - old, p + 5],
    unit: 'pct',
    explain: `Increase ${fmt(nw - old, 'money')} ÷ original ${fmt(old, 'money')} = ${p}%. Divide by the original, not the new amount.`,
  };
};

const missingAverage: Gen = (rng) => {
  const avg = rng.int(16, 40);
  const xs = [rng.int(avg - 5, avg + 5), rng.int(avg - 5, avg + 5), rng.int(avg - 5, avg + 5)];
  const sum3 = xs.reduce((a, b) => a + b, 0);
  const ans = avg * 4 - sum3;
  return {
    type: 'averages',
    prompt: `The average of four numbers is ${avg}. Three of them are ${xs.join(', ')}. What is the fourth?`,
    answer: ans,
    slips: [Math.round(sum3 / 3), avg, avg * 4],
    unit: 'plain',
    explain: `Four numbers averaging ${avg} total ${avg * 4}; ${avg * 4} − ${sum3} = ${ans}.`,
  };
};

const reversePct: Gen = (rng) => {
  const p = rng.pick([10, 20, 25, 40]);
  const O = rng.int(3, 25) * 20;
  const S = O * (1 - p / 100);
  return {
    type: 'reverse percentage',
    prompt: `After a ${p}% discount, a pair of shoes costs ${fmt(S, 'money')}. What was the original price?`,
    answer: O,
    slips: [r2(S * (1 + p / 100)), S + p, O + 20],
    unit: 'money',
    explain: `${fmt(S, 'money')} is ${100 - p}% of the original, so the original is ${fmt(S, 'money')} ÷ ${(100 - p) / 100} = ${fmt(O, 'money')}.`,
  };
};

const speed: Gen = (rng) => {
  const v = rng.pick([48, 60, 64, 72, 80, 84, 96]);
  const t = rng.pick([0.75, 1.25, 1.5, 1.75, 2.25, 2.5]);
  const D = v * t;
  const H = Math.floor(t);
  const M = Math.round((t - H) * 60);
  const timeText = H ? `${H} hour${H > 1 ? 's' : ''} ${M} minutes` : `${M} minutes`;
  return {
    type: 'speed, distance, time',
    prompt: `A train covers ${D} km in ${timeText}. What is its average speed?`,
    answer: v,
    slips: [r2(D / (H + M / 100)), H ? r2(D / H) : D, v + 8],
    unit: 'kmh',
    explain: `${timeText} = ${t} hours; ${D} ÷ ${t} = ${v} km/h. Minutes are sixtieths of an hour, not hundredths.`,
  };
};

const workRate: Gen = (rng) => {
  const [w1, w2, d1] = rng.pick([
    [6, 4, 10],
    [4, 8, 12],
    [3, 2, 8],
    [5, 2, 6],
    [8, 6, 9],
    [9, 6, 4],
    [10, 4, 6],
    [12, 9, 6],
  ] as const);
  const ans = (w1 * d1) / w2;
  return {
    type: 'inverse proportion',
    prompt: `${w1} people take ${d1} days to paint a building. At the same rate, how long would ${w2} people take?`,
    answer: ans,
    slips: [r2((d1 * w2) / w1), d1 + (w1 - w2), d1],
    unit: 'days',
    explain: `It is ${w1} × ${d1} = ${w1 * d1} person-days of work; ${w1 * d1} ÷ ${w2} = ${r2(ans)} days. Fewer people take longer.`,
  };
};

export const MATH_BY_DIFFICULTY: Record<1 | 2 | 3, Gen[]> = {
  1: [pctOf, unitRate, orderOps, fractionOf],
  2: [discount, ratio, pctChange, missingAverage],
  3: [reversePct, speed, workRate, pctChange],
};

/** Four distinct options: the answer plus slips, topped up with near values when slips collide. */
export function mathOptions(rng: Rng, q: MathQ): { options: string[]; answer: number } {
  const seen = new Set([fmt(q.answer, q.unit)]);
  const wrong: string[] = [];
  for (const s of rng.shuffle(q.slips)) {
    const f = fmt(s, q.unit);
    if (s > 0 && Number.isFinite(s) && !seen.has(f)) {
      seen.add(f);
      wrong.push(f);
    }
    if (wrong.length === 3) break;
  }
  for (let k = 1; wrong.length < 3; k++) {
    const f = fmt(q.answer + (k % 2 ? k : -k) * (q.unit === 'pct' ? 5 : Math.max(1, Math.round(q.answer / 10))), q.unit);
    if (!seen.has(f) && !f.startsWith('-') && !f.startsWith('$-')) {
      seen.add(f);
      wrong.push(f);
    }
  }
  const options = rng.shuffle([fmt(q.answer, q.unit), ...wrong]);
  return { options, answer: options.indexOf(fmt(q.answer, q.unit)) };
}
