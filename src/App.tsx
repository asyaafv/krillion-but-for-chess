import { Chessboard } from 'react-chessboard';
import { APP_NAME } from './config';

/**
 * Placeholder shell from Phase 0, just proving the stack works.
 * The integration session (Phase 2) replaces this with the real game wiring.
 */
const DEMO_FEN = '6k1/5ppp/8/8/2p5/8/5PPP/R5K1 w - - 0 2';

export default function App() {
  return (
    <main className="mx-auto flex min-h-full max-w-xl flex-col items-center gap-4 px-4 py-6">
      <h1 className="font-display text-3xl font-bold text-primary">{APP_NAME}</h1>
      <p className="text-muted">White to move · Mate in 1</p>
      <div className="w-full max-w-[min(100%,640px)]">
        <Chessboard
          options={{
            id: 'demo',
            position: DEMO_FEN,
            allowDragging: false,
            lightSquareStyle: { backgroundColor: 'var(--sq-light)' },
            darkSquareStyle: { backgroundColor: 'var(--sq-dark)' },
          }}
        />
      </div>
    </main>
  );
}
