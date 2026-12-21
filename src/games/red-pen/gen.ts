import { makeRng, type Rng } from '../../lib/rng';
import passages from '../../data/red-pen.json';

export type ErrorType = 'typo' | 'doubled' | 'homophone' | 'agreement' | 'dropped' | 'punctuation';
export const ERROR_TYPES: ErrorType[] = ['typo', 'doubled', 'homophone', 'agreement', 'dropped', 'punctuation'];

export const ERROR_LABEL: Record<ErrorType, string> = {
  typo: 'Typo',
  doubled: 'Doubled word',
  homophone: 'Wrong word',
  agreement: 'Agreement',
  dropped: 'Missing word',
  punctuation: 'Punctuation',
};

export interface ProofError {
  type: ErrorType;
  /** Token to flag. */
  index: number;
  /** Other tokens that also count (either side of a missing word, either copy of a doubled word). */
  alt: number[];
  shown: string;
  fix: string;
}

export interface RedPenItem {
  passageId: string;
  tokens: string[];
  errors: ProofError[];
  level: number;
}

export interface RedPenAnswer {
  /** Error indexes found. */
  found: number[];
  wrong: number;
  /** Token indexes clicked, with whether each was right. */
  flags: { i: number; ok: boolean }[];
}

export interface Passage {
  id: string;
  topic: string;
  text: string;
}

export const PASSAGES = passages as Passage[];

interface PTok {
  text: string;
  target?: number;
  alt?: number;
  locked?: boolean;
}

const HOMOPHONES: Record<string, string[]> = {
  their: ['there', "they're"],
  there: ['their'],
  "they're": ['their', 'there'],
  its: ["it's"],
  "it's": ['its'],
  your: ["you're"],
  "you're": ['your'],
  than: ['then'],
  then: ['than'],
  affect: ['effect'],
  effect: ['affect'],
  affects: ['effects'],
  effects: ['affects'],
  to: ['too'],
  too: ['to'],
  whose: ["who's"],
  "who's": ['whose'],
  accept: ['except'],
  except: ['accept'],
  lose: ['loose'],
  loose: ['lose'],
  principal: ['principle'],
  principle: ['principal'],
  weather: ['whether'],
  whether: ['weather'],
};

const AGREE: Record<string, string> = {
  is: 'are',
  are: 'is',
  was: 'were',
  were: 'was',
  has: 'have',
  have: 'has',
  does: 'do',
  do: 'does',
  "doesn't": "don't",
  "don't": "doesn't",
  "isn't": "aren't",
  "aren't": "isn't",
  "wasn't": "weren't",
  "weren't": "wasn't",
};

const DOUBLE_OK = new Set(['the', 'a', 'to', 'of', 'in', 'for', 'on', 'and', 'is', 'it', 'we', 'at', 'be', 'with', 'that', 'are', 'was']);
const PREPS = new Set(['in', 'on', 'at', 'for', 'to', 'of', 'with', 'from', 'by', 'into', 'across', 'during']);
const COMMA_AFTER = new Set(['the', 'a', 'an', 'of', 'to', 'with', 'for', 'our', 'their', 'this', 'your']);

export function splitToken(text: string): { pre: string; core: string; post: string } {
  const m = text.match(/^([^A-Za-z0-9]*)(.*?)([.,;:!?]*)$/)!;
  return { pre: m[1], core: m[2], post: m[3] };
}

function matchCase(src: string, repl: string): string {
  return src[0] && src[0] === src[0].toUpperCase() && src[0] !== src[0].toLowerCase()
    ? repl[0].toUpperCase() + repl.slice(1)
    : repl;
}

function free(toks: PTok[], i: number): boolean {
  return !toks[i]?.locked && !toks[i - 1]?.locked && !toks[i + 1]?.locked;
}

type Injector = (toks: PTok[], rng: Rng, id: number) => ProofError | null;

