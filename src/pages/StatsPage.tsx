import { useEffect, useMemo, useState } from 'react';
import { GAME_LIST, GAMES, SECTION_LABEL } from '../games';
import type { GameId } from '../games/types';
import { ERROR_LABEL, ERROR_TYPES, type ErrorType } from '../games/red-pen/gen';
import { ALL8 } from '../games/emotion/faces';
import { store, storageIsMemoryOnly, type ItemLog, type RunLog } from '../lib/db';
import { SCORED_MODES, standingFrom } from '../lib/history';
import { RateBar, seqFill, TrendChart } from './Charts';

const RECENT = 100;
/** Games whose items carry a topic worth breaking down. */
const WITH_TOPICS: GameId[] = ['number-pick', 'shape-spin', 'digit-recall', 'ring-back', 'odd-one-out', 'light-sum', 'face-name', 'shape-shift', 'data-desk', 'fine-print', 'logic-room', 'work-call', 'next-number', 'odds-on', 'quick-80', 'rule-flip'];
const fmtDate = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

interface GameStats {
  id: GameId;
  scored: RunLog[];
  items: ItemLog[];
  recentAcc: number | null;
  avgMs: number | null;
}

function GameCard({ s }: { s: GameStats }) {
  const g = GAMES[s.id];
  const [table, setTable] = useState(false);
  const scores = s.scored.map((r) => r.score);
  const last = scores[scores.length - 1];
  const st = last != null ? standingFrom(scores.slice(0, -1), last) : null;
  return (
    <div className="card">
      <div className="stats-game">
        <div>
          <h2 style={{ margin: '0 0 4px' }}>{g.name}</h2>
          <span className="tag">{SECTION_LABEL[g.section]}</span>
          <dl className="kv" style={{ marginTop: 10 }}>
            <dt>Recent accuracy</dt>
            <dd>{s.recentAcc != null ? `${Math.round(s.recentAcc * 100)}%` : '—'}</dd>
            <dt>Avg time / item</dt>
            <dd>{s.avgMs != null ? `${(s.avgMs / 1000).toFixed(2)} s` : '—'}</dd>
            <dt>Items logged</dt>
            <dd>{s.items.length}</dd>
            <dt>Timed + test runs</dt>
            <dd>{s.scored.length}</dd>
            <dt>Best / last</dt>
            <dd>{scores.length ? `${Math.max(...scores)} / ${last}` : '—'}</dd>
            {st?.percentile != null && (
              <>
                <dt>Last vs history</dt>
                <dd>
                  {st.percentile}th{st.early ? ' (early)' : ''}
                </dd>
              </>
            )}
          </dl>
        </div>
        <div>
          {s.scored.length >= 2 ? (
            <TrendChart
              yLabel="Score"
              points={s.scored.map((r, i) => ({
                label: `run ${i + 1} · ${fmtDate(r.startedAt)}`,
                value: r.score,
                sub: `${r.mode}, ${r.correct}/${r.rounds} right`,
              }))}
            />
          ) : (
            <p className="muted small">Score trend appears after two timed runs or tests.</p>
          )}
          {s.scored.length > 0 && (
            <button className="link small" onClick={() => setTable((v) => !v)}>
              {table ? 'Hide' : 'Show'} runs as a table
            </button>
          )}
        </div>
      </div>
      {table && (
        <table className="matrix" style={{ marginTop: 10 }}>
          <thead>
            <tr>
              <th>Run</th>
              <th>Date</th>
              <th>Mode</th>
              <th>Score</th>
              <th>Right</th>
              <th>Avg s</th>
            </tr>
          </thead>
          <tbody>
            {s.scored.map((r, i) => (
              <tr key={r.id}>
                <td>{i + 1}</td>
                <td>{new Date(r.startedAt).toLocaleString()}</td>
                <td>{r.mode}</td>
                <td>{r.score}</td>
                <td>
                  {r.correct}/{r.rounds}
                </td>
                <td>{(r.avgMs / 1000).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function FaceConfusion({ items }: { items: ItemLog[] }) {
  // "fear read as surprise": a fear face with the word for surprise that you called a match.
  const cell: Record<string, number> = {};
  const missed: Record<string, number> = {};
  let max = 0;
  for (const it of items) {
    const d = it.detail as { emotion?: string; wordEmotion?: string; match?: boolean; said?: boolean | null } | undefined;
    if (!d?.emotion || it.correct) continue;
    if (!d.match && d.said === true) {
      const k = `${d.emotion}|${d.wordEmotion}`;
      cell[k] = (cell[k] ?? 0) + 1;
      max = Math.max(max, cell[k]);
    } else if (d.match) missed[d.emotion] = (missed[d.emotion] ?? 0) + 1;
  }
  const wrong = items.filter((i) => !i.correct).length;
  return (
    <div className="card">
      <h2>Face Match: what you mix up</h2>
      <p className="muted small">
        Rows are the expression shown; columns are the word you wrongly accepted as a match. “Not recognised” counts true
        matches you rejected or ran out of time on. {wrong} errors in {items.length} items.
      </p>
      <div style={{ overflowX: 'auto' }}>
        <table className="matrix">
          <thead>
            <tr>
              <th>face ↓ / word →</th>
              {ALL8.map((e) => (
                <th key={e}>{e}</th>
              ))}
              <th>not recognised</th>
            </tr>
          </thead>
          <tbody>
            {ALL8.map((r) => (
              <tr key={r}>
                <th>{r}</th>
                {ALL8.map((c) => {
                  const v = r === c ? 0 : cell[`${r}|${c}`] ?? 0;
                  return (
                    <td
                      key={c}
                      style={{ background: r === c ? '#f4f4f6' : seqFill(v, max), color: v && v / max > 0.6 ? '#fff' : undefined }}
                      title={v ? `${r} read as ${c}: ${v}` : undefined}
                    >
                      {r === c ? '' : v || ''}
                    </td>
                  );
                })}
                <td>{missed[r] ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function RedPenBreakdown({ items }: { items: ItemLog[] }) {
  const found: Record<string, number> = {};
  const total: Record<string, number> = {};
  for (const it of items) {
    const d = it.detail as { foundTypes?: ErrorType[]; missedTypes?: ErrorType[] } | undefined;
    d?.foundTypes?.forEach((t) => {
      found[t] = (found[t] ?? 0) + 1;
      total[t] = (total[t] ?? 0) + 1;
    });
    d?.missedTypes?.forEach((t) => (total[t] = (total[t] ?? 0) + 1));
  }
  const types = ERROR_TYPES.filter((t) => total[t]).sort((a, b) => found[a] / total[a] - found[b] / total[b]);
  return (
    <div className="card">
      <h2>Red Pen: errors found, by type</h2>
      <p className="muted small">Hardest first.</p>
      {types.map((t) => (
        <RateBar key={t} label={`${ERROR_LABEL[t]} (${found[t] ?? 0}/${total[t]})`} value={(found[t] ?? 0) / total[t]} />
      ))}
    </div>
  );
}

function TurnCopyBreakdown({ items }: { items: ItemLog[] }) {
  const kinds = { rotation: 0, memory: 0 };
  let acc = 0;
  let n = 0;
  for (const it of items) {
    const d = it.detail as { kind?: 'none' | 'rotation' | 'memory'; cellAcc?: number } | undefined;
    if (d?.kind === 'rotation' || d?.kind === 'memory') {
      kinds[d.kind]++;
      acc += d.cellAcc ?? 0;
      n++;
    }
  }
  return (
    <div className="card">
      <h2>Turn &amp; Copy: why rounds were missed</h2>
      <p>
        <strong>{kinds.rotation}</strong> rotation errors (right pattern, wrong turn or mirrored) ·{' '}
        <strong>{kinds.memory}</strong> memory errors{n ? ` (on missed rounds you still got ${Math.round((acc / n) * 100)}% of cells right)` : ''}.
      </p>
      <p className="muted small">Mostly rotation errors: practise the turn. Mostly memory errors: build the copy in chunks.</p>
    </div>
  );
}

function TopicBreakdown({ items, title }: { items: ItemLog[]; title: string }) {
  const by: Record<string, { right: number; n: number }> = {};
  for (const it of items) {
    const d = it.detail as { topic?: string; difficulty?: number } | undefined;
    const k = d?.topic ?? (d?.difficulty ? `difficulty ${d.difficulty}` : null);
    if (!k) continue;
    by[k] ??= { right: 0, n: 0 };
    by[k].n++;
    if (it.correct) by[k].right++;
  }
  const keys = Object.keys(by).sort((a, b) => by[a].right / by[a].n - by[b].right / by[b].n);
  return (
    <div className="card">
      <h2>{title}</h2>
      {keys.map((k) => (
        <RateBar key={k} label={`${k} (${by[k].right}/${by[k].n})`} value={by[k].right / by[k].n} />
      ))}
    </div>
  );
}

export function StatsPage() {
  const [runs, setRuns] = useState<RunLog[] | null>(null);
  const [items, setItems] = useState<ItemLog[]>([]);
  const [msg, setMsg] = useState('');
  const [askDelete, setAskDelete] = useState(false);

  const load = async () => {
    const [r, i] = await Promise.all([store.runs(), store.items()]);
    setRuns(r.sort((a, b) => a.startedAt - b.startedAt));
    setItems(i);
  };
  useEffect(() => {
    void load();
  }, []);

  const stats = useMemo<GameStats[]>(() => {
    if (!runs) return [];
    return GAME_LIST.filter((g) => !g.unscored).map((g) => {
      const gi = items.filter((i) => i.gameId === g.id).sort((a, b) => a.ts - b.ts);
      const recent = gi.slice(-RECENT);
      return {
        id: g.id,
        scored: runs.filter((r) => r.gameId === g.id && SCORED_MODES.includes(r.mode)),
        items: gi,
        recentAcc: recent.length ? recent.filter((i) => i.correct).length / recent.length : null,
        avgMs: recent.length ? recent.reduce((a, i) => a + i.ms, 0) / recent.length : null,
      };
    }).sort((a, b) => (a.recentAcc ?? 2) - (b.recentAcc ?? 2));
  }, [runs, items]);

  if (!runs) return <div className="page">Loading…</div>;

  const played = stats.filter((s) => s.items.length);
  const unplayed = stats.filter((s) => !s.items.length);
  const itemsOf = (id: GameId) => items.filter((i) => i.gameId === id);
  const totalMin = Math.round(items.reduce((a, i) => a + i.ms, 0) / 60000);

  return (
    <div className="page">
      <h1>Stats</h1>
      {storageIsMemoryOnly() && <p className="note">This browser is not keeping data between visits (storage is blocked), so stats reset when you close the tab.</p>}
      <div className="summary-stats">
        <div className="stat">
          <div className="stat-value">{items.length}</div>
          <div className="stat-label">items answered</div>
        </div>
        <div className="stat">
          <div className="stat-value">{runs.filter((r) => SCORED_MODES.includes(r.mode)).length}</div>
          <div className="stat-label">timed runs and tests</div>
        </div>
        <div className="stat">
          <div className="stat-value">{totalMin} min</div>
          <div className="stat-label">time on items</div>
        </div>
      </div>

      {!played.length && <p className="lede">Nothing logged yet. Play any game and its stats show up here.</p>}
      {played.length > 0 && (
        <>
          <h2>Games, weakest first</h2>
          <p className="muted small">Ranked by accuracy over your last {RECENT} items in each game.</p>
          {played.map((s) => (
            <GameCard key={s.id} s={s} />
          ))}
        </>
      )}
      {unplayed.length > 0 && <p className="muted small">Not played yet: {unplayed.map((s) => GAMES[s.id].name).join(', ')}.</p>}

      {(itemsOf('face-match').length > 0 || itemsOf('red-pen').length > 0 || itemsOf('turn-copy').length > 0) && <h2>Where mistakes come from</h2>}
      {itemsOf('face-match').length > 0 && <FaceConfusion items={itemsOf('face-match')} />}
      {itemsOf('red-pen').length > 0 && <RedPenBreakdown items={itemsOf('red-pen')} />}
      {itemsOf('turn-copy').length > 0 && <TurnCopyBreakdown items={itemsOf('turn-copy')} />}
      {(itemsOf('basics-40').length > 0 || itemsOf('basics-8').length > 0) && (
        <TopicBreakdown title="Basic skills: accuracy by topic" items={[...itemsOf('basics-40'), ...itemsOf('basics-8')]} />
      )}
      {(itemsOf('feeling-forecast').length > 0 || itemsOf('best-response').length > 0) && (
        <TopicBreakdown title="EI scenarios: accuracy by difficulty" items={[...itemsOf('feeling-forecast'), ...itemsOf('best-response')]} />
      )}

      {WITH_TOPICS.filter((id) => itemsOf(id).length >= 5).map((id) => (
        <TopicBreakdown key={id} title={`${GAMES[id].name}: accuracy by type`} items={itemsOf(id)} />
      ))}

      <div className="card">
        <h2>Your data</h2>
        <p className="muted small">Everything is stored in this browser only. Export a backup to move it to another device.</p>
        <div className="row gap wrap">
          <button
            className="btn"
            onClick={async () => {
              const data = await store.exportAll();
              const a = document.createElement('a');
              a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
              a.download = `aptitude-gym-${new Date().toISOString().slice(0, 10)}.json`;
              a.click();
            }}
          >
            Export backup
          </button>
          <label className="btn">
            Import backup
            <input
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  const data = JSON.parse(await f.text());
                  if (data.app !== 'aptitude-gym') throw new Error('not an Aptitude Gym backup');
                  await store.importAll(data);
                  setMsg(`Imported ${data.runs?.length ?? 0} runs and ${data.items?.length ?? 0} items.`);
                  await load();
                } catch (err) {
                  setMsg(`Import failed: ${(err as Error).message}`);
                }
              }}
            />
          </label>
          <button
            className="btn btn-ghost"
            onClick={async () => {
              if (!askDelete) return setAskDelete(true);
              setAskDelete(false);
              await store.clearAll();
              await load();
              setMsg('All stats deleted.');
            }}
          >
            {askDelete ? 'Really delete everything? This cannot be undone' : 'Delete all stats'}
          </button>
        </div>
        {msg && <p className="flash">{msg}</p>}
      </div>
    </div>
  );
}
