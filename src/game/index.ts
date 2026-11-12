/**
 * Public API of the game engine (workstream B). Import from 'src/game' only.
 * See src/game/README.md for how the UI drives it.
 */
export { createInitialState, gameReducer, fenAtPly } from './engine';
export {
  playerColor,
  playerMoveCount,
  currentPlayerMoveIndex,
  expectedMove,
  isPlayerTurn,
  isGameOver,
  mistakeCount,
  toSavedProgress,
} from './selectors';
export { parseUci, toUci, sideToMove, type ParsedMove } from './chess';