/** Candidates: free token indexes whose split passes `test`. */
function candidates(toks: PTok[], test: (p: ReturnType<typeof splitToken>, i: number) => boolean): number[] {
  const out: number[] = [];
  toks.forEach((t, i) => {
    if (free(toks, i) && test(splitToken(t.text), i)) out.push(i);
  });
  return out;
}

function replaceCore(toks: PTok[], i: number, core: string, id: number) {
  const p = splitToken(toks[i].text);
  toks[i] = { text: p.pre + core + p.post, target: id, locked: true };
}

const injectors: Record<ErrorType, Injector> = {
  homophone: (toks, rng, id) => {
    const c = candidates(toks, (p) => p.core.toLowerCase() in HOMOPHONES);
    if (!c.length) return null;
    const i = rng.pick(c);
    const orig = toks[i].text;
    const core = splitToken(orig).core;
    replaceCore(toks, i, matchCase(core, rng.pick(HOMOPHONES[core.toLowerCase()])), id);
    return { type: 'homophone', index: i, alt: [], shown: toks[i].text, fix: orig };
  },
  agreement: (toks, rng, id) => {
    const c = candidates(toks, (p) => p.core.toLowerCase() in AGREE);
    if (!c.length) return null;
    const i = rng.pick(c);
    const orig = toks[i].text;
    const core = splitToken(orig).core;
    replaceCore(toks, i, matchCase(core, AGREE[core.toLowerCase()]), id);
    return { type: 'agreement', index: i, alt: [], shown: toks[i].text, fix: orig };
  },
  typo: (toks, rng, id) => {
    const c = candidates(toks, (p) => /^[A-Za-z]{5,}$/.test(p.core) && /[a-z]/.test(p.core.slice(1)));
    if (!c.length) return null;
    const i = rng.pick(c);
    const orig = toks[i].text;
    const core = splitToken(orig).core;
    const spots: number[] = [];
    for (let j = 1; j <= core.length - 3; j++) if (core[j].toLowerCase() !== core[j + 1].toLowerCase()) spots.push(j);
    if (!spots.length) return null;
    const j = rng.pick(spots);
    const typo = core.slice(0, j) + core[j + 1] + core[j] + core.slice(j + 2);
    replaceCore(toks, i, typo, id);
    return { type: 'typo', index: i, alt: [], shown: toks[i].text, fix: orig };
  },
  doubled: (toks, rng, id) => {
    const c = candidates(toks, (p) => p.pre === '' && p.post === '' && DOUBLE_OK.has(p.core));
    if (!c.length) return null;
    const i = rng.pick(c);
    const word = toks[i].text;
    toks[i] = { text: word, alt: id, locked: true };
    toks.splice(i + 1, 0, { text: word, target: id, locked: true });
    return { type: 'doubled', index: i + 1, alt: [i], shown: `${word} ${word}`, fix: word };
  },
  dropped: (toks, rng, id) => {
    const c = candidates(toks, (p, i) => {
      if (i === 0 || i === toks.length - 1 || p.pre !== '' || p.post !== '') return false;
      const prev = splitToken(toks[i - 1].text);
      const next = splitToken(toks[i + 1].text).core.toLowerCase();
      if (/[.!?;:]$/.test(prev.post)) return false;
      const w = p.core;
      if (w === 'to' || w === 'of') return true;
      if ((w === 'a' || w === 'an') && !['few', 'little', 'number', 'lot'].includes(next)) return true;
      if (w === 'the' && PREPS.has(prev.core.toLowerCase())) return true;
      return false;
    });
    if (!c.length) return null;
    const i = rng.pick(c);
    const removed = toks[i].text;
    const prevText = toks[i - 1].text;
    const nextText = toks[i + 1].text;
    toks.splice(i, 1);
    toks[i - 1] = { text: toks[i - 1].text, alt: id, locked: true };
    toks[i] = { text: toks[i].text, target: id, locked: true };
    return {
      type: 'dropped',
      index: i,
      alt: [i - 1],
      shown: `${prevText} ${nextText}`,
      fix: `${prevText} ${removed} ${nextText}`,
    };
  },
  punctuation: (toks, rng, id) => {
    const kinds: (() => ProofError | null)[] = [
      // apostrophe removed: team's -> teams, don't -> dont
      () => {
        const c = candidates(toks, (p) => p.core.includes("'"));
        if (!c.length) return null;
        const i = rng.pick(c);
        const orig = toks[i].text;
        replaceCore(toks, i, splitToken(orig).core.replace(/'/g, ''), id);
        return { type: 'punctuation', index: i, alt: [], shown: toks[i].text, fix: orig };
      },
      // apostrophe added to a plural or verb: reports -> report's
      () => {
        const c = candidates(
          toks,
          (p) => /^[a-z]{5,}$/.test(p.core) && p.core.endsWith('s') && !/(ss|us|is)$/.test(p.core),
        );
        if (!c.length) return null;
        const i = rng.pick(c);
        const orig = toks[i].text;
        const core = splitToken(orig).core;
        replaceCore(toks, i, core.slice(0, -1) + "'s", id);
        return { type: 'punctuation', index: i, alt: [], shown: toks[i].text, fix: orig };
      },
      // stray comma after an article or preposition: the, report
      () => {
        const c = candidates(toks, (p, i) => p.pre === '' && p.post === '' && COMMA_AFTER.has(p.core) && i < toks.length - 1);
        if (!c.length) return null;
        const i = rng.pick(c);
        const orig = toks[i].text;
        toks[i] = { text: orig + ',', target: id, locked: true };
        return { type: 'punctuation', index: i, alt: [], shown: toks[i].text, fix: orig };
      },
    ];
    for (const k of rng.shuffle(kinds)) {
      const e = k();
      if (e) return e;
    }
    return null;
  },
};

/** Inject one error of `type`; exported for tests. Returns null when the passage has no candidate. */
export function injectOne(type: ErrorType, tokens: string[], rng: Rng): { tokens: string[]; error: ProofError } | null {
  const toks: PTok[] = tokens.map((text) => ({ text }));
  const e = injectors[type](toks, rng, 0);
  if (!e) return null;
  return { tokens: toks.map((t) => t.text), error: e };
}

const LEVELS: { types: ErrorType[]; count: number }[] = [
  { types: ['typo', 'doubled'], count: 3 },
  { types: ['typo', 'doubled', 'homophone'], count: 4 },
  { types: ['homophone', 'agreement', 'typo'], count: 4 },
  { types: ['homophone', 'agreement', 'doubled', 'punctuation'], count: 5 },
  { types: ['agreement', 'punctuation', 'dropped', 'homophone'], count: 5 },
  { types: ['punctuation', 'dropped', 'agreement', 'homophone', 'typo'], count: 6 },
];

export function generateRedPen(level: number, seed: number, passage?: Passage): RedPenItem {
  const rng = makeRng(seed);
  const p = passage ?? rng.pick(PASSAGES);
  const spec = LEVELS[Math.min(LEVELS.length, Math.max(1, level)) - 1];
  const toks: PTok[] = p.text.split(/\s+/).map((text) => ({ text }));
  const raw: ProofError[] = [];
  let order = rng.shuffle(spec.types);
  let guard = 0;
  while (raw.length < spec.count && guard++ < 40) {
    if (!order.length) order = rng.shuffle(spec.types);
    const type = order.shift()!;
    const e = injectors[type](toks, rng, raw.length);
    if (e) raw.push(e);
  }
  // Token positions moved as words were inserted or removed: recompute them from the markers.
  const errors = raw.map((e) => ({ ...e, index: -1, alt: [] as number[] }));
  toks.forEach((t, i) => {
    if (t.target != null) errors[t.target].index = i;
    if (t.alt != null) errors[t.alt].alt.push(i);
  });
  return { passageId: p.id, tokens: toks.map((t) => t.text), errors, level };
}
