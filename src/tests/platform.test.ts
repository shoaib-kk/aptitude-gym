import { describe, expect, it } from 'vitest';
import * as P from '../games/platform/gen';
import { generateDots } from '../games/platform';

const LEVELS = [1, 4, 8, 11, 16, 20, 21, 25, 30, 31, 40, 41, 46, 55, 61, 80, 100];
const seeds = (n: number) => Array.from({ length: n }, (_, i) => 31 + i * 6421);
const each = (n: number, f: (level: number, seed: number) => void) => {
  for (const l of LEVELS) for (const s of seeds(n)) f(l, s);
};

describe('interview-platform games', () => {
  it('Number Pick: distinct whole numbers, a working solution, and any tap order', () =>
    each(150, (l, s) => {
      const it = P.generatePick(l, s);
      expect(P.pickIsRight(it, it.solution)).toBe(true);
      expect(P.pickIsRight(it, it.solution.slice().reverse())).toBe(true);
      expect(P.pickIsRight(it, it.solution.slice(1).slice(0, 1))).toBe(false);
      expect(it.tiles.length).toBeGreaterThanOrEqual(6);
      expect(it.tiles.length).toBeLessThanOrEqual(9);
      it.tiles.forEach((t, i) => expect(t !== it.target || it.solution.includes(i)).toBe(true));
      it.tiles.forEach((t) => expect(Number.isInteger(t) && t > 0).toBe(true));
    }));

  it('Shape Spin: 4 to 6 cards, and exactly the keyed ones match under any turn', () => {
    let three = 0;
    let n = 0;
    each(100, (l, s) => {
      const it = P.generateSpin(l, s);
      const keys = it.cards.map((c) => P.canonical(c.marks));
      const target = keys[it.matches[0]];
      keys.forEach((k, i) => expect(k === target).toBe(it.matches.includes(i)));
      expect(new Set(keys).size).toBe(it.cards.length - it.matches.length + 1);
      expect(it.cards.length).toBe(l <= 9 ? 4 : l <= 29 ? 5 : 6);
      if (l < 25) expect(it.cards.every((c) => !c.spin)).toBe(true);
      if (it.matches.length === 3) three++;
      n++;
    });
    expect(three / n).toBeGreaterThan(0.1);
    expect(three / n).toBeLessThan(0.35);
  });

  it('Digit Recall: 2 to 5 forwards, backwards from level 31, digits and letters in turn', () => {
    expect([1, 9, 17, 25, 30].map(P.recallLength)).toEqual([2, 3, 4, 5, 5]);
    expect([31, 44, 57].map(P.recallLength)).toEqual([3, 4, 5]);
    each(20, (l, s) => {
      const a = P.generateRecall(l, s);
      const b = P.generateRecall(l, s + 1, a);
      expect(a.reverse).toBe(l >= 31);
      expect(b.letters).toBe(!a.letters);
      for (const it of [a, b]) {
        expect(it.seq.length).toBe(P.recallLength(l));
        it.seq.forEach((c) => expect(it.keys).toContain(c));
        expect(it.keys.join('')).not.toMatch(/[OI0]/);
      }
      expect(b.firstReverse).toBe(false);
    });
    const it = { seq: ['7', '2', '9'], reverse: true, letters: false, keys: [], firstReverse: true };
    expect(P.recallTarget(it)).toBe('927');
  });

  it('Ring Back: a stream keyed against the real history, through every change of n', () => {
    expect([1, 20, 21, 40, 41, 61].map(P.ringN)).toEqual([1, 1, 2, 2, 3, 4]);
    let same = 0;
    let n = 0;
    for (const s of seeds(60)) {
      let level = 1;
      let prev: P.RingItem | undefined;
      let shown: P.Ring[] = [];
      for (let k = 0; k < 90; k++) {
        const it = P.generateRing(level, s + k * 977, prev);
        expect(it.n).toBe(P.ringN(level));
        if (it.intro.length) {
          expect(it.intro.length).toBe(it.n);
          shown = it.intro.slice();
        }
        const back = shown[shown.length - it.n];
        expect(it.match).toBe(back.y === it.ring.y && back.b === it.ring.b);
        if (level < 11) expect(it.ring.b).toBeNull();
        shown.push(it.ring);
        if (it.match) same++;
        n++;
        prev = it;
        level = Math.max(1, Math.min(100, level + (k % 4 === 3 ? -1 : 2)));
      }
    }
    expect(same / n).toBeGreaterThan(0.4);
    expect(same / n).toBeLessThan(0.52);
  });

  it('Odd One Out: every shape the same but one, 6 to 30 of them, fewer differences later', () =>
    each(60, (l, s) => {
      const it = P.generateOdd(l, s);
      const rest = it.glyphs.filter((_, i) => i !== it.odd).map(P.glyphKey);
      expect(new Set(rest).size).toBe(1);
      expect(P.glyphKey(it.glyphs[it.odd])).not.toBe(rest[0]);
      expect(it.by.length).toBe(l <= 10 ? 3 : l <= 25 ? 2 : 1);
      expect(it.glyphs.length).toBeGreaterThanOrEqual(6);
      expect(it.glyphs.length).toBeLessThanOrEqual(30);
      expect(it.glyphs.length % it.cols).toBe(0);
    }));

  it('Path Slide: 3×3 then 4×4, unsolved at the start, ends fixed, and solvable', () => {
    each(40, (l, s) => {
      const it = P.generateTilePath(l, s);
      expect(it.size).toBe(l <= 10 ? 3 : 4);
      expect(P.trace(it, it.board).done).toBe(false);
      expect(it.board).toContain(-1);
      it.ends.forEach((e) => {
        expect(it.fixed[e]).toBe(true);
        expect([1, 2, 4, 8]).toContain(it.board[e]);
        expect(P.gapsNextTo(it, it.board, e)).toEqual([]);
      });
    });
    for (const l of [1, 5, 8, 10])
      for (const s of seeds(5)) {
        const it = P.generateTilePath(l, s);
        const seen = new Set([it.board.join()]);
        let edge = [it.board];
        let won = false;
        while (edge.length && !won) {
          const next: number[][] = [];
          for (const b of edge)
            for (let i = 0; i < 9 && !won; i++)
              for (const g of P.gapsNextTo(it, b, i)) {
                const m = P.slideTo(b, i, g);
                if (seen.has(m.join())) continue;
                seen.add(m.join());
                if (P.trace(it, m).done) won = true;
                next.push(m);
              }
          edge = next;
        }
        expect(won).toBe(true);
      }
  });

  it('Light Sum: six tiers, no circle twice, true total among four options', () =>
    each(60, (l, s) => {
      const it = P.generateLights(l, s);
      expect(it.options[it.answer]).toBe(it.lit.reduce((a, i) => a + it.values[i], 0));
      expect(new Set(it.options).size).toBe(4);
      expect(new Set(it.lit).size).toBe(it.lit.length);
      expect(it.lit.length).toBe(Math.min(7, 2 + Math.floor((l - 1) / 8)));
      expect(it.lit.length).toBeLessThanOrEqual(it.values.length);
    }));

  it('Picture Slide: scrambled by legal slides, so always solvable (parity check)', () =>
    each(30, (l, s) => {
      const it = P.generatePicture(l, s);
      expect(P.pictureSolved(it.board)).toBe(false);
      expect(it.board.slice().sort((a, b) => a - b)).toEqual([-1, ...Array.from({ length: it.size ** 2 - 1 }, (_, i) => i)]);
      const tiles = it.board.filter((x) => x >= 0);
      let inv = 0;
      tiles.forEach((a, i) => tiles.slice(i + 1).forEach((b) => (inv += a > b ? 1 : 0)));
      const gapFromBottom = it.size - 1 - Math.floor(it.board.indexOf(-1) / it.size);
      expect((it.size % 2 ? inv : inv + gapFromBottom) % 2).toBe(0);
    }));

  it('Red Dot: about two minutes, a quarter red, getting faster', () => {
    for (const s of seeds(10)) {
      const { dots } = generateDots(1, s);
      const total = dots.reduce((a, d) => a + d.showMs + d.gapMs, 0);
      expect(total).toBeGreaterThan(117_000);
      expect(total).toBeLessThan(121_000);
      const red = dots.filter((d) => d.kind === 0).length / dots.length;
      expect(red).toBeGreaterThan(0.12);
      expect(red).toBeLessThan(0.42);
      expect(dots[dots.length - 1].showMs).toBeLessThan(dots[0].showMs * 0.6);
    }
  });
});
