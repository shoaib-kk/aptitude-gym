import { describe, expect, it } from 'vitest';
import * as R from '../games/reasoning/gen';
import * as T from '../games/trading/gen';
import { generateWork, pairsRight } from '../games/workplace';
import work from '../data/work-call.json';
import { CHECKS, draw, fillEmployer, QUESTIONS, SETS, speechStats } from '../interview/questions';
import { GAME_LIST, GAMES } from '../games';
import { BATTERIES } from '../lib/batteries';
import { mulberry32 } from '../lib/rng';

const seeds = (n: number) => Array.from({ length: n }, (_, i) => 17 + i * 7307);
const each = (levels: number, n: number, f: (l: number, s: number) => void) => {
  for (let l = 1; l <= levels; l++) for (const s of seeds(n)) f(l, s);
};
const num = (s: string) => Number(s.replace(/[−]/g, '-').replace(/[^0-9.-]/g, ''));

describe('reasoning tests', () => {
  it('Data Desk: five different options and a clean key', () =>
    each(4, 400, (l, s) => {
      const it = R.generateData(l, s);
      expect(it.options.length).toBe(5);
      expect(new Set(it.options).size).toBe(5);
      expect(it.answer).toBeGreaterThanOrEqual(0);
      [...it.options, it.explain!].forEach((o) => expect(o).not.toMatch(/NaN|Infinity|undefined/));
    }));

  it('Data Desk: percentage change and share agree with the table', () => {
    let checked = 0;
    each(3, 400, (l, s) => {
      const it = R.generateData(l, s);
      const row = (n: string) => it.rows.find((r) => r.name === n)!.v;
      const key = num(it.options[it.answer].split(':')[0]);
      let m = /did (.+) (rise|fall) from (\S+) to (\S+)\?/.exec(it.prompt);
      if (m) {
        const [x, y] = [row(m[1])[it.cols.indexOf(m[3])], row(m[1])[it.cols.indexOf(m[4])]];
        expect(key).toBeCloseTo((Math.abs(y - x) / x) * 100, 0);
        checked++;
      }
      m = /share of the (\S+) total came from (.+)\?/.exec(it.prompt);
      if (m) {
        const c = it.cols.indexOf(m[1]);
        expect(key).toBeCloseTo((row(m[2])[c] / it.rows.reduce((a, r) => a + r.v[c], 0)) * 100, 0);
        checked++;
      }
    });
    expect(checked).toBeGreaterThan(200);
  });

  it('Pattern Grid: six different options, one key', () =>
    each(6, 300, (l, s) => {
      const it = R.generateGrid(l, s);
      expect(it.options.length).toBe(6);
      expect(new Set(it.options.map(R.figKey)).size).toBe(6);
      expect(it.answer).toBeGreaterThanOrEqual(0);
      [...it.cells, ...it.options].forEach((f) => {
        expect(f.count).toBeGreaterThanOrEqual(0);
        expect(f.count).toBeLessThanOrEqual(3);
        expect(f.fill).toBeLessThanOrEqual(2);
      });
      expect(it.rules.length).toBeGreaterThanOrEqual(1);
    }));

  it('Logic Room: ordering puzzles have exactly one order, re-derived from the clue text', () => {
    let n = 0;
    each(5, 60, (l, s) => {
      const it = R.generateLogic(l, s);
      expect(new Set(it.options).size).toBe(it.options.length);
      if (it.topic !== 'ordering') return;
      n++;
      const who = it.options.slice().sort();
      const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];
      const ok = (p: string[], c: string): boolean => {
        const at = (x: string) => p.indexOf(x);
        let m;
        if ((m = /^(\w+) is straight (?:after|behind) (\w+)\.$/.exec(c))) return at(m[1]) === at(m[2]) + 1;
        if ((m = /^(\w+) is (?:before|ahead of) (\w+)\.$/.exec(c))) return at(m[1]) < at(m[2]);
        if ((m = /^Exactly (one|\d) (?:person is|people are) between (\w+) and (\w+)\.$/.exec(c))) return Math.abs(at(m[2]) - at(m[3])) === (m[1] === 'one' ? 2 : Number(m[1]) + 1);
        if ((m = /^(\w+) and (\w+) are next to each other/.exec(c))) return Math.abs(at(m[1]) - at(m[2])) === 1;
        if ((m = /^(\w+) is not (\w+)\.$/.exec(c))) return at(m[1]) !== ORD.indexOf(m[2]);
        if ((m = /^(\w+) is either first or last\.$/.exec(c))) return at(m[1]) === 0 || at(m[1]) === p.length - 1;
        if ((m = /^(\w+) is (\w+)\.$/.exec(c))) return at(m[1]) === ORD.indexOf(m[2]);
        throw new Error(`unread clue: ${c}`);
      };
      const fits = R.permutations(who).filter((p) => it.clues.every((c) => ok(p, c)));
      expect(fits.length).toBe(1);
      expect(fits[0][ORD.indexOf(/is (\w+)\?/.exec(it.prompt)![1])]).toBe(it.options[it.answer]);
    });
    expect(n).toBeGreaterThan(80);
  });

  it('Logic Room: truth puzzles have one culprit, re-derived from the statements', () => {
    let n = 0;
    each(5, 150, (l, s) => {
      const it = R.generateLogic(l, s);
      if (it.topic !== 'who is telling the truth') return;
      n++;
      const k = Number(/Exactly (\d)/.exec(it.scenario!)![1]);
      const says = (c: string, g: string) => {
        const [, me, t] = /^(\w+): “(.+)”$/.exec(c)!;
        if (t === 'It wasn’t me.') return g !== me;
        const no = /wasn’t/.test(t);
        const named = t.replace(/It was(n’t)? |\./g, '').split(' or ');
        return named.includes(g) !== no;
      };
      const fits = it.options.filter((g) => it.clues.filter((c) => says(c, g)).length === k);
      expect(fits).toEqual([it.options[it.answer]]);
    });
    expect(n).toBeGreaterThan(100);
  });

  it('Logic Room: syllogism engine knows the classics', () => {
    const S = (q: any, a: number, b: number) => ({ q, a, b });
    expect(R.follows([S('All', 0, 1), S('All', 1, 2)], S('All', 0, 2))).toBe(true);
    expect(R.follows([S('All', 0, 1), S('Some', 1, 2)], S('Some', 0, 2))).toBe(false);
    expect(R.follows([S('Some', 0, 1), S('No', 1, 2)], S('Some…not', 0, 2))).toBe(true);
    expect(R.follows([S('All', 0, 1), S('All', 2, 1)], S('Some', 0, 2))).toBe(false);
  });

  it('Switch Box: only the keyed code gives the output', () => {
    expect(R.applyCode([10, 20, 30, 40], '3142')).toEqual([30, 10, 40, 20]);
    each(7, 200, (l, s) => {
      const it = R.generateSwitch(l, s);
      expect(new Set(it.options).size).toBe(4);
      const works = it.options.filter((o) => it.chain.reduce<number[]>((xs, c) => R.applyCode(xs, c ?? o), it.input).join() === it.output.join());
      expect(works).toEqual([it.options[it.answer]]);
    });
  });

  it('Grid Gap: the ? cell can only be the key', () =>
    each(7, 60, (l, s) => {
      const it = R.generateGap(l, s);
      expect(R.possibleAt(it.size, it.cells, it.target)).toEqual([it.answer]);
    }));
});

