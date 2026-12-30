import { useEffect, useMemo, useRef, useState } from 'react';
import { GAMES } from '../games';
import type { RunResult } from '../games/types';
import { BATTERIES, eventIdFor, gameSeconds, TUTORIAL_ROUNDS, type Battery } from '../lib/batteries';
import { newId, store, type BatteryLog } from '../lib/db';
import { useWindowWidth } from '../lib/hooks';
import { go } from '../lib/router';
import { GameRunner } from '../runner/GameRunner';
import { PlatformRun } from './PlatformRun';
import { ScoreReport } from './ScoreReport';

type Stage =
  | { kind: 'pick' }
  | { kind: 'landing' }
  | { kind: 'platform' }
  | { kind: 'device' }
  | { kind: 'intro'; i: number }
  | { kind: 'tutorial'; i: number }
  | { kind: 'ready'; i: number }
  | { kind: 'game'; i: number }
  | { kind: 'report' };

function minutes(b: Battery): number {
  const secs = b.games.reduce((a, id) => a + gameSeconds(GAMES[id].config) + 60, 0);
  return Math.round(secs / 60 / 5) * 5;
}

function DeviceCheck({ onReady }: { onReady: () => void }) {
  const width = useWindowWidth();
  const finePointer = useMemo(() => window.matchMedia('(pointer: fine)').matches, []);
  const wideEnough = width >= 1024;
  return (
    <div className="landing">
      <div className="card" style={{ textAlign: 'left' }}>
        <h2>Before you start</h2>
        <ul>
          <li>
            {wideEnough ? '✓' : '⚠'} Window width {width}px
            {!wideEnough && <strong> — narrower than a laptop screen. A computer is recommended.</strong>}
          </li>
          <li>
            {finePointer ? '✓ Mouse or trackpad detected' : '⚠ No mouse detected. A mouse is recommended for the drag games.'}
          </li>
          <li>Do it in one sitting. Once a game starts there is no pause, and leaving the tab does not stop the clock.</li>
          <li>Every game starts with a short tutorial you cannot skip, then the timed game. Each game is played once.</li>
        </ul>
        <button className="btn btn-primary" onClick={onReady}>
          I&apos;m ready
        </button>
      </div>
    </div>
  );
}

function newSession(battery: Battery, eventId: string): BatteryLog {
  return { id: newId(), batteryId: battery.id, eventId, startedAt: Date.now(), endedAt: 0, runIds: [], completed: false };
}

