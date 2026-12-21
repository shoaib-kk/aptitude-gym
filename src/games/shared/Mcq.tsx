import { useState } from 'react';
import type { ReviewProps, ViewProps } from '../types';
import { useKeys } from '../../lib/hooks';
import type { Rng } from '../../lib/rng';

export interface McqItem {
  id: string;
  scenario?: string;
  prompt: string;
  options: string[];
  answer: number;
  explain?: string;
  difficulty: number;
}

const LETTERS = 'ABCDEF';

/** Shuffle options with the item's rng, keeping track of the keyed answer. */
export function shuffleOptions(rng: Rng, options: string[], answer: number): { options: string[]; answer: number } {
  const order = rng.shuffle(options.map((_, i) => i));
  return { options: order.map((i) => options[i]), answer: order.indexOf(answer) };
}

/**
 * Pick from a content bank without showing the same item twice in a short stretch.
 * The recent list lives in memory, so it spans a whole run and the runs after it.
 */
export function pickFresh<T extends { id: string }>(rng: Rng, pool: T[], recent: string[], memory = 40): T {
  let choice = rng.pick(pool);
  for (let i = 0; i < 12 && recent.includes(choice.id); i++) choice = rng.pick(pool);
  recent.push(choice.id);
  if (recent.length > Math.min(memory, Math.floor(pool.length * 0.7))) recent.shift();
  return choice;
}

export function McqView({ item, submit, active, reveal, review }: ViewProps<McqItem, number>) {
  const [chosen, setChosen] = useState<number | null>(null);
  const choose = (i: number) => {
    if (!active) return;
    setChosen(i);
    submit(i);
  };
  const keys: Record<string, () => void> = {};
  item.options.forEach((_, i) => {
    keys[String(i + 1)] = () => choose(i);
    keys[LETTERS[i].toLowerCase()] = () => choose(i);
  });
  useKeys(active, keys);
  const short = item.options.every((o) => o.length < 28);

  return (
    <div className="mcq">
      {item.scenario && <p className="mcq-scenario">{item.scenario}</p>}
      <p className="mcq-question">{item.prompt}</p>
      <div className={'mcq-options' + (short ? ' cols' : '')}>
        {item.options.map((o, i) => {
          let cls = 'btn mcq-option';
          if (reveal) {
            if (i === item.answer) cls += ' btn-good';
            else if (i === chosen) cls += ' btn-bad';
          } else if (i === chosen) cls += ' btn-chosen';
          return (
            <button key={i} className={cls} onClick={() => choose(i)} disabled={!active}>
              <span className="mcq-letter">{LETTERS[i]}</span>
              <span>{o}</span>
            </button>
          );
        })}
      </div>
      {review && item.explain && <div className="mcq-explain">{item.explain}</div>}
    </div>
  );
}

export function McqReview({ item, answer }: ReviewProps<McqItem, number>) {
  return (
    <div>
      {item.scenario && <p className="small" style={{ margin: '0 0 4px' }}>{item.scenario}</p>}
      <p className="small" style={{ margin: '0 0 4px' }}>
        <strong>{item.prompt}</strong>
      </p>
      <p className="small" style={{ margin: 0 }}>
        Answer: <strong>{item.options[item.answer]}</strong>
        {answer !== item.answer && (
          <>
            {' '}
            · you: <span style={{ color: 'var(--bad)' }}>{answer != null ? item.options[answer] : 'no answer'}</span>
          </>
        )}
      </p>
      {item.explain && <p className="muted small" style={{ margin: '4px 0 0' }}>{item.explain}</p>}
    </div>
  );
}

export function scoreMcq(item: McqItem, answer: number | undefined) {
  const correct = answer === item.answer;
  return { points: correct ? 1 : 0, correct, detail: { id: item.id, difficulty: item.difficulty } };
}
