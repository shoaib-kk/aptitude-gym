import { go } from '../lib/router';

export function Home() {
  return (
    <div className="page">
      <section className="hero">
        <h1>Aptitude Gym</h1>
        <p className="lede">
          Practice games for game-based job assessments: cognitive mini-games, emotional-intelligence games and a basic
          skills test. Every game generates endless new rounds, so you can grind without repeats.
        </p>
      </section>
      <div className="card-grid">
        <button className="card action-card" onClick={() => go('drill')}>
          <span className="action-title">Drill</span>
          <span>One game, endless and adaptive, with feedback. Or a timed run with the real timers.</span>
        </button>
        <button className="card action-card" onClick={() => go('test')}>
          <span className="action-title">Test mode</span>
          <span>A full battery under exam conditions: required tutorials, no pausing, one attempt per game.</span>
        </button>
        <button className="card action-card" onClick={() => go('stats')}>
          <span className="action-title">Stats</span>
          <span>Scores over time, your weakest game first, and where your mistakes come from.</span>
        </button>
        <button className="card action-card" onClick={() => go('notes')}>
          <span className="action-title">Notes</span>
          <span>Personality questionnaire prep, the practice plan, and the limits of this trainer.</span>
        </button>
      </div>
      <section className="card">
        <h2>Daily drill (20 min)</h2>
        <ol>
          <li>5 min Token Tally</li>
          <li>5 min Bubble Sums</li>
          <li>One problem-solving game (Turn &amp; Copy, Pack It or Slide Path), rotating daily</li>
          <li>One verbal or EI game (Red Pen, Face Match, Feeling Forecast or Best Response), rotating daily</li>
        </ol>
        <p>
          <strong>Weekly:</strong> one full Test-mode battery under exam conditions. <strong>Invite arrives:</strong> run
          the battery that matches the email once, rest, then sit the real one within the window.
        </p>
      </section>
      <p className="muted small">
        Unofficial practice tool, not affiliated with any test provider. Game rules and timings are approximations from
        public descriptions; scores here are not real percentiles.
      </p>
    </div>
  );
}
