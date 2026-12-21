import { describe, expect, it } from 'vitest';
import ties from '../data/feeling-forecast.json';
import action from '../data/best-response.json';
import verbal from '../data/verbal.json';
import { generateBasic } from '../games/basic';
import { fmt, MATH_BY_DIFFICULTY, mathOptions } from '../games/basic/math';
import { emotionFromFilename, generateFace } from '../games/emotion/faces';
import { makeRng } from '../lib/rng';

interface Bank {
  id: string;
  difficulty: number;
  options: string[];
  answer: number;
}

function checkBank(bank: Bank[], minItems: number, optCount: [number, number]) {
  expect(bank.length).toBeGreaterThanOrEqual(minItems);
  expect(new Set(bank.map((b) => b.id)).size).toBe(bank.length);
  for (const b of bank) {
    expect(b.options.length).toBeGreaterThanOrEqual(optCount[0]);
    expect(b.options.length).toBeLessThanOrEqual(optCount[1]);
    expect(new Set(b.options).size).toBe(b.options.length);
    expect(b.answer).toBeGreaterThanOrEqual(0);
    expect(b.answer).toBeLessThan(b.options.length);
    expect([1, 2, 3]).toContain(b.difficulty);
  }
  for (const d of [1, 2, 3]) expect(bank.filter((b) => b.difficulty === d).length).toBeGreaterThanOrEqual(20);
}

describe('content banks', () => {
  it('Feeling Forecast: 150+ items, 4-6 options, one key', () => checkBank(ties as Bank[], 150, [4, 6]));
  it('Best Response: 150+ items, 4 options, one key', () => checkBank(action as Bank[], 150, [4, 4]));
  it('Basics verbal: 200 items, 4 options', () => {
    checkBank(verbal as Bank[], 200, [4, 4]);
    const types = new Set((verbal as { type: string }[]).map((v) => v.type));
    expect([...types].sort()).toEqual(['grammar', 'meaning', 'punctuation', 'spelling']);
  });
});

describe('Basics maths generator', () => {
  it('keys the computed answer, with 4 distinct options', () => {
    const rng = makeRng(99);
    for (const d of [1, 2, 3] as const) {
      for (const gen of MATH_BY_DIFFICULTY[d]) {
        for (let k = 0; k < 200; k++) {
          const q = gen(rng);
          expect(Number.isFinite(q.answer)).toBe(true);
          expect(q.answer).toBeGreaterThan(0);
          const { options, answer } = mathOptions(rng, q);
          expect(options.length).toBe(4);
          expect(new Set(options).size).toBe(4);
          expect(options[answer]).toBe(fmt(q.answer, q.unit));
          options.forEach((o) => expect(o).not.toMatch(/NaN|Infinity|-/));
        }
      }
    }
  });

  it('builds both maths and verbal items at every level', () => {
    const kinds = new Set<string>();
    for (let s = 0; s < 200; s++) {
      const it = generateBasic(1 + (s % 3), s);
      kinds.add(it.kind);
      expect(it.options.length).toBe(4);
      expect(it.answer).toBeGreaterThanOrEqual(0);
    }
    expect(kinds).toEqual(new Set(['math', 'verbal']));
  });
});

describe('Face Match', () => {
  it('matches about half the time and labels a mismatch with another emotion', () => {
    let matches = 0;
    for (let s = 0; s < 600; s++) {
      const it = generateFace(1 + (s % 6), s);
      if (it.match) {
        matches++;
        expect(it.wordEmotion).toBe(it.emotion);
      } else expect(it.wordEmotion).not.toBe(it.emotion);
    }
    expect(matches / 600).toBeGreaterThan(0.4);
    expect(matches / 600).toBeLessThan(0.6);
  });

  it('reads the emotion from photo file names', () => {
    expect(emotionFromFilename('fear_012.jpg')).toBe('fear');
    expect(emotionFromFilename('Happy-anna.PNG')).toBe('happiness');
    expect(emotionFromFilename('surprised3.png')).toBe('surprise');
    expect(emotionFromFilename('sadness.jpeg')).toBe('sadness');
    expect(emotionFromFilename('holiday.jpg')).toBeNull();
    expect(emotionFromFilename('madison.jpg')).toBeNull();
  });
});