describe('trading-firm tests', () => {
  it('Next Number: reads answers, and the answer is a number', () => {
    expect(T.parseNumber('3/4')).toBe(0.75);
    expect(T.parseNumber('−12')).toBe(-12);
    expect(T.parseNumber('1,024')).toBe(1024);
    expect(T.parseNumber('abc')).toBeNull();
    each(5, 400, (l, s) => {
      const it = T.generateSeq(l, s);
      expect(it.shown.length).toBeGreaterThanOrEqual(5);
      expect(T.seqIsRight(it, it.answer)).toBe(true);
      expect(T.seqIsRight(it, '')).toBe(false);
    });
  });

  it('Odds On: five well-spaced options, the key nearest the exact value', () =>
    each(4, 500, (l, s) => {
      const it = T.generateOdds(l, s);
      expect(new Set(it.options).size).toBe(5);
      const scale = it.options[0].includes('%') ? 100 : 1;
      const d = it.options.map((o) => Math.abs(num(o) / scale - it.exact));
      expect(d.indexOf(Math.min(...d))).toBe(it.answer);
      if (scale === 100) expect(it.exact > 0 && it.exact < 1).toBe(true);
    }));

  it('Odds On: formulas agree with simulation', () => {
    const r = mulberry32(5);
    const die = () => 1 + Math.floor(r() * 6);
    const N = 120000;
    const sim = (f: () => number) => Array.from({ length: N }, f).reduce((a, b) => a + b, 0) / N;
    const find = (re: RegExp) => {
      for (let l = 1; l <= 4; l++) for (const s of seeds(300)) { const it = T.generateOdds(l, s); if (re.test(it.prompt)) return it; }
      throw new Error(String(re));
    };
    const close = (re: RegExp, f: () => number, tol: number) => expect(Math.abs(find(re).exact - sim(f))).toBeLessThan(tol);
    close(/keep the higher one/, () => Math.max(die(), die()), 0.02);
    close(/first to roll a six/i, () => { for (let t = 0; ; t++) if (die() === 6) return t % 2 ? 0 : 1; }, 0.01);
    close(/two heads in a row/, () => { let n = 0; let run = 0; while (run < 2) { n++; run = r() < 0.5 ? run + 1 : 0; } return n; }, 0.06);
    close(/reroll once/, () => { const a = die(); return a > 3 ? a : die(); }, 0.03);
    close(/both are heads/, () => { for (;;) { const [a, b] = [r() < 0.5, r() < 0.5]; if (a || b) return a && b ? 1 : 0; } }, 0.01);
    close(/^Three points/, () => { const p = [r(), r(), r()].sort(); const g = [p[1] - p[0], p[2] - p[1], 1 - p[2] + p[0]]; return Math.max(...g) >= 0.5 ? 1 : 0; }, 0.01);
    close(/one of three toys/, () => { const s = new Set<number>(); let n = 0; while (s.size < 3) { s.add(Math.floor(r() * 3)); n++; } return n; }, 0.04);
  });

  it('Quick 80: four different options, and the sum is true with the key put in', () =>
    each(5, 600, (l, s) => {
      const it = T.generateQuick(l, s);
      expect(new Set(it.options).size).toBe(4);
      const full = it.text.replace('?', it.options[it.answer]).replace(/(\d+)% of (\d+)/, '($1/100)*$2');
      const [lhs, rhs] = full.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').split('=');
      const calc = (e: string) => {
        const m = /^\s*(-?[\d./]+|\([\d/]+\))\s*([-+*/])\s*(-?[\d./]+)\s*$/.exec(e);
        const v = (x: string) => x.replace(/[()]/g, '').split('/').map(Number).reduce((a, b) => a / b);
        if (!m) return v(e.trim());
        const [a, b] = [v(m[1]), v(m[3])];
        return m[2] === '+' ? a + b : m[2] === '-' ? a - b : m[2] === '*' ? a * b : a / b;
      };
      expect(Math.abs(calc(lhs) - calc(rhs))).toBeLessThan(0.002);
    }));

  it('Code Match and Rule Flip are keyed correctly', () =>
    each(8, 200, (l, s) => {
      const c = T.generateCode(l, s);
      expect(c.options.filter((o) => o === c.target)).toEqual([c.options[c.answer]]);
      expect(new Set(c.options).size).toBe(5);
      const f = T.generateFlip(Math.min(5, l), s);
      const sum = f.text.split(' + ').map(Number).reduce((a, b) => a + b, 0);
      expect(f.key).toBe(f.rule === 'number' ? (sum % 2 ? 'L' : 'R') : f.rule === 'arrow' ? f.arrow : f.arrow === 'L' ? 'R' : 'L');
    }));
});

