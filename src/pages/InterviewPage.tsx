import { useEffect, useRef, useState } from 'react';
import { CHECKS, draw, fillEmployer, PRACTICE, SETS, speechStats, type InterviewSet, type Question } from '../interview/questions';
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
  | { k: 'details' }
  | { k: 'device' }
  | { k: 'practised' }
  | { k: 'attempts' }
  | { k: 'ready' }
  | { k: 'count'; i: number; take: number }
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

/** 3, 2, 1 before the recording starts. */
function CountIn({ onEnd }: { onEnd: () => void }) {
  const [n, setN] = useState(3);
  const cb = useRef(onEnd);
  cb.current = onEnd;
  useEffect(() => {
    const t = window.setTimeout(() => (n > 1 ? setN(n - 1) : cb.current()), 1000);
    return () => window.clearTimeout(t);
  }, [n]);
  return (
    <div className="iv-countin" role="status">
      <span>{n}</span>
      Recording starts
    </div>
  );
}

/** Moves with your voice, so you can tell that the microphone works. */
function MicMeter({ stream }: { stream: MediaStream }) {
  const [level, setLevel] = useState(0);
  const [heard, setHeard] = useState(false);
  useEffect(() => {
    if (!stream.getAudioTracks().length || typeof AudioContext === 'undefined') return;
    const ctx = new AudioContext();
    const an = ctx.createAnalyser();
    an.fftSize = 512;
    ctx.createMediaStreamSource(stream).connect(an);
    const buf = new Uint8Array(an.fftSize);
    const id = window.setInterval(() => {
      an.getByteTimeDomainData(buf);
      const v = Math.min(1, Math.sqrt(buf.reduce((a, x) => a + ((x - 128) / 128) ** 2, 0) / buf.length) * 5);
      setLevel(v);
      if (v > 0.15) setHeard(true);
    }, 80);
    return () => {
      window.clearInterval(id);
      void ctx.close();
    };
  }, [stream]);
  return (
    <div className="mic">
      <span className="small">{heard ? '✓ Microphone works' : 'Say something to test your microphone'}</span>
      <div className="bar">
        <div style={{ width: `${level * 100}%` }} />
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
  const [practising, setPractising] = useState(false);
  const [practiceTake, setPracticeTake] = useState<Take | null>(null);
  const practiceNo = useRef(0);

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
    document.body.classList.toggle('in-test', phase.k !== 'setup' && phase.k !== 'review');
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
    setPractising(false);
    setPracticeTake(null);
    setQuestions(draw(set));
    setPhase({ k: 'prep', i: 0, take: 1 });
  };

  const practise = () => {
    setPractising(true);
    setPracticeTake(null);
    setQuestions([PRACTICE[practiceNo.current++ % PRACTICE.length]]);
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
    if (practising) {
      setPracticeTake(t);
      setPhase({ k: 'practised' });
      return;
    }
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
    setPhase({ k: takes.length && !practising ? 'review' : 'setup' });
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
            <button className="btn btn-primary" onClick={() => setPhase({ k: 'details' })}>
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

  if (phase.k === 'details') {
    const n = set.topics.length;
    return (
      <div className="exam-page">
        <div className="exam-sheet">
          <h1>{employer.trim() || 'Your'} video interview</h1>
          <dl className="iv-facts">
            <dt>Questions</dt>
            <dd>{n} recorded video answers</dd>
            <dt>Each answer</dt>
            <dd>Up to {answer >= 60 ? `${answer / 60} minutes` : `${answer} seconds`}</dd>
            <dt>Allow about</dt>
            <dd>{Math.ceil((n * (prep + answer)) / 60 / 5) * 5} minutes</dd>
          </dl>
          <p className="muted">Next: a camera and microphone check, then practice questions if you want them.</p>
          <div className="row gap wrap">
            <button className="btn btn-primary btn-big" onClick={() => setPhase({ k: 'device' })}>
              Continue
            </button>
            <button className="btn btn-ghost" onClick={() => setPhase({ k: 'setup' })}>
              Back
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase.k === 'device') {
    return (
      <div className="exam-page">
        <div className="exam-sheet wide">
          <h1>Check your camera and microphone</h1>
          <div className="iv-stage">
            <div>
              <LiveVideo stream={stream} />
              {stream && <MicMeter stream={stream} />}
            </div>
            <div>
              <ul className="howto">
                <li>Camera at eye level, light in front of you, plain background.</li>
                <li>Look at the lens, not at your own picture.</li>
                <li>Practice questions are never kept, so use one to check your sound and framing.</li>
              </ul>
              {camNote && <p className="note">{camNote}</p>}
              <div className="iv-actions">
                {!stream && (
                  <button className="btn btn-primary btn-big" onClick={openCamera}>
                    Turn on camera
                  </button>
                )}
                <button className={'btn btn-big' + (stream ? ' btn-primary' : '')} onClick={practise}>
                  Try a practice question
                </button>
                <button className="btn btn-big" onClick={() => setPhase({ k: 'attempts' })}>
                  Continue without practising
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (phase.k === 'practised') {
    return (
      <div className="exam-page">
        <div className="iv-ribbon">Practice mode: nobody sees this</div>
        <div className="exam-sheet">
          <h1>Watch your practice answer</h1>
          {practiceTake?.url ? <video src={practiceTake.url} controls playsInline className="iv-video" /> : <div className="iv-video iv-off">No recording: the camera was off</div>}
          <div className="row gap wrap" style={{ marginTop: 18 }}>
            <button className="btn btn-big" onClick={practise}>
              Do another practice question
            </button>
            <button className="btn btn-primary btn-big" onClick={() => setPhase({ k: 'attempts' })}>
              Finish practising
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase.k === 'attempts') {
    return (
      <div className="exam-page">
        <div className="exam-sheet">
          <h1>{takesAllowed === 1 ? 'You have one attempt at each question' : `You have ${takesAllowed} attempts at each question`}</h1>
          <p className="lede">
            {takesAllowed === 1 ? 'Your answer is submitted as soon as you finish, or when the time runs out.' : 'You can watch each attempt and keep it, or record again. Only the last one is submitted.'} You cannot go back to a question.
          </p>
          <button className="btn btn-primary btn-big" onClick={() => setPhase({ k: 'ready' })}>
            Continue
          </button>
        </div>
      </div>
    );
  }

  if (phase.k === 'ready') {
    return (
      <div className="exam-page">
        <div className="exam-sheet">
          <h1>Your interview is ready</h1>
          <p className="lede">
            {set.untimedPrep ? `The first ${set.untimedPrep} questions have no preparation clock. The rest give you ${prep} seconds.` : `You get ${prep} seconds to prepare for each question.`} Then recording starts by itself.
          </p>
          <button className="btn btn-primary btn-big" onClick={begin}>
            Start now
          </button>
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
  const last = takes.find((t) => t.q === q);
  return (
    <div className="exam-page">
      {practising && <div className="iv-ribbon">Practice mode: nobody sees this</div>}
      <div className="exam-bar">
        <span className="exam-level">
          {practising ? 'Practice question' : `Question ${phase.i + 1} of ${questions.length}`}
          {takesAllowed > 1 && !practising && (
            <span className="muted small">
              {' '}
              attempt {phase.take} of {takesAllowed}
            </span>
          )}
        </span>
        <button className="btn btn-small btn-ghost" onClick={stopEarly}>
          {practising ? 'Leave practice' : 'Leave interview'}
        </button>
      </div>
      <div className="iv-top" key={`${phase.k}${phase.i}-${phase.take}`}>
        {phase.k === 'prep' &&
          (!practising && phase.i < (set.untimedPrep ?? 0) ? (
            <p className="iv-free">No preparation clock on this one. Start when you are ready.</p>
          ) : (
            <Countdown seconds={prep} warnAt={5} label="Time to prepare" onEnd={() => setPhase({ k: 'count', i: phase.i, take: phase.take })} />
          ))}
        {phase.k === 'count' && <p className="iv-free">Get ready</p>}
        {phase.k === 'answer' && <Countdown seconds={answer} label="Time left to answer" onEnd={() => void stopAnswer(phase.i, phase.take)} />}
        {phase.k === 'between' && <p className="iv-free">Attempt {phase.take} recorded</p>}
      </div>
      <div className="iv-room">
        <h1 className="iv-question">{fillEmployer(q.text, employer)}</h1>
        <div>
          <div className={'iv-frame' + (phase.k === 'answer' ? ' iv-rec' : '')}>
            {phase.k === 'between' && last?.url ? <video src={last.url} controls playsInline className="iv-video" /> : <LiveVideo stream={stream} />}
            {phase.k === 'count' && <CountIn onEnd={() => startAnswer(phase.i, phase.take)} />}
            {phase.k !== 'between' && <span className={'iv-state' + (phase.k === 'answer' ? ' on' : '')}>{phase.k === 'answer' ? (stream ? 'Recording' : 'Answering, camera off') : 'Not recording'}</span>}
          </div>
          <div className="iv-actions row">
            {phase.k === 'prep' && (
              <button className="btn btn-primary btn-big" onClick={() => setPhase({ k: 'count', i: phase.i, take: phase.take })}>
                Start recording
              </button>
            )}
            {phase.k === 'answer' && (
              <button className="btn btn-primary btn-big" onClick={() => void stopAnswer(phase.i, phase.take)}>
                Done answering
              </button>
            )}
            {phase.k === 'between' && (
              <>
                <button className="btn btn-primary btn-big" onClick={() => nextQuestion(phase.i)}>
                  Submit this answer
                </button>
                <button className="btn btn-big" onClick={() => setPhase({ k: 'prep', i: phase.i, take: phase.take + 1 })}>
                  Try again
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
