import { makeRng, type Rng } from '../../lib/rng';
import type { McqItem } from '../shared/Mcq';

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/* ---------- Next Number ---------- */

export interface SeqItem {
  shown: string[];
  answer: string;
  /** Five choices; options[key] is the answer. */
  options: string[];
  key: number;
  rule: string;
  kind: string;
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
export const frac = (n: number, d: number) => {
  const g = gcd(n, d) || 1;
  return d / g === 1 ? String(n / g) : `${n / g}/${d / g}`;
};
/** Reads "12", "-3", "3/4" and "0.75" as numbers; null when it is not a number. */
export function parseNumber(s: string): number | null {
  const t = s.replace(/[\s,]/g, '').replace('−', '-');
  const f = /^(-?\d+)\/(-?\d+)$/.exec(t);
  if (f) return Number(f[2]) === 0 ? null : Number(f[1]) / Number(f[2]);
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null;
}
type SeqMaker = (r: Rng) => { xs: (number | string)[]; rule: string; kind: string };
const grow = (n: number, start: number[], f: (xs: number[], i: number) => number) => {
  const xs = start.slice();
  while (xs.length < n) xs.push(f(xs, xs.length));
  return xs;
};
const sign = (n: number) => (n < 0 ? `− ${-n}` : `+ ${n}`);
const PRIMES = range(80).filter((n) => n > 1 && !range(n).some((d) => d > 1 && n % d === 0));
const SEQ: SeqMaker[][] = [
  [
    (r) => { const d = r.pick([-9, -7, 6, 7, 8, 11, 13]); return { xs: grow(6, [r.int(5, 60)], (x) => x[x.length - 1] + d), rule: `${sign(d)} each time`, kind: 'constant step' }; },
    (r) => { const k = r.int(2, 4); return { xs: grow(6, [r.int(2, 6)], (x) => x[x.length - 1] * k), rule: `× ${k} each time`, kind: 'multiply' }; },
    (r) => { const d = r.int(2, 5); return { xs: grow(7, [r.int(1, 12)], (x, i) => x[x.length - 1] + d + i - 1), rule: `the step grows by 1 each time (+${d}, +${d + 1}, +${d + 2} …)`, kind: 'growing step' }; },
  ],
  [
    (r) => { const d = r.int(1, 6); const s = r.int(2, 5); return { xs: grow(7, [r.int(1, 20)], (x, i) => x[x.length - 1] + d + s * (i - 1)), rule: `the steps rise by ${s} each time`, kind: 'growing step' }; },
    (r) => { const a = r.int(1, 7); const b = a + r.int(1, 6); return { xs: grow(7, [a, b], (x) => x[x.length - 1] + x[x.length - 2]), rule: 'each number is the sum of the two before it', kind: 'uses earlier terms' }; },
    (r) => { const k = r.int(-4, 7); const s = r.int(1, 5); return { xs: range(6).map((i) => (i + s) ** 2 + k), rule: k ? `squares ${sign(k)}` : 'square numbers', kind: 'powers' }; },
    (r) => { const m = r.int(2, 3); const c = r.pick([-3, -2, -1, 1, 2, 3, 5]); return { xs: grow(6, [r.int(4, 8)], (x) => x[x.length - 1] * m + c), rule: `× ${m}, then ${sign(c)}`, kind: 'two-step rule' }; },
  ],
  [
    (r) => { const [a, b] = [r.int(2, 20), r.int(30, 60)]; const [d, e] = [r.int(3, 9), -r.int(2, 8)]; return { xs: range(8).map((i) => (i % 2 ? b + e * ((i - 1) / 2) : a + d * (i / 2))), rule: `two sequences taking turns: ${sign(d)} and ${sign(e)}`, kind: 'interleaved' }; },
    (r) => { const m = 2; const c = r.int(2, 6); return { xs: grow(8, [r.int(2, 7)], (x, i) => (i % 2 ? x[x.length - 1] * m : x[x.length - 1] + c)), rule: `alternates × ${m} and + ${c}`, kind: 'alternating' }; },
    (r) => { const s = r.int(0, 5); return { xs: PRIMES.slice(s, s + 7), rule: 'prime numbers in order', kind: 'primes' }; },
    (r) => { const n = r.int(1, 5); const d = n + r.int(1, 4); const p = r.int(1, 3); const q = p + r.int(1, 3); return { xs: range(6).map((i) => `${n + p * i}/${d + q * i}`), rule: `top + ${p}, bottom + ${q}`, kind: 'fractions' }; },
    (r) => { const k = r.int(-3, 6); return { xs: range(6).map((i) => (i + 1) ** 3 + k), rule: k ? `cubes ${sign(k)}` : 'cube numbers', kind: 'powers' }; },
  ],
  [
    (r) => { return { xs: grow(7, [r.int(1, 3), r.int(3, 6)], (x) => 2 * x[x.length - 1] + x[x.length - 2]), rule: 'twice the last number, plus the one before it', kind: 'uses earlier terms' }; },
    (r) => { return { xs: grow(6, [r.int(1, 4)], (x, i) => x[x.length - 1] * (i + 1)), rule: 'multiply by 2, then 3, then 4 …', kind: 'growing multiple' }; },
    (r) => { const s = r.int(1, 9); return { xs: grow(8, [s], (x, i) => x[x.length - 1] + PRIMES[i - 1]), rule: 'add the primes in turn: 2, 3, 5, 7 …', kind: 'primes' }; },
    (r) => { const [a, b, c] = [r.int(1, 4), r.int(2, 5), r.int(4, 8)]; return { xs: grow(8, [a, b, c], (x) => x[x.length - 1] + x[x.length - 2] + x[x.length - 3]), rule: 'each number is the sum of the three before it', kind: 'uses earlier terms' }; },
    (r) => { const k = r.int(1, 3); return { xs: range(7).map((i) => (i + 1) * (i + 1 + k)), rule: `1×${1 + k}, 2×${2 + k}, 3×${3 + k} …`, kind: 'products' }; },
  ],
  [
    (r) => { return { xs: grow(7, [r.int(2, 4), r.int(3, 5)], (x) => x[x.length - 1] * 3 - x[x.length - 2]), rule: 'three times the last number, minus the one before it', kind: 'uses earlier terms' }; },
    (r) => { const [d, s, t] = [r.int(1, 4), r.int(1, 4), r.int(1, 3)]; const st = grow(9, [d], (x, i) => x[x.length - 1] + s + t * (i - 1)); return { xs: grow(8, [r.int(1, 9)], (x, i) => x[x.length - 1] + st[i - 1]), rule: `the steps of the steps rise by ${t}`, kind: 'third-level steps' }; },
    (r) => { const [a, m] = [r.int(2, 5), r.int(2, 3)]; const [b, d] = [r.int(20, 50), r.int(3, 9)]; return { xs: range(8).map((i) => (i % 2 ? b + d * ((i - 1) / 2) : a * m ** (i / 2))), rule: `two sequences taking turns: × ${m} and + ${d}`, kind: 'interleaved' }; },
    (r) => { return { xs: grow(6, [r.int(2, 4), r.int(2, 4)], (x) => x[x.length - 1] * x[x.length - 2] - 1), rule: 'multiply the last two, then − 1', kind: 'uses earlier terms' }; },
    (r) => { const s = r.int(1, 4); return { xs: range(7).map((i) => (i + s) ** 2 + (i % 2 ? -1 : 1) * (i + 1)), rule: 'squares with + 1, − 2, + 3, − 4 … added', kind: 'powers' }; },
  ],
];
export function generateSeq(level: number, seed: number): SeqItem {
  const rng = makeRng(seed);
  for (;;) {
    const { xs, rule, kind } = rng.pick(SEQ[Math.min(SEQ.length, level) - 1])(rng);
    const all = xs.map(String);
    // Skip runs that repeat themselves or grow silly.
    if (new Set(all).size < all.length - 1 || xs.some((x) => typeof x === 'number' && Math.abs(x) > 99999)) continue;
    const answer = all[all.length - 1];
    const shown = all.slice(0, -1).slice(-7);
    const options = new Set([answer]);
    const [x, y, z] = all.slice(-4, -1).map((v) => parseNumber(v)!);
    if (answer.includes('/')) {
      const [n, d] = answer.split('/').map(Number);
      const slips = rng.shuffle([[n + 1, d], [n, d + 1], [n - 1, d], [n + 1, d + 1], [n, d - 1], [n + 2, d], [n - 1, d + 1]]);
      for (const [a, b] of slips) if (options.size < 5 && a > 0 && b > 0 && [...options].every((o) => Math.abs(parseNumber(o)! - a / b) > 1e-9)) options.add(`${a}/${b}`);
    } else {
      const v = Number(answer);
      const step = Math.max(1, Math.round(Math.abs(v - z) * 0.1));
      // Repeating the last step, or the last ratio, is the usual wrong turn.
      const slips = rng.shuffle([z + (z - y), y !== 0 && Number.isInteger((z * z) / y) ? (z * z) / y : v + 2, y + (z - x), v + step, v - step, v + 2 * step, v - 2 * step, v + 1, v - 1, v + 10]);
      for (const o of slips) if (options.size < 5 && Number.isInteger(o)) options.add(String(o));
      for (let k = 3; options.size < 5; k++) options.add(String(v + k * step));
    }
    const mixed = rng.shuffle([...options]);
    return { shown, answer, options: mixed, key: mixed.indexOf(answer), rule, kind };
  }
}

/* ---------- Odds On ---------- */

export interface OddsItem extends McqItem {
  exact: number;
  topic: string;
}
export const choose = (n: number, k: number): number => (k < 0 || k > n ? 0 : range(k).reduce((a, i) => (a * (n - i)) / (i + 1), 1));
const pc = (x: number) => `${(x * 100).toFixed(x < 0.1 ? 1 : 0)}%`;
const f2 = (x: number) => x.toFixed(2);
interface OddsQ {
  prompt: string;
  exact: number;
  topic: string;
  explain: string;
  /** Expected values and counts instead of a probability. */
  value?: boolean;
  money?: boolean;
}
const word = (n: number) => ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] ?? String(n);
const ODDS: ((r: Rng) => OddsQ)[][] = [
  [
    (r) => { const t = r.int(8, 11); const w = range(36).filter((i) => Math.floor(i / 6) + (i % 6) + 2 >= t).length; return { topic: 'dice', prompt: `You roll two fair dice. What is the chance the total is ${t} or more?`, exact: w / 36, explain: `${w} of the 36 rolls work: ${w}/36.` }; },
    (r) => { const n = r.int(2, 5); const e = 1 - (5 / 6) ** n; return { topic: 'at least one', prompt: `You roll a fair die ${word(n)} times. What is the chance of at least one six?`, exact: e, explain: `1 − chance of none: 1 − (5/6)^${n} = ${pc(e)}.` }; },
    (r) => { const n = r.int(3, 6); const k = r.int(1, n - 1); const e = choose(n, k) / 2 ** n; return { topic: 'coins', prompt: `You flip a fair coin ${word(n)} times. What is the chance of exactly ${word(k)} head${k > 1 ? 's' : ''}?`, exact: e, explain: `${choose(n, k)} ways out of ${2 ** n} = ${pc(e)}.` }; },
    (r) => { const [a, b] = [r.int(3, 6), r.int(3, 7)]; const n = a + b; const e = (a / n) * ((a - 1) / (n - 1)); return { topic: 'draws without replacement', prompt: `A bag has ${a} red and ${b} blue marbles. You draw two without putting any back. What is the chance both are red?`, exact: e, explain: `${a}/${n} × ${a - 1}/${n - 1} = ${pc(e)}.` }; },
    (r) => { const s = r.pick([8, 10, 12, 20]); const e = (s + 1) / 2; const c = Math.floor(e) - r.int(-1, 2); return { topic: 'expected value', value: true, money: true, prompt: `A game pays you the number shown on a fair ${s}-sided die, in dollars. It costs $${c} to play. What is your average profit per game?`, exact: e - c, explain: `Average roll (${s} + 1) ÷ 2 = ${e}. Minus $${c} = ${e - c < 0 ? '−' : ''}$${f2(Math.abs(e - c))}.` }; },
  ],
  [
    (r) => { const n = r.int(4, 7); const k = r.int(2, 3); const w = range(n + 1).filter((i) => i >= k).reduce((a, i) => a + choose(n, i), 0); return { topic: 'coins', prompt: `You flip a fair coin ${word(n)} times. What is the chance of at least ${word(k)} heads?`, exact: w / 2 ** n, explain: `1 − chance of fewer than ${k}: ${w}/${2 ** n} = ${pc(w / 2 ** n)}.` }; },
    () => ({ topic: 'cards', prompt: 'You draw two cards from a shuffled 52-card deck. What is the chance they are the same suit?', exact: 12 / 51, explain: 'Whatever the first card is, 12 of the other 51 share its suit: 12/51.' }),
    (r) => { const n = r.int(4, 5); const e = 1 - (choose(52 - 4, n) / choose(52, n)); return { topic: 'cards', prompt: `You draw ${word(n)} cards from a 52-card deck. What is the chance of at least one ace?`, exact: e, explain: `1 − chance of no ace. A quick estimate, 1 − (12/13)^${n} = ${pc(1 - (12 / 13) ** n)}, is close enough to pick an option.` }; },
    (r) => { const p = r.pick([0.2, 0.25, 0.3, 0.4]); const n = r.int(3, 5); const e = 1 - (1 - p) ** n; return { topic: 'at least one', prompt: `Each application has a ${p * 100}% chance of getting an interview, independently. You send ${word(n)}. What is the chance of at least one interview?`, exact: e, explain: `1 − ${f2(1 - p)}^${n} = ${pc(e)}.` }; },
    () => ({ topic: 'expected value', value: true, prompt: 'You roll two fair dice and keep the higher one. What is its average value?', exact: 161 / 36, explain: 'The higher die is k in 2k − 1 of 36 rolls: (1×1 + 2×3 + 3×5 + 4×7 + 5×9 + 6×11) ÷ 36 = 161/36.' }),
    (r) => { const p = r.pick([4, 5, 6, 8, 10]); const w = r.int(2, 4); return { topic: 'waiting time', value: true, prompt: `You draw from a deck of ${p * w} cards, ${w} of them winners, putting the card back and reshuffling each time. On average, how many draws until the first winner?`, exact: p, explain: `Each draw wins with chance ${w}/${p * w} = 1/${p}, so the average wait is ${p} draws.` }; },
  ],
  [
    () => ({ topic: 'conditional', prompt: 'You flip two fair coins and are told at least one is a head. What is the chance both are heads?', exact: 1 / 3, explain: 'HH, HT and TH are left, and only one is HH: 1/3.' }),
    (r) => { const t = r.int(7, 9); const all = range(36).map((i) => [Math.floor(i / 6) + 1, (i % 6) + 1]).filter(([a, b]) => a + b >= t); const w = all.filter(([a, b]) => a === 6 || b === 6).length; return { topic: 'conditional', prompt: `Two fair dice total ${t} or more. What is the chance at least one shows a six?`, exact: w / all.length, explain: `${all.length} rolls reach ${t} or more, and ${w} of them have a six: ${w}/${all.length}.` }; },
    (r) => { const b = r.pick([0.01, 0.02, 0.05]); const s = r.pick([0.9, 0.95]); const f = r.pick([0.05, 0.1]); const e = (b * s) / (b * s + (1 - b) * f); return { topic: 'Bayes', prompt: `${b * 100}% of transactions are fraud. A model flags ${s * 100}% of fraud and ${f * 100}% of genuine ones. A transaction is flagged. What is the chance it is fraud?`, exact: e, explain: `Per 1,000: ${+(b * s * 1000).toFixed(1)} fraud flagged and ${+((1 - b) * f * 1000).toFixed(1)} genuine flagged, so ${pc(e)}.` }; },
    (r) => { const n = r.pick([5, 10, 15, 20, 23, 30]); const e = 1 - range(n).reduce((a, i) => a * (1 - i / 365), 1); return { topic: 'birthdays', prompt: `${n} people are in a room. What is the chance at least two share a birthday?`, exact: e, explain: `${(n * (n - 1)) / 2} pairs, each matching with chance 1/365. The exact figure is ${pc(e)}.` }; },
    () => ({ topic: 'optimal choice', value: true, money: true, prompt: 'You roll a fair die and win that many dollars, but you may reroll once and must keep the second roll. Playing well, what is the game worth?', exact: 4.25, explain: 'Reroll 1, 2 or 3, since a new roll averages 3.5. Half the time you keep 5 on average: ½ × 5 + ½ × 3.5 = 4.25.' }),
    (r) => { const g = r.int(2, 5); const h = r.int(2, 5); const p = r.pick([0.4, 0.5, 0.6]); const e = p * g * 10 - (1 - p) * h * 10; return { topic: 'expected value', value: true, money: true, prompt: `A bet wins $${g * 10} with chance ${p * 100}% and otherwise loses $${h * 10}. What is it worth on average?`, exact: e, explain: `${f2(p)} × $${g * 10} − ${f2(1 - p)} × $${h * 10} = ${e < 0 ? '−' : ''}$${f2(Math.abs(e))}.` }; },
  ],
  [
    (r) => { const n = r.int(3, 6); const e = range(n).reduce((a, i) => a + n / (i + 1), 0); return { topic: 'waiting time', value: true, prompt: `Each pack holds one of ${word(n)} toys at random, all equally likely. On average, how many packs until you have all ${word(n)}?`, exact: e, explain: `${range(n).map((i) => `${n}/${n - i}`).join(' + ')} = ${f2(e)}.` }; },
    () => ({ topic: 'waiting time', value: true, prompt: 'You flip a fair coin until you see two heads in a row. On average, how many flips?', exact: 6, explain: 'Let E be the answer. E = ½(1 + E) + ¼(2 + E) + ¼(2), which gives E = 6.' }),
    () => ({ topic: 'turn games', prompt: 'You and a friend take turns rolling a die, and you go first. The first to roll a six wins. What is your chance of winning?', exact: 6 / 11, explain: 'p = 1/6 + (25/36)p, so p = 6/11.' }),
    (r) => { const n = r.int(3, 4); return { topic: 'geometry', prompt: `${n === 3 ? 'Three' : 'Four'} points are placed at random on a circle. What is the chance they all lie in one half?`, exact: n / 2 ** (n - 1), explain: `n ÷ 2^(n−1) = ${n}/${2 ** (n - 1)}.` }; },
    (r) => { const w = r.int(15, 30); const e = 1 - ((60 - w) / 60) ** 2; return { topic: 'geometry', prompt: `Two people each arrive at a random time between 1 and 2 pm and wait ${w} minutes. What is the chance they meet?`, exact: e, explain: `1 − (${60 - w}/60)² = ${pc(e)}.` }; },
    (r) => { const n = r.int(3, 4); const e = range(6).reduce((a, k) => a + (1 - (k / 6) ** n), 0); return { topic: 'expected value', value: true, prompt: `You roll ${word(n)} fair dice. What is the average value of the highest one?`, exact: e, explain: `Add the chances that the highest is at least 1, 2 … 6: Σ (1 − (k/6)^${n}) for k = 0 to 5 = ${f2(e)}.` }; },
    (r) => { const g = r.int(5, 8); const b = r.int(2, 4); const n = g + b; const e = 1 - choose(g, 3) / choose(n, 3); return { topic: 'draws without replacement', prompt: `A batch of ${n} parts has ${b} faulty ones. You test three at random. What is the chance of finding at least one fault?`, exact: e, explain: `1 − (${g}×${g - 1}×${g - 2}) ÷ (${n}×${n - 1}×${n - 2}) = ${pc(e)}.` }; },
  ],
];