describe('workplace judgement and interviews', () => {
  it('Work Call: complete bank, and the best answer is not given away by its length', () => {
    expect(work.length).toBe(30);
    expect(new Set(work.map((w) => w.id)).size).toBe(30);
    for (const d of [1, 2, 3]) expect(work.filter((w) => w.difficulty === d).length).toBe(10);
    const longestIsBest = work.filter((w) => w.options.every((o) => o.length <= w.options[0].length)).length;
    expect(longestIsBest).toBeLessThanOrEqual(10);
  });
  it('Work Call: scores the true order 6 and its reverse 0', () => {
    const it = generateWork(2, 9);
    const best = [0, 1, 2, 3].sort((a, b) => it.rank[a] - it.rank[b]);
    expect(pairsRight(it, best)).toBe(6);
    expect(pairsRight(it, best.slice().reverse())).toBe(0);
    expect(pairsRight(it, best.slice(0, 2))).toBe(0);
  });
  it('every interview set can be drawn without repeats', () => {
    for (const s of SETS)
      for (let k = 0; k < 50; k++) {
        const qs = draw(s);
        expect(qs.every(Boolean)).toBe(true);
        expect(new Set(qs).size).toBe(s.topics.length);
      }
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(35);
    expect(CHECKS.length).toBe(6);
    expect(fillEmployer('Why {e}?', ' ')).toBe('Why this company?');
  });
  it('counts words, pace and fillers', () => {
    const s = speechStats('Um, so I basically led it. Um, you know, it worked.', 10);
    expect(s.words).toBe(11);
    expect(s.perMinute).toBe(66);
    expect(Object.fromEntries(s.fillers)).toEqual({ um: 2, basically: 1, 'you know': 1 });
  });
  it('every game and battery is wired up', () => {
    expect(GAME_LIST.length).toBe(29);
    expect(new Set(GAME_LIST.map((g) => g.id)).size).toBe(29);
    BATTERIES.forEach((b) => b.games.forEach((g) => expect(GAMES[g]).toBeTruthy()));
    for (const g of GAME_LIST) for (const s of seeds(3)) {
      const item = g.generate(1, s);
      expect(g.prompt(item)).toBeTruthy();
      expect(g.answerText(item, undefined)).toBeTruthy();
      expect(g.score(item, undefined, 0, true).correct).toBe(false);
    }
  });
});
