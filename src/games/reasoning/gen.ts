import { makeRng, type Rng } from '../../lib/rng';
import type { McqItem } from '../shared/Mcq';

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const permutations = <T,>(xs: T[]): T[][] => (xs.length < 2 ? [xs] : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));

/* ---------- Data Desk ---------- */

export interface DataItem extends McqItem {
  title: string;
  unit: string;
  cols: string[];
  rows: { name: string; v: number[] }[];
  topic: string;
}
interface Context {
  title: string;
  unit: string;
  rows: string[];
  cols: string[];
  lo: number;
  hi: number;
  step: number;
  /** Extra per-row figure for "per unit" questions. */
  price: [string, number, number, number];
}
const YEARS = ['FY24', 'FY25', 'FY26', 'FY27'];
const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'];
const CONTEXTS: Context[] = [
  { title: 'Solar farm output', unit: 'GWh', rows: ['Karadoc', 'Bungala', 'Darling Downs', 'Nyngan', 'Moree'], cols: YEARS, lo: 120, hi: 640, step: 5, price: ['sells at an average of $%/MWh', 42, 96, 1000] },
  { title: 'Train line boardings', unit: 'thousand', rows: ['Werribee', 'Sunbury', 'Frankston', 'Hurstbridge', 'Pakenham'], cols: QUARTERS, lo: 900, hi: 5200, step: 20, price: ['earns an average of $% per boarding', 2, 5, 1000] },
  { title: 'Wheat exports', unit: 'kt', rows: ['WA', 'SA', 'Victoria', 'NSW', 'Queensland'], cols: YEARS, lo: 400, hi: 9800, step: 50, price: ['sells at $% a tonne', 280, 420, 1000] },
  { title: 'Store sales', unit: '$ thousand', rows: ['Tarneit', 'Geelong', 'Parramatta', 'Fremantle', 'Toowoomba'], cols: QUARTERS, lo: 310, hi: 1900, step: 10, price: ['keeps a gross margin of %%', 18, 42, 0.01] },
  { title: 'Claims lodged', unit: 'claims', rows: ['Motor', 'Home', 'Travel', 'Pet', 'Landlord'], cols: YEARS, lo: 240, hi: 8800, step: 20, price: ['costs an average of $% per claim', 640, 2900, 1] },
  { title: 'New NBN connections', unit: 'premises', rows: ['Hobart', 'Darwin', 'Canberra', 'Ballarat', 'Cairns'], cols: QUARTERS, lo: 380, hi: 6400, step: 10, price: ['costs an average of $% per premises', 420, 1350, 1] },
];
const nice = (x: number) => (Math.abs(x) >= 100 ? Math.round(x).toLocaleString('en-AU') : (Math.round(x * 10) / 10).toFixed(1));

/** Five options round the exact answer, built from the usual slips, all clearly apart. */
function numericOptions(rng: Rng, exact: number, slips: number[], show: (x: number) => string): { options: string[]; answer: number } {
  const picked = [exact];
  const far = (x: number) => Number.isFinite(x) && x > 0 && picked.every((p) => Math.abs(p - x) / Math.max(Math.abs(p), 1e-9) > 0.035 && show(p) !== show(x));
  for (const s of rng.shuffle(slips)) if (picked.length < 5 && far(s)) picked.push(s);
  for (let k = 0; picked.length < 5 && k < 200; k++) {
    const x = exact * (1 + (rng.chance(0.5) ? 1 : -1) * (0.05 + rng.next() * 0.35));
    if (far(x)) picked.push(x);
  }
  const mixed = rng.shuffle(picked);
  return { options: mixed.map(show), answer: mixed.indexOf(exact) };
}

