import { describe, expect, it } from 'vitest';
import * as R from '../games/reasoning/gen';
import * as T from '../games/trading/gen';
import print from '../data/fine-print.json';
import { followPrint, generatePrint } from '../games/reasoning/fine-print';
import { generatePairs, pairSummary, STYLES } from '../games/workplace/two-ways';
import { generateWork, mostLeast, pairsRight } from '../games/workplace';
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

describe('bank tests', () => {
  it('Fine Print: complete bank with a fair spread of answers', () => {
    expect(print.length).toBe(14);
    const keys = print.flatMap((p) => p.statements.map((x) => x.key));
    expect(keys.length).toBe(56);
    for (const k of ['T', 'F', 'C']) expect(keys.filter((x) => x === k).length).toBeGreaterThanOrEqual(14);
    print.forEach((p) => p.statements.forEach((x) => expect(x.why.length).toBeGreaterThan(15)));
  });
  it('Fine Print: four different statements on one passage, then a new passage', () => {
    let it = generatePrint(2, 3);
    const seen = [it.text];
    for (let k = 1; k < 4; k++) {
      const next = followPrint(2, 3 + k, it);
      expect(next.passage).toBe(it.passage);
      it = next;
      seen.push(it.text);
    }
    expect(new Set(seen).size).toBe(4);
    expect(followPrint(2, 99, it).passage).not.toBe(it.passage);
  });
  it('Two Ways: 50 pairs, every two styles meet five times, nobody is asked the same line twice in a pair', () => {
    STYLES.forEach((x) => expect(new Set(x.lines).size).toBe(10));
    for (const s of seeds(30)) {
      const it = generatePairs(1, s);
      expect(it.pairs.length).toBe(50);
      const n: Record<string, number> = {};
      it.pairs.forEach(([l, r]) => {
        const k = [l[0], r[0]].sort().join('');
        n[k] = (n[k] ?? 0) + 1;
      });
      expect(Object.values(n)).toEqual(Array(10).fill(5));
      // Always preferring the lower-numbered style is perfectly consistent.
      const steady = pairSummary(it, it.pairs.map(([l, r]) => (l[0] < r[0] ? 0 : 1)));
      expect(steady.consistency).toBe(1);
      expect(steady.counts).toEqual([20, 15, 10, 5, 0]);
    }
  });
});

describe('trading-firm tests', () => {
  it('Next Number: five different options, one of them the answer, 5 to 7 terms shown', () => {
    expect(T.parseNumber('3/4')).toBe(0.75);
    expect(T.parseNumber('−12')).toBe(-12);
    expect(T.parseNumber('abc')).toBeNull();
    each(5, 400, (l, s) => {
      const it = T.generateSeq(l, s);
      expect(it.shown.length).toBeGreaterThanOrEqual(5);
      expect(it.shown.length).toBeLessThanOrEqual(7);
      expect(it.options.length).toBe(5);
      expect(new Set(it.options.map((o) => T.parseNumber(o)!.toFixed(6))).size).toBe(5);
      expect(it.options[it.key]).toBe(it.answer);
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
      expect(c.target.length).toBe(7);
      expect(c.options.filter((o) => o === c.target)).toEqual([c.options[c.answer]]);
      expect(new Set(c.options).size).toBe(4);
      const f = T.generateFlip(Math.min(4, l), s);
      const v = f.op === '+' ? f.a + f.b : f.a - f.b;
      expect(v).toBeGreaterThan(0);
      expect(f.key).toBe(f.lit === 'sum' ? v % 2 === 1 : f.rows[0].join() === f.rows[1].join());
    }));

  it('Pin Code: forwards, backwards, sorted', () => {
    expect([0, 1, 2].map((p) => T.pinTarget('4938', p))).toEqual(['4938', '8394', '3489']);
    expect(T.makePin(5, 6)).toMatch(/^\d{6}$/);
  });

  it('Number Box: the listed solution uses all four numbers and hits the target', () =>
    each(10, 60, (l, s) => {
      const it = T.generateBox(l, s);
      expect(it.solution.match(/\d+/g)!.map(Number).sort()).toEqual(it.numbers.slice().sort());
      const js = it.solution.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/');
      expect(js).toMatch(/^[\d ()+*/-]+$/);
      expect(new Function(`return ${js}`)()).toBe(it.target);
    }));

  it('Sky Tower: the stated best is truly the fewest moves', () => {
    for (let l = 1; l <= 10; l++)
      for (const s of seeds(4)) {
        const it = T.generateTower(l, s);
        const dist = new Map([[JSON.stringify(it.start), 0]]);
        const queue = [it.start];
        let found = -1;
        while (queue.length && found < 0) {
          const t = queue.shift()!;
          const d = dist.get(JSON.stringify(t))!;
          if (T.towersMatch(t, it.goal)) found = d;
          for (const m of T.towerMoves(t)) {
            const k = JSON.stringify(m);
            if (!dist.has(k)) {
              dist.set(k, d + 1);
              queue.push(m);
            }
          }
        }
        expect(found).toBe(it.best);
        expect(it.best).toBeGreaterThanOrEqual(2);
      }
  });

  it('Figure Out, Balloon Bank and Dial Stop follow their rules', () => {
    expect(T.figureHits([1, 2, 3], [1, 0, 3])).toBe(2);
    expect(T.balloonResult(0, 8, false)).toBe(80);
    expect(T.balloonResult(0, 8, true)).toBe(0);
    expect(T.balloonResult(1, 8, false)).toBe(160);
    expect(T.balloonResult(1, 8, true)).toBe(-80);
    for (const s of seeds(10)) {
      expect(T.generateBalloons(1, s).bursts.map((b) => b.length)).toEqual([30, 20]);
      const { dials } = T.generateDials(1, s);
      expect(dials.length).toBeGreaterThan(30);
      dials.forEach((d, i) => {
        expect(d.from).toBeGreaterThan(0.3);
        expect(d.to).toBeLessThan(1);
        expect(d.at + d.turn).toBeLessThan(T.DIAL_MS + 2000);
        // One dial at a time in each place.
        dials.slice(i + 1).filter((e) => e.slot === d.slot).forEach((e) => expect(e.at).toBeGreaterThanOrEqual(d.at + d.turn));
      });
    }
  });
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
  it('Most and Least: a point for each end', () => {
    const it = generateWork(1, 4);
    const at = (r: number) => it.rank.indexOf(r);
    expect(mostLeast.score(it, { most: at(0), least: at(3) }, 0, false)).toMatchObject({ points: 2, correct: true });
    expect(mostLeast.score(it, { most: at(0), least: at(2) }, 0, false)).toMatchObject({ points: 1, correct: false });
    expect(mostLeast.score(it, undefined, 0, false).points).toBe(0);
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
    expect(GAME_LIST.length).toBe(42);
    expect(new Set(GAME_LIST.map((g) => g.id)).size).toBe(42);
    BATTERIES.forEach((b) => b.games.forEach((g) => expect(GAMES[g]).toBeTruthy()));
    for (const g of GAME_LIST) for (const s of seeds(3)) {
      const item = g.generate(1, s);
      expect(g.prompt(item)).toBeTruthy();
      expect(g.answerText(item, undefined)).toBeTruthy();
      expect(g.score(item, undefined, 0, true).correct).toBe(false);
    }
  });
});
