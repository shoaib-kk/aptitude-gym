import { useState } from 'react';
import type { GameModule, ViewProps } from '../types';
import { makeRng } from '../../lib/rng';
import { useKeys } from '../../lib/hooks';
import { db } from '../../lib/db';
import { FaceSvg, type Emotion, type Look } from './FaceSvg';

export const BASIC6: Emotion[] = ['happiness', 'sadness', 'anger', 'fear', 'surprise', 'disgust'];
export const ALL8: Emotion[] = [...BASIC6, 'contempt', 'neutral'];

export const WORDS: Record<Emotion, string[]> = {
  happiness: ['Happy', 'Joyful', 'Delighted'],
  sadness: ['Sad', 'Unhappy', 'Downcast'],
  anger: ['Angry', 'Annoyed', 'Furious'],
  fear: ['Afraid', 'Scared', 'Frightened'],
  surprise: ['Surprised', 'Astonished', 'Startled'],
  disgust: ['Disgusted', 'Repulsed', 'Revolted'],
  contempt: ['Contemptuous', 'Scornful', 'Disdainful'],
  neutral: ['Neutral', 'Expressionless', 'Blank'],
};

/** Close pairs that people mix up: no-match items at higher levels use these. */
const CLOSE: Record<Emotion, Emotion[]> = {
  fear: ['surprise', 'sadness'],
  surprise: ['fear'],
  disgust: ['anger', 'contempt'],
  anger: ['disgust'],
  contempt: ['neutral', 'disgust', 'happiness'],
  neutral: ['contempt', 'sadness'],
  sadness: ['fear', 'neutral'],
  happiness: ['contempt', 'surprise'],
};

/** Emotion names and aliases accepted at the start of a photo's file name. */
export const PHOTO_ALIASES: Record<Emotion, string[]> = {
  happiness: ['happiness', 'happy', 'joy'],
  sadness: ['sadness', 'sad'],
  anger: ['anger', 'angry', 'mad'],
  fear: ['fear', 'fearful', 'afraid', 'scared'],
  surprise: ['surprise', 'surprised'],
  disgust: ['disgust', 'disgusted'],
  contempt: ['contempt'],
  neutral: ['neutral', 'calm'],
};

export function emotionFromFilename(name: string): Emotion | null {
  const base = name.toLowerCase().replace(/\.[a-z0-9]+$/, '');
  for (const e of ALL8) {
    if (PHOTO_ALIASES[e].some((a) => base === a || new RegExp(`^${a}([^a-z]|$)`).test(base))) return e;
  }
  return null;
}

// ---- Imported photos (kept in IndexedDB on this device only) ----

export interface Photo {
  id: number;
  emotion: Emotion;
  url: string;
}
let photoBank: Photo[] = [];

export type FaceSource = 'drawn' | 'mixed' | 'photos';
export function getFaceSource(): FaceSource {
  try {
    const v = globalThis.localStorage?.getItem('faces.source');
    return v === 'mixed' || v === 'photos' ? v : 'drawn';
  } catch {
    return 'drawn';
  }
}
export function setFaceSource(s: FaceSource) {
  try {
    globalThis.localStorage?.setItem('faces.source', s);
  } catch {
    /* storage blocked: the choice lasts this session only */
  }
}

export async function loadPhotoBank(): Promise<Photo[]> {
  photoBank.forEach((p) => URL.revokeObjectURL(p.url));
  try {
    const rows = await db.faces.toArray();
    photoBank = rows.map((r) => ({ id: r.id!, emotion: r.emotion as Emotion, url: URL.createObjectURL(r.blob) }));
  } catch {
    photoBank = [];
  }
  return photoBank;
}

// ---- Game ----

export interface FaceItem {
  emotion: Emotion;
  intensity: number;
  word: string;
  wordEmotion: Emotion;
  match: boolean;
  look: Look;
  photo?: { id: number; url: string };
  level: number;
}

const LEVELS = [
  { set: BASIC6, lo: 1, hi: 1, words: 1, close: 0.2 },
  { set: BASIC6, lo: 0.85, hi: 1, words: 1, close: 0.35 },
  { set: ALL8, lo: 0.7, hi: 1, words: 2, close: 0.5 },
  { set: ALL8, lo: 0.55, hi: 0.9, words: 2, close: 0.6 },
  { set: ALL8, lo: 0.4, hi: 0.75, words: 3, close: 0.75 },
  { set: ALL8, lo: 0.3, hi: 0.6, words: 3, close: 0.85 },
];

