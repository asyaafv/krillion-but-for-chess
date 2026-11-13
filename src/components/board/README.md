# src/components/board

Owned by workstream C. See PLAN.md §6–7.

## `<PuzzleBoard>`

```tsx
import { PuzzleBoard } from './components/board';

<PuzzleBoard
  fen={state.fen}
  orientation={playerColor}
  interactive={state.status === 'awaitingMove'}
  lastMove={state.lastMove}
  feedback={state.lastFeedback}
  showCoordinates={settings.showCoordinates}
  onMove={({ from, to, promotion }) =>
    dispatch({ type: 'playerMove', from, to, promotion, at: Date.now() })
  }
/>;
```

Props are `PuzzleBoardProps` from `src/types.ts` (plus an optional `className`).

**The board never judges a move.** It reports every _legal_ attempt through `onMove` (chess.js on
the given `fen`; illegal drops/taps are ignored) and shows the move straight away. Then:

- **correct**: the engine changes `fen` → the board shows the new position (and later the
  opponent's reply, animated). `feedback.kind === 'correct'` adds a green glow + ✓ badge on
  `feedback.square` and the piece pops.
- **wrong**: the engine keeps `fen` and sets `feedback.kind === 'wrong'` → red flash + ✕ badge on
  the square, the board shakes, and after `TIMINGS.wrongFeedback` the piece slides back.
- If neither happens, the shown move is undone after ~1.8 s (fallback).

Every new `feedback.at` re-triggers the animation. Feedback that is already set when the board
mounts is not replayed (e.g. after a refresh).

### Input

- Drag and drop, or tap a piece → legal-move dots (rings for captures) → tap a target. Tap the
  piece again or an empty square to cancel; tap another own piece to switch.
- Keyboard: focus the board (Tab), arrow keys move a square cursor (screen directions, so they
  flip with orientation), Enter/Space picks up / places, Escape clears. The board
  (`role="application"`, with live announcements) is the only keyboard and screen-reader stop.
  The individual pieces are taken out of the tab order and hidden from assistive tech
  (react-chessboard would otherwise expose each one as an unnamed button). Tab goes from the
  board straight to "Type a move".
- "⌨ Type a move" under the board: SAN (`Nf3`, `exd5`, `O-O`, `e8=Q`, `nf3`) or coordinates
  (`g1f3`, `e7e8q`). A promotion without a piece opens the picker.
- Promotion: a picker over the board (Queen, Knight, Rook, Bishop; Queen focused), with Cancel.
- `interactive={false}` disables all of it.

### Sizing

Fills its container's width; set the side gutters on the parent (e.g. `px-4`). Two CSS
variables, settable on any ancestor:

- `--board-max-size` (default `640px`): largest board edge.
- `--board-reserved-height` (default `200px`): height the rest of the screen needs; the board
  is never taller than `100dvh - this` (but never smaller than 260px).

The board has `touch-action: none`, so dragging never scrolls the page on iPhone.

### Motion and colors

Only theme variables from `src/styles/tokens.css` (`--sq-*`, `--color-correct`, `--color-wrong`,
...), so board themes, dark mode and colorblind mode apply automatically. Motion is toned down
(no slide, shake or pop; flashes just fade) when the OS asks for reduced motion or
`<html data-reduce-motion="true">` is set.

## Demo (dev only)

```bash
npm run dev
```

then open <http://localhost:5173/src/components/board/demo.html>. A fake engine answers moves
with correct / wrong / nothing; buttons fire feedback, toggle interactivity, flip the board,
toggle coordinates, reduce motion and dark mode, and load a few positions (incl. promotion and
black to move). The demo page is not part of the production build.

`screenshots/` holds the images used in the workstream C PR; safe to delete.
