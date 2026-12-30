import { useEffect, useRef, useState } from 'react';
import type { GameModule, ItemRecord, Mode, Outcome, RunResult } from '../games/types';
import { mixSeed, newSeed } from '../lib/rng';
import { newId, store, type ItemLog } from '../lib/db';
import { useKeys } from '../lib/hooks';

export interface RunnerProps {
  game: GameModule;
  mode: Mode;
  /** Drill: starting level (then adaptive). */
  startLevel?: number;
  /** Fix the run seed to replay a run exactly. */
  seed?: number;
  tutorialRounds?: number;
  batteryId?: string;
  batterySession?: string;
  onFinish: (result: RunResult) => void;
  /** Leave without a result (drill: "Quit"; test: "Abandon"). */
  onQuit?: () => void;
  /** No countdown on items (for assessments that record time but do not limit it). */
  untimed?: boolean;
}

interface Current {
  round: number;
  level: number;
  seed: number;
  item: unknown;
}

function fmtClock(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Runs one game in one mode: serves items, enforces timers, scores, logs every item.
 * Timers use the wall clock, so leaving the tab does not pause anything (as in the real test).
 */
export function GameRunner(props: RunnerProps) {
  const { game, mode, startLevel = 1, tutorialRounds = 3, onFinish, onQuit } = props;
  const cfg = game.config;
  const tutorial = mode === 'tutorial';
  const feedbackOn = mode !== 'test' || !!game.liveFeedbackInTest;
  /** Timed and test runs of interview-platform games: level and clock only, a bare Correct / Incorrect, and a pause. */
  const exam = game.family === 'platform' && (mode === 'timed' || mode === 'test');
  const roundsLimit = tutorial ? tutorialRounds : mode === 'drill' || cfg.openEnded ? Infinity : cfg.rounds;
  const totalMs = !tutorial && !props.untimed && mode !== 'drill' && cfg.totalSeconds ? cfg.totalSeconds * 1000 : null;

  const run = useRef({
    id: newId(),
    seed: props.seed ?? newSeed(),
    startedAt: Date.now(),
    round: -1,
    level: startLevel,
    peak: 0,
    recent: [] as boolean[],
    streak: 0,
    score: 0,
    records: [] as ItemRecord[],
    itemStart: 0,
    itemDeadline: null as number | null,
    totalDeadline: null as number | null,
    partial: undefined as unknown,
    answered: false,
    ended: false,
    pending: 0 as number,
    heldAt: null as number | null,
    skipped: [] as { level: number; seed: number; item: unknown }[],
    second: false,
  }).current;

  const [cur, setCur] = useState<Current | null>(null);
  const curRef = useRef<Current | null>(null);
  curRef.current = cur;
  const [reveal, setReveal] = useState<Outcome | null>(null);
  const [waitNext, setWaitNext] = useState(false);
  const [askQuit, setAskQuit] = useState(false);
  const [paused, setPaused] = useState(false);
  const [, setTick] = useState(0);

  function perItemMs(round: number): number | null {
    if (tutorial || props.untimed) return null;
    if (cfg.levelSeconds) return cfg.levelSeconds(run.level) * 1000;
    const p = cfg.perRoundSeconds;
    if (p == null) {
      if (mode === 'drill' && cfg.totalSeconds && !cfg.openEnded) return (cfg.totalSeconds / cfg.rounds) * 1000;
      return null;
    }
    if (Array.isArray(p)) {
      if (mode === 'drill') return (p.reduce((a, b) => a + b, 0) / p.length) * 1000;
      return p[Math.min(round, p.length - 1)] * 1000;
    }
    return p * 1000;
  }

  function levelFor(round: number): number {
    if (tutorial) return 1;
    if (mode === 'drill' || cfg.ladder) return run.level;
    if (game.testLevel) return game.testLevel(round, cfg.rounds);
    return Math.min(cfg.maxLevel, 1 + Math.floor((round * cfg.maxLevel) / cfg.rounds));
  }

  function hold(on: boolean) {
    if (on === (run.heldAt != null) || run.ended) return;
    if (on) run.heldAt = Date.now();
    else {
      const d = Date.now() - run.heldAt!;
      run.heldAt = null;
      run.itemStart += d;
      if (run.itemDeadline != null) run.itemDeadline += d;
      if (run.totalDeadline != null) run.totalDeadline += d;
    }
    setTick((t) => t + 1);
  }

  function startItem(round: number, again?: { level: number; seed: number; item: unknown }) {
    const level = again?.level ?? levelFor(round);
    const seed = again?.seed ?? mixSeed(run.seed, round);
    const prev = curRef.current?.item;
    const item = again?.item ?? (game.follow && prev !== undefined ? game.follow(level, seed, prev) : game.generate(level, seed));
    run.second = !!again;
    run.heldAt = null;
    run.round = round;
    run.itemStart = Date.now();
    const per = perItemMs(round);
    run.itemDeadline = per ? run.itemStart + per : null;
    run.partial = undefined;
    run.answered = false;
    setReveal(null);
    setWaitNext(false);
    setCur({ round, level, seed, item });
  }

  function end() {
    if (run.ended) return;
    run.ended = true;
    window.clearTimeout(run.pending);
    const recs = run.records;
    const result: RunResult = {
      runId: run.id,
      gameId: game.id,
      mode,
      startedAt: run.startedAt,
      endedAt: Date.now(),
      score: run.score,
      items: recs,
      correct: recs.filter((r) => r.outcome.correct).length,
      avgMs: recs.length ? Math.round(recs.reduce((a, r) => a + r.ms, 0) / recs.length) : 0,
      batteryId: props.batteryId,
    };
    if (!tutorial) {
      void store.putRun({
        id: result.runId,
        gameId: game.id,
        mode,
        batteryId: props.batteryId,
        batterySession: props.batterySession,
        startedAt: result.startedAt,
        endedAt: result.endedAt,
        score: result.score,
        rounds: recs.length,
        correct: result.correct,
        avgMs: result.avgMs,
      });
    }
    onFinish(result);
  }

  function next() {
    if (run.ended) return;
    const r = run.round + 1;
    if (run.totalDeadline != null && Date.now() >= run.totalDeadline) {
      end();
      return;
    }
    if (r >= roundsLimit) {
      const again = run.skipped.shift();
      if (again) startItem(r, again);
      else end();
      return;
    }
    startItem(r);
  }

  function finishItem(answer: unknown, timedOut: boolean) {
    if (run.answered || run.ended || !curRef.current) return;
    run.answered = true;
    const c = curRef.current;
    if (cfg.revisit && (mode === 'timed' || mode === 'test') && !run.second && !timedOut && game.isSkip?.(answer)) {
      run.skipped.push({ level: c.level, seed: c.seed, item: c.item });
      run.pending = window.setTimeout(next, 120);
      return;
    }
    const ms = Date.now() - run.itemStart;
    const outcome: Outcome = { ...game.score(c.item, answer, ms, timedOut) };
    run.streak = outcome.correct ? run.streak + 1 : 0;
    if (outcome.correct && game.bonus) {
      const b = game.bonus(run.streak);
      if (b) {
        outcome.points += b;
        outcome.detail = { ...outcome.detail, bonus: b };
      }
    }
    run.score += outcome.points;
    const rec: ItemRecord = { round: c.round, level: c.level, seed: c.seed, item: c.item, answer, outcome, ms, timedOut };
    run.records.push(rec);

    if (!tutorial) {
      const log: ItemLog = {
        runId: run.id,
        gameId: game.id,
        mode,
        round: c.round,
        level: c.level,
        seed: c.seed,
        prompt: game.prompt(c.item),
        answer: game.answerText(c.item, answer),
        correct: outcome.correct,
        points: outcome.points,
        ms,
        timedOut,
        detail: outcome.detail,
        ts: Date.now(),
      };
      void store.addItems([log]);
    }

    if (cfg.ladder) {
      if (outcome.correct) run.peak = Math.max(run.peak, c.level);
      run.score = run.peak;
      if (!tutorial) run.level = Math.max(1, Math.min(cfg.maxLevel, run.level + (outcome.correct ? 2 : -1)));
    } else if (mode === 'drill') {
      // Adaptive: 3 right in a row -> harder; 2 wrong in a row -> easier.
      run.recent.push(outcome.correct);
      const last = run.recent.slice(-3);
      if (last.length === 3 && last.every(Boolean)) {
        run.level = Math.min(cfg.maxLevel, run.level + 1);
        run.recent = [];
      } else if (last.length >= 2 && !last[last.length - 1] && !last[last.length - 2]) {
        run.level = Math.max(1, run.level - 1);
        run.recent = [];
      }
    }

    if (run.totalDeadline != null && Date.now() >= run.totalDeadline) {
      end();
      return;
    }
    if (feedbackOn) {
      setReveal(outcome);
      if (tutorial || (game.explainAfter && mode === 'drill')) {
        setWaitNext(true);
      } else {
        run.pending = window.setTimeout(next, game.feedbackMs ?? 450);
      }
    } else {
      setReveal(null);
      run.pending = window.setTimeout(next, 150);
    }
  }

  const fns = useRef({ finishItem, next, end });
  fns.current = { finishItem, next, end };

  useEffect(() => {
    if (run.round === -1) {
      run.totalDeadline = totalMs ? Date.now() + totalMs : null;
      startItem(0);
    }
    const id = window.setInterval(() => {
      if (run.ended || run.heldAt != null) return;
      const now = Date.now();
      if (!run.answered && run.itemDeadline != null && now >= run.itemDeadline) {
        fns.current.finishItem(run.partial, true);
      } else if (run.totalDeadline != null && now >= run.totalDeadline) {
        if (!run.answered) fns.current.finishItem(run.partial, true);
        else fns.current.end();
      }
      setTick((t) => (t + 1) % 1_000_000);
    }, 100);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(run.pending);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useKeys(waitNext, { Enter: () => fns.current.next(), ' ': () => fns.current.next() });

  if (!cur) return null;
  const View = game.View;
  const now = run.heldAt ?? Date.now();
  const itemLeft = run.itemDeadline != null && !run.answered ? Math.max(0, run.itemDeadline - now) : null;
  const itemTotal = perItemMs(cur.round);
  const totalLeft = run.totalDeadline != null ? Math.max(0, run.totalDeadline - now) : null;
  const showScore = feedbackOn && !tutorial;

  let roundLabel: string;
  if (run.second) roundLabel = `Skipped question, ${run.skipped.length} more after this`;
  else if (tutorial) roundLabel = `Practice ${cur.round + 1} of ${tutorialRounds}`;
  else if (cfg.ladder) roundLabel = `Level ${cur.level}`;
  else if (mode === 'drill') roundLabel = `Item ${cur.round + 1} · level ${cur.level}`;
  else if (cfg.openEnded) roundLabel = `Puzzle ${cur.round + 1}`;
  else roundLabel = `Round ${cur.round + 1} of ${cfg.rounds}`;

  const quitConfirm = onQuit && askQuit && (
    <span className="row gap-s" role="alertdialog" aria-label="Confirm quitting">
      <span className="small">{mode === 'test' ? 'Abandon the test? This game won’t count.' : 'Quit this run?'}</span>
      <button
        className="btn btn-small btn-bad"
        onClick={() => {
          run.ended = true;
          window.clearTimeout(run.pending);
          onQuit();
        }}
      >
        Yes, stop
      </button>
      <button className="btn btn-small" onClick={() => setAskQuit(false)}>
        Keep going
      </button>
    </span>
  );
  const verdict = game.unscored ? null : reveal;
  // Pausing waits until nothing is being shown to memorise, so it cannot buy extra looking time.
  const canPause = exam && (totalLeft != null || itemLeft != null) && !run.answered && run.heldAt == null;

  return (
    <div className={'runner' + (exam ? ' exam' : '')}>
      {exam && (
        <div className="exam-bar">
          <span className="exam-level">{cfg.ladder ? `Level ${cur.level}` : cfg.rounds > 1 ? `${cur.round + 1} of ${cfg.rounds}` : game.name}</span>
          <span className="row gap">
            {totalLeft != null && (
              <span className={'exam-clock' + (totalLeft < 15000 ? ' low' : '')} aria-label="Time left in this game">
                {fmtClock(totalLeft)}
              </span>
            )}
            <button
              className="exam-pause"
              aria-label="Pause"
              disabled={!canPause}
              onClick={() => {
                hold(true);
                setPaused(true);
              }}
            >
              <svg viewBox="0 0 20 20" aria-hidden>
                <path d="M5 3h4v14H5zM11 3h4v14h-4z" fill="currentColor" />
              </svg>
            </button>
          </span>
        </div>
      )}
      {!exam && (
      <div className="runner-bar">
        <div className="runner-title">
          <strong>{game.name}</strong>
          <span className="muted">{roundLabel}</span>
        </div>
        <div className="runner-stats">
          {showScore && game.bonus && run.streak >= 3 && <span className="pill pill-accent">Streak {run.streak}</span>}
          {showScore && <span className="pill">{cfg.ladder ? 'Top level' : 'Score'} {run.score}</span>}
          {totalLeft != null && (
            <span className={'pill' + (totalLeft < 15000 ? ' pill-warn' : '')} aria-label="Time left in this game">
              ⏱ {fmtClock(totalLeft)}
            </span>
          )}
          {mode === 'drill' && (
            <button className="btn btn-small" onClick={() => fns.current.end()}>
              End drill
            </button>
          )}
          {onQuit && mode !== 'drill' && !askQuit && (
            <button className="btn btn-small btn-ghost" onClick={() => setAskQuit(true)}>
              {mode === 'test' ? 'Abandon' : 'Quit'}
            </button>
          )}
          {quitConfirm}
        </div>
      </div>
      )}
      <div className="timer-track" aria-hidden>
        {itemLeft != null && itemTotal ? (
          <div
            className={'timer-fill' + (cfg.ladder ? ' timer-level' : '') + (itemLeft / itemTotal < 0.25 ? ' timer-low' : '')}
            style={{ width: `${(itemLeft / itemTotal) * 100}%` }}
          />
        ) : null}
      </div>
      {exam && (
        <p className={'exam-verdict' + (verdict ? (verdict.correct ? ' good' : ' bad') : '')} role="status">
          {verdict ? (verdict.correct ? 'Correct' : 'Incorrect') : '\u00a0'}
        </p>
      )}
      {paused && (
        <div className="exam-paused">
          <h2>Paused</h2>
          <ul className="howto">
            {game.howTo.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
          <div className="row gap wrap">
            {!askQuit && (
              <button
                className="btn btn-primary btn-big"
                autoFocus
                onClick={() => {
                  setPaused(false);
                  hold(false);
                }}
              >
                Resume
              </button>
            )}
            {onQuit && !askQuit && (
              <button className="btn btn-ghost" onClick={() => setAskQuit(true)}>
                {mode === 'test' ? 'Abandon the test' : 'Quit'}
              </button>
            )}
            {quitConfirm}
          </div>
        </div>
      )}
      <div className="runner-stage" style={paused ? { display: 'none' } : undefined}>
        <View
          key={cur.round}
          item={cur.item}
          report={(a: unknown) => {
            if (!run.answered) run.partial = a;
          }}
          submit={(a: unknown) => {
            run.partial = a;
            fns.current.finishItem(a, false);
          }}
          active={!run.answered && !run.ended && !paused}
          reveal={exam ? null : reveal}
          practice={tutorial}
          feedback={feedbackOn}
          review={waitNext}
          hold={hold}
        />
      </div>
      {waitNext && (
        <div className="runner-next">
          {reveal && (
            <span className={'verdict ' + (reveal.correct ? 'good' : 'bad')} role="status">
              {reveal.correct ? '✓ Right' : run.partial == null ? '✗ Time up' : '✗ Not right'}
            </span>
          )}
          <button className="btn btn-primary" onClick={() => fns.current.next()} autoFocus>
            {cur.round + 1 >= roundsLimit ? 'Finish' : 'Next'} <kbd>Enter</kbd>
          </button>
        </div>
      )}
    </div>
  );
}
