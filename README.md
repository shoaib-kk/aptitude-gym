# Aptitude Gym

A practice trainer for the online assessments Australian employers use: interview-platform games, one-way video
interviews, cognitive and emotional-intelligence games, workplace judgement, reasoning, trading-firm tests and a
basic-skills test, with an endless adaptive drill, a full exam-conditions test mode and
per-game stats. Single-page app, no backend: everything is stored in the browser (IndexedDB).

**Play it: https://shoaib-kk.github.io/aptitude-gym/**

Unofficial practice tool, not affiliated with any test provider. It uses its own game names and
art, and no real screenshots, logos or assets.

## Run it

```sh
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests for the generators and content banks
npm run build      # typecheck + production build into dist/
npm run preview    # serve the built app
```

Node 20 or later.

## Deploy

Every push to `main` runs the tests, builds the app and publishes it to GitHub Pages
(`.github/workflows/pages.yml`). The build uses relative paths (`base: './'`) and a hash router, so
`dist/` works from any sub-path or static host.

Never commit face photos. Imported photos live only in the browser that imported them, and
`.gitignore` blocks image files.

## Games

| Here | Trains | Section | Real-test format it mirrors |
|---|---|---|---|
| Token Tally | numerical comparison | Numerical | 35 rounds × 5 s, pick the bigger set or equal |
| Bubble Sums | mental arithmetic | Numerical | 10 rounds × 20 s, pop every bubble equal to the target |
| Turn & Copy | spatial memory + rotation | Problem solving | 9 rounds in about 3 min, copy a pattern turned 0–270° |
| Pack It | spatial assembly | Problem solving | 3 min open-ended, fill the outline with pieces |
| Slide Path | planning | Problem solving | 7 puzzles in 7 min, marbles slide until blocked |
| Red Pen | proofreading | Verbal | 5 passages × 60 s, click each error |
| Face Match | perceiving emotions | Perceiving | 30 items × 3 s, does the word match the face? |
| Feeling Forecast | understanding emotions | Understanding | 20 items × 20 s, how will this person feel? |
| Best Response | managing emotions | Managing | 15 items × 30 s, most effective response |
| Number Pick | mental arithmetic | Interview platform | 3 min, levels 1-100, 25 s a level |
| Shape Spin | mental rotation | Interview platform | 3.3 min, 15-20 s a level |
| Digit Recall | working memory | Interview platform | 3 min, 12 s a level, backwards from level 31 |
| Ring Back | n-back memory | Interview platform | 3 min, 4 s a ring, 2-back from level 21 |
| Odd One Out | visual search | Interview platform | 3 min, 6 to 30 shapes |
| Path Slide | spatial planning | Interview platform | 5 min, 3×3 to 4×4 sliding path |
| Light Sum | order and running total | Interview platform | 3 min |
| Picture Slide | visual memory | Interview platform | 7 min, sliding picture puzzle |
| Face Name | emotion recognition | Interview platform | 40 faces × 6 s, eight labels |
| Red Dot | impulse control | Interview platform | 2 min go/no-go |
| Most and Least | situational judgement | Workplace | 12 scenarios, mark most and least effective |
| Work Call | situational judgement | Workplace | 12 scenarios, rank four responses |
| Two Ways | work-style choices | Interview platform | 50 forced choices in 5 min, no right answers |
| Fine Print | verbal reasoning | Reasoning | 16 statements × 45 s, true / false / cannot say |
| Data Desk | tables, percentages, GST | Reasoning | 12 questions × 75 s |
| Pattern Grid | abstract matrices | Reasoning | 15 grids × 40 s |
| Logic Room | ordering, truth, syllogisms | Reasoning | 10 puzzles × 90 s |
| Switch Box | deductive codes | Reasoning | 6 min open-ended |
| Grid Gap | Latin squares | Reasoning | 6 min open-ended |
| Next Number | sequences | Trading | 26 in 25 min, five options, +1/−1/skip and return |
| Odds On | probability, expected value | Trading | 20 × 90 s, pick the closest, +1/−1/skip |
| Quick 80 | arithmetic | Trading | 80 in 8 min, no skipping |
| Balloon Bank, Sky Tower, Shape Shift, Code Match, Pin Code, Number Box, Figure Out, Rule Flip, Dial Stop | nine short games | Trading | see each game's page |
| Basics 40 / 8-minute | maths, grammar, spelling, meaning | Basic skills | 40 questions in 20 min / 16 in 8 min |

Every timer, round count and level ramp is a config value in that game's `index.tsx` (`config`,
`testLevel`). Where the real format is not public, the game says so in its intro (`fidelityNote`).

## Modes

- **Drill**: endless and adaptive. Three right in a row raises the level; two wrong lowers it. Feedback after every item.
- **Timed run**: one game with its real timers, plus feedback.
- **Test mode**: pick a battery → landing page with an event ID → device check → for each game a
  required tutorial, then one timed run. No pause, no score or right/wrong during the cognitive games.
  Ends in a score report with section bars.
- **Test mode, interview-platform batteries** (`platform: true`): section intro → what the games look at → game list →
  instructions with a looping example → game → back to the list. The game screen shows only the level, the clock, the
  level bar and a pause button, then a bare Correct or Incorrect. Your results come at the end.

- **Ladder games** (`config.ladder`): a right answer goes up two levels, a wrong one or a timeout goes down one, in every mode. The score is
  the highest level won.
- **Video interview**: overview → camera and mic check → unlimited practice questions under a blue ribbon → attempts screen →
  question on the left, camera on the right, prep clock, 3-second count-in, answer clock. Automatic recording, limited takes, playback and a self-check for each answer. Video
  stays in memory and is dropped when you leave the page. The optional transcript uses the browser's speech recognition,
  which may send audio to the browser's maker.

## “vs your history”

Percentiles compare a run with **your own** earlier timed runs and tests of the same game:
`(runs below + half the ties) / runs`. A game needs 5 earlier runs before it gets one, and is marked
an early estimate under 20. They are not norm-group percentiles, and the app never claims they are.

## Layout

```
src/
  lib/        rng (seeded mulberry32), db (Dexie), history, batteries, hooks, router
  runner/     GameRunner (timers, adaptivity, logging), RunSummary
  games/      one folder per game: gen.ts (pure generator), index.tsx (module + view)
  data/       JSON banks: red-pen, feeling-forecast, best-response, verbal, work-call (options listed best first)
  interview/  question bank, employer-style sets, speech stats
  pages/      Home, Video interview, Drill, Test mode, Score report, Stats, Notes, Face photos
  tests/      vitest: generators, banks, maths keys
```

Every item comes from `generate(level, seed)`, so any run can be replayed from its seed (“Replay a seed”
on a game's page).

## Content

The passages, scenarios and verbal questions in `src/data` were written for this app. The EI items
have one keyed answer each, with a one-line reason shown after you answer; they reflect common EI
test logic, not any provider's scoring key.

## Face photos

Face Match draws its faces by default. To practise on real expressions, import labelled photos on the
**Face photos** page (file names start with the emotion, e.g. `fear_012.jpg`). Most expression datasets
are licensed for research or personal use only: keep them out of public repos and out of videos.
