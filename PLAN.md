# Daily Chess Puzzle — Project Plan

A Wordle-style daily chess puzzle. Everyone gets the same puzzle each day, solves it in up to
5 of their own moves, has 3 lives, and shares an emoji result. Bright, playful, built for
phones first and still great on a big monitor.

Inspiration: Shredder's "Chess Puzzle of the Day" (daily puzzle, drag pieces, sometimes a
sequence of moves). We keep that core idea and add the daily-game layer: lives, streaks,
sharing, animations and rich feedback.

> Working name: **TBD** (kept in one constant, `APP_NAME` in `src/config.ts`, so it can be
> renamed in one place).

---

## 1. Decisions (confirmed)

| Topic         | Decision                                                                                                                |
| ------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Puzzle source | Lichess open puzzle database (CC0 / public domain), pre-selected by a script and shipped as static files                |
| Daily format  | **One puzzle per day** for everyone; difficulty rises through the week (easy Monday → "boss" Sunday)                    |
| Mistakes      | **3 lives.** A wrong move flashes red, shakes the board, snaps back, costs a heart. Lose all 3 → the solution plays out |
| Backend       | **None for v1.** Static site; streaks/stats live in the browser (`localStorage`)                                        |
| Max length    | At most **5 player moves** per puzzle (opponent replies are automatic)                                                  |

## 2. Tech stack

| Layer       | Choice                                                                  | Why                                                                                                                                         |
| ----------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Build       | **Vite + React 19 + TypeScript**                                        | Fast, simple static output                                                                                                                  |
| Chess rules | **chess.js**                                                            | Legal moves, check/mate detection, FEN/SAN/UCI                                                                                              |
| Board       | **react-chessboard** (MIT)                                              | Drag-and-drop + click-to-move, touch support, custom square styles for our highlights. (Avoid chessground and the Lichess piece sets: GPL.) |
| Styling     | **Tailwind CSS** + CSS variables for theme tokens                       | Fast iteration, easy dark mode                                                                                                              |
| Animation   | **Framer Motion** + **canvas-confetti**                                 | Shakes, bounces, modal transitions, win confetti                                                                                            |
| Sound       | Small Web Audio synth (no audio files)                                  | No licensing, tiny                                                                                                                          |
| PWA         | **vite-plugin-pwa**                                                     | "Add to Home Screen" on iPhone/Android, works offline                                                                                       |
| Tests       | **Vitest** (logic) + **Playwright** (e2e on iPhone + desktop viewports) |                                                                                                                                             |
| Hosting     | **GitHub Pages** via GitHub Actions                                     | Free, no extra accounts; repo already on GitHub                                                                                             |

## 3. How a puzzle works

Lichess puzzle record: `PuzzleId, FEN, Moves (UCI), Rating, RatingDeviation, Popularity,
NbPlays, Themes, GameUrl, OpeningTags`.

- The **first move in `Moves` is the opponent's** — it sets up the position. We animate it at
  the start ("Black just played …e5. Your move!").
- Then moves alternate: player, opponent, player… ending on a player move, so player moves =
  `moves.length / 2`.
  We only keep puzzles with **≤ 5 player moves**.
- **Checking a move:** the player's move must match the expected UCI move. Exception (same as
  Lichess): **any move that delivers checkmate is accepted** even if it isn't the listed one.
- After a correct move, the opponent's reply plays automatically after ~450 ms.
- Board is oriented so the **player's side is at the bottom**.
- Pawn promotion shows a picker (queen first).

### Game flow / state machine

```
loading → intro (opponent setup move animates)
        → awaitingMove ──correct──▶ opponentReply ──▶ awaitingMove … ──last move──▶ solved
                       └─wrong──▶ (lose heart, snap back) ──lives left──▶ awaitingMove
                                                          └─0 lives──▶ revealing ──▶ failed
```

Progress is saved after every move, so a refresh resumes mid-puzzle. Once solved/failed,
that day is locked (results screen + countdown to the next puzzle).

## 4. Daily selection

- **Puzzle number** = days since launch date (e.g. `#1` on launch day), using the player's
  **local date** (Wordle-style; everyone rolls over at their own midnight).
- A script pre-builds a **schedule** for ~2 years: `public/puzzles/<YYYY-MM-DD>.json`, one
  file per day, so the app only downloads today's puzzle. Solutions are lightly encoded
  (not real security — a curious person can still dig them out; fine for v1).

### Difficulty by weekday

| Day          | Lichess rating | Player moves |
| ------------ | -------------- | ------------ |
| Mon          | 800–1200       | 1–2          |
| Tue          | 1100–1400      | 1–2          |
| Wed          | 1300–1600      | 2–3          |
| Thu          | 1500–1800      | 2–3          |
| Fri          | 1700–2000      | 2–4          |
| Sat          | 1900–2200      | 3–5          |
| Sun ("Boss") | 2100+          | 3–5          |

