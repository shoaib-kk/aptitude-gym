import { useEffect, useMemo, useState } from 'react';
import type { GameModule } from '../games/types';
import { mixSeed } from '../lib/rng';

const nothing = () => {};

/** A looping worked example: a question, then its answer, then the next one. */
export function GameDemo({ game }: { game: GameModule }) {
  const [n, setN] = useState(0);
  const [answer, setAnswer] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(
      () => {
        if (answer) setN((x) => x + 1);
        setAnswer(!answer);
      },
      answer ? 2800 : (game.demoMs ?? 2600),
    );
    return () => window.clearTimeout(t);
  }, [answer, game]);
  const item = useMemo(() => game.generate(1, mixSeed(4051, n)), [game, n]);
  const View = game.View;
  return (
    <figure className="demo">
      <div className="demo-screen" aria-hidden inert>
        <View key={n} item={item} report={nothing} submit={nothing} hold={nothing} active={!!game.demoActive} reveal={answer && !game.demoAnswer ? { points: 0, correct: false } : null} practice feedback={false} review={false} />
      </div>
      <figcaption role="status">{answer ? (game.demoAnswer?.(item) ?? 'The answer is shown in green') : 'Example'}</figcaption>
    </figure>
  );
}
