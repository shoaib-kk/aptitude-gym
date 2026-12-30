import { describe, expect, it } from 'vitest';
import * as P from '../games/platform/gen';

const seeds = (n: number) => Array.from({ length: n }, (_, i) => 31 + i * 6421);
const each = (n: number, f: (level: number, seed: number) => void) => {
  for (let l = 1; l <= P.PLATFORM_MAX_LEVEL; l++) for (const s of seeds(n)) f(l, s);
};

describe('interview-platform games', () => {
  it('Number Pick: distinct whole tiles, and the listed solution works', () =>
    each(120, (l, s) => {
      const it = P.generatePick(l, s);
      expect(P.pickIsRight(it, it.solution)).toBe(true);
      expect(it.tiles.length).toBeGreaterThanOrEqual(4);
      expect(it.tiles.length).toBeLessThanOrEqual(9);
      expect(Number.isInteger(it.target)).toBe(true);
      it.tiles.forEach((t) => expect(Number.isInteger(t) && t > 0).toBe(true));
      expect(P.pickIsRight(it, it.solution.slice(1))).toBe(false);
    }));

  it('Shape Spin: exactly the keyed cards match, under any turn', () =>
    each(80, (l, s) => {
      const it = P.generateSpin(l, s);
      const keys = it.cards.map((c) => P.canonical(c.marks));
      const target = keys[it.matches[0]];
      keys.forEach((k, i) => expect(k === target).toBe(it.matches.includes(i)));
      // No second pair hiding among the decoys.
      expect(new Set(keys).size).toBe(it.cards.length - it.matches.length + 1);
      expect(it.cards.length).toBeGreaterThanOrEqual(4);
    }));

  it('Digit Recall: follows the ladder', () => {
    expect(P.RECALL_LADDER.length).toBe(P.PLATFORM_MAX_LEVEL);
    each(20, (l, s) => {
      const it = P.generateRecall(l, s);
      expect(it.seq.length).toBe(P.RECALL_LADDER[l - 1][0]);
      expect(P.recallTarget(it).length).toBe(it.seq.length);
    });
    expect(P.recallTarget({ seq: ['1', '2', '3'], reverse: true, letters: false, onMs: 1 })).toBe('321');
  });

  it('Ring Back: the key matches the rings, with some of each answer', () => {
    let same = 0;
    let all = 0;
    each(60, (l, s) => {
      const it = P.generateRings(l, s);
      it.key.forEach((k, i) => expect(k).toBe(i < it.n ? null : it.rings[i] === it.rings[i - it.n]));
      same += it.key.filter((k) => k === true).length;
      all += it.key.length - it.n;
      expect(P.ringsWon(P.ringHits(it, it.key))).toBe(true);
      expect(P.ringsWon(P.ringHits(it, undefined))).toBe(false);
    });
    expect(same / all).toBeGreaterThan(0.35);
    expect(same / all).toBeLessThan(0.55);
  });

  it('Odd One Out: one shape is unique and every other has a twin', () =>
    each(60, (l, s) => {
      const it = P.generateOdd(l, s);
      const n: Record<string, number> = {};
      it.glyphs.forEach((g) => (n[P.glyphKey(g)] = (n[P.glyphKey(g)] ?? 0) + 1));
      expect(n[P.glyphKey(it.glyphs[it.odd])]).toBe(1);
      expect(Object.values(n).filter((x) => x === 1).length).toBe(1);
    }));

  it('Path Slide: starts unsolved, and small boards are solvable', () => {
    each(40, (l, s) => {
      const it = P.generateTilePath(l, s);
      expect(P.trace(it, it.board).done).toBe(false);
      expect(it.board).toContain(-1);
    });
    for (let l = 1; l <= 4; l++)
      for (const s of seeds(6)) {
        const it = P.generateTilePath(l, s);
        const seen = new Set([it.board.join()]);
        let edge = [it.board];
        let won = false;
        while (edge.length && !won && seen.size < 200000) {
          const next: number[][] = [];
          for (const b of edge)
            for (let i = 0; i < 9 && !won; i++) {
              const m = P.slideTile(3, b, i);
              if (!m || seen.has(m.join())) continue;
              seen.add(m.join());
              if (P.trace(it, m).done) won = true;
              next.push(m);
            }
          edge = next;
        }
        expect(won).toBe(true);
      }
  });

  it('Light Sum: keys the true total among four different options', () =>
    each(60, (l, s) => {
      const it = P.generateLights(l, s);
      expect(it.options[it.answer]).toBe(it.lit.reduce((a, i) => a + it.values[i], 0));
      expect(new Set(it.options).size).toBe(4);
    }));
});