export function generateOdds(level: number, seed: number): OddsItem {
  const rng = makeRng(seed);
  const q = rng.pick(ODDS[Math.min(ODDS.length, level) - 1])(rng);
  const show = (x: number) => (q.value ? `${x < 0 ? '−' : ''}${q.money ? '$' : ''}${f2(Math.abs(x))}` : pc(x));
  // "Pick the closest": the key is the exact value rounded; the rest sit clearly further away.
  const gap = q.value ? Math.max(0.35, Math.abs(q.exact) * 0.12) : Math.max(0.02, Math.min(0.07, Math.min(q.exact, 1 - q.exact) * 0.25));
  const picked = [q.exact];
  for (let g = 0; picked.length < 5 && g < 800; g++) {
    const x = q.exact + (rng.chance(0.5) ? 1 : -1) * gap * (1 + rng.next() * 3.5);
    if (!q.value && (x < 0.003 || x > 0.995)) continue;
    if (q.value && !q.money && x <= 0) continue;
    if (picked.every((p) => Math.abs(p - x) >= gap * 0.9)) picked.push(x);
  }
  const mixed = rng.shuffle(picked);
  return { id: `odds-${seed}`, prompt: q.prompt, options: mixed.map(show), answer: mixed.indexOf(q.exact), explain: q.explain, difficulty: level, exact: q.exact, topic: q.topic };
}