export function generateFace(level: number, seed: number): FaceItem {
  const rng = makeRng(seed);
  const spec = LEVELS[Math.min(LEVELS.length, Math.max(1, level)) - 1];
  const source = getFaceSource();
  let photo: FaceItem['photo'];
  let emotion: Emotion;
  const usePhoto = photoBank.length > 0 && (source === 'photos' || (source === 'mixed' && rng.chance(0.5)));
  if (usePhoto) {
    const ph = rng.pick(photoBank);
    photo = { id: ph.id, url: ph.url };
    emotion = ph.emotion;
  } else emotion = rng.pick(spec.set);
  const intensity = photo ? 1 : spec.lo + rng.next() * (spec.hi - spec.lo);
  const match = rng.chance(0.5);
  let wordEmotion = emotion;
  if (!match) {
    const close = CLOSE[emotion].filter((e) => spec.set.includes(e));
    wordEmotion =
      close.length && rng.chance(spec.close) ? rng.pick(close) : rng.pick(spec.set.filter((e) => e !== emotion));
  }
  const word = WORDS[wordEmotion][rng.int(0, spec.words - 1)];
  const look: Look = { skin: rng.int(0, 5), hair: rng.int(0, 5), hairStyle: rng.int(0, 3), width: 0.92 + rng.next() * 0.14, eye: rng.int(0, 3) };
  return { emotion, intensity, word, wordEmotion, match, look, photo, level };
}

function View({ item, submit, active, reveal }: ViewProps<FaceItem, boolean>) {
  const [chosen, setChosen] = useState<boolean | null>(null);
  const choose = (v: boolean) => {
    if (!active) return;
    setChosen(v);
    submit(v);
  };
  useKeys(active, { f: () => choose(true), j: () => choose(false) });
  const frame = reveal ? (reveal.correct ? ' good' : ' bad') : '';
  return (
    <div className="faces">
      <div className={'face-frame' + frame}>
        {item.photo ? <img src={item.photo.url} alt="A face" /> : <FaceSvg emotion={item.emotion} intensity={item.intensity} look={item.look} size={250} />}
      </div>
      <div className="face-word">{item.word}</div>
      <div className="tally-buttons" style={{ marginTop: 4 }}>
        <button
          className={'btn btn-big' + (reveal && item.match ? ' btn-good' : reveal && chosen === true ? ' btn-bad' : '')}
          onClick={() => choose(true)}
          disabled={!active}
        >
          Match <kbd>F</kbd>
        </button>
        <button
          className={'btn btn-big' + (reveal && !item.match ? ' btn-good' : reveal && chosen === false ? ' btn-bad' : '')}
          onClick={() => choose(false)}
          disabled={!active}
        >
          No match <kbd>J</kbd>
        </button>
      </div>
    </div>
  );
}

export const faceMatch: GameModule<FaceItem, boolean> = {
  id: 'face-match',
  name: 'Face Match',
  section: 'perceiving',
  family: 'emotional',
  blurb: 'A face and an emotion word: do they match? 3 seconds each.',
  howTo: [
    'Look at the face and the word. Press Match if the face shows that emotion, No match if it does not.',
    'Keys: F for Match, J for No match. Keep a finger on each.',
    'You see right or wrong straight away. It gets harder: subtler expressions and close pairs like fear and surprise.',
    '30 rounds × 3 seconds.',
  ],
  fidelityNote:
    'The faces here are drawn, which is easier than the real photos. Import your own labelled photos on the Face photos page to practise on real faces.',
  config: { rounds: 30, perRoundSeconds: 3, maxLevel: 6 },
  generate: generateFace,
  View,
  score: (item, a) => {
    const correct = a === item.match;
    return {
      points: correct ? 1 : 0,
      correct,
      detail: { emotion: item.emotion, wordEmotion: item.wordEmotion, match: item.match, said: a ?? null, photo: !!item.photo },
    };
  },
  testLevel: (round) => Math.min(6, 1 + Math.floor(round / 5)),
  prompt: (item) => `${item.emotion}${item.photo ? ' (photo)' : ` @${item.intensity.toFixed(2)}`} / "${item.word}"`,
  answerText: (_item, a) => (a == null ? 'no answer' : a ? 'match' : 'no match'),
  Review: ({ item, answer }) => (
    <div className="row gap">
      <div style={{ width: 70 }}>
        {item.photo ? (
          <img src={item.photo.url} alt="" width={70} />
        ) : (
          <FaceSvg emotion={item.emotion} intensity={item.intensity} look={item.look} size={70} />
        )}
      </div>
      <span className="small">
        Face: <strong>{item.emotion}</strong> · word: <strong>{item.word}</strong> → {item.match ? 'Match' : 'No match'}
        {answer == null ? ' · you: no answer' : answer !== item.match ? ` · you: ${answer ? 'Match' : 'No match'}` : ''}
      </span>
    </div>
  ),
  liveFeedbackInTest: true,
  feedbackMs: 350,
};
