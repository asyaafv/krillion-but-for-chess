import { useCallback, useEffect, useState } from 'react';
import { Game } from './app/Game';
import { trackGameEvent } from './app/analytics';
import { useDailyPuzzle } from './app/useDailyPuzzle';
import { Button } from './components/ui/Button';
import { Header } from './components/ui/Header';
import { Modal } from './components/ui/Modal';
import { MotionProvider } from './components/ui/MotionProvider';
import { getLocalDateString, PuzzleNotFoundError } from './lib/puzzles';
import { warmUpcomingPuzzles } from './lib/pwa';
import { applySettings } from './lib/settings';
import { hasSeenHowToPlay, loadSettings, markHowToPlaySeen, saveSettings } from './lib/storage';
import { HowToPlay } from './screens/HowToPlay';
import type { Settings } from './types';

function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const notFound = error instanceof PuzzleNotFoundError;
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center" role="alert">
      <p className="text-5xl" aria-hidden="true">
        {notFound ? '🗓️' : '📡'}
      </p>
      <h2 className="font-display text-2xl font-bold">
        {notFound ? 'No puzzle today… yet' : 'Couldn’t load today’s puzzle'}
      </h2>
      <p className="max-w-sm text-muted">
        {notFound
          ? 'Today’s puzzle isn’t ready. Please check back a little later.'
          : offline
            ? 'You seem to be offline. Reconnect and try again.'
            : 'Something went wrong while fetching the puzzle. Please try again.'}
      </p>
      <Button variant="primary" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

export default function App() {
  const daily = useDailyPuzzle();
  const [settings, setSettings] = useState<Settings>(loadSettings);
  // Rule: brand-new players always see How to play first, and continue from its button.
  const [gateOpen, setGateOpen] = useState(() => !hasSeenHowToPlay());

  useEffect(() => {
    applySettings(settings);
  }, [settings]);

  useEffect(() => {
    trackGameEvent('app_open');
  }, []);

  const ready = daily.status === 'ready';
  useEffect(() => {
    if (ready) warmUpcomingPuzzles(daily.date);
  }, [ready, daily.date]);

  const onSettingsChange = useCallback((next: Settings) => {
    setSettings(next);
    saveSettings(next);
  }, []);

  const closeGate = useCallback(() => {
    markHowToPlaySeen();
    setGateOpen(false);
  }, []);

  const { setDate } = daily;
  const goToToday = useCallback(() => setDate(getLocalDateString()), [setDate]);

  // Coming back to a tab left open overnight (or reopening the home-screen app): show today's
  // puzzle. Yesterday's progress is already saved. Never switches while the page is in use.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') goToToday();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', onVisible);
    };
  }, [goToToday]);

  return (
    <MotionProvider>
      {daily.status === 'ready' ? (
        <Game
          key={daily.puzzle.id + daily.date}
          puzzle={daily.puzzle}
          date={daily.date}
          settings={settings}
          onSettingsChange={onSettingsChange}
          paused={gateOpen}
          onNextPuzzle={goToToday}
        />
      ) : (
        <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col px-4">
          <Header onHelp={() => setGateOpen(true)} onStats={() => {}} onSettings={() => {}} />
          {daily.status === 'loading' ? (
            <p className="py-24 text-center text-muted" role="status">
              Setting up the board…
            </p>
          ) : (
            <LoadError error={daily.error} onRetry={daily.retry} />
          )}
        </div>
      )}

      <Modal open={gateOpen} onClose={closeGate} dismissible={false} title="How to play">
        <HowToPlay onPlay={closeGate} />
      </Modal>
    </MotionProvider>
  );
}
