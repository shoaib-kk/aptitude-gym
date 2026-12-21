import { describe, expect, it } from 'vitest';
import { ERROR_TYPES, generateRedPen, injectOne, PASSAGES, splitToken } from '../games/red-pen/gen';
import { makeRng } from '../lib/rng';

describe('Red Pen passage bank', () => {
  it('has 50+ clean passages of 60-120 words', () => {
    expect(PASSAGES.length).toBeGreaterThanOrEqual(50);
    for (const p of PASSAGES) {
      const words = p.text.split(/\s+/).length;
      expect(words).toBeGreaterThanOrEqual(60);
      expect(words).toBeLessThanOrEqual(120);
    }
  });
});

describe('Red Pen error injector', () => {
  for (const type of ERROR_TYPES) {
    it(`injects "${type}" errors into most passages, at the stored position`, () => {
      let ok = 0;
      PASSAGES.forEach((p, k) => {
        const tokens = p.text.split(/\s+/);
        const r = injectOne(type, tokens, makeRng(k + 1));
        if (!r) return;
        ok++;
        const { error: e, tokens: out } = r;
        expect(e.type).toBe(type);
        expect(e.index).toBeGreaterThanOrEqual(0);
        expect(e.index).toBeLessThan(out.length);
        if (type === 'doubled') {
          expect(out.length).toBe(tokens.length + 1);
          expect(out[e.index]).toBe(out[e.index - 1]);
          expect(e.alt).toEqual([e.index - 1]);
        } else if (type === 'dropped') {
          expect(out.length).toBe(tokens.length - 1);
          const removed = tokens[e.index];
          expect(['to', 'of', 'a', 'an', 'the']).toContain(removed);
          expect(out.slice(0, e.index)).toEqual(tokens.slice(0, e.index));
          expect(out.slice(e.index)).toEqual(tokens.slice(e.index + 1));
        } else {
          expect(out.length).toBe(tokens.length);
          expect(out[e.index]).not.toBe(tokens[e.index]);
          expect(e.fix).toBe(tokens[e.index]);
          // Only the flagged token changed.
          out.forEach((t, i) => i !== e.index && expect(t).toBe(tokens[i]));
        }
        if (type === 'typo') {
          const a = splitToken(out[e.index]).core;
          const b = splitToken(tokens[e.index]).core;
          expect([...a].sort().join('')).toBe([...b].sort().join(''));
        }
      });
      expect(ok / PASSAGES.length).toBeGreaterThan(0.9);
    });
  }

  it('builds rounds with the right error count and no overlapping errors', () => {
    const counts = [3, 4, 4, 5, 5, 6];
    for (let level = 1; level <= 6; level++) {
      for (let s = 0; s < 120; s++) {
        const item = generateRedPen(level, s * 31 + level);
        expect(item.errors.length).toBe(counts[level - 1]);
        const spots = new Set<number>();
        for (const e of item.errors) {
          expect(e.index).toBeGreaterThanOrEqual(0);
          for (const i of [e.index, ...e.alt]) {
            expect(spots.has(i)).toBe(false);
            spots.add(i);
          }
          expect(item.tokens[e.index]).toBeDefined();
        }
      }
    }
  });
});
