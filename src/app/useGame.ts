import { Chess } from 'chess.js';
import { useEffect, useReducer, useRef } from 'react';
import { TIMINGS } from '../config';
import {
  createInitialState,
  gameReducer,
  isGameOver,
  mistakeCount,
  toSavedProgress,
} from '../game';
import { celebrate, flashWrong, vibrateWrong } from '../components/ui/effects';
import { playSound } from '../lib/sound';
import { loadProgress, loadStats, saveProgress, saveStats } from '../lib/storage';
import { recordResult } from '../lib/stats';
import type { GameAction, GameState, Puzzle, Stats } from '../types';
import { trackGameEvent } from './analytics';

export type GameEvents = {
  /** A toast for the player: kind + optional text. */
  onToast: (kind: 'correct' | 'brilliant' | 'wrong', text?: string) => void;
  /** Fired once when today's puzzle ends in this session, after stats are saved. */
  onFinished: (state: GameState, stats: Stats) => void;
};

function pieceCount(fen: string): number {
  return (fen.split(' ')[0] ?? '').replace(/[^a-zA-Z]/g, '').length;
}

function isMate(fen: string): boolean {
  try {
    return new Chess(fen).isCheckmate();
  } catch {
    return false;
  }
}

/**
 * Runs one day's puzzle: the pure engine (src/game) plus everything around it that the engine
 * deliberately leaves out — timers, persistence after every change, sounds, toasts, effects,
 * stats and analytics.
 *
 * `paused` holds the automatic moves (used while the first-visit How to play is open, so the
 * opponent's setup move isn't missed).
 */
export function useGame(puzzle: Puzzle, date: string, paused: boolean, events: GameEvents) {
  const [state, dispatch] = useReducer(gameReducer, undefined, () =>
    createInitialState(puzzle, loadProgress(date, puzzle.id) ?? undefined),
  );
  const eventsRef = useRef(events);
  useEffect(() => {
    eventsRef.current = events;
  });

  // Automatic moves: opponent's setup move, replies, and the solution reveal.
  useEffect(() => {
    if (paused) return;
    let action: GameAction;
    let delay: number;
    switch (state.status) {
      case 'intro':
        action = { type: 'playSetupMove' };
        delay = TIMINGS.introDelay;
        break;
      case 'opponentReply':
        action = { type: 'playOpponentReply' };
        delay = TIMINGS.opponentReplyDelay;
        break;
      case 'revealing':
        action = { type: 'revealStep' };
        delay = TIMINGS.revealStep;
        break;
      default:
        return;
    }
    const id = window.setTimeout(() => dispatch(action), delay);
    return () => window.clearTimeout(id);
  }, [state.status, state.ply, paused]);

  // Save after every change, so a refresh resumes exactly here.
  useEffect(() => {
    saveProgress(toSavedProgress(state));
  }, [state]);

  // Reactions to what just happened (compare with the previous state).
  const prev = useRef(state);
  useEffect(() => {
    const before = prev.current;
    prev.current = state;
    if (before === state) return;
    const ev = eventsRef.current;

    const added = state.attempts.slice(before.attempts.length);
    if (added.includes('wrong')) {
      flashWrong();
      vibrateWrong();
      playSound('wrong');
      ev.onToast('wrong');
    } else if (added[0] === 'correct') {
      if (state.status === 'solved') {
        ev.onToast('brilliant', isMate(state.fen) ? 'Checkmate!' : 'Solved!');
      } else {
        playSound('correct');
        ev.onToast('correct');
      }
    } else if (state.ply > before.ply) {
      // A move the engine played (setup, reply, reveal).
      playSound(pieceCount(state.fen) < pieceCount(before.fen) ? 'capture' : 'move');
    }

    if (
      before.status === 'intro' &&
      state.status === 'awaitingMove' &&
      state.attempts.length === 0
    ) {
      trackGameEvent('puzzle_started', { puzzleNumber: puzzle.number });
    }

    if (!isGameOver(before) && isGameOver(state)) {
      const solved = state.status === 'solved';
      const stats = recordResult(loadStats(), { date, solved, mistakes: mistakeCount(state) });
      saveStats(stats);
      if (solved) {
        celebrate();
        playSound('win');
        trackGameEvent('puzzle_solved', {
          puzzleNumber: puzzle.number,
          mistakes: mistakeCount(state),
        });
      } else {
        playSound('lose');
        trackGameEvent('puzzle_failed', { puzzleNumber: puzzle.number });
      }
      ev.onFinished(state, stats);
    }
  }, [state, date, puzzle.number]);

  return { state, dispatch };
}
