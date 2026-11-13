import { Component, type ErrorInfo, type ReactNode } from 'react';
import { clearProgress } from '../lib/storage';

type State = { error: Error | null };

/**
 * Last line of defence: a render crash shows a friendly card instead of a blank page.
 * "Reset today's puzzle" clears only the saved in-progress game (the most likely culprit if
 * stored data is somehow bad); stats and settings are kept.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App crashed', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-5xl" aria-hidden="true">
          ♞
        </p>
        <h1 className="font-display text-2xl font-bold">Oops, the board tipped over</h1>
        <p className="text-muted">Something went wrong. Reloading usually fixes it.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            className="rounded-ui bg-primary px-5 py-3 font-bold text-white"
            onClick={() => window.location.reload()}
          >
            Reload
          </button>
          <button
            type="button"
            className="rounded-ui border-2 border-border px-5 py-3 font-bold"
            onClick={() => {
              clearProgress();
              window.location.reload();
            }}
          >
            Reset today’s puzzle
          </button>
        </div>
      </main>
    );
  }
}
