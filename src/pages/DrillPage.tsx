import { useState } from 'react';
import { FAMILY_LABEL, GAME_LIST, SECTION_LABEL, getGame } from '../games';
import type { GameConfig, GameModule, Mode, RunResult } from '../games/types';
import { GameRunner } from '../runner/GameRunner';
import { RunSummary } from '../runner/RunSummary';
import { go } from '../lib/router';

export function configSummary(cfg: GameConfig): string {
  const p = cfg.perRoundSeconds;
  if (cfg.ladder && cfg.totalSeconds) return `${+(cfg.totalSeconds / 60).toFixed(1)} min, levels 1 to ${cfg.maxLevel}`;
  if (cfg.rounds === 1 && !p) return 'one full game';
  if (cfg.openEnded && cfg.totalSeconds) return `${cfg.totalSeconds / 60} min, as many as you can`;
  if (typeof p === 'number') return `${cfg.rounds} rounds × ${p} s`;
  if (Array.isArray(p)) return `${cfg.rounds} rounds in ${Math.round(p.reduce((a, b) => a + b, 0) / 60)} min`;
  if (cfg.totalSeconds) return `${cfg.rounds} items in ${cfg.totalSeconds / 60} min`;
  return `${cfg.rounds} items`;
}

export function GameList() {
  const families = ['platform', 'workplace', 'reasoning', 'cognitive', 'emotional', 'basic', 'trading'] as const;
  return (
    <div className="page">
      <h1>Drill</h1>
      <p className="lede">
        Pick a game. <strong>Endless drill</strong> adapts the level to you and gives feedback;{' '}
        <strong>timed run</strong> uses the real round count and timers and counts towards your history.
      </p>
      {families.map((fam) => {
        const games = GAME_LIST.filter((g) => g.family === fam);
        if (!games.length) return null;
        return (
          <section key={fam}>
            <h2>{FAMILY_LABEL[fam]}</h2>
            <div className="card-grid">
              {games.map((g) => (
                <button key={g.id} className="card game-card" onClick={() => go(`drill/${g.id}`)}>
                  <span className="game-card-name">{g.name}</span>
                  <span className="tag">{SECTION_LABEL[g.section]}</span>
                  <span className="game-card-blurb">{g.blurb}</span>
                  <span className="muted small">{configSummary(g.config)}</span>
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

type Stage =
  | { kind: 'intro'; note?: string }
  | { kind: 'run'; mode: Mode; level: number; seed?: number; key: number }
  | { kind: 'done'; result: RunResult; mode: Mode; level: number };

export function GameIntro({ game }: { game: GameModule }) {
  return (
    <>
      <p className="lede">{game.blurb}</p>
      <ul className="howto">
        {game.howTo.map((h, i) => (
          <li key={i}>{h}</li>
        ))}
      </ul>
      {game.seenAt && <p className="small muted">Format reported at: {game.seenAt}</p>}
      {game.fidelityNote && <p className="note">{game.fidelityNote}</p>}
      {game.id === 'face-match' && (
        <p>
          <button className="link" onClick={() => go('faces')}>
            Import your own face photos →
          </button>
        </p>
      )}
    </>
  );
}

function GameDrill({ game }: { game: GameModule }) {
  const [stage, setStage] = useState<Stage>({ kind: 'intro' });
  const [level, setLevel] = useState(1);
  const [seedText, setSeedText] = useState('');

  const start = (mode: Mode) => {
    const seed = seedText.trim() ? Number(seedText.trim()) >>> 0 : undefined;
    setStage({ kind: 'run', mode, level, seed, key: Date.now() });
  };

  if (stage.kind === 'run') {
    return (
      <div className="page page-game">
        <GameRunner
          key={stage.key}
          game={game}
          mode={stage.mode}
          startLevel={stage.level}
          seed={stage.seed}
          onFinish={(result) => {
            if (stage.mode === 'tutorial') setStage({ kind: 'intro', note: 'Practice done. Ready for the real thing?' });
            else setStage({ kind: 'done', result, mode: stage.mode, level: stage.level });
          }}
          onQuit={() => setStage({ kind: 'intro' })}
        />
      </div>
    );
  }
  if (stage.kind === 'done') {
    return (
      <div className="page">
        <RunSummary
          game={game}
          result={stage.result}
          onAgain={() => setStage({ kind: 'run', mode: stage.mode, level: stage.level, key: Date.now() })}
          onBack={() => setStage({ kind: 'intro' })}
        />
      </div>
    );
  }
  return (
    <div className="page">
      <button className="link" onClick={() => go('drill')}>
        ← All games
      </button>
      <h1>
        {game.name} <span className="tag">{SECTION_LABEL[game.section]}</span>
      </h1>
      {stage.note && <p className="flash">{stage.note}</p>}
      <GameIntro game={game} />
      <div className="card start-card">
        <div className="row gap wrap">
          <button className="btn" onClick={() => start('tutorial')}>
            Tutorial (3 untimed)
          </button>
          <button className="btn btn-primary" onClick={() => start('timed')}>
            Timed run · {configSummary(game.config)}
          </button>
        </div>
        <div className="row gap wrap">
          <button className="btn btn-primary" onClick={() => start('drill')}>
            Endless drill
          </button>
          <label className="row gap-s">
            from level
            <select value={level} onChange={(e) => setLevel(Number(e.target.value))}>
              {Array.from({ length: game.config.maxLevel }, (_, i) => i + 1).filter((l) => !game.config.ladder || l % 10 === 1).map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <span className="muted small">of {game.config.maxLevel}</span>
          </label>
        </div>
        <details>
          <summary className="muted small">Replay a seed</summary>
          <label className="row gap-s small">
            Run seed
            <input value={seedText} onChange={(e) => setSeedText(e.target.value)} inputMode="numeric" placeholder="random" />
          </label>
          <p className="muted small">Each item&apos;s seed is in the item log; the same run seed replays the same run.</p>
        </details>
      </div>
    </div>
  );
}

export function DrillPage({ gameId }: { gameId?: string }) {
  if (!gameId) return <GameList />;
  const game = getGame(gameId);
  if (!game) {
    return (
      <div className="page">
        <p>Unknown game.</p>
        <button className="btn" onClick={() => go('drill')}>
          All games
        </button>
      </div>
    );
  }
  return <GameDrill key={game.id} game={game} />;
}