export function generateData(level: number, seed: number): DataItem {
  const rng = makeRng(seed);
  const ctx = rng.pick(CONTEXTS);
  const names = rng.shuffle(ctx.rows).slice(0, 4);
  const rows = names.map((name) => {
    let v = rng.int(ctx.lo / ctx.step, ctx.hi / ctx.step / 1.6) * ctx.step;
    return { name, v: ctx.cols.map(() => {
      const out = v;
      v = Math.max(ctx.step, Math.round((v * (0.8 + rng.next() * 0.5)) / ctx.step) * ctx.step);
      return out;
    }) };
  });
  const a = rng.pick(rows);
  const b = rng.pick(rows.filter((r) => r !== a));
  const c1 = rng.int(0, 2);
  const c2 = rng.int(c1 + 1, 3);
  const [x, y] = [a.v[c1], a.v[c2]];
  const colTotal = (c: number) => rows.reduce((s, r) => s + r.v[c], 0);
  const pct = (n: number) => `${(Math.round(n * 10) / 10).toFixed(1)}%`;
  const unit = (n: number) => (ctx.unit.startsWith('$') ? `$${nice(n)}k` : `${nice(n)} ${ctx.unit}`);
  type Q = { topic: string; prompt: string; exact: number; slips: number[]; show: (n: number) => string; explain: string };

  const change = (): Q => {
    const up = y >= x;
    const e = (Math.abs(y - x) / x) * 100;
    return {
      topic: 'percentage change',
      prompt: `By what percentage did ${a.name} ${up ? 'rise' : 'fall'} from ${ctx.cols[c1]} to ${ctx.cols[c2]}?`,
      exact: e, slips: [(Math.abs(y - x) / y) * 100, (y / x) * 100, e / 2, e * 1.5], show: pct,
      explain: `Change ÷ starting value: (${nice(Math.abs(y - x))} ÷ ${nice(x)}) × 100 = ${pct(e)}. Dividing by the later figure is the usual trap.`,
    };
  };
  const share = (): Q => {
    const e = (a.v[c2] / colTotal(c2)) * 100;
    return {
      topic: 'share of total', prompt: `What share of the ${ctx.cols[c2]} total came from ${a.name}?`,
      exact: e, slips: [(a.v[c2] / (colTotal(c2) - a.v[c2])) * 100, (a.v[c1] / colTotal(c1)) * 100, (b.v[c2] / colTotal(c2)) * 100], show: pct,
      explain: `${nice(a.v[c2])} ÷ ${nice(colTotal(c2))} (the whole column, including ${a.name}) = ${pct(e)}.`,
    };
  };
  const average = (): Q => {
    const e = a.v.reduce((s, n) => s + n, 0) / 4;
    return {
      topic: 'average', prompt: `What was ${a.name}’s average across the four periods?`,
      exact: e, slips: [(a.v[0] + a.v[3]) / 2, a.v.reduce((s, n) => s + n, 0) / 3, b.v.reduce((s, n) => s + n, 0) / 4], show: unit,
      explain: `Add the four figures (${nice(e * 4)}) and divide by 4 = ${unit(e)}.`,
    };
  };
  const ratio = (): Q => {
    const e = a.v[c2] / b.v[c2];
    const show = (n: number) => `${n.toFixed(2)} : 1`;
    return {
      topic: 'ratio', prompt: `In ${ctx.cols[c2]}, what was the ratio of ${a.name} to ${b.name}?`,
      exact: e, slips: [1 / e, a.v[c1] / b.v[c1], a.v[c2] / colTotal(c2), e * 1.2], show,
      explain: `${nice(a.v[c2])} ÷ ${nice(b.v[c2])} = ${e.toFixed(2)}, so ${show(e)}. Keep the order the question uses.`,
    };
  };
  const forecast = (): Q => {
    const g = rng.int(3, 18);
    const down = rng.chance(0.4);
    const f = 1 + (down ? -g : g) / 100;
    const e = a.v[3] * f * f;
    return {
      topic: 'compound growth', prompt: `If ${a.name} ${down ? 'falls' : 'grows'} ${g}% in each of the next two periods after ${ctx.cols[3]}, what will it be?`,
      exact: e, slips: [a.v[3] * f, a.v[3] * (1 + (2 * (down ? -g : g)) / 100), a.v[3] * f * f * f, a.v[3] / (f * f)], show: unit,
      explain: `${nice(a.v[3])} × ${f.toFixed(2)} × ${f.toFixed(2)} = ${unit(e)}. Two changes of ${g}% are not one change of ${2 * g}%.`,
    };
  };
  const reverse = (): Q => {
    const g = rng.int(4, 35);
    const e = x / (1 + g / 100);
    return {
      topic: 'reverse percentage', prompt: `${a.name}’s ${ctx.cols[c1]} figure was ${g}% higher than the same period a year earlier. What was it a year earlier?`,
      exact: e, slips: [x * (1 - g / 100), x * (1 + g / 100), x - g], show: unit,
      explain: `Divide, don’t subtract: ${nice(x)} ÷ ${(1 + g / 100).toFixed(2)} = ${unit(e)}.`,
    };
  };
  const value = (): Q => {
    const [text, lo, hi, mult] = ctx.price;
    const p = rng.int(lo, hi);
    const total = a.v[c2] * p * mult;
    const isMargin = ctx.unit.startsWith('$');
    const e = isMargin ? total : total / 1e6;
    const show = (n: number) => (isMargin ? `$${nice(n)}k` : `$${n >= 100 ? nice(n) : n.toFixed(2)}m`);
    return {
      topic: 'unit value', prompt: `Suppose ${a.name} ${text.replace('%', String(p))}. What does that come to for ${ctx.cols[c2]}?`,
      exact: e, slips: [e * 10, e / 10, (e * a.v[c1]) / a.v[c2], e * 1.1], show,
      explain: isMargin ? `${nice(a.v[c2])} × ${p}% = ${show(e)}.` : `${nice(a.v[c2])} ${ctx.unit} × $${p}${mult === 1000 ? ' × 1,000 (units convert)' : ''} = ${show(e)}.`,
    };
  };
  const gst = (): Q => {
    const bill = rng.int(20, 400) * 11 + rng.int(1, 9);
    const e = bill / 11;
    return {
      topic: 'GST', prompt: `A $${bill.toLocaleString('en-AU')} invoice for the ${a.name} work includes 10% GST. How much of it is GST?`,
      exact: e, slips: [bill * 0.1, bill / 1.1, bill * 0.09, bill / 9], show: (n) => `$${n.toFixed(2)}`,
      explain: `The price is 110% of the pre-GST amount, so GST is 1/11 of it: $${e.toFixed(2)}. Taking 10% off the total is the trap.`,
    };
  };
  const pool = level <= 1 ? [average, share, ratio] : level === 2 ? [change, share, ratio, value] : level === 3 ? [change, gst, value, share] : [forecast, reverse, gst, value, change];
  const zeroChange = (q: Q) => q.exact < 0.6;
  let q = rng.pick(pool)();
  for (let g = 0; g < 20 && zeroChange(q); g++) q = rng.pick(pool)();
  if (zeroChange(q)) q = average();
  const { options, answer } = numericOptions(rng, q.exact, q.slips, q.show);
  return {
    id: `data-${seed}`, title: ctx.title, unit: ctx.unit, cols: ctx.cols, rows, topic: q.topic,
    prompt: q.prompt, options, answer, explain: q.explain, difficulty: level,
  };
}

