import { useRef, useState } from 'react';
import type { GameModule, ViewProps } from '../types';
import { useKeys } from '../../lib/hooks';
import { GridSvg, PALETTE } from '../shared/Grid';
import { classify, generateTurnCopy, TURN_COPY_MAX_LEVEL, type TurnCopyItem } from './gen';

export function RotationLabel({ deg }: { deg: number }) {
  if (deg === 0) return <span className="tag">No rotation</span>;
  return (
    <span className="tag" style={{ fontSize: '0.85rem' }}>
      ↻ Rotate {deg}° clockwise
    </span>
  );
}

function cellSize(n: number) {
  return n <= 3 ? 64 : n === 4 ? 54 : 46;
}

function View({ item, report, submit, active, reveal }: ViewProps<TurnCopyItem, number[]>) {
  const { n } = item;
  const [grid, setGrid] = useState<number[]>(() => new Array(n * n).fill(0));
  const [color, setColor] = useState(1);
  const paintValue = useRef(0);

  const set = (i: number, v: number) => {
    setGrid((g) => {
      if (g[i] === v) return g;
      const next = g.slice();
      next[i] = v;
      report(next);
      return next;
    });
  };

  const keys: Record<string, () => void> = {
    Enter: () => active && submit(grid),
    '0': () => setColor(0),
    e: () => setColor(0),
  };
  for (let c = 1; c <= item.colors; c++) keys[String(c)] = () => setColor(c);
  useKeys(active, keys);

  const cs = cellSize(n);
  return (
    <div>
      <div className="grid-pair">
        <div className="grid-box">
          <div className="grid-label">
            Pattern <RotationLabel deg={item.rotation} />
          </div>
          <GridSvg cols={n} rows={n} cell={cs} fill={(i) => PALETTE[item.pattern[i]]} label="Pattern to copy" />
        </div>
        <div className="grid-box">
          <div className="grid-label">Your copy</div>
          <GridSvg
            cols={n}
            rows={n}
            cell={cs}
            fill={(i) => PALETTE[grid[i]]}
            stroke={(i) => (reveal && grid[i] !== item.expected[i] ? 'var(--bad)' : undefined)}
            label="Your grid"
            onPaintStart={(i) => {
              if (!active) return;
              paintValue.current = grid[i] === color ? 0 : color;
              set(i, paintValue.current);
            }}
            onPaintMove={(i) => active && set(i, paintValue.current)}
          />
          <div className="palette">
            {Array.from({ length: item.colors }, (_, k) => k + 1).map((c) => (
              <button
                key={c}
                className={'swatch' + (color === c ? ' selected' : '')}
                style={{ background: PALETTE[c] }}
                onClick={() => setColor(c)}
                aria-label={`Colour ${c}`}
                title={`Colour ${c} (key ${c})`}
              />
            ))}
            <button
              className={'swatch swatch-eraser' + (color === 0 ? ' selected' : '')}
              onClick={() => setColor(0)}
              aria-label="Eraser"
              title="Eraser (key 0)"
            />
          </div>
        </div>
        {reveal && !reveal.correct && (
          <div className="grid-box">
            <div className="grid-label">Answer</div>
            <GridSvg cols={n} rows={n} cell={cs} fill={(i) => PALETTE[item.expected[i]]} label="Correct answer" />
          </div>
        )}
      </div>
      <div className="game-actions">
        <button className="btn btn-primary" onClick={() => submit(grid)} disabled={!active}>
          Done <kbd>Enter</kbd>
        </button>
        <button
          className="btn"
          onClick={() => {
            const empty = new Array(n * n).fill(0);
            setGrid(empty);
            report(empty);
          }}
          disabled={!active}
        >
          Clear
        </button>
      </div>
    </div>
  );
}

export const turnCopy: GameModule<TurnCopyItem, number[]> = {
  id: 'turn-copy',
  name: 'Turn & Copy',
  section: 'problem',
  family: 'cognitive',
  blurb: 'Rebuild a pattern in an empty grid, rotated by the angle shown.',
  howTo: [
    'Copy the pattern on the left into the empty grid, turned clockwise by the angle on the label.',
    'Pick a colour, then click or drag over cells to paint. Clicking a cell that already has that colour clears it.',
    'Keys: 1 to 3 pick a colour, 0 is the eraser, Enter submits.',
    '9 rounds in 3 minutes; later rounds are shorter and use bigger grids and harder rotations.',
  ],
  config: { rounds: 9, perRoundSeconds: [28, 24, 22, 20, 20, 18, 18, 16, 14], maxLevel: TURN_COPY_MAX_LEVEL },
  generate: generateTurnCopy,
  View,
  score: (item, answer) => {
    const { cellAcc, kind } = classify(item, answer);
    const correct = kind === 'none';
    return { points: correct ? 1 : 0, correct, detail: { cellAcc: Math.round(cellAcc * 100) / 100, kind } };
  },
  testLevel: (round) => Math.min(TURN_COPY_MAX_LEVEL, round + 1),
  prompt: (item) => `${item.n}x${item.n} rot ${item.rotation}: ${item.pattern.join('')}`,
  answerText: (_item, a) => (a ? a.join('') : 'none'),
  Review: ({ item, answer, outcome }) => {
    const cs = 22;
    const a = answer ?? new Array(item.n * item.n).fill(0);
    return (
      <div className="row gap wrap">
        <div className="grid-box">
          <small>Pattern ({item.rotation}°)</small>
          <GridSvg cols={item.n} rows={item.n} cell={cs} fill={(i) => PALETTE[item.pattern[i]]} />
        </div>
        <div className="grid-box">
          <small>Answer</small>
          <GridSvg cols={item.n} rows={item.n} cell={cs} fill={(i) => PALETTE[item.expected[i]]} />
        </div>
        <div className="grid-box">
          <small>Yours</small>
          <GridSvg
            cols={item.n}
            rows={item.n}
            cell={cs}
            fill={(i) => PALETTE[a[i]]}
            stroke={(i) => (a[i] !== item.expected[i] ? 'var(--bad)' : undefined)}
          />
        </div>
        {!outcome.correct && (
          <span className="muted small">
            {outcome.detail?.kind === 'rotation' ? 'Rotation error (right shape, wrong turn)' : 'Memory error'} ·{' '}
            {Math.round(Number(outcome.detail?.cellAcc ?? 0) * 100)}% of cells right
          </span>
        )}
      </div>
    );
  },
  feedbackMs: 1300,
};
