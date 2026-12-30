import Dexie, { type Table } from 'dexie';
import type { GameId, Mode } from '../games/types';

/** One answered item: the stats page is built from these. */
export interface ItemLog {
  id?: number;
  runId: string;
  gameId: GameId;
  mode: Mode;
  round: number;
  level: number;
  seed: number;
  prompt: string;
  answer: string;
  correct: boolean;
  points: number;
  ms: number;
  timedOut: boolean;
  detail?: Record<string, unknown>;
  ts: number;
}

/** One finished run of one game. Timed and test runs feed "vs your history". */
export interface RunLog {
  id: string;
  gameId: GameId;
  mode: Mode;
  batteryId?: string;
  batterySession?: string;
  startedAt: number;
  endedAt: number;
  score: number;
  rounds: number;
  correct: number;
  avgMs: number;
}

export interface BatteryLog {
  id: string;
  batteryId: string;
  eventId: string;
  startedAt: number;
  endedAt: number;
  runIds: string[];
  completed: boolean;
}

/** One practice video interview: self-review only, never the video itself. */
export interface InterviewLog {
  id: string;
  set: string;
  employer: string;
  startedAt: number;
  answers: { question: string; topic: string; seconds: number; limit: number; words: number; checks: string[] }[];
}

/** A face photo the user imported for Face Match. Kept on this device only. */
export interface FaceImage {
  id?: number;
  emotion: string;
  name: string;
  blob: Blob;
  addedAt: number;
}

class TrainerDB extends Dexie {
  items!: Table<ItemLog, number>;
  runs!: Table<RunLog, string>;
  batteries!: Table<BatteryLog, string>;
  faces!: Table<FaceImage, number>;
  interviews!: Table<InterviewLog, string>;

  constructor() {
    super('aptitude-gym');
    this.version(1).stores({
      items: '++id, runId, gameId, mode, ts',
      runs: 'id, gameId, mode, batterySession, startedAt',
      batteries: 'id, batteryId, startedAt',
      faces: '++id, emotion',
    });
    this.version(2).stores({ interviews: 'id, startedAt' });
  }
}

export const db = new TrainerDB();

/** True once we know IndexedDB is unusable (private mode, sandboxed frame): fall back to memory. */
let memoryOnly = false;
const mem = { items: [] as ItemLog[], runs: [] as RunLog[], batteries: [] as BatteryLog[], interviews: [] as InterviewLog[] };

async function guard<T>(fn: () => Promise<T>, fallback: () => T): Promise<T> {
  if (memoryOnly) return fallback();
  try {
    return await fn();
  } catch (err) {
    console.warn('IndexedDB unavailable, keeping this session in memory only', err);
    memoryOnly = true;
    return fallback();
  }
}

export function storageIsMemoryOnly(): boolean {
  return memoryOnly;
}

export const store = {
  addItems: (items: ItemLog[]) =>
    guard(
      async () => {
        await db.items.bulkAdd(items);
      },
      () => {
        mem.items.push(...items);
      },
    ),
  putRun: (run: RunLog) =>
    guard(
      async () => {
        await db.runs.put(run);
      },
      () => {
        mem.runs = mem.runs.filter((r) => r.id !== run.id).concat(run);
      },
    ),
  putBattery: (b: BatteryLog) =>
    guard(
      async () => {
        await db.batteries.put(b);
      },
      () => {
        mem.batteries = mem.batteries.filter((r) => r.id !== b.id).concat(b);
      },
    ),
  runs: (gameId?: GameId) =>
    guard(
      () => (gameId ? db.runs.where('gameId').equals(gameId).toArray() : db.runs.toArray()),
      () => (gameId ? mem.runs.filter((r) => r.gameId === gameId) : mem.runs.slice()),
    ),
  items: (gameId?: GameId) =>
    guard(
      () => (gameId ? db.items.where('gameId').equals(gameId).toArray() : db.items.toArray()),
      () => (gameId ? mem.items.filter((r) => r.gameId === gameId) : mem.items.slice()),
    ),
  batteries: () =>
    guard(
      () => db.batteries.toArray(),
      () => mem.batteries.slice(),
    ),
  putInterview: (v: InterviewLog) =>
    guard(
      async () => {
        await db.interviews.put(v);
      },
      () => {
        mem.interviews = mem.interviews.filter((r) => r.id !== v.id).concat(v);
      },
    ),
  interviews: () =>
    guard(
      () => db.interviews.toArray(),
      () => mem.interviews.slice(),
    ),
  exportAll: async () => ({
    app: 'aptitude-gym',
    version: 1,
    exportedAt: new Date().toISOString(),
    runs: await store.runs(),
    items: await store.items(),
    batteries: await store.batteries(),
    interviews: await store.interviews(),
  }),
  importAll: async (data: { runs?: RunLog[]; items?: ItemLog[]; batteries?: BatteryLog[]; interviews?: InterviewLog[] }) => {
    const items = (data.items ?? []).map(({ id: _id, ...rest }) => rest as ItemLog);
    await guard(
      async () => {
        await db.transaction('rw', db.runs, db.items, db.batteries, db.interviews, async () => {
          await db.runs.bulkPut(data.runs ?? []);
          await db.batteries.bulkPut(data.batteries ?? []);
          await db.interviews.bulkPut(data.interviews ?? []);
          await db.items.bulkAdd(items);
        });
      },
      () => {
        mem.runs.push(...(data.runs ?? []));
        mem.items.push(...items);
        mem.batteries.push(...(data.batteries ?? []));
        mem.interviews.push(...(data.interviews ?? []));
      },
    );
  },
  clearAll: () =>
    guard(
      async () => {
        await Promise.all([db.items.clear(), db.runs.clear(), db.batteries.clear(), db.interviews.clear()]);
      },
      () => {
        mem.items = [];
        mem.runs = [];
        mem.batteries = [];
        mem.interviews = [];
      },
    ),
};

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
