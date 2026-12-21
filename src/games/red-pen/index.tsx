import { useState } from 'react';
import type { GameModule, ViewProps } from '../types';
import { ERROR_LABEL, generateRedPen, type RedPenAnswer, type RedPenItem } from './gen';

const MAX_WRONG = 3;

function matchError(item: RedPenItem, i: number, found: number[]): number {
  return item.errors.findIndex((e, k) => !found.includes(k) && (e.index === i || e.alt.includes(i)));
}

function View({ item, report, submit, active, feedback, reveal }: ViewProps<RedPenItem, RedPenAnswer>) {
  const [ans, setAns] = useState<RedPenAnswer>({ found: [], wrong: 0, flags: [] });

  const flag = (i: number) => {
    if (!active || ans.flags.some((f) => f.i === i)) return;
    const k = matchError(item, i, ans.found);
    const next: RedPenAnswer =
      k >= 0
        ? { found: [...ans.found, k], wrong: ans.wrong, flags: [...ans.flags, { i, ok: true }] }
        : { found: ans.found, wrong: ans.wrong + 1, flags: [...ans.flags, { i, ok: false }] };
    setAns(next);
    if (next.found.length === item.errors.length || next.wrong >= MAX_WRONG) submit(next);
    else report(next);
  };

  const remaining = item.errors.length - ans.found.length;
  const missedTokens = new Set<number>();
  if (reveal) item.errors.forEach((e, k) => !ans.found.includes(k) && missedTokens.add(e.index));

  return (
    <div>
      <div className="proof-counter">
        Errors remaining: {remaining}
        {'  '}
        <span className="strikes" aria-label={`${ans.wrong} wrong of ${MAX_WRONG}`}>
          {'✗'.repeat(ans.wrong)}
          <span style={{ opacity: 0.2 }}>{'✗'.repeat(MAX_WRONG - ans.wrong)}</span>
        </span>
      </div>
      <p className="proof-passage">
        {item.tokens.map((t, i) => {
          const f = ans.flags.find((x) => x.i === i);
          let cls = 'proof-word';
          if (f) cls += feedback ? (f.ok ? ' flag-ok' : ' flag-bad') : ' flag-neutral';
          if (missedTokens.has(i)) cls += ' missed';
          return (
            <span key={i}>
              <span className={cls} onClick={() => flag(i)} role="button" tabIndex={-1}>
                {t}
              </span>{' '}
            </span>
          );
        })}
      </p>
      <p className="muted small" style={{ textAlign: 'center' }}>
        Click each word with an error. For a missing word, click a word next to the gap. Three wrong clicks end the
        round.
      </p>
    </div>
  );
}

export const redPen: GameModule<RedPenItem, RedPenAnswer> = {
  id: 'red-pen',
  name: 'Red Pen',
  section: 'verbal',
  family: 'cognitive',
  blurb: 'Click the errors in a short passage: typos, wrong words, grammar and punctuation.',
  howTo: [
    'Each passage has a few errors. The counter shows how many are left to find.',
    'Click the word that is wrong: a typo, a doubled word, a wrong word (their/there), a verb that does not agree, or bad punctuation (a missing or stray apostrophe, a stray comma).',
    'For a missing word, click either word next to the gap.',
    'Three wrong clicks end the round early. 5 rounds × 60 seconds; +1 per error found.',
  ],
  config: { rounds: 5, perRoundSeconds: 60, maxLevel: 6 },
  generate: (level, seed) => generateRedPen(level, seed),
  View,
  score: (item, a) => {
    const found = a?.found ?? [];
    return {
      points: found.length,
      correct: found.length === item.errors.length,
      detail: {
        wrong: a?.wrong ?? 0,
        foundTypes: found.map((k) => item.errors[k].type),
        missedTypes: item.errors.filter((_, k) => !found.includes(k)).map((e) => e.type),
      },
    };
  },
  testLevel: (round) => [1, 2, 3, 5, 6][Math.min(round, 4)],
  prompt: (item) => `${item.passageId}: ` + item.errors.map((e) => `${e.type}:${e.shown}`).join('; '),
  answerText: (item, a) => `${a?.found.length ?? 0}/${item.errors.length} found, ${a?.wrong ?? 0} wrong`,
  Review: ({ item, answer }) => {
    const found = answer?.found ?? [];
    return (
      <div>
        <ul className="err-list">
          {item.errors.map((e, k) => (
            <li key={k}>
              <span className="err-type">{ERROR_LABEL[e.type]}</span>
              {found.includes(k) ? '✓ ' : '✗ missed: '}
              <s>{e.shown}</s> → <strong>{e.fix}</strong>
            </li>
          ))}
        </ul>
        {answer && answer.wrong > 0 && <p className="muted small">{answer.wrong} wrong click(s).</p>}
      </div>
    );
  },
  feedbackMs: 1200,
};
