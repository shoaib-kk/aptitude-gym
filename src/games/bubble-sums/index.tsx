import { useState } from 'react';
import type { GameModule, ViewProps } from '../types';
import { useAnimationClock } from '../../lib/hooks';
import { BOARD_H, BOARD_W, BUBBLE_R, fmtNum, generateBubbles, type BubblesAnswer, type BubblesItem } from './gen';

function View({ item, report, submit, active, reveal, feedback }: ViewProps<BubblesItem, BubblesAnswer>) {
  const [pops, setPops] = useState<number[]>([]);
  const t = useAnimationClock(active);
  const nTrue = item.bubbles.filter((b) => b.ok).length;

  const pop = (i: number) => {
    if (!active || pops.includes(i)) return;
    const next = [...pops, i];
    setPops(next);
    const found = next.filter((j) => item.bubbles[j].ok).length;
    if (found === nTrue) submit({ pops: next });
    else report({ pops: next });
  };

  return (
    <div>
      <div className="bubbles-target">
        Pop every bubble equal to
        <strong>{item.target}</strong>
      </div>
      <svg viewBox={`0 0 ${BOARD_W} ${BOARD_H}`} className="bubbles-svg" role="group" aria-label="Bubbles">
        {item.bubbles.map((b, i) => {
          const popped = pops.includes(i);
          const showGood = popped && feedback && b.ok;
          const showBad = popped && feedback && !b.ok;
          if (popped && !showBad && !reveal) return null;
          if (popped && b.ok && reveal) return null;
          const x = b.x + b.ax * Math.sin(t * b.wx + b.px);
          const y = b.y + b.ay * Math.sin(t * b.wy + b.py);
          const missed = reveal && b.ok && !popped;
          let fill = '#eaf3ff';
          let stroke = '#9cc3f5';
          if (showBad) {
            fill = 'var(--bad-soft)';
            stroke = 'var(--bad)';
          } else if (showGood || missed) {
            fill = 'var(--good-soft)';
            stroke = 'var(--good)';
          } else if (popped) {
            fill = '#f1f1f3';
            stroke = '#ccc';
          }
          const len = b.text.length;
          return (
            <g
              key={i}
              className="bubble"
              transform={`translate(${x} ${y})`}
              onPointerDown={(e) => {
                e.preventDefault();
                pop(i);
              }}
              role="button"
              aria-label={b.text}
              opacity={showBad ? 0.55 : 1}
            >
              <circle r={BUBBLE_R} fill={fill} stroke={stroke} strokeWidth={missed ? 4 : 2.5} />
              <ellipse cx={-22} cy={-30} rx={14} ry={8} fill="#fff" opacity={0.7} />
              <text
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={len > 11 ? 17 : len > 8 ? 20 : 24}
                fontWeight={700}
                fill="#1f2d3d"
              >
                {b.text}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="bubbles-meta">
        {feedback
          ? `${pops.filter((j) => item.bubbles[j].ok).length} of ${nTrue} found · wrong pops cost a point`
          : 'Wrong pops cost a point'}
      </div>
    </div>
  );
}

function tally(item: BubblesItem, a: BubblesAnswer | undefined) {
  const pops = a?.pops ?? [];
  const good = pops.filter((i) => item.bubbles[i].ok).length;
  const bad = pops.length - good;
  const nTrue = item.bubbles.filter((b) => b.ok).length;
  return { good, bad, nTrue };
}

export const bubbleSums: GameModule<BubblesItem, BubblesAnswer> = {
  id: 'bubble-sums',
  name: 'Bubble Sums',
  section: 'numerical',
  family: 'cognitive',
  blurb: 'A target number and drifting bubbles of sums: pop every bubble that equals the target.',
  howTo: [
    'Work out each bubble and click (or tap) every one that equals the target number.',
    'The round ends when you have found them all, or when the 20 seconds run out.',
    '+1 for each right pop, −1 for each wrong pop, so guessing does not pay.',
    'Normal order of operations: × and ÷ before + and −. Later levels add two-step sums and decimals.',
  ],
  config: { rounds: 10, perRoundSeconds: 20, maxLevel: 9 },
  generate: generateBubbles,
  View,
  score: (item, a) => {
    const { good, bad, nTrue } = tally(item, a);
    return { points: good - bad, correct: good === nTrue && bad === 0, detail: { found: good, wrong: bad, of: nTrue } };
  },
  testLevel: (round) => Math.min(9, round + 1),
  prompt: (item) =>
    `${item.target}: ` + item.bubbles.map((b) => (b.ok ? `[${b.text}]` : b.text)).join(', '),
  answerText: (item, a) => {
    const { good, bad, nTrue } = tally(item, a);
    return `${good}/${nTrue} found, ${bad} wrong`;
  },
  Review: ({ item, answer }) => {
    const pops = answer?.pops ?? [];
    return (
      <div>
        <strong>Target {item.target}</strong>
        <ul className="err-list">
          {item.bubbles.map((b, i) => (
            <li key={i} style={{ color: b.ok ? 'var(--good)' : pops.includes(i) ? 'var(--bad)' : undefined }}>
              {b.text} = {fmtNum(b.value)} {b.ok ? (pops.includes(i) ? '✓ popped' : '— missed') : pops.includes(i) ? '✗ wrong pop' : ''}
            </li>
          ))}
        </ul>
      </div>
    );
  },
  feedbackMs: 700,
};
