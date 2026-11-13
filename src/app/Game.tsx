import { useCallback, useState } from 'react';
import { MAX_LIVES } from '../config';
import { PuzzleBoard } from '../components/board';
import { Button } from '../components/ui/Button';
import { ChallengeBar } from '../components/ui/ChallengeBar';
import { Countdown } from '../components/ui/Countdown';
import { GameLayout } from '../components/ui/GameLayout';
import { Header } from '../components/ui/Header';
import { Hearts } from '../components/ui/Hearts';
import { Modal } from '../components/ui/Modal';
import { ProgressDots } from '../components/ui/ProgressDots';
import { ToastViewport } from '../components/ui/Toast';
import { useToast } from '../components/ui/useToast';
import { isGameOver, isPlayerTurn, mistakeCount, playerColor, playerMoveCount } from '../game';
import { buildShareText, shareResult } from '../lib/share';
import { displayStreak } from '../lib/stats';
import { loadStats } from '../lib/storage';
import { HowToPlay } from '../screens/HowToPlay';
import { Results } from '../screens/Results';
import { Settings as SettingsScreen } from '../screens/Settings';
import { Stats as StatsScreen, type Bucket } from '../screens/Stats';
import type { GameState, Puzzle, Settings, Stats } from '../types';
import { trackGameEvent } from './analytics';
import { useGame } from './useGame';

type ModalName = 'help' | 'stats' | 'settings' | 'results' | null;
type ShareStatus = 'idle' | 'copied' | 'shared' | 'error';

export type GameProps = {
  puzzle: Puzzle;
  date: string;
  settings: Settings;
  onSettingsChange: (next: Settings) => void;
  /** Hold automatic moves (first-visit How to play is open). */
  paused: boolean;
  /** Local midnight passed while the results were showing: load the next puzzle. */
  onNextPuzzle: () => void;
};

function bucketOf(state: GameState): Bucket | undefined {
  if (state.status === 'failed') return 'failed';
  if (state.status !== 'solved') return undefined;
  return Math.min(mistakeCount(state), 2) as Bucket;
}

function statusLine(state: GameState, puzzle: Puzzle): string {
  const side = playerColor(puzzle) === 'white' ? 'White' : 'Black';
  switch (state.status) {
    case 'loading':
    case 'intro':
      return 'Watch the opponent’s move…';
    case 'awaitingMove':
      return `Your move: find the best move for ${side}.`;
    case 'opponentReply':
      return 'Opponent is replying…';
    case 'revealing':
      return 'Out of hearts. Here’s how it goes…';
    case 'solved':
      return 'Solved! 🎉';
    case 'failed':
      return 'So close! Try again tomorrow.';
  }
}

/** One day's puzzle: board, hearts, progress, results, stats and settings. */
export function Game({
  puzzle,
  date,
  settings,
  onSettingsChange,
  paused,
  onNextPuzzle,
}: GameProps) {
  const { toast, show } = useToast();
  const [stats, setStats] = useState<Stats>(loadStats);
  const [share, setShare] = useState<ShareStatus>('idle');
  const [modal, setModal] = useState<ModalName>(null);

  const { state, dispatch } = useGame(puzzle, date, paused, {
    onToast: show,
    onFinished: (_final, nextStats) => {
      setStats(nextStats);
      window.setTimeout(() => setModal('results'), 1300);
    },
  });

  // Coming back to a finished day: show the results straight away (after the How to play gate).
  const [showedResume, setShowedResume] = useState(false);
  if (!showedResume && !paused && isGameOver(state) && modal === null) {
    setShowedResume(true);
    setModal('results');
  }

  const over = isGameOver(state);
  const streak = displayStreak(stats, date);
  const total = playerMoveCount(puzzle);

  const onShare = useCallback(async () => {
    const text = buildShareText({
      puzzle,
      attempts: state.attempts,
      livesLeft: state.livesLeft,
      streak,
      colorblind: settings.colorblind,
    });
    const outcome = await shareResult(text);
    if (outcome === 'copied' || outcome === 'shared') {
      setShare(outcome);
      trackGameEvent('result_shared', { puzzleNumber: puzzle.number });
    } else setShare(outcome === 'failed' ? 'error' : 'idle');
  }, [puzzle, state.attempts, state.livesLeft, streak, settings.colorblind]);

  const close = () => setModal(null);

  return (
    <>
      <GameLayout
        header={
          <Header
            puzzleNumber={puzzle.number}
            onHelp={() => setModal('help')}
            onStats={() => setModal('stats')}
            onSettings={() => setModal('settings')}
          />
        }
        top={
          <>
            <ChallengeBar puzzle={puzzle} />
            <div className="flex items-center justify-center gap-5">
              <Hearts lives={state.livesLeft} max={MAX_LIVES} />
              <ProgressDots attempts={state.attempts} total={total} finished={over} />
            </div>
          </>
        }
        board={
          <PuzzleBoard
            fen={state.fen}
            orientation={playerColor(puzzle)}
            interactive={isPlayerTurn(state) && !paused}
            lastMove={state.lastMove}
            feedback={state.lastFeedback}
            showCoordinates={settings.showCoordinates}
            onMove={(m) => dispatch({ type: 'playerMove', ...m, at: Date.now() })}
          />
        }
        boardOverlay={<ToastViewport toast={toast} />}
        panel={
          <div className="flex flex-col gap-3 rounded-ui bg-surface p-3 shadow-card sm:p-4">
            <p className="text-center font-bold" role="status" aria-live="polite">
              {statusLine(state, puzzle)}
            </p>
            {over && (
              <>
                <Button variant="primary" onClick={() => setModal('results')}>
                  See results
                </Button>
                <Countdown onElapsed={onNextPuzzle} />
              </>
            )}
          </div>
        }
      />

      <Modal open={modal === 'help'} onClose={close} title="How to play">
        <HowToPlay onPlay={close} />
      </Modal>
      <Modal open={modal === 'stats'} onClose={close} title="Statistics">
        <StatsScreen stats={stats} highlight={bucketOf(state)} />
      </Modal>
      <Modal open={modal === 'settings'} onClose={close} title="Settings">
        <SettingsScreen settings={settings} onChange={onSettingsChange} />
      </Modal>
      <Modal open={modal === 'results' && over} onClose={close} title="Results" hideTitle>
        <Results
          outcome={state.status === 'solved' ? 'solved' : 'failed'}
          puzzle={puzzle}
          attempts={state.attempts}
          livesLeft={state.livesLeft}
          maxLives={MAX_LIVES}
          streak={streak}
          stats={stats}
          onShare={onShare}
          shareStatus={share}
          onNextPuzzle={onNextPuzzle}
        />
      </Modal>
    </>
  );
}