/* ---------- Pattern Grid (3×3 matrix) ---------- */

export interface Fig {
  shape: number;
  count: number;
  fill: number;
  rot: number;
}
export type FigAttr = keyof Fig;
export interface GridItem {
  /** Eight shown cells, row by row; the ninth is the question. */
  cells: Fig[];
  options: Fig[];
  answer: number;
  rules: string[];
  difficulty: number;
}
export const FIG_SHAPES = ['arrow', 'triangle', 'flag', 'tee', 'heart'] as const;
const SIZE: Record<FigAttr, number> = { shape: 5, count: 4, fill: 3, rot: 4 };
export const figKey = (f: Fig) => `${f.shape}/${f.count}/${f.fill}/${f.rot}`;
const RULE_TEXT: Record<FigAttr, Record<string, string>> = {
  shape: { row: 'each row keeps one shape', col: 'each column keeps one shape', latin: 'every row and column has each of the three shapes once' },
  count: { row: 'each row keeps one count', col: 'each column keeps one count', latin: 'every row and column has each count once', step: 'the count goes up by one across each row' },
  fill: { row: 'each row keeps one shading', col: 'each column keeps one shading', latin: 'every row and column has each shading once' },
  rot: { row: 'each row points one way', col: 'each column points one way', latin: 'every row and column has each direction once', step: 'the shape makes the same quarter turn at each step across' },
};

