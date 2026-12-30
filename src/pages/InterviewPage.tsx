import { useEffect, useRef, useState } from 'react';
import { CHECKS, draw, fillEmployer, SETS, speechStats, type InterviewSet, type Question } from '../interview/questions';
import { store, newId, type InterviewLog } from '../lib/db';

interface Take {
  q: Question;
  url: string | null;
  seconds: number;
  transcript: string;
  checks: string[];
  take: number;
}
type Phase =
  | { k: 'setup' }
  | { k: 'device' }
  | { k: 'prep'; i: number; take: number }
  | { k: 'answer'; i: number; take: number }
  | { k: 'between'; i: number; take: number }
  | { k: 'review' };

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const Recognition: any = typeof window === 'undefined' ? null : (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition ?? null;

/** Whole seconds left until a deadline; calls onEnd once at zero. */
function Countdown({ seconds, onEnd, label, warnAt = 15 }: { seconds: number; onEnd: () => void; label: string; warnAt?: number }) {
  const end = useRef(Date.now() + seconds * 1000);
  const cb = useRef(onEnd);
  cb.current = onEnd;
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    const id = window.setInterval(() => {
      const l = Math.max(0, Math.ceil((end.current - Date.now()) / 1000));
      setLeft(l);
      if (l === 0) {
        window.clearInterval(id);
        cb.current();
      }
    }, 200);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="iv-clock">
      <span className={'iv-time' + (left <= warnAt ? ' low' : '')} role="timer">
        {clock(left)}
      </span>
      <span className="muted small">{label}</span>
      <div className="timer-track">
        <div className={'timer-fill' + (left <= warnAt ? ' timer-low' : '')} style={{ width: `${(left / seconds) * 100}%` }} />
      </div>
    </div>
  );
}

function LiveVideo({ stream }: { stream: MediaStream | null }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return stream ? <video ref={ref} autoPlay muted playsInline className="iv-video mirror" /> : <div className="iv-video iv-off">Camera off: say your answer out loud</div>;
}