/* ---------- Quick 80 ---------- */

export interface QuickItem {
  text: string;
  options: string[];
  answer: number;
  value: number;
  kind: string;
}
const tidy = (x: number) => String(+x.toFixed(4));
export function generateQuick(level: number, seed: number): QuickItem {
  const rng = makeRng(seed);
  const L = level;
  const kind = rng.weighted<string>([['+', 3], ['−', 3], ['×', 4], ['÷', 3], ['decimal', L >= 2 ? 3 : 0], ['fraction', L >= 3 ? 3 : 0], ['percent', L >= 3 ? 2 : 0]]);
  let [a, b, c]: number[] = [0, 0, 0];
  let op = kind;
  let A = '';
  let B = '';
  const hi = 20 + L * 30;
  if (kind === '+') [a, b] = [rng.int(12, hi), rng.int(12, hi)];
  else if (kind === '−') {
    b = rng.int(8, hi);
    a = b + rng.int(5, hi);
    if (L >= 4 && rng.chance(0.4)) [a, b] = [b, a];
  } else if (kind === '×') [a, b] = L >= 4 ? [rng.int(11, 29), rng.int(11, 19)] : [rng.int(3, 6 + L * 4), rng.int(3, 12)];
  else if (kind === '÷') {
    b = rng.int(3, 5 + L * 3);
    a = b * rng.int(4, 8 + L * 5);
  } else if (kind === 'decimal') {
    op = rng.pick(['×', '÷', '+', '−']);
    if (op === '×') [a, b] = [rng.int(2, 90) / 10, rng.pick([0.1, 0.2, 0.5, 0.4, 3, 6, 0.05])];
    else if (op === '÷') {
      b = rng.pick([0.1, 0.2, 0.5, 0.25, 0.4]);
      a = +(b * rng.int(3, 40)).toFixed(2);
    } else {
      b = rng.int(11, 400) / 100;
      a = +(b + rng.int(12, 600) / 100).toFixed(2);
    }
  } else if (kind === 'percent') {
    op = '×';
    const p = rng.pick([5, 15, 25, 35, 45, 60, 75, 80]);
    b = rng.int(2, 24) * 20;
    a = p / 100;
    A = `${p}%`;
    B = `of ${b}`;
  } else {
    op = rng.pick(['+', '−', '×']);
    const d = rng.pick([[2, 4], [2, 8], [4, 8], [2, 5], [5, 10], [4, 5]]);
    const [n, m] = [rng.int(1, d[0] - 1), rng.int(1, d[1] - 1)];
    const first = n / d[0] >= m / d[1];
    const p = first ? [n, d[0]] : [m, d[1]];
    const q = first ? [m, d[1]] : [n, d[0]];
    a = p[0] / p[1];
    b = q[0] / q[1];
    A = `${p[0]}/${p[1]}`;
    B = `${q[0]}/${q[1]}`;
  }
  c = +(op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : a / b).toFixed(6);
  A ||= tidy(a);
  B ||= tidy(b);
  const n = (x: string) => x.replace('-', '−');
  // Later on, some questions hide one of the inputs instead of the result.
  const hidden = L >= 2 && !['percent', 'fraction'].includes(kind) && rng.chance(0.3);
  const text = kind === 'percent' ? `${A} ${B} = ?` : hidden ? `? ${op} ${n(B)} = ${n(tidy(c))}` : `${n(A)} ${op} ${n(B)} = ?`;
  const v = hidden ? a : c;
  const unit = Math.abs(v) >= 100 ? 10 : Math.abs(v) >= 10 ? 1 : kind === 'fraction' || kind === 'decimal' ? 0.1 : 1;
  const opts = new Set([tidy(v)]);
  const slips = rng.shuffle([v + unit, v - unit, v + 2 * unit, v - 2 * unit, v + 10 * unit, v - 10 * unit, ...(kind === 'decimal' ? [v * 10, v / 10] : [])]);
  for (const s of slips) if (opts.size < 4 && (v < 0 || s >= 0)) opts.add(tidy(s));
  for (let k = 3; opts.size < 4; k++) opts.add(tidy(v + k * unit));
  const options = rng.shuffle([...opts]);
  return { text, options: options.map(n), answer: options.indexOf(tidy(v)), value: v, kind };
}