export function generateGrid(level: number, seed: number): GridItem {
  const rng = makeRng(seed);
  const active = Math.min(4, level <= 1 ? 1 : level <= 3 ? 2 : level <= 5 ? 3 : 4);
  const attrs = rng.shuffle<FigAttr>(['shape', 'count', 'fill', 'rot']);
  const on = attrs.slice(0, active);
  const value: Record<FigAttr, (r: number, c: number) => number> = { shape: () => 0, count: () => 1, fill: () => 0, rot: () => 0 };
  const rules: string[] = [];
  let hard = 0;
  for (const at of attrs) {
    const base = rng.shuffle(range(SIZE[at])).slice(0, 3);
    if (!on.includes(at)) {
      const k = at === 'count' ? rng.int(0, 1) : at === 'rot' ? 0 : base[0];
      value[at] = () => k;
      continue;
    }
    const kinds = ['col', 'row', ...(level >= 2 ? ['latin', 'latin'] : []), ...(at === 'count' || at === 'rot' ? ['step', 'step'] : [])];
    let kind = rng.pick(kinds);
    // At least one rule must need both directions once the level allows it.
    if (level >= 3 && hard === 0 && (kind === 'row' || kind === 'col')) kind = 'latin';
    if (kind === 'latin' || kind === 'step') hard++;
    const dir = rng.chance(0.5) ? 1 : 2;
    const turn = rng.chance(0.5) ? 1 : 3;
    const start = rng.shuffle(range(at === 'count' ? 2 : 4));
    value[at] =
      kind === 'row' ? (r) => base[r]
      : kind === 'col' ? (_r, c) => base[c]
      : kind === 'latin' ? (r, c) => base[(c + dir * r) % 3]
      : at === 'count' ? (r, c) => start[r % 2] + c
      : (r, c) => (start[r] + turn * c) % 4;
    rules.push(RULE_TEXT[at][kind]);
  }
  const at = (r: number, c: number): Fig => ({ shape: value.shape(r, c), count: value.count(r, c), fill: value.fill(r, c), rot: value.rot(r, c) });
  const all = range(9).map((i) => at(Math.floor(i / 3), i % 3));
  const right = all[8];
  const seen = new Set([figKey(right)]);
  const options = [right];
  const push = (f: Fig) => {
    if (options.length < 6 && !seen.has(figKey(f))) {
      seen.add(figKey(f));
      options.push(f);
    }
  };
  // Wrong options each break one rule, so half-solving the grid is not enough.
  for (let g = 0; options.length < 6 && g < 300; g++) {
    const f = { ...right };
    const k = g < 200 ? rng.pick(on) : rng.pick(attrs);
    f[k] = (f[k] + rng.int(1, SIZE[k] - 1)) % SIZE[k];
    if (active > 1 && rng.chance(0.25)) {
      const k2 = rng.pick(on);
      f[k2] = (f[k2] + rng.int(1, SIZE[k2] - 1)) % SIZE[k2];
    }
    push(f);
  }
  const mixed = rng.shuffle(options);
  return { cells: all.slice(0, 8), options: mixed, answer: mixed.findIndex((f) => figKey(f) === figKey(right)), rules, difficulty: level };
}

/* ---------- Logic Room ---------- */

const NAMES = ['Aisha', 'Ben', 'Chloe', 'Dev', 'Emma', 'Farid', 'Grace', 'Hugo', 'Isla', 'Jack', 'Kiri', 'Liam', 'Mei', 'Noah'];
const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];
export interface LogicItem extends McqItem {
  topic: string;
  clues: string[];
}
interface Clue {
  text: string;
  ok: (pos: number[]) => boolean;
}