**Quality filters:** Popularity ≥ 80, NbPlays ≥ 1000, RatingDeviation ≤ 80. Spread themes
(mate, fork, pin, sacrifice, endgame…) so the same theme isn't used two days in a row. Every
selected puzzle is re-played with chess.js by a validation script before it ships.

Header shows the challenge, e.g. **"White to move · Mate in 2 · ★★★☆☆"** (mate-in-N from the
Lichess themes; otherwise "Win material", "Find the best move", etc.).

## 5. UX & visual design

**Feel:** bright, friendly, a bit bouncy — closer to a mobile game than a chess club site.

- **Palette:** cheerful board (e.g. cream light squares + teal/violet dark squares), saturated
  accents; full **dark mode**. All colors as CSS variables (`--color-correct`,
  `--color-wrong`, `--sq-light`, …).
- **Correct move:** green glow on the target square, piece "pops", short chime, small toast
  ("Nice!", "Brilliant!").
- **Wrong move:** square flashes red, board shakes, heart cracks and disappears, low buzz,
  piece snaps back, phone vibrates where supported (Android; iOS Safari doesn't allow it).
  The page background briefly tints warm.
- **Solved:** confetti, board does a little victory bounce, results sheet slides up.
- **Failed:** calm "Here's how it goes" reveal, moves play out one by one with arrows.
- **Never color alone:** feedback also uses icons/animation; a **high-contrast/colorblind
  mode** swaps green/red for blue/orange (board and share grid).
- **Reduce motion** setting (and respects the OS `prefers-reduced-motion`).

### Screens & pieces of UI

- **Header:** logo/name, puzzle #, buttons for How to play, Stats, Settings.
- **Puzzle area:** challenge line, hearts (❤️❤️❤️), move progress dots (● ● ○ ○), board,
  "last move" highlight, legal-move dots on tap.
- **How to play** modal (auto-opens on first visit), with a tiny animated example.
- **Results / Stats** modal: solved or not, mistakes used, stats (played, solve %, current &
  best streak, histogram of mistakes 0/1/2/failed), **Share** button, countdown to next
  puzzle, link "See the original game on Lichess".
- **Settings:** dark mode, sound on/off, board theme (2–3 bright options), show coordinates,
  reduce motion, colorblind mode.

### Share text (copied, or native share sheet on phones)

```
<APP_NAME> #142 ♞ Mate in 3
🟩🟥🟩🟩  ❤️❤️🖤
🔥 Streak: 12
<site url>
```

One square per attempt in order: 🟩 correct move, 🟥 wrong move (⬛ for moves revealed after
failing).

### Responsive layout

- **Phone portrait (iPhone etc.):** stacked — header, challenge line + hearts, full-width
  board, controls. Board size = `min(viewport width − 16px gutters, available height)`. Safe-area
  insets for the notch/home bar. `touch-action: none` on the board so dragging doesn't scroll.
  **Tap-to-move** is the main input on touch (tap piece → tap square); drag also works.
- **Tablet / landscape:** board left, info panel right when there's room.
- **Desktop/monitor:** centered board up to ~640px, side panel with challenge, hearts, move list.
- Test viewports: iPhone SE (375×667), iPhone 15 (393×852), iPad (820×1180), 1440×900, 2560×1440.

### Accessibility

- Keyboard play: arrow keys to move a square cursor + Enter, **or** type a move ("Nf3").
- Screen-reader announcements for moves and results (`aria-live`).
- Contrast-checked colors; focus rings; all buttons labelled.

## 6. Folder structure (contract between workstreams)

```
/scripts/                 puzzle pipeline (Node + TS, run locally, not in the browser)
/public/puzzles/          generated daily files  YYYY-MM-DD.json
/src/
  config.ts               APP_NAME, LAUNCH_DATE, timings
  types.ts                shared types (Puzzle, GameState, GameAction, MoveAttempt, Stats, Settings)
  game/                   pure game engine (no React): reducer, move checking, solution playback
  lib/
    puzzles.ts            date → puzzle number → fetch + decode today's puzzle
    storage.ts            versioned localStorage (progress, stats, settings)
    stats.ts              streak + histogram math
    share.ts              share text + clipboard / navigator.share
    sound.ts              Web Audio effects
  components/
    board/                PuzzleBoard (wraps react-chessboard), PromotionPicker, highlights, animations
    ui/                   Button, Modal/Sheet, Hearts, ProgressDots, Toast, Countdown
  screens/                HowToPlay, Results, Stats, Settings
  styles/                 tokens.css (theme variables), tailwind setup
  App.tsx                 wires engine + board + screens
/tests/e2e/               Playwright
```

**Shared types are written first (Phase 0)** so every workstream codes against the same shapes.
Sketch:

```ts
type Puzzle = {
  id: string;
  number: number;
  date: string; // "2026-11-12"
  fen: string; // position BEFORE the opponent's setup move
  moves: string[]; // UCI; moves[0] = opponent setup move
  rating: number;
  themes: string[];
  gameUrl: string;
  title: string; // "Mate in 2", "Win the queen", ...
};
type MoveResult = 'correct' | 'wrong' | 'revealed';
type GameStatus =
  'loading' | 'intro' | 'awaitingMove' | 'opponentReply' | 'revealing' | 'solved' | 'failed';
type GameState = {
  puzzle: Puzzle;
  status: GameStatus;
  fen: string;
  ply: number; // index into puzzle.moves
  livesLeft: number; // starts at 3
  attempts: MoveResult[]; // drives share grid
  lastMove?: { from: string; to: string };
  lastFeedback?: { kind: 'correct' | 'wrong'; square: string; at: number };
};
```

## 7. Build phases & how the work splits across sessions

### Phase 0 — Foundation (one session, must land first) ⏱ short

- Vite + React + TS + Tailwind + ESLint/Prettier + Vitest set up; folder skeleton above.
- `src/types.ts`, `src/config.ts`, `src/styles/tokens.css` (first-pass bright palette).
- `public/puzzles/` with ~7 hand-copied sample puzzles (one per weekday difficulty) so
  everyone can develop before the real pipeline exists.
- GitHub Actions: lint + test on PRs; deploy `main` to GitHub Pages.
- Commit to `main`. **Every other session starts from this commit.**

### Phase 1 — Parallel workstreams (5 sessions at once, separate branches/PRs)

Each owns its own folders, so they don't collide.

| #     | Workstream                                | Owns                                                                 | Done when                                                                                                                                                                                                                                                                                         |
| ----- | ----------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A** | **Puzzle pipeline**                       | `scripts/`, `public/puzzles/`, `src/lib/puzzles.ts`                  | Script downloads the Lichess CSV, filters & schedules ~2 years by the weekday table, encodes, writes daily files; validation script replays every puzzle with chess.js; `getTodaysPuzzle()` returns the right puzzle for the local date; tests pass                                               |
| **B** | **Game engine**                           | `src/game/`                                                          | Pure reducer implementing the state machine in §3: setup move, move checking (incl. any-checkmate rule), opponent auto-replies, lives, promotion, reveal sequence, resume from saved state. Thorough Vitest coverage (1-move mate, 5-move line, wrong-then-right, 3 strikes, alt mate, promotion) |
| **C** | **Board & interactions**                  | `src/components/board/`                                              | `<PuzzleBoard>` driven by props (fen, orientation, lastMove, feedback, onMove): drag + tap-to-move, legal-move dots, last-move highlight, correct glow / wrong red flash + shake, promotion picker, keyboard input, responsive sizing on all test viewports. Demo page with mocked state          |
| **D** | **Shell, screens & visual design**        | `src/components/ui/`, `src/screens/`, `src/styles/`                  | Header, Hearts, ProgressDots, Toast, Countdown, Modal/Sheet; How to play, Results, Stats, Settings screens; light/dark themes, board themes, colorblind mode, confetti; responsive layouts per §5                                                                                                 |
| **E** | **Persistence, stats, share, sound, PWA** | `src/lib/storage.ts`, `stats.ts`, `share.ts`, `sound.ts`, PWA config | Versioned localStorage (progress/stats/settings), streak rules (missed day breaks streak), share text + clipboard/native share, Web Audio sounds, installable PWA with offline support (icons + manifest)                                                                                         |

### Phase 2 — Integration & polish (one session, after A–E merge)

- Wire everything in `App.tsx`; resolve interface mismatches.
- Playwright e2e on iPhone + desktop viewports: solve, fail, refresh mid-puzzle, next-day rollover (mocked clock), share text.
- Lighthouse pass (performance, accessibility ≥ 95), real-device check on an iPhone.
- Launch: set `LAUNCH_DATE`, deploy, smoke-test the live site.

### Later (v1.1+ ideas, not in scope now)

- Archive / practice mode for past puzzles (doesn't affect streaks).
- Hints (cost a heart or mark 💡 in the share grid).
- Backend (Supabase): accounts, cross-device stats, global "62% solved today", hidden answers.
- Custom/hand-picked puzzles on special dates.

## 8. Open items

- **Name** for the game (affects title, share text, PWA icon). Placeholder until decided.
- **Launch date** (sets puzzle #1).
- Final palette/board colors — Workstream D proposes 2–3 options to choose from.