/* ---------- Code Match ---------- */

export interface CodeItem {
  target: string;
  options: string[];
  answer: number;
}
const TWINS: Record<string, string> = { O: '0', '0': 'O', I: '1', '1': 'I', B: '8', '8': 'B', S: '5', '5': 'S', Z: '2', '2': 'Z', G: '6', '6': 'G', V: 'U', U: 'V', M: 'N', N: 'M', P: 'R', R: 'P', E: 'F', F: 'E' };
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
export function generateCode(level: number, seed: number): CodeItem {
  const rng = makeRng(seed);
  const len = 7;
  const twins = Object.keys(TWINS);
  const cs = range(len).map(() => (rng.chance(0.45) ? rng.pick(twins) : CHARS[rng.int(0, CHARS.length - 1)]));
  const target = cs.join('');
  const set = new Set([target]);
  while (set.size < 4) {
    const x = cs.slice();
    const i = rng.int(0, len - 1);
    if (rng.chance(0.35) && i < len - 1) [x[i], x[i + 1]] = [x[i + 1], x[i]];
    else x[i] = level >= 3 && TWINS[x[i]] ? TWINS[x[i]] : CHARS[rng.int(0, CHARS.length - 1)];
    set.add(x.join(''));
  }
  const options = rng.shuffle([...set]);
  return { target, options, answer: options.indexOf(target) };
}