/** Order puzzle: clues are pruned until every one is needed and one order is left. */
function orderPuzzle(rng: Rng, level: number, seed: number): LogicItem {
  const n = level <= 1 ? 4 : level <= 4 ? 5 : 6;
  const who = rng.shuffle(NAMES).slice(0, n).sort();
  const scene = rng.pick([
    { intro: `${n} candidates are interviewed one after another, with no ties.`, before: 'before', after: 'after', next: 'straight after' },
    { intro: `${n} people finish a fun run, with no ties.`, before: 'ahead of', after: 'behind', next: 'straight behind' },
    { intro: `${n} teams present one after another, each named after its lead.`, before: 'before', after: 'after', next: 'straight after' },
  ]);
  const truth = rng.shuffle(range(n)); // truth[person] = position
  const pool: Clue[] = [];
  const direct = level <= 2;
  for (const i of range(n))
    for (const j of range(n)) {
      if (i === j) continue;
      if (truth[i] < truth[j]) pool.push({ text: `${who[i]} is ${scene.before} ${who[j]}.`, ok: (p) => p[i] < p[j] });
      if (truth[i] === truth[j] + 1) pool.push({ text: `${who[i]} is ${scene.next} ${who[j]}.`, ok: (p) => p[i] === p[j] + 1 });
      if (i < j) {
        const gap = Math.abs(truth[i] - truth[j]);
        if (gap > 1) pool.push({ text: gap === 2 ? `Exactly one person is between ${who[i]} and ${who[j]}.` : `Exactly ${gap - 1} people are between ${who[i]} and ${who[j]}.`, ok: (p) => Math.abs(p[i] - p[j]) === gap });
        else pool.push({ text: `${who[i]} and ${who[j]} are next to each other in the order.`, ok: (p) => Math.abs(p[i] - p[j]) === 1 });
      }
    }
  for (const i of range(n)) {
    if (direct) pool.push({ text: `${who[i]} is ${ORD[truth[i]]}.`, ok: (p) => p[i] === truth[i] });
    const not = rng.pick(range(n).filter((k) => k !== truth[i]));
    pool.push({ text: `${who[i]} is not ${ORD[not]}.`, ok: (p) => p[i] !== not });
    const end = truth[i] === 0 || truth[i] === n - 1;
    if (end) pool.push({ text: `${who[i]} is either first or last.`, ok: (p) => p[i] === 0 || p[i] === n - 1 });
  }
  const worlds = permutations(range(n));
  const left = (cs: Clue[]) => worlds.filter((w) => cs.every((c) => c.ok(w))).length;
  let clues: Clue[] = [];
  let count = worlds.length;
  for (const c of rng.shuffle(pool)) {
    const k = left([...clues, c]);
    if (k < count) {
      clues.push(c);
      count = k;
    }
    if (count === 1) break;
  }
  for (const c of clues.slice()) {
    const without = clues.filter((x) => x !== c);
    if (left(without) === 1) clues = without;
  }
  const ask = rng.int(0, n - 1);
  const order = range(n).map((p) => who[truth.indexOf(p)]);
  const options = rng.shuffle(who);
  return {
    id: `logic-${seed}`, topic: 'ordering', scenario: scene.intro, clues: rng.shuffle(clues).map((c) => c.text),
    prompt: `Who is ${ORD[ask]}?`, options, answer: options.indexOf(order[ask]), explain: `The only order that fits: ${order.join(', ')}.`, difficulty: level,
  };
}

/** One culprit, several statements, a known number of them true. */
function truthPuzzle(rng: Rng, level: number, seed: number): LogicItem {
  const n = level <= 3 ? 3 : 4;
  const who = rng.shuffle(NAMES).slice(0, n).sort();
  const what = rng.pick(['sent the wrong file', 'broke the build', 'booked the wrong room', 'left the lab unlocked']);
  for (;;) {
    const claims = who.map((_, i) => {
      const others = range(n).filter((k) => k !== i);
      const t = rng.pick(others);
      const u = rng.pick(others.filter((k) => k !== t));
      return rng.pick([
        { text: 'It wasn’t me.', ok: (g: number) => g !== i },
        { text: `It was ${who[t]}.`, ok: (g: number) => g === t },
        { text: `It wasn’t ${who[t]}.`, ok: (g: number) => g !== t },
        { text: `It was ${who[t]} or ${who[u]}.`, ok: (g: number) => g === t || g === u },
      ]);
    });
    const truths = range(n).map((g) => claims.filter((c) => c.ok(g)).length);
    const k = rng.int(1, n - 1);
    const fits = range(n).filter((g) => truths[g] === k);
    if (fits.length !== 1) continue;
    const g = fits[0];
    const honest = who.filter((_, i) => claims[i].ok(g));
    const options = rng.shuffle(who);
    return {
      id: `logic-${seed}`, topic: 'who is telling the truth', scenario: `One of ${n} teammates ${what}. Exactly ${k} of the statements ${k === 1 ? 'is' : 'are'} true.`,
      clues: claims.map((c, i) => `${who[i]}: “${c.text}”`), prompt: `Who ${what}?`, options, answer: options.indexOf(who[g]),
      explain: `Test each person in turn. If it was ${who[g]}, the true statements are from ${honest.join(' and ')}: exactly ${k}. Nobody else gives ${k}.`, difficulty: level,
    };
  }
}

