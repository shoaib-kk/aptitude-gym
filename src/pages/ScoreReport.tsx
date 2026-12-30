import { useEffect, useState } from 'react';
import { GAMES, SECTION_LABEL } from '../games';
import type { RunResult, Section } from '../games/types';
import { MIN_HISTORY, standing, type Standing } from '../lib/history';
import { ItemReview } from '../runner/RunSummary';

const GROUPS: { title: string; sections: Section[] }[] = [
  { title: 'Cognitive aptitude', sections: ['problem', 'numerical', 'verbal'] },
  { title: 'Emotional intelligence', sections: ['perceiving', 'understanding', 'managing'] },
  { title: 'Basic skills', sections: ['basic'] },
  { title: 'Interview-platform games', sections: ['arithmetic', 'spatial', 'memory', 'attention'] },
  { title: 'Workplace judgement', sections: ['judgement'] },
  { title: 'Reasoning', sections: ['reasoning'] },
  { title: 'Trading-firm tests', sections: ['trading', 'reaction'] },
];

const mean = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

function Bar({ value }: { value: number | null }) {
  return (
    <div className="bar" aria-hidden>
      {value != null && <div style={{ width: `${Math.max(2, value)}%` }} />}
    </div>
  );
}

export function ScoreReport({
  results,
  eventId,
  batteryName,
  abandonedAfter = null,
}: {
  results: RunResult[];
  eventId: string;
  batteryName: string;
  abandonedAfter?: string | null;
}) {
  const [st, setSt] = useState<Record<string, Standing>>({});
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all(results.map(async (r) => [r.runId, await standing(r.gameId, r.score, [r.runId])] as const)).then((pairs) =>
      setSt(Object.fromEntries(pairs)),
    );
  }, [results]);

  const pct = (r: RunResult) => st[r.runId]?.percentile ?? null;
  const acc = (r: RunResult) => (r.items.length ? Math.round((r.correct / r.items.length) * 100) : 0);
  const bySection = (s: Section) => results.filter((r) => GAMES[r.gameId].section === s && !GAMES[r.gameId].unscored);
  const unscored = results.filter((r) => GAMES[r.gameId].unscored);
  const anyPct = results.some((r) => pct(r) != null);

  return (
    <div className="page">
      <div className="card">
        <p className="muted small" style={{ margin: 0 }}>
          {batteryName} · event {eventId} · {new Date().toLocaleString()}
        </p>
        <h1 style={{ marginTop: 6 }}>Score report</h1>
        {abandonedAfter && (
          <p className="note">Abandoned: {abandonedAfter} games finished. Only finished games are scored.</p>
        )}
        <p className="muted">
          Percentiles here are <strong>vs your history</strong>: the share of your own earlier full runs of each game that
          this run beat. They are not norm-group percentiles.
          {!anyPct && ` Each game needs ${MIN_HISTORY} earlier timed or test runs before it gets one; until then you see accuracy.`}
        </p>
      </div>

      {GROUPS.map((g) => {
        const runs = g.sections.flatMap(bySection);
        if (!runs.length) return null;
        const overall = mean(runs.map(pct).filter((x): x is number => x != null));
        const overallAcc = mean(runs.map(acc));
        return (
          <div className="card" key={g.title}>
            <div className="report-overall">
              <div>
                <div className="muted small">{g.title}</div>
                <div className="report-big">{overall != null ? overall : `${overallAcc}%`}</div>
                <div className="muted small">{overall != null ? 'percentile vs your history' : 'accuracy (no history yet)'}</div>
              </div>
              <Bar value={overall ?? overallAcc} />
            </div>
            <div style={{ marginTop: 14 }}>
              {g.sections.map((s) => {
                const sr = bySection(s);
                if (!sr.length) return null;
                const sp = mean(sr.map(pct).filter((x): x is number => x != null));
                const sa = mean(sr.map(acc));
                return (
                  <div key={s}>
                    <div className="report-row">
                      <strong>{SECTION_LABEL[s]}</strong>
                      <Bar value={sp ?? sa} />
                      <span className="report-num">{sp != null ? `${sp}th` : `${sa}%`}</span>
                    </div>
                    {sr.map((r) => {
                      const s2 = st[r.runId];
                      return (
                        <div className="report-row sub" key={r.runId}>
                          <span>
                            {GAMES[r.gameId].name}{' '}
                            <button className="link small" onClick={() => setOpen(open === r.runId ? null : r.runId)}>
                              {open === r.runId ? 'hide review' : 'review'}
                            </button>
                          </span>
                          <span className="muted small">
                            {GAMES[r.gameId].config.ladder ? 'top level' : 'score'} {r.score} · {acc(r)}% right · {(r.avgMs / 1000).toFixed(1)} s/item
                            {s2 && s2.percentile == null && ` · history ${s2.n}/${MIN_HISTORY}`}
                            {s2?.percentile != null && s2.early && ' · early estimate'}
                          </span>
                          <span className="report-num">{pct(r) != null ? `${pct(r)}th` : '—'}</span>
                        </div>
                      );
                    })}
                    {sr.map((r) =>
                      open === r.runId ? <ItemReview key={`rv-${r.runId}`} game={GAMES[r.gameId]} items={r.items} /> : null,
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      {unscored.map((r) => (
        <div className="card" key={r.runId}>
          <h2 style={{ marginTop: 0 }}>{GAMES[r.gameId].name}</h2>
          <p className="muted small">No right answers, so this has no score.</p>
          <ItemReview game={GAMES[r.gameId]} items={r.items} />
        </div>
      ))}
    </div>
  );
}
