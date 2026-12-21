import { makeRng, type Rng } from '../../lib/rng';

export interface Token {
  /** Face value 1-9. */
  v: number;
  /** Void token: struck through, worth 0. */
  void?: boolean;
  /** Dashed ring: this token counts double. */
  dbl?: boolean;
}

export interface Panel {
  tokens: Token[];
  /** Mega ring round the whole panel: panel total doubles. */
  mega: boolean;
}

export type TallyAnswer = 'L' | 'E' | 'R';

export interface TallyItem {
  left: Panel;
  right: Panel;
  key: TallyAnswer;
  lt: number;
  rt: number;
  level: number;
}

export function panelTotal(p: Panel): number {
  const s = p.tokens.reduce((a, t) => a + (t.void ? 0 : t.v * (t.dbl ? 2 : 1)), 0);
  return p.mega ? s * 2 : s;
}

interface Features {
  voids: boolean;
  dbl: boolean;
  mega: boolean;
  maxCoins: number;
  minT: number;
  maxT: number;
}

/** Levels 1-3 plain coins; 4-6 add voids; 7-9 add single multipliers; 10+ add mega rings and closer totals. */
export function features(level: number): Features {
  if (level <= 3) return { voids: false, dbl: false, mega: false, maxCoins: 4, minT: 4 + level, maxT: 12 + level * 3 };
  if (level <= 6) return { voids: true, dbl: false, mega: false, maxCoins: 5, minT: 9, maxT: 28 };
  if (level <= 9) return { voids: true, dbl: true, mega: false, maxCoins: 6, minT: 12, maxT: 36 };
  return { voids: true, dbl: true, mega: true, maxCoins: 6, minT: 14, maxT: 40 };
}

/** Target difference between the panels: about 20% equal; level 10+ keeps it to 0 or 1. */
function pickDiff(rng: Rng, level: number): number {
  if (level >= 10) return rng.chance(0.25) ? 0 : 1;
  if (rng.chance(0.2)) return 0;
  return level <= 3 ? rng.int(1, 4) : rng.weighted([[1, 3], [2, 2], [3, 1]] as const);
}

/** k parts, each 1..max, summing to total (needs k <= total <= k * max). */
function composition(rng: Rng, total: number, k: number, max: number): number[] {
  const parts = new Array<number>(k).fill(1);
  let rem = total - k;
  while (rem > 0) {
    const i = rng.int(0, k - 1);
    if (parts[i] < max) {
      parts[i]++;
      rem--;
    }
  }
  return parts;
}

function buildPanel(rng: Rng, total: number, f: Features): Panel | null {
  const mega = f.mega && total % 2 === 0 && total >= 6 && rng.chance(0.4);
  const inner = mega ? total / 2 : total;
  const kMin = Math.max(inner >= 2 ? 2 : 1, Math.ceil(inner / 9));
  const kMax = Math.min(f.maxCoins, inner);
  if (kMin > kMax) return null;
  const k = rng.int(kMin, kMax);
  const tokens: Token[] = composition(rng, inner, k, 9).map((v) => ({ v }));
  if (f.dbl && rng.chance(0.6)) {
    const evens = tokens.filter((t) => t.v % 2 === 0);
    if (evens.length) {
      const t = rng.pick(evens);
      t.v /= 2;
      t.dbl = true;
    }
  }
  return { tokens, mega };
}

function addVoids(rng: Rng, p: Panel, n: number) {
  for (let i = 0; i < n && p.tokens.length < 8; i++) p.tokens.push({ v: rng.int(5, 9), void: true });
}

export function generateTally(level: number, seed: number): TallyItem {
  const rng = makeRng(seed);
  const f = features(level);
  for (let attempt = 0; attempt < 200; attempt++) {
    const ta = rng.int(f.minT, f.maxT);
    const d = pickDiff(rng, level);
    let tb = ta + (rng.chance(0.5) ? d : -d);
    if (tb < 3) tb = ta + d;
    const a = buildPanel(rng, ta, f);
    const b = buildPanel(rng, tb, f);
    if (!a || !b) continue;
    if (f.voids) {
      // Distractors: voids mostly go on the lower panel, so the bigger-looking panel is often the loser.
      const low = ta < tb ? a : tb < ta ? b : rng.pick([a, b]);
      const high = low === a ? b : a;
      addVoids(rng, low, rng.int(1, 2));
      if (rng.chance(0.35)) addVoids(rng, high, 1);
    }
    if (a.tokens.length > 8 || b.tokens.length > 8) continue;
    a.tokens = rng.shuffle(a.tokens);
    b.tokens = rng.shuffle(b.tokens);
    const aLeft = rng.chance(0.5);
    const left = aLeft ? a : b;
    const right = aLeft ? b : a;
    const lt = panelTotal(left);
    const rt = panelTotal(right);
    return { left, right, lt, rt, key: lt > rt ? 'L' : lt < rt ? 'R' : 'E', level };
  }
  throw new Error(`token-tally: could not generate level ${level} seed ${seed}`);
}

export function describePanel(p: Panel): string {
  const body = p.tokens.map((t) => (t.void ? `x${t.v}` : t.dbl ? `${t.v}d` : `${t.v}`)).join(' ');
  return p.mega ? `M(${body})` : body;
}
