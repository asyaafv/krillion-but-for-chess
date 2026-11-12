# src/game: game engine (workstream B)

Pure TypeScript, no React, no timers, no DOM. Import everything from `src/game` (`index.ts`).

## Driving it from the UI

```ts
import { createInitialState, gameReducer, toSavedProgress, playerColor } from './game';

const [state, dispatch] = useReducer(gameReducer, createInitialState(puzzle, savedProgress));

// The UI owns the timers (TIMINGS in src/config.ts):
// intro         → after TIMINGS.introDelay          dispatch({ type: 'playSetupMove' })
// opponentReply → after TIMINGS.opponentReplyDelay  dispatch({ type: 'playOpponentReply' })
// revealing     → every TIMINGS.revealStep          dispatch({ type: 'revealStep' })
// board onMove  → dispatch({ type: 'playerMove', from, to, promotion, at: Date.now() })
// after every state change → storage.saveProgress(toSavedProgress(state))
```

State machine (PLAN.md §3):

```
intro ─playSetupMove─▶ awaitingMove ─correct─▶ opponentReply ─playOpponentReply─▶ awaitingMove …
                                    │          (last move or any checkmate ─▶ solved)
                                    └─wrong─▶ awaitingMove, one life fewer
                                              (0 lives ─▶ revealing ─revealStep × n─▶ failed)
```

## Rules it applies

- `ply` is the index of the next move in `puzzle.moves`. `moves[0]` is the opponent's setup
  move, so the player moves on odd plies.
- **Correct** = the played UCI equals the listed move, **or** the move gives checkmate (any
  mate solves the puzzle immediately, even if the listed line was longer).
- **Wrong** (legal but not correct): attempt `'wrong'`, one life lost, `lastFeedback` on the
  target square, `fen`/`ply`/`lastMove` unchanged. At 0 lives → `revealing`.
- **Illegal** moves (and moves in the wrong status) return the _same state object_: no life
  lost, no re-render.
- **Promotion**: a pawn move to the last rank without `promotion` becomes a queen. A
  `promotion` on a non-promotion move is ignored. Underpromotions must match the listed move
  unless they mate.
- `revealStep` plays the next listed move; each player move it plays adds `'revealed'` to
  `attempts`. The step that plays the last move sets `failed`.
- `lastFeedback` is cleared whenever the engine itself plays a move (setup, reply, reveal), so
  the correct/wrong highlight doesn't linger. `at` comes from the action, so repeated wrong
  moves on the same square still re-trigger the animation.

## API

| Export                               | What it does                                                                                                                                                                               |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `createInitialState(puzzle, saved?)` | `intro`, `fen = puzzle.fen`, ply 0, `MAX_LIVES`. With `SavedProgress` for the same puzzle id + date it resumes (any status incl. locked `solved`/`failed`); nonsensical saves start fresh. |
| `gameReducer(state, action)`         | The state machine above.                                                                                                                                                                   |
| `toSavedProgress(state)`             | Snapshot to persist after every action.                                                                                                                                                    |
| `playerColor(puzzle)`                | `'white' \| 'black'`: the side not to move in `puzzle.fen`. Use as board orientation.                                                                                                      |
| `playerMoveCount(puzzle)`            | `moves.length / 2`.                                                                                                                                                                        |
| `currentPlayerMoveIndex(state)`      | 0-based player move being worked on = player moves done; equals `playerMoveCount` at the end. For progress dots.                                                                           |
| `expectedMove(state)`                | `{ from, to, promotion?, uci }` of the next listed move (the player's move while `awaitingMove`), for hint/reveal arrows. `undefined` when finished.                                       |
| `isPlayerTurn(state)`                | `status === 'awaitingMove'` → board `interactive`.                                                                                                                                         |
| `isGameOver(state)`                  | `solved` or `failed`.                                                                                                                                                                      |
| `mistakeCount(state)`                | Number of `'wrong'` attempts (histogram bucket).                                                                                                                                           |
| `fenAtPly(puzzle, ply)`              | Position after the first `ply` listed moves. Throws on an illegal line.                                                                                                                    |
| `parseUci`, `toUci`, `sideToMove`    | Small move/FEN utilities.                                                                                                                                                                  |

Tests: `engine.test.ts`, using the test-only puzzles in `fixtures.ts` (the 7 Phase 0 samples
plus hand-built positions for alternate mates and promotions). They never read
`public/puzzles/`, so they don't depend on what the pipeline ships.