export function TestPage({ pick }: { pick?: string }) {
  const [battery, setBattery] = useState<Battery>(() => BATTERIES.find((b) => b.id === pick) ?? BATTERIES[0]);
  const [stage, setStage] = useState<Stage>({ kind: 'pick' });
  const [eventId, setEventId] = useState('');
  const [results, setResults] = useState<RunResult[]>([]);
  const [completed, setCompleted] = useState(true);
  const session = useRef<BatteryLog | null>(null);

  const inBattery = stage.kind !== 'pick' && stage.kind !== 'landing' && stage.kind !== 'report';
  useEffect(() => {
    document.body.classList.toggle('in-test', inBattery);
    if (!inBattery) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.body.classList.remove('in-test');
    };
  }, [inBattery]);

  const finishBattery = (all: RunResult[], completed: boolean) => {
    if (session.current) {
      session.current = { ...session.current, endedAt: Date.now(), runIds: all.map((r) => r.runId), completed };
      void store.putBattery(session.current);
    }
    setCompleted(completed);
    setStage({ kind: 'report' });
  };

  if (stage.kind === 'pick') {
    return (
      <div className="page">
        <h1>Test mode</h1>
        <p className="lede">
          The full battery, once through, under exam conditions: required tutorials, real timers, no pausing, no retries,
          and no right/wrong feedback during the cognitive games. Pick your bank, or the battery your invite describes.
        </p>
        <div className="battery-list">
          {BATTERIES.map((b) => (
            <button key={b.id} className={'card battery-option' + (battery.id === b.id ? ' selected' : '')} onClick={() => setBattery(b)}>
              <span className="game-card-name">
                {b.name} <span className="muted small">· about {minutes(b)} min</span>
              </span>
              <span className="small">{b.games.map((g) => GAMES[g].name).join(' → ')}</span>
              <span className="muted small">{b.note}</span>
            </button>
          ))}
        </div>
        <div className="row gap" style={{ marginTop: 16 }}>
          <button
            className="btn btn-primary"
            onClick={() => {
              const id = eventIdFor(battery.id);
              setEventId(id);
              if (!battery.platform) return setStage({ kind: 'landing' });
              session.current = newSession(battery, id);
              void store.putBattery(session.current);
              setResults([]);
              setStage({ kind: 'platform' });
            }}
          >
            Continue
          </button>
        </div>
      </div>
    );
  }

  if (stage.kind === 'landing') {
    return (
      <div className="landing">
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Aptitude Gym assessment</h2>
          <p className="muted">{battery.name}</p>
          <label className="small muted" htmlFor="event-id">
            Event ID
          </label>
          <input id="event-id" className="event-id" value={eventId} onChange={(e) => setEventId(e.target.value)} />
          <p className="small muted">About {minutes(battery)} minutes, including tutorials.</p>
          <div className="row gap" style={{ justifyContent: 'center' }}>
            <button
              className="btn btn-primary btn-big"
              onClick={() => {
                session.current = newSession(battery, eventId);
                void store.putBattery(session.current);
                setResults([]);
                setStage({ kind: 'device' });
              }}
            >
              Start
            </button>
            <button className="btn btn-ghost" onClick={() => setStage({ kind: 'pick' })}>
              Back
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (stage.kind === 'platform')
    return (
      <PlatformRun
        battery={battery}
        session={session.current?.id}
        onDone={(all, whole) => {
          setResults(all);
          finishBattery(all, whole);
        }}
      />
    );

  if (stage.kind === 'device') return <DeviceCheck onReady={() => setStage({ kind: 'intro', i: 0 })} />;

  if (stage.kind === 'report') {
    return (
      <>
        <ScoreReport
          results={results}
          eventId={eventId}
          batteryName={battery.name}
          abandonedAfter={completed ? null : `${results.length} of ${battery.games.length}`}
        />
        <div className="page row gap" style={{ paddingTop: 0 }}>
          <button className="btn btn-primary" onClick={() => setStage({ kind: 'pick' })}>
            New test
          </button>
          <button className="btn" onClick={() => go('stats')}>
            Stats
          </button>
        </div>
      </>
    );
  }

  const i = stage.i;
  const game = GAMES[battery.games[i]];
  const dots = (
    <div className="progress-dots" aria-label={`Game ${i + 1} of ${battery.games.length}`}>
      {battery.games.map((g, k) => (
        <span key={g} className={k < i ? 'done' : k === i ? 'current' : ''} />
      ))}
    </div>
  );

  if (stage.kind === 'intro') {
    return (
      <div className="page">
        {dots}
        <div className="card">
          <p className="muted small" style={{ margin: 0 }}>
            Game {i + 1} of {battery.games.length}
          </p>
          <h1 style={{ marginTop: 4 }}>{game.name}</h1>
          <ul className="howto">
            {game.howTo.map((h, k) => (
              <li key={k}>{h}</li>
            ))}
          </ul>
          <button className="btn btn-primary" onClick={() => setStage({ kind: 'tutorial', i })}>
            Start tutorial
          </button>
        </div>
      </div>
    );
  }

  if (stage.kind === 'tutorial') {
    return (
      <div className="page page-game">
        {dots}
        <p className="muted small" style={{ textAlign: 'center' }}>
          Tutorial: untimed practice with feedback. It does not count.
        </p>
        <GameRunner
          key={`tut-${i}`}
          game={game}
          mode="tutorial"
          tutorialRounds={TUTORIAL_ROUNDS[game.id] ?? 3}
          onFinish={() => setStage({ kind: 'ready', i })}
        />
      </div>
    );
  }

  if (stage.kind === 'ready') {
    return (
      <div className="page">
        {dots}
        <div className="card" style={{ textAlign: 'center' }}>
          <h2>{game.name}: the timed game</h2>
          <p>Once you start, the clock runs until the game ends. There is no pause.</p>
          <button className="btn btn-primary btn-big" onClick={() => setStage({ kind: 'game', i })} autoFocus>
            Begin
          </button>
        </div>
      </div>
    );
  }

  // stage.kind === 'game'
  return (
    <div className="page page-game">
      {dots}
      <GameRunner
        key={`game-${i}`}
        game={game}
        mode="test"
        untimed={battery.untimed}
        batteryId={battery.id}
        batterySession={session.current?.id}
        onFinish={(r) => {
          const all = [...results, r];
          setResults(all);
          if (i + 1 < battery.games.length) setStage({ kind: 'intro', i: i + 1 });
          else finishBattery(all, true);
        }}
        onQuit={() => finishBattery(results, false)}
      />
    </div>
  );
}
