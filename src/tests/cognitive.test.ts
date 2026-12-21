import { describe, expect, it } from 'vitest';
import { generateTally, panelTotal } from '../games/token-tally/gen';
import { evaluate, generateBubbles } from '../games/bubble-sums/gen';
import { classify, generateTurnCopy, rotate, rot90, same } from '../games/turn-copy/gen';
import { fits, generatePack, rotateCells, PACK_MAX_LEVEL } from '../games/pack-it/gen';
import { generateSlide, replay, search, SLIDE_MAX_LEVEL } from '../games/slide-path/gen';
import { makeRng } from '../lib/rng';

const seeds = (n: number) => Array.from({ length: n }, (_, i) => 1000 + i * 7919);

describe('Token Tally', () => {
  it('keys every item by the real panel totals, with features gated by level', () => {
    let equal = 0;
    let total = 0;
    for (let level = 1; level <= 12; level++) {
      for (const s of seeds(150)) {
        const it = generateTally(level, s);
        expect(panelTotal(it.left)).toBe(it.lt);
        expect(panelTotal(it.right)).toBe(it.rt);
        expect(it.key).toBe(it.lt > it.rt ? 'L' : it.lt < it.rt ? 'R' : 'E');
        for (const p of [it.left, it.right]) {
          expect(p.tokens.length).toBeGreaterThanOrEqual(2);
          expect(p.tokens.length).toBeLessThanOrEqual(8);
          if (level < 4) expect(p.tokens.some((t) => t.void)).toBe(false);
          if (level < 7) expect(p.tokens.some((t) => t.dbl)).toBe(false);
          if (level < 10) expect(p.mega).toBe(false);
          p.tokens.forEach((t) => expect(t.v).toBeGreaterThanOrEqual(1));
          p.tokens.forEach((t) => expect(t.v).toBeLessThanOrEqual(9));
        }
        if (level >= 10) expect(Math.abs(it.lt - it.rt)).toBeLessThanOrEqual(1);
        total++;
        if (it.key === 'E') equal++;
      }
    }
    expect(equal / total).toBeGreaterThan(0.12);
    expect(equal / total).toBeLessThan(0.3);
  });

  it('is reproducible from its seed', () => {
    expect(generateTally(8, 42)).toEqual(generateTally(8, 42));
  });
});

describe('Bubble Sums', () => {
  it('evaluates with normal precedence', () => {
    expect(evaluate([3, '×', 8, '−', 4])).toBe(20);
    expect(evaluate([2, '+', 3, '×', 4])).toBe(14);
    expect(evaluate(['(', 2, '+', 3, ')', '×', 4])).toBe(20);
    expect(evaluate([20, '÷', 4, '+', 1])).toBe(6);
  });

  it('makes 2-3 true bubbles and decoys that never equal the target', () => {
    for (let level = 1; level <= 9; level++) {
      for (const s of seeds(150)) {
        const it = generateBubbles(level, s);
        const trues = it.bubbles.filter((b) => b.ok);
        expect(trues.length).toBeGreaterThanOrEqual(2);
        expect(trues.length).toBeLessThanOrEqual(3);
        expect(it.bubbles.length).toBeGreaterThanOrEqual(6);
        expect(it.bubbles.length).toBeLessThanOrEqual(10);
        for (const b of it.bubbles) {
          if (b.ok) expect(b.value).toBeCloseTo(it.target, 9);
          else expect(Math.abs(b.value - it.target)).toBeGreaterThan(1e-9);
        }
        expect(new Set(it.bubbles.map((b) => b.text)).size).toBe(it.bubbles.length);
      }
    }
  });
});

describe('Turn & Copy', () => {
  it('rotates correctly', () => {
    const g = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    expect(rot90(g, 3)).toEqual([7, 4, 1, 8, 5, 2, 9, 6, 3]);
    expect(rotate(g, 3, 360)).toEqual(g);
    expect(rotate(rotate(g, 3, 90), 3, 270)).toEqual(g);
  });

  it('checks answers by code and tells rotation errors from memory errors', () => {
    for (let level = 1; level <= 9; level++) {
      for (const s of seeds(50)) {
        const it = generateTurnCopy(level, s);
        expect(it.expected).toEqual(rotate(it.pattern, it.n, it.rotation));
        expect(classify(it, it.expected).kind).toBe('none');
        if (it.rotation !== 0) {
          expect(same(it.pattern, it.expected)).toBe(false);
          expect(classify(it, it.pattern).kind).toBe('rotation');
        }
        const wrong = it.expected.slice();
        const i = wrong.findIndex((v) => v === 0);
        wrong[i] = 1;
        const c = classify(it, wrong);
        expect(c.kind).not.toBe('none');
        expect(c.cellAcc).toBeCloseTo(1 - 1 / wrong.length, 9);
      }
    }
  });
});

describe('Pack It', () => {
  it('generates only solvable puzzles: the cut pieces tile the target exactly', () => {
    for (let level = 1; level <= PACK_MAX_LEVEL; level++) {
      for (const s of seeds(80)) {
        const it = generatePack(level, s);
        const cov = new Array<boolean>(it.w * it.h).fill(false);
        for (const p of it.pieces) {
          // Shown rotated; turning it back (4 - rot more turns) restores the cut shape.
          expect(rotateCells(rotateCells(p.cells, p.rot), 4 - p.rot)).toEqual(p.cells);
          expect(fits(it, p.cells, p.solution.x, p.solution.y, cov)).toBe(true);
          p.cells.forEach(([cx, cy]) => (cov[(p.solution.y + cy) * it.w + p.solution.x + cx] = true));
          expect(p.cells.length).toBeGreaterThanOrEqual(2);
        }
        expect(cov).toEqual(it.target);
      }
    }
  });
});

describe('Slide Path', () => {
  it('every board has a verified optimal solution in the level range', () => {
    const ranges = [
      [2, 2],
      [2, 3],
      [3, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [5, 7],
    ];
    for (let level = 1; level <= SLIDE_MAX_LEVEL; level++) {
      for (const s of seeds(12)) {
        const it = generateSlide(level, s);
        const states = replay(it, it.solution);
        expect(states[states.length - 1][0]).toBe(it.star);
        expect(it.optimal).toBe(it.solution.length);
        expect(it.optimal).toBeGreaterThanOrEqual(ranges[level - 1][0]);
        expect(it.optimal).toBeLessThanOrEqual(ranges[level - 1][1]);
        // No shorter solution exists.
        const all = search(it.w, it.h, it.walls, it.marbles, it.optimal);
        expect(all.best.get(it.star)).toBe(it.optimal);
        if (level >= 5) {
          // Needs a blocker: red alone cannot do it in par.
          const red = search(it.w, it.h, it.walls, it.marbles, 12, true);
          expect(red.best.get(it.star) ?? Infinity).toBeGreaterThan(it.optimal);
          expect(it.solution.some((m) => m.m !== 0)).toBe(true);
        }
      }
    }
  });

  it('generates fast enough to feel instant', () => {
    const rng = makeRng(7);
    const t0 = performance.now();
    for (let i = 0; i < 10; i++) generateSlide(7, rng.int(0, 1e9));
    expect((performance.now() - t0) / 10).toBeLessThan(700);
  });
});
