import type { ComponentType } from 'react';

export type GameId =
  | 'token-tally'
  | 'bubble-sums'
  | 'turn-copy'
  | 'pack-it'
  | 'slide-path'
  | 'red-pen'
  | 'face-match'
  | 'feeling-forecast'
  | 'best-response'
  | 'basics-40'
  | 'basics-8'
  // interview-platform games
  | 'number-pick'
  | 'shape-spin'
  | 'digit-recall'
  | 'ring-back'
  | 'odd-one-out'
  | 'path-slide'
  | 'light-sum'
  | 'picture-slide'
  | 'face-name'
  | 'red-dot'
  | 'two-ways'
  // reasoning tests
  | 'data-desk'
  | 'pattern-grid'
  | 'logic-room'
  | 'switch-box'
  | 'grid-gap'
  | 'fine-print'
  // trading-firm tests
  | 'next-number'
  | 'odds-on'
  | 'quick-80'
  | 'code-match'
  | 'rule-flip'
  | 'pin-code'
  | 'number-box'
  | 'sky-tower'
  | 'shape-shift'
  | 'figure-out'
  | 'balloon-bank'
  | 'dial-stop'
  // workplace judgement
  | 'work-call'
  | 'most-least';

/** Score-report sections, mirroring the real report's sub-scores. */
export type Section =
  | 'numerical'
  | 'problem'
  | 'verbal'
  | 'perceiving'
  | 'understanding'
  | 'managing'
  | 'basic'
  | 'arithmetic'
  | 'memory'
  | 'spatial'
  | 'attention'
  | 'reasoning'
  | 'trading'
  | 'reaction'
  | 'judgement';

export type Family = 'cognitive' | 'emotional' | 'basic' | 'platform' | 'reasoning' | 'trading' | 'workplace';

/**
 * drill    – endless, adaptive level, feedback on
 * timed    – one run with the real round count and timers, feedback on
 * test     – one run inside a battery: real timers, no feedback for cognitive games
 * tutorial – 2-3 untimed practice items with feedback
 */
export type Mode = 'drill' | 'timed' | 'test' | 'tutorial';

export interface GameConfig {
  /** Items per run. Ignored when openEnded (run ends on totalSeconds). */
  rounds: number;
  /** Per-item limit in seconds; an array is a per-round schedule. */
  perRoundSeconds?: number | number[];
  /** Whole-run limit in seconds. */
  totalSeconds?: number;
  /** Keep serving items until totalSeconds runs out ("as many puzzles as possible"). */
  openEnded?: boolean;
  maxLevel: number;
  /**
   * Adaptive ladder in every mode: a right answer moves up two levels, a wrong one or a timeout moves down one.
   * Timed and test runs then score the highest level won, not the number of items finished.
   */
  ladder?: boolean;
  /** Ladder games: seconds allowed for one item at this level. */
  levelSeconds?(level: number): number;
  /** Timed and test runs: skipped items come round again once, after the last one. */
  revisit?: boolean;
}

export interface Outcome {
  points: number;
  correct: boolean;
  detail?: Record<string, unknown>;
}

export interface ViewProps<I, A> {
  item: I;
  /** Latest partial answer; scored if the timer runs out. */
  report: (answer: A) => void;
  /** Final answer for this item. */
  submit: (answer: A) => void;
  /** False once the item is answered or timed out: lock input. */
  active: boolean;
  /** Set after answering when feedback is allowed: the view may colour itself. */
  reveal: Outcome | null;
  /** Untimed tutorial item. */
  practice: boolean;
  /** Per-action feedback allowed while playing (off for cognitive games in Test mode). */
  feedback: boolean;
  /** The runner is paused on this answered item until "Next": show the explanation. */
  review: boolean;
  /** Stop the clocks while something is being shown to memorise (true), then start them again (false). */
  hold: (on: boolean) => void;
}

export interface ReviewProps<I, A> {
  item: I;
  answer: A | undefined;
  outcome: Outcome;
}

export interface GameModule<I = any, A = any> {
  id: GameId;
  /** Our own name for the game. */
  name: string;
  section: Section;
  family: Family;
  /** One line: what you do. */
  blurb: string;
  /** Tutorial bullets. */
  howTo: string[];
  config: GameConfig;
  generate(level: number, seed: number): I;
  /** For streams, where an item depends on the one before it. Used in place of generate after the first item. */
  follow?(level: number, seed: number, prev: I): I;
  /** Looping example on the instructions screen: says the answer in words where the view cannot show it. */
  demoAnswer?(item: I): string;
  /** How long the example needs before its answer is shown, in ms. */
  demoMs?: number;
  /** The example only moves while the view is active (go/no-go streams). */
  demoActive?: boolean;
  /** No right answers: results show only the review, never accuracy or a percentile. */
  unscored?: boolean;
  /** True for an answer that means "skip". */
  isSkip?(answer: A | undefined): boolean;
  View: ComponentType<ViewProps<I, A>>;
  score(item: I, answer: A | undefined, ms: number, timedOut: boolean): Outcome;
  /** Short text for the item log. */
  prompt(item: I): string;
  answerText(item: I, answer: A | undefined): string;
  /** Answer review after the run. Defaults to prompt / your answer / result. */
  Review?: ComponentType<ReviewProps<I, A>>;
  /** Extra points for a streak of correct answers (streak includes this item). */
  bonus?(streak: number): number;
  /** Level for round r of a timed or test run (difficulty rises through the run). */
  testLevel?(round: number, rounds: number): number;
  /** ms to show feedback before the next item. */
  feedbackMs?: number;
  /** Emotional games give live feedback even in Test mode. */
  liveFeedbackInTest?: boolean;
  /** In drill/tutorial, wait for "Next" after feedback (for games whose feedback is the lesson). */
  explainAfter?: boolean;
  /** Short note shown in the game's intro about how faithful the copy is. */
  fidelityNote?: string;
  /** Where candidates have reported this format. */
  seenAt?: string;
}

export interface ItemRecord<I = unknown, A = unknown> {
  round: number;
  level: number;
  seed: number;
  item: I;
  answer: A | undefined;
  outcome: Outcome;
  ms: number;
  timedOut: boolean;
}

export interface RunResult {
  runId: string;
  gameId: GameId;
  mode: Mode;
  startedAt: number;
  endedAt: number;
  score: number;
  items: ItemRecord[];
  correct: number;
  avgMs: number;
  batteryId?: string;
}