export function InterviewPage({ pick }: { pick?: string }) {
  const first = SETS.find((s) => s.id === pick) ?? SETS[0];
  const [set, setSet] = useState<InterviewSet>(first);
  const [employer, setEmployer] = useState(first.employer);
  const [prep, setPrep] = useState(first.prep);
  const [answer, setAnswer] = useState(first.answer);
  const [takesAllowed, setTakesAllowed] = useState(first.takes);
  const [wantTranscript, setWantTranscript] = useState(false);
  const [phase, setPhase] = useState<Phase>({ k: 'setup' });
  const [questions, setQuestions] = useState<Question[]>([]);
  const [takes, setTakes] = useState<Take[]>([]);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [camNote, setCamNote] = useState('');
  const [past, setPast] = useState<InterviewLog[]>([]);

  const live = useRef({
    rec: null as MediaRecorder | null, chunks: [] as Blob[], started: 0, speech: null as any, heard: '', stopping: false,
    id: '', startedAt: 0, stream: null as MediaStream | null, urls: [] as string[],
  }).current;

  useEffect(() => {
    void store.interviews().then((x) => setPast(x.sort((a, b) => b.startedAt - a.startedAt)));
  }, [phase.k]);

  const release = () => {
    live.stream?.getTracks().forEach((t) => t.stop());
    live.stream = null;
    setStream(null);
  };
  useEffect(
    () => () => {
      live.stopping = true;
      try {
        live.speech?.abort();
        if (live.rec?.state === 'recording') live.rec.stop();
      } catch {
        // already stopped
      }
      live.stream?.getTracks().forEach((t) => t.stop());
      live.urls.forEach((u) => URL.revokeObjectURL(u));
      document.body.classList.remove('in-test');
    },
    [live],
  );
  useEffect(() => {
    document.body.classList.toggle('in-test', phase.k === 'prep' || phase.k === 'answer' || phase.k === 'between');
  }, [phase.k]);

  const pickSet = (s: InterviewSet) => {
    setSet(s);
    setEmployer(s.employer);
    setPrep(s.prep);
    setAnswer(s.answer);
    setTakesAllowed(s.takes);
  };

  const openCamera = async () => {
    setCamNote('');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: true });
      release();
      live.stream = s;
      setStream(s);
    } catch (e) {
      const name = (e as Error).name;
      setCamNote(
        name === 'NotFoundError'
          ? 'No camera or microphone found. You can still practise with the timers.'
          : 'The camera is blocked here. Allow it in your browser’s site settings and try again, or practise with the timers only.',
      );
    }
  };

  const begin = () => {
    live.id = newId();
    live.startedAt = Date.now();
    live.urls.forEach((u) => URL.revokeObjectURL(u));
    live.urls = [];
    setTakes([]);
    setQuestions(draw(set));
    setPhase({ k: 'prep', i: 0, take: 1 });
  };

  const startAnswer = (i: number, take: number) => {
    live.chunks = [];
    live.heard = '';
    live.stopping = false;
    live.started = Date.now();
    live.rec = null;
    if (live.stream && typeof MediaRecorder !== 'undefined') {
      try {
        const rec = new MediaRecorder(live.stream);
        rec.ondataavailable = (e) => e.data.size && live.chunks.push(e.data);
        rec.start(1000);
        live.rec = rec;
      } catch {
        live.rec = null;
      }
    }
    if (wantTranscript && Recognition) {
      const sp = new Recognition();
      sp.lang = 'en-AU';
      sp.continuous = true;
      sp.onresult = (e: any) => {
        for (let k = e.resultIndex; k < e.results.length; k++) if (e.results[k].isFinal) live.heard += ' ' + e.results[k][0].transcript;
      };
      // Browsers end recognition after a pause: pick it up again until the answer is over.
      sp.onend = () => {
        if (!live.stopping && live.speech === sp) {
          try {
            sp.start();
          } catch {
            // leave it off
          }
        }
      };
      sp.onerror = (e: any) => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') live.speech = null;
      };
      live.speech = sp;
      try {
        sp.start();
      } catch {
        live.speech = null;
      }
    }
    setPhase({ k: 'answer', i, take });
  };

  const stopAnswer = async (i: number, take: number) => {
    if (live.stopping) return;
    live.stopping = true;
    const seconds = Math.min(answer, Math.round((Date.now() - live.started) / 1000));
    if (live.speech) {
      const sp = live.speech;
      await new Promise<void>((done) => {
        const t = window.setTimeout(done, 1200);
        sp.onend = () => {
          window.clearTimeout(t);
          done();
        };
        try {
          sp.stop();
        } catch {
          done();
        }
      });
    }
    let url: string | null = null;
    const rec = live.rec;
    if (rec && rec.state !== 'inactive') {
      await new Promise<void>((done) => {
        rec.onstop = () => done();
        rec.stop();
      });
      url = URL.createObjectURL(new Blob(live.chunks, { type: rec.mimeType }));
      live.urls.push(url);
    }
    const t: Take = { q: questions[i], url, seconds, transcript: live.heard.trim(), checks: [], take };
    setTakes((ts) => [...ts.filter((x) => x.q !== t.q), t]);
    if (take < takesAllowed) setPhase({ k: 'between', i, take });
    else nextQuestion(i);
  };

  const nextQuestion = (i: number) => {
    if (i + 1 < questions.length) setPhase({ k: 'prep', i: i + 1, take: 1 });
    else {
      release();
      setPhase({ k: 'review' });
    }
  };

  const save = (ts: Take[]) =>
    store.putInterview({
      id: live.id, set: set.name, employer, startedAt: live.startedAt,
      answers: ts.map((t) => ({ question: fillEmployer(t.q.text, employer), topic: t.q.topic, seconds: t.seconds, limit: answer, words: speechStats(t.transcript, t.seconds).words, checks: t.checks })),
    });
  useEffect(() => {
    if (phase.k === 'review' && takes.length) void save(takes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase.k, takes]);

  const stopEarly = () => {
    live.stopping = true;
    try {
      live.speech?.abort();
      if (live.rec?.state === 'recording') live.rec.stop();
    } catch {
      // already stopped
    }
    release();
    setPhase({ k: takes.length ? 'review' : 'setup' });
  };

  if (phase.k === 'setup') {
    const custom = prep !== set.prep || answer !== set.answer || takesAllowed !== set.takes;
    return (
      <div className="page">
        <h1>Video interview</h1>
        <p className="lede">
          A one-way interview like the real thing: the question appears, you get a short time to think, then recording starts by itself. Watch your answers back at the end.
        </p>
        <div className="battery-list">
          {SETS.map((s) => (
            <button key={s.id} className={'card battery-option' + (s.id === set.id ? ' selected' : '')} onClick={() => pickSet(s)}>
              <span className="game-card-name">
                {s.name}{' '}
                <span className="muted small">
                  · {s.topics.length} questions, {s.prep} s to prepare, {s.answer / 60} min to answer, {s.takes === 1 ? 'one take' : `${s.takes} takes`}
                </span>
              </span>
              <span className="muted small">{s.note}</span>
            </button>
          ))}
        </div>
        <div className="card start-card">
          <div className="row gap wrap">
            <label className="field">
              Employer
              <input id="iv-employer" value={employer} onChange={(e) => setEmployer(e.target.value)} />
            </label>
            <label className="field">
              Prepare
              <select id="iv-prep" value={prep} onChange={(e) => setPrep(Number(e.target.value))}>
                {[15, 30, 45, 60, 120].map((n) => <option key={n} value={n}>{n} s</option>)}
              </select>
            </label>
            <label className="field">
              Answer
              <select id="iv-answer" value={answer} onChange={(e) => setAnswer(Number(e.target.value))}>
                {[60, 90, 120, 180].map((n) => <option key={n} value={n}>{n} s</option>)}
              </select>
            </label>
            <label className="field">
              Takes
              <select id="iv-takes" value={takesAllowed} onChange={(e) => setTakesAllowed(Number(e.target.value))}>
                {[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </div>
          {Recognition && (
            <label className="row gap-s small">
              <input type="checkbox" id="iv-transcript" checked={wantTranscript} onChange={(e) => setWantTranscript(e.target.checked)} />
              <span>Write a transcript and count filler words. Your browser may send the audio to its maker (such as Google) to do this.</span>
            </label>
          )}
          <div className="row gap wrap">
            <button className="btn btn-primary" onClick={() => setPhase({ k: 'device' })}>
              Continue
            </button>
            <span className="muted small">{custom ? 'Custom timings. ' : ''}Video stays on this device and is gone when you leave the page.</span>
          </div>
        </div>
        {past.length > 0 && (
          <section>
            <h2>Past interviews</h2>
            {past.slice(0, 8).map((p) => {
              const got = p.answers.reduce((a, x) => a + x.checks.length, 0);
              return (
                <div key={p.id} className="report-row">
                  <strong>
                    {p.set} <span className="muted small">{new Date(p.startedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
                  </strong>
                  <div className="bar">
                    <div style={{ width: `${(got / (p.answers.length * CHECKS.length)) * 100}%` }} />
                  </div>
                  <span className="report-num">
                    {got}/{p.answers.length * CHECKS.length}
                  </span>
                </div>
              );
            })}
            <p className="muted small">Checks ticked in your own review.</p>
          </section>
        )}
      </div>
    );
  }

  if (phase.k === 'device') {
    return (
      <div className="page">
        <h1>Check your set-up</h1>
        <div className="iv-stage">
          <LiveVideo stream={stream} />
          <div>
            <ul className="howto">
              <li>Camera at eye level, light in front of you, plain background.</li>
              <li>Look at the lens, not at your own picture.</li>
              <li>One page of notes is fine for practice, but reading from them shows.</li>
              <li>Once you start, each question moves on by itself. No pausing.</li>
            </ul>
            {camNote && <p className="note">{camNote}</p>}
            <div className="row gap wrap">
              {!stream && (
                <button className="btn btn-primary" onClick={openCamera}>
                  Turn on camera
                </button>
              )}
              <button className={'btn' + (stream ? ' btn-primary' : '')} onClick={begin}>
                {stream ? 'Start interview' : 'Start without a camera'}
              </button>
              <button className="btn btn-ghost" onClick={() => { release(); setPhase({ k: 'setup' }); }}>
                Back
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (phase.k === 'review') {
    const update = (q: Question, id: string) => setTakes((ts) => ts.map((t) => (t.q === q ? { ...t, checks: t.checks.includes(id) ? t.checks.filter((c) => c !== id) : [...t.checks, id] } : t)));
    return (
      <div className="page">
        <h1>Review your answers</h1>
        <p className="lede">Watch each one once and tick only what you can see on the video. The boxes left empty are what to work on next.</p>
        {takes.map((t, n) => {
          const s = speechStats(t.transcript, t.seconds);
          return (
            <section key={n} className="card">
              <span className="tag">{t.q.topic}</span>
              <h2 style={{ margin: '6px 0 10px' }}>{fillEmployer(t.q.text, employer)}</h2>
              <div className="iv-stage">
                {t.url ? <video src={t.url} controls playsInline className="iv-video" /> : <div className="iv-video iv-off">No recording</div>}
                <div>
                  <p className="small" style={{ marginTop: 0 }}>
                    <strong>{clock(t.seconds)}</strong> of {clock(answer)} used
                    {t.seconds < answer * 0.4 && ' · short: add more on what you did'}
                    {s.words > 0 && (
                      <>
                        {' '}· {s.words} words, {s.perMinute} a minute (120 to 160 is comfortable)
                        {s.fillers.length > 0 && <> · fillers: {s.fillers.slice(0, 4).map(([w, c]) => `“${w}” ×${c}`).join(', ')}</>}
                      </>
                    )}
                  </p>
                  {CHECKS.map(([id, label]) => (
                    <label key={id} className="iv-check">
                      <input type="checkbox" checked={t.checks.includes(id)} onChange={() => update(t.q, id)} /> {label}
                    </label>
                  ))}
                </div>
              </div>
              <div className="mcq-explain">{fillEmployer(t.q.tip, employer)}</div>
              {t.transcript && (
                <details>
                  <summary className="small">Transcript</summary>
                  <p className="small">{t.transcript}</p>
                </details>
              )}
            </section>
          );
        })}
        <button className="btn btn-primary" onClick={() => setPhase({ k: 'setup' })}>
          Done
        </button>
      </div>
    );
  }

  const q = questions[phase.i];
  return (
    <div className="page">
      <div className="runner-bar" style={{ padding: '0 0 10px' }}>
        <strong>
          Question {phase.i + 1} of {questions.length}
          {takesAllowed > 1 && <span className="muted"> · take {phase.take} of {takesAllowed}</span>}
        </strong>
        <button className="btn btn-small btn-ghost" onClick={stopEarly}>
          Stop interview
        </button>
      </div>
      <h1 className="iv-question">{fillEmployer(q.text, employer)}</h1>
      <div className="iv-stage">
        <div className={phase.k === 'answer' && stream ? 'iv-rec' : ''}>
          <LiveVideo stream={stream} />
        </div>
        <div>
          {phase.k === 'prep' && (
            <div key={`p${phase.i}-${phase.take}`}>
              {phase.i < (set.untimedPrep ?? 0) ? (
                <p className="game-prompt" style={{ textAlign: 'left' }}>
                  No preparation clock on this one. Start when you are ready.
                </p>
              ) : (
                <Countdown seconds={prep} warnAt={5} label="to prepare, then recording starts" onEnd={() => startAnswer(phase.i, phase.take)} />
              )}
              <button className="btn btn-primary" onClick={() => startAnswer(phase.i, phase.take)}>
                Start answering now
              </button>
            </div>
          )}
          {phase.k === 'answer' && (
            <div key={`a${phase.i}-${phase.take}`}>
              <Countdown seconds={answer} label={stream ? 'left, recording' : 'left'} onEnd={() => void stopAnswer(phase.i, phase.take)} />
              <button className="btn btn-primary" onClick={() => void stopAnswer(phase.i, phase.take)}>
                Finish answer
              </button>
            </div>
          )}
          {phase.k === 'between' && (
            <div>
              <p>Keep that take, or use another? Only your last take is kept.</p>
              <div className="row gap wrap">
                <button className="btn btn-primary" onClick={() => nextQuestion(phase.i)}>
                  Keep it
                </button>
                <button className="btn" onClick={() => setPhase({ k: 'prep', i: phase.i, take: phase.take + 1 })}>
                  Try again
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