/* ---------- Rule Flip ---------- */

export interface FlipItem {
  /** Which block is lit: the sum on top or the arrows below. */
  lit: 'sum' | 'arrows';
  a: number;
  b: number;
  op: '+' | '−';
  /** Two rows of arrows, each a rotation in quarter turns. */
  rows: [number[], number[]];
  key: boolean;
}
export function generateFlip(level: number, seed: number): FlipItem {
  const rng = makeRng(seed);
  const lit = rng.pick(['sum', 'arrows'] as const);
  const op = level >= 2 ? rng.pick(['+', '−'] as const) : '+';
  const b = rng.int(2, 9);
  const a = op === '−' ? b + rng.int(1, level >= 3 ? 25 : 9) : rng.int(2, level >= 3 ? 29 : 9);
  const n = level >= 3 ? 4 : 3;
  const top = range(n).map(() => rng.int(0, 3));
  const same = rng.chance(0.5);
  const low = top.slice();
  if (!same) low[rng.int(0, n - 1)] = (low[0] + rng.int(1, 3)) % 4;
  if (!same && low.every((x, i) => x === top[i])) low[0] = (low[0] + 1) % 4;
  const odd = Math.abs(op === '+' ? a + b : a - b) % 2 === 1;
  return { lit, a, b, op, rows: [top, low], key: lit === 'sum' ? odd : low.every((x, i) => x === top[i]) };
}

