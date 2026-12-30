import { go } from '../lib/router';

/** [who sent it, who uses it, what to practise, route] */
const INVITES: [string, string, string, string][] = [
  ['HireVue video', 'CommBank, ANZ, BHP, Telstra, Deloitte', 'Video interview', 'interview'],
  ['HireVue games', 'CommBank, ANZ, BHP, Telstra', 'HireVue games batteries', 'test'],
  ['Criteria (Cognify, Emotify)', 'KPMG, APSC, nbn, Westpac, Suncorp, V/Line', 'Cognitive + EI batteries', 'test'],
  ['Amberjack', 'CSL, AustralianSuper', 'Work Call, then three video questions', 'drill/work-call'],
  ['Cappfinity', 'EY, Grant Thornton, Urbis', 'Work Call', 'drill/work-call'],
  ['SHL or Talent Q', 'Macquarie', 'Data Desk, Pattern Grid, Logic Room', 'drill/data-desk'],
  ['Aon (cut-e)', 'Griffith University', 'Switch Box, Grid Gap', 'drill/switch-box'],
  ['Optiver portal', 'Optiver', 'Next Number, Odds On, Quick 80', 'drill/next-number'],
];

export function Home() {
  return (
    <div className="page">
      <section className="hero">
        <h1>Aptitude Gym</h1>
        <p className="lede">
          Practice for the online assessments Australian employers use: interview-platform games, one-way video interviews,
          cognitive and emotional-intelligence games, workplace judgement, reasoning and trading-firm tests. Most games
          generate new rounds endlessly.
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
        <button className="card action-card" onClick={() => go('interview')}>
          <span className="action-title">Video interview</span>
          <span>Timed one-take answers to Australian graduate questions, recorded so you can watch them back.</span>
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
        <h2>What does your invite say?</h2>
        <div className="invite">
          {INVITES.map(([from, who, what, path]) => (
            <button key={from} className="invite-row" onClick={() => go(path)}>
              <strong>{from}</strong>
              <span className="small">{who}</span>
              <span className="invite-go">{what} →</span>
            </button>
          ))}
        </div>
        <p className="muted small">
          Employers as reported by candidates and prep sites in 2026. They change providers often, so go by the sender of your invite.
        </p>
      </section>
      <section className="card">
        <h2>Daily drill (20 min)</h2>
        <ol>
          <li>5 min maths: Number Pick, Token Tally or Bubble Sums</li>
          <li>5 min memory or spatial: Digit Recall, Ring Back or Shape Spin</li>
          <li>One problem-solving game (Turn &amp; Copy, Pack It or Slide Path), rotating daily</li>
          <li>One verbal, EI or judgement game (Red Pen, Face Match, Feeling Forecast, Best Response or Work Call), rotating daily</li>
        </ol>
        <p>
          <strong>Weekly:</strong> one full Test-mode battery under exam conditions, and one video interview. <strong>Invite arrives:</strong> run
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
