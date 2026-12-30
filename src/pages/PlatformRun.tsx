import { useState } from 'react';
import { GAMES } from '../games';
import type { RunResult } from '../games/types';
import type { Battery } from '../lib/batteries';
import { GameDemo } from '../runner/GameDemo';
import { GameRunner } from '../runner/GameRunner';

type Step = 'section' | 'about' | 'list' | 'instructions' | 'play' | 'done';

const MEASURES: Record<string, string> = {
  arithmetic: 'working with numbers',
  spatial: 'picturing and turning shapes',
  memory: 'holding information in mind',
  attention: 'noticing detail and staying focused',
  perceiving: 'reading other people',
  judgement: 'how you like to work',
};

/** The reported order of screens: section intro, what it measures, game list, instructions, play, back to the list. */
export function PlatformRun({ battery, session, onDone }: { battery: Battery; session?: string; onDone: (results: RunResult[], completed: boolean) => void }) {
  const [step, setStep] = useState<Step>('section');
  const [results, setResults] = useState<RunResult[]>([]);
  const games = battery.games.map((id) => GAMES[id]);
  const at = results.length;
  const game = games[at];
  const count = `${games.length} game${games.length > 1 ? 's' : ''}`;
  const measures = [...new Set(games.map((g) => MEASURES[g.section]))].filter(Boolean);

  if (step === 'play' && game) {
    return (
      <div className="exam-page">
        <GameRunner
          key={game.id}
          game={game}
          mode="test"
          batteryId={battery.id}
          batterySession={session}
          onFinish={(r) => {
            const all = [...results, r];
            setResults(all);
            setStep(all.length === games.length ? 'done' : 'list');
          }}
          onQuit={() => onDone(results, false)}
        />
      </div>
    );
  }
  return (
    <div className="exam-page">
      <div className="exam-sheet">
        {step === 'section' && (
          <>
            <h1>This section has {count}</h1>
            <ul className="howto">
              <li>Find a quiet place, and allow time to do them all in one go.</li>
              <li>Each game starts easy, then gets harder or easier depending on how you do.</li>
              <li>You see instructions before each game. The clock only starts when you press Start game.</li>
              <li>Each game can be played once.</li>
            </ul>
            <button className="btn btn-primary btn-big" onClick={() => setStep('about')}>
              Begin
            </button>
          </>
        )}
        {step === 'about' && (
          <>
            <h1>What the games look at</h1>
            <p className="lede">
              These games look at {measures.slice(0, -1).join(', ')}
              {measures.length > 1 ? ' and ' : ''}
              {measures[measures.length - 1]}. You do not need any special knowledge.
            </p>
            <button className="btn btn-primary btn-big" onClick={() => setStep('list')}>
              Start
            </button>
          </>
        )}
        {step === 'list' && (
          <>
            <h1>Your games</h1>
            <p className="muted">
              {at} of {games.length} complete
            </p>
            <ol className="game-queue">
              {games.map((g, i) => (
                <li key={g.id} className={i < at ? 'done' : i === at ? 'next' : ''}>
                  <strong>{g.name}</strong>
                  <span className="muted small">{g.config.totalSeconds ? `${Math.round(g.config.totalSeconds / 60)} min` : `${Math.round((g.config.rounds * (typeof g.config.perRoundSeconds === 'number' ? g.config.perRoundSeconds : 120)) / 60)} min`}</span>
                  {i < at ? (
                    <span className="queue-mark">✓ Complete</span>
                  ) : (
                    <button className="queue-play" disabled={i !== at} onClick={() => setStep('instructions')} aria-label={`Play ${g.name}`}>
                      <svg viewBox="0 0 20 20" aria-hidden>
                        <path d="M6 3.5 16.5 10 6 16.5Z" fill="currentColor" />
                      </svg>
                    </button>
                  )}
                </li>
              ))}
            </ol>
            <button className="btn btn-ghost" onClick={() => onDone(results, false)}>
              Leave the test
            </button>
          </>
        )}
        {step === 'instructions' && game && (
          <>
            <h1>{game.name}</h1>
            <div className="exam-how">
              <GameDemo key={game.id} game={game} />
              <ul className="howto">
                {game.howTo.slice(0, 3).map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </div>
            <button className="btn btn-primary btn-big" onClick={() => setStep('play')}>
              Start game
            </button>
          </>
        )}
        {step === 'done' && (
          <>
            <h1>You have finished this section</h1>
            <p className="lede">The real one ends here and usually shows no results. This is practice, so you can see yours.</p>
            <button className="btn btn-primary btn-big" onClick={() => onDone(results, true)}>
              See my results
            </button>
          </>
        )}
      </div>
    </div>
  );
}