/** Syllogisms, checked by trying every way three groups can overlap. */
const GROUPS = [
  ['analysts', 'coders', 'cyclists'], ['interns', 'members', 'early starters'], ['engineers', 'gym-goers', 'tea drinkers'],
  ['graduates', 'volunteers', 'swimmers'], ['designers', 'renters', 'chess players'],
];
type Stmt = { q: 'All' | 'No' | 'Some' | 'Some…not'; a: number; b: number };
const holds = (s: Stmt, w: number) => {
  // World w: bit t is set when someone belongs to exactly the groups in the mask t+1.
  const some = (f: (m: number) => boolean) => range(7).some((t) => w & (1 << t) && f(t + 1));
  const A = (m: number) => !!(m & (1 << s.a));
  const B = (m: number) => !!(m & (1 << s.b));
  if (s.q === 'All') return !some((m) => A(m) && !B(m));
  if (s.q === 'No') return !some((m) => A(m) && B(m));
  if (s.q === 'Some') return some((m) => A(m) && B(m));
  return some((m) => A(m) && !B(m));
};
/** Every group has at least one member, as in everyday reading. */
const WORLDS = range(128).filter((w) => [0, 1, 2].every((g) => range(7).some((t) => w & (1 << t) && (t + 1) & (1 << g))));
export const follows = (premises: Stmt[], s: Stmt) => WORLDS.filter((w) => premises.every((p) => holds(p, w))).every((w) => holds(s, w));

function syllogism(rng: Rng, level: number, seed: number): LogicItem {
  const g = rng.shuffle(rng.pick(GROUPS));
  const say = (s: Stmt) => (s.q === 'Some…not' ? `Some ${g[s.a]} are not ${g[s.b]}.` : `${s.q} ${g[s.a]} are ${g[s.b]}.`);
  const qs: Stmt['q'][] = ['All', 'No', 'Some', 'Some…not'];
  for (;;) {
    const link = (a: number, b: number): Stmt => (rng.chance(0.5) ? { q: rng.pick(qs), a, b } : { q: rng.pick(qs), a: b, b: a });
    const prem = [link(0, 1), link(1, 2)];
    if (!WORLDS.some((w) => prem.every((p) => holds(p, w)))) continue;
    const concl = qs.flatMap((q) => [{ q, a: 0, b: 2 }, { q, a: 2, b: 0 }] as Stmt[]);
    const yes = concl.filter((c) => follows(prem, c));
    const no = concl.filter((c) => !follows(prem, c));
    const none = !yes.length;
    if (none && rng.chance(0.75)) continue;
    const key = none ? null : rng.pick(yes);
    const wrong = rng.shuffle(no).slice(0, none ? 3 : 2);
    if (wrong.length < (none ? 3 : 2)) continue;
    const opts = rng.shuffle([...(key ? [say(key)] : []), ...wrong.map(say)]);
    opts.push('None of these must be true.');
    return {
      id: `logic-${seed}`, topic: 'what must be true', scenario: 'Take both statements as true. Every group has at least one person in it.', clues: prem.map(say), prompt: 'Which conclusion must be true?',
      options: opts, answer: key ? opts.indexOf(say(key)) : opts.length - 1,
      explain: key ? `${say(key)} It holds in every way the groups could overlap; the others fail in at least one.` : 'Each conclusion fails in at least one way the groups could overlap, so nothing is certain.', difficulty: level,
    };
  }
}

export function generateLogic(level: number, seed: number): LogicItem {
  const rng = makeRng(seed);
  return rng.weighted([[orderPuzzle, 5], [truthPuzzle, level >= 2 ? 3 : 1], [syllogism, 3]] as const)(rng, level, seed);
}

