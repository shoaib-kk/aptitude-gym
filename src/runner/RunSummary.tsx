import { useEffect, useState } from 'react';
import type { GameModule, ItemRecord, RunResult } from '../games/types';
import { MIN_HISTORY, SCORED_MODES, standing, type Standing } from '../lib/history';

export function StandingBadge({ s }: { s: Standing | null }) {
  if (!s) return <span className="muted">…</span>;
  if (s.percentile == null) {
    const need = MIN_HISTORY - s.n;
    return (
      <span className="muted">
        vs your history: {need} more full run{need === 1 ? '' : 's'} needed
      </span>
    );
  }
  return (
    <span>
      Better than <strong>{s.percentile}%</strong> of your {s.n} earlier runs
      {s.early && <span className="muted"> (early estimate)</span>}
    </span>
  );
}

function DefaultReview({ game, rec }: { game: GameModule; rec: ItemRecord }) {
  return (
    <div className="review-default">
      <span className="review-prompt">{game.prompt(rec.item)}</span>
      <span>You: {game.answerText(rec.item, rec.answer)}</span>
    </div>
  );
}

export function ItemReview({ game, items }: { game: GameModule; items: ItemRecord[] }) {
  const Review = game.Review;
  return (
    <ol className="review-list">
      {items.map((rec, i) => (
        <li key={i} className={rec.outcome.correct ? 'review-ok' : 'review-miss'}>
          <div className="review-head">
            <span>
              {rec.outcome.correct ? '✓' : '✗'} Item {rec.round + 1} · level {rec.level}
            </span>
            <span className="muted">
              {rec.timedOut ? 'timed out · ' : ''}
              {(rec.ms / 1000).toFixed(1)} s · {rec.outcome.points >= 0 ? '+' : ''}
              {rec.outcome.points}
            </span>
          </div>
          {Review ? (
            <Review item={rec.item} answer={rec.answer} outcome={rec.outcome} />
          ) : (
            <DefaultReview game={game} rec={rec} />
          )}
        </li>
      ))}
    </ol>
  );
}

export function RunSummary({
  game,
  result,
  onAgain,
  onBack,
}: {
  game: GameModule;
  result: RunResult;
  onAgain?: () => void;
  onBack: () => void;
}) {
  const [st, setSt] = useState<Standing | null>(null);
  const [showReview, setShowReview] = useState(!!game.unscored);
  const scored = SCORED_MODES.includes(result.mode);
  useEffect(() => {
    if (scored) void standing(game.id, result.score, [result.runId]).then(setSt);
  }, [game.id, result.score, result.runId, scored]);

  const n = result.items.length;
  const acc = n ? Math.round((result.correct / n) * 100) : 0;
  return (
    <div className="summary card">
      <h2>{game.name}: results</h2>
      {game.unscored ? (
        <p className="muted">No right answers, so this has no score. You answered {result.score}.</p>
      ) : (
      <div className="summary-stats">
        <div className="stat">
          <div className="stat-value">{result.score}</div>
          <div className="stat-label">{game.config.ladder ? 'highest level won' : 'score'}</div>
        </div>
        <div className="stat">
          <div className="stat-value">{acc}%</div>
          <div className="stat-label">
            accuracy ({result.correct}/{n})
          </div>
        </div>
        <div className="stat">
          <div className="stat-value">{(result.avgMs / 1000).toFixed(2)} s</div>
          <div className="stat-label">average per item</div>
        </div>
      </div>
      )}
      {game.unscored ? null : scored ? (
        <p>
          <StandingBadge s={st} />
        </p>
      ) : (
        <p className="muted">Drills are not compared with your history; timed runs and tests are.</p>
      )}
      <div className="row gap">
        {onAgain && (
          <button className="btn btn-primary" onClick={onAgain}>
            Again
          </button>
        )}
        <button className="btn" onClick={() => setShowReview((v) => !v)} disabled={!n}>
          {showReview ? 'Hide' : 'Show'} answer review
        </button>
        <button className="btn btn-ghost" onClick={onBack}>
          Back
        </button>
      </div>
      {showReview && <ItemReview game={game} items={result.items} />}
    </div>
  );
}
