import { go } from '../lib/router';

/** [who sent it, who uses it, what to practise, route] */
const INVITES: [string, string, string, string][] = [
  ['HireVue video', 'BHP, Telstra, Deloitte', 'Video interview', 'interview/resources'],
  ['HireVue games', 'BHP, Telstra', 'HireVue games batteries', 'test/platform-short'],
  ['Criteria (Cognify, Emotify)', 'KPMG, APSC, nbn, Suncorp, V/Line', 'Cognitive + EI batteries', 'test/cog-ei'],
  ['Amberjack', 'CSL, AustralianSuper', 'Amberjack battery, then three video questions', 'test/amberjack'],
  ['Cappfinity', 'EY, Grant Thornton, Urbis', 'Cappfinity battery', 'test/judgement'],
  ['SHL or Talent Q', 'Any numerical, verbal and logical test', 'Reasoning battery', 'test/reasoning'],
  ['Aon (cut-e)', 'Griffith University', 'Deductive battery', 'test/deductive'],
  ['Optiver portal', 'Optiver', 'Maths tests and Zap-N batteries', 'test/trading'],
];

/** What each bank sends, in order: [stage, route to practise it]. */
const BANKS: { name: string; note: string; steps: [string, string][] }[] = [
  {
    name: 'CommBank',
    note: 'HireVue games replaced its SHL tests in March 2026. The video link follows within hours, with 48 hours to finish.',
    steps: [['3 games', 'test/commbank'], ['7 video questions', 'interview/commbank']],
  },
  {
    name: 'ANZ',
    note: 'Games and video in one HireVue sitting, then a separate personality questionnaire.',
    steps: [['4 games', 'test/anz'], ['Video questions', 'interview/anz']],
  },
  {
    name: 'NAB',
    note: 'One Amberjack assessment of about 45 minutes with no countdown. Keep a calculator handy.',
    steps: [['Scenarios, verbal, numerical', 'test/nab'], ['3 video questions', 'interview/nab']],
  },
  {
    name: 'Westpac',
    note: 'Games first, sometimes due within 48 hours. Then a one-take video on your motivation and “Uncommon Mind”.',
    steps: [['Problem-solving and EI games', 'test/westpac'], ['Video questions', 'interview/westpac']],
  },
  {
    name: 'Macquarie',
    note: 'Reasoning tests and a personality questionnaire, up to two hours, then a timed video.',
    steps: [['Numerical, verbal, logical', 'test/macquarie'], ['Video questions', 'interview/macquarie']],
  },
];

export function Home() {
  return (
    <div className="page">
      <section className="hero">
        <h1>Aptitude Gym</h1>
        <p className="lede">
          Practice for the online assessments that Australian banks and other graduate employers use. Pick your bank and run
          its stages in order, or drill one game at a time.
        </p>
      </section>
      <section className="card">
        <h2 style={{ marginTop: 0 }}>Applying to a bank</h2>
        <div className="banks">
          {BANKS.map((b) => (
            <div key={b.name} className="bank-row">
              <strong>{b.name}</strong>
              <span className="small">{b.note}</span>
              <span className="row gap-s wrap">
                {b.steps.map(([label, path], i) => (
                  <button key={path} className={'btn btn-small' + (i === 0 ? ' btn-primary' : '')} onClick={() => go(path)}>
                    {i + 1}. {label}
                  </button>
                ))}
              </span>
            </div>
          ))}
        </div>
        <p className="muted small">
          From candidate reports, employer pages and prep sites up to December 2026. Banks change providers, so if your invite says something else, trust the invite.
        </p>
      </section>
      <div className="card-grid">
        <button className="card action-card" onClick={() => go('drill')}>
          <span className="action-title">Drill</span>
          <span>One game, endless and adaptive, with feedback. Or a timed run with the real timers.</span>
        </button>
        <button className="card action-card" onClick={() => go('test')}>
          <span className="action-title">Test mode</span>
          <span>A full battery under exam conditions: the real order and timers, one attempt per game.</span>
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
        <h2>Other employers, by who sent the invite</h2>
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
          <li>5 min memory or spatial: Shape Spin, Digit Recall or Ring Back</li>
          <li>One problem-solving game (Turn &amp; Copy, Pack It or Slide Path), rotating daily</li>
          <li>One verbal, EI or judgement game (Fine Print, Red Pen, Face Match, Best Response or Most and Least), rotating daily</li>
        </ol>
        <p>
          <strong>Weekly:</strong> one full Test-mode battery under exam conditions, and one video interview. <strong>Invite arrives:</strong> run
          the battery that matches the email once, rest, then sit the real one within the window.
        </p>
      </section>
      <p className="muted small">
        Unofficial practice tool, not affiliated with any test provider, bank or employer named here. Game rules and timings are approximations from
        public descriptions; scores here are not real percentiles.
      </p>
    </div>
  );
}