/* ---------- Switch Box ---------- */

export interface SwitchItem {
  input: number[];
  output: number[];
  /** Codes in order; null is the missing one. */
  chain: (string | null)[];
  options: string[];
  answer: number;
}
/** Code 3142: the third symbol comes out first, then the first, the fourth and the second. */
export const applyCode = (xs: number[], code: string): number[] => code.split('').map((d) => xs[Number(d) - 1]);
const CODES = permutations(['1', '2', '3', '4']).map((p) => p.join('')).filter((c) => c !== '1234');

export function generateSwitch(level: number, seed: number): SwitchItem {
  const rng = makeRng(seed);
  const len = level <= 2 ? 1 : level <= 5 ? 2 : 3;
  const hole = level <= 2 ? 0 : level <= 3 ? 1 : rng.int(0, len - 1);
  const input = rng.shuffle(range(6)).slice(0, 4);
  const chain = range(len).map(() => rng.pick(CODES));
  const output = chain.reduce(applyCode, input);
  const right = chain[hole];
  const shared = (c: string) => c.split('').filter((d, i) => d === right[i]).length;
  // From level 2 the wrong codes agree with the right one in places; the inverse is always tempting.
  const inverse = ['1', '2', '3', '4'].map((d) => String(right.indexOf(d) + 1)).join('');
  const pool = rng.shuffle(CODES.filter((c) => c !== right)).sort((a, b) => (level >= 2 ? shared(b) - shared(a) : 0));
  const wrong = [...new Set([...(inverse !== right && inverse !== '1234' ? [inverse] : []), ...pool])].slice(0, 3);
  const options = rng.shuffle([right, ...wrong]);
  return { input, output, chain: chain.map((c, i) => (i === hole ? null : c)), options, answer: options.indexOf(right) };
}

/* ---------- Grid Gap (Latin square) ---------- */

export interface GapItem {
  size: number;
  /** Symbol index, or null for a blank. */
  cells: (number | null)[];
  target: number;
  answer: number;
}
/** Symbols the target cell can hold in some full completion of the grid. */
export function possibleAt(size: number, cells: (number | null)[], target: number): number[] {
  const g = cells.slice();
  const free = (i: number, v: number) => {
    const r = Math.floor(i / size);
    const c = i % size;
    for (let k = 0; k < size; k++) if (g[r * size + k] === v || g[k * size + c] === v) return false;
    return true;
  };
  const solve = (): boolean => {
    let best = -1;
    let opts: number[] = [];
    for (let i = 0; i < g.length; i++) {
      if (g[i] !== null) continue;
      const o = range(size).filter((v) => free(i, v));
      if (!o.length) return false;
      if (best < 0 || o.length < opts.length) {
        best = i;
        opts = o;
      }
    }
    if (best < 0) return true;
    for (const v of opts) {
      g[best] = v;
      if (solve()) {
        g[best] = null;
        return true;
      }
    }
    g[best] = null;
    return false;
  };
  return range(size).filter((v) => {
    if (!free(target, v)) return false;
    g[target] = v;
    const ok = solve();
    g[target] = null;
    return ok;
  });
}
export function generateGap(level: number, seed: number): GapItem {
  const rng = makeRng(seed);
  const size = level <= 3 ? 4 : 5;
  const rows = rng.shuffle(range(size));
  const cols = rng.shuffle(range(size));
  const syms = rng.shuffle(range(size));
  const full = range(size * size).map((i) => syms[(rows[Math.floor(i / size)] + cols[i % size]) % size]);
  const target = rng.int(0, size * size - 1);
  const cells: (number | null)[] = full.slice();
  cells[target] = null;
  const blanks = level <= 3 ? 5 + level * 2 : 9 + level;
  let cut = 0;
  for (const i of rng.shuffle(range(size * size).filter((k) => k !== target))) {
    if (cut >= blanks) break;
    const keep = cells[i];
    cells[i] = null;
    if (possibleAt(size, cells, target).length === 1) cut++;
    else cells[i] = keep;
  }
  return { size, cells, target, answer: full[target] };
}
