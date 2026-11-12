# src/components/ui

Owned by workstream D. Presentational, prop-driven pieces: no storage, no game logic.
Preview them all in dev at `/?demo=ui` (see `src/screens/Gallery.tsx`).

| Export                                      | File                       | Notes                                                                                       |
| ------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------- |
| `Button`, `IconButton`                      | `Button.tsx`               | Chunky variants `primary` / `accent` / `secondary` / `ghost`; `IconButton` needs a `label`. |
| `Modal`                                     | `Modal.tsx`                | Bottom sheet under 640px, centred dialog above. Focus trap, Esc/backdrop close, drag-down.  |
| `ToastViewport`, `useToast`                 | `Toast.tsx`, `useToast.ts` | `show('correct' \| 'brilliant' \| 'wrong', text?)`; place the viewport over the board.      |
| `Hearts`                                    | `Hearts.tsx`               | `lives`, `max`; the lost heart cracks and falls.                                            |
| `ProgressDots`                              | `ProgressDots.tsx`         | Pass `GameState.attempts` + number of player moves (`playerMoveCount(puzzle)`).             |
| `Countdown`                                 | `Countdown.tsx`            | Ticks to next local midnight; `onElapsed` fires on rollover.                                |
| `ChallengeBar`                              | `ChallengeBar.tsx`         | Title, side to move, 1–5 stars from rating, "Boss" chip on Sundays.                         |
| `Header`                                    | `Header.tsx`               | `APP_NAME`, puzzle #, help / stats / settings callbacks.                                    |
| `GameLayout`                                | `GameLayout.tsx`           | Slots: `header`, `top`, `board`, `panel`, `boardOverlay`. CSS in `styles/layout.css`.       |
| `Switch`, `SegmentedControl`                | …                          | Used by the Settings screen.                                                                |
| `MotionProvider`                            | `MotionProvider.tsx`       | Wrap the app: Framer Motion then honours the in-app and OS reduce-motion settings.          |
| `celebrate`, `flashWrong`, `vibrateWrong`   | `effects.ts`               | Confetti (skipped with reduced motion), warm page tint, Android buzz.                       |
| `usePrefersReducedMotion`, `useMediaQuery`  | `hooks.ts`                 |                                                                                             |
| `playerColor`, `ratingToStars`, `isBossDay` | `challenge.ts`             | Pure helpers.                                                                               |

Theme attributes on `<html>` are set by `applyDocumentSettings(settings)` in
`src/styles/applySettings.ts`. Call it from App whenever Settings change.

## Wiring sketch (for the integration session)

```tsx
<MotionProvider>
  <GameLayout
    header={<Header puzzleNumber={p.number} onHelp={…} onStats={…} onSettings={…} />}
    top={<>
      <ChallengeBar puzzle={p} />
      <div className="flex items-center justify-center gap-5">
        <Hearts lives={state.livesLeft} />
        <ProgressDots attempts={state.attempts} total={playerMoveCount(p)} finished={done} />
      </div>
    </>}
    board={<PuzzleBoard … />}
    boardOverlay={<ToastViewport toast={toast} />}
    panel={…}
  />
  <Modal open={…} onClose={…} title="Results" hideTitle><Results … /></Modal>
</MotionProvider>
```

On a wrong move: `flashWrong(); vibrateWrong(); show('wrong')`. On solve: `celebrate()`.