/* ---------- Pin Code ---------- */

export const PIN_PHASES = ['Enter the code as shown', 'Enter the code backwards', 'Enter the digits from lowest to highest'] as const;
export const PIN_START = 3;
export function pinTarget(code: string, phase: number): string {
  const d = code.split('');
  return (phase === 0 ? d : phase === 1 ? d.reverse() : d.sort()).join('');
}
export function makePin(seed: number, length: number): string {
  const rng = makeRng(seed);
  let out = '';
  while (out.length < length) {
    const d = String(rng.int(0, 9));
    if (d !== out[out.length - 1]) out += d;
  }
  return out;
}

/* ---------- Number Box ---------- */

export interface BoxItem {
  numbers: number[];
  target: number;
  solution: string;
}
export function generateBox(level: number, seed: number): BoxItem {
  const rng = makeRng(seed);
  for (;;) {
    const numbers = range(4).map(() => rng.int(1, level >= 6 ? 12 : 9));
    let pool = numbers.map((v) => ({ v, t: String(v) }));
    let times = 0;
    while (pool.length > 1) {
      const [x, y, ...rest] = rng.shuffle(pool);
      const [hi, lo] = x.v >= y.v ? [x, y] : [y, x];
      const ops = ['+', '−', ...(lo.v > 1 ? ['×', '×'] : []), ...(lo.v > 1 && hi.v % lo.v === 0 ? ['÷', '÷'] : [])];
      const op = level <= 2 ? rng.pick(['+', '−', '+']) : rng.pick(ops);
      const v = op === '+' ? hi.v + lo.v : op === '−' ? hi.v - lo.v : op === '×' ? hi.v * lo.v : hi.v / lo.v;
      if (op === '×' || op === '÷') times++;
      pool = [...rest, { v, t: `(${hi.t} ${op} ${lo.t})` }];
    }
    const { v, t } = pool[0];
    if (v < 2 || v > (level <= 4 ? 60 : 150) || (level > 4 && !times) || numbers.includes(v)) continue;
    return { numbers, target: v, solution: t.slice(1, -1) };
  }
}

/* ---------- Sky Tower ---------- */

export interface TowerItem {
  /** Each tower lists block ids from the ground up. */
  start: number[][];
  goal: number[][];
  best: number;
}
const towerKey = (t: number[][]) => t.map((x) => x.join('')).join('|');
export function towerMoves(t: number[][]): number[][][] {
  const out: number[][][] = [];
  for (let a = 0; a < 3; a++)
    for (let b = 0; b < 3; b++)
      if (a !== b && t[a].length) {
        const n = t.map((x) => x.slice());
        n[b].push(n[a].pop()!);
        out.push(n);
      }
  return out;
}
export function generateTower(level: number, seed: number): TowerItem {
  const rng = makeRng(seed);
  const blocks = level <= 3 ? 3 : level <= 7 ? 4 : 5;
  const start: number[][] = [[], [], []];
  rng.shuffle(range(blocks)).forEach((b) => start[rng.int(0, 2)].push(b));
  const want = [2, 3, 4, 4, 5, 6, 6, 7, 8, 9][Math.min(9, level - 1)];
  // Walk outwards one move at a time: every state found first at step d needs exactly d moves.
  const seen = new Set([towerKey(start)]);
  let edge = [start];
  let d = 0;
  while (d < want) {
    const next: number[][][] = [];
    for (const t of edge)
      for (const m of towerMoves(t))
        if (!seen.has(towerKey(m))) {
          seen.add(towerKey(m));
          next.push(m);
        }
    if (!next.length) break;
    edge = next;
    d++;
  }
  return { start, goal: rng.pick(edge), best: d };
}
export const towersMatch = (a: number[][], b: number[][]) => towerKey(a) === towerKey(b);

/* ---------- Shape Shift ---------- */

export interface ShiftItem {
  shape: 'circle' | 'square';
  side: 'left' | 'right';
}
export function generateShift(_level: number, seed: number): ShiftItem {
  const rng = makeRng(seed);
  return { shape: rng.pick(['circle', 'square'] as const), side: rng.pick(['left', 'right'] as const) };
}

/* ---------- Figure Out ---------- */

export const FIGURE_PROPS = [
  { name: 'Shape', values: ['circle', 'square', 'triangle', 'star'] },
  { name: 'Colour', values: ['red', 'blue', 'green', 'orange'] },
  { name: 'Pattern', values: ['solid', 'stripes', 'dots', 'empty'] },
  { name: 'Size', values: ['small', 'medium', 'large'] },
  { name: 'Border', values: ['none', 'thin', 'thick'] },
] as const;
export interface FigureItem {
  /** Value index for each property in play. */
  secret: number[];
}
export function generateFigure(level: number, seed: number): FigureItem {
  const rng = makeRng(seed);
  const n = level <= 2 ? 3 : level <= 4 ? 4 : 5;
  return { secret: FIGURE_PROPS.slice(0, n).map((p) => rng.int(0, p.values.length - 1)) };
}
export const figureHits = (secret: number[], guess: number[]) => secret.filter((v, i) => v === guess[i]).length;

/* ---------- Balloon Bank ---------- */

export interface BalloonItem {
  /** Pump number at which each balloon bursts. */
  bursts: [number[], number[]];
}
export const BALLOON_MAX = 24;
export const BALLOON_ROUNDS = [
  { balloons: 30, cents: 10 },
  { balloons: 20, cents: 20 },
] as const;
export function generateBalloons(_level: number, seed: number): BalloonItem {
  const rng = makeRng(seed);
  return { bursts: BALLOON_ROUNDS.map((r) => range(r.balloons).map(() => rng.int(1, BALLOON_MAX))) as [number[], number[]] };
}
/** Cents added to the bank by one balloon. */
export function balloonResult(round: number, pumps: number, burst: boolean): number {
  const earned = pumps * BALLOON_ROUNDS[round].cents;
  if (!burst) return earned;
  return round === 0 ? 0 : -Math.round(earned / 2);
}

/* ---------- Dial Stop ---------- */

export interface Dial {
  slot: number;
  /** ms from the start. */
  at: number;
  /** ms for the needle to go once round; the dial then disappears. */
  turn: number;
  /** Coloured zone, as fractions of the turn. */
  from: number;
  to: number;
}
export const DIAL_MS = 120_000;
export function generateDials(_level: number, seed: number): { dials: Dial[] } {
  const rng = makeRng(seed);
  const free = Array(6).fill(0);
  const dials: Dial[] = [];
  let at = 600;
  while (at < DIAL_MS - 3500) {
    const k = at / DIAL_MS;
    const open = range(6).filter((s) => free[s] <= at);
    if (open.length) {
      const slot = rng.pick(open);
      const turn = rng.int(Math.round(4200 - 1700 * k), Math.round(6200 - 2200 * k));
      const width = 0.16 - 0.06 * k;
      const from = 0.35 + rng.next() * (0.6 - width);
      dials.push({ slot, at: Math.round(at), turn, from, to: from + width });
      free[slot] = at + turn + 500;
    }
    at += rng.int(Math.round(1900 - 1100 * k), Math.round(2700 - 1500 * k));
  }
  return { dials };
}
