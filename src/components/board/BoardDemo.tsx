import { useState } from 'react';
import type { Color, Feedback, PromotionPiece, Square } from '../../types';
import { applyMove, loadChess, turnColor } from './chessHelpers';
import { PuzzleBoard } from './PuzzleBoard';

/**
 * Dev-only playground for <PuzzleBoard>, with a tiny fake engine. Not part of the app bundle:
 * open http://localhost:5173/src/components/board/demo.html while `npm run dev` runs.
 */

const POSITIONS: { label: string; fen: string }[] = [
  { label: 'Mate in 1 (white)', fen: '6k1/5ppp/8/8/2p5/8/5PPP/R5K1 w - - 0 2' },
  { label: 'Promotion (white)', fen: '8/1P4k1/8/8/8/8/6K1/3r4 w - - 0 1' },
  {
    label: 'Black to move',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 2 3',
  },
  { label: 'Start position', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' },
];

type Judge = 'accept' | 'reject' | 'none';
type Move = { from: Square; to: Square; promotion?: PromotionPiece };

export default function BoardDemo() {
  const [posIndex, setPosIndex] = useState(0);
  const [fen, setFen] = useState(POSITIONS[0]!.fen);
  const [orientation, setOrientation] = useState<Color>('white');
  const [interactive, setInteractive] = useState(true);
  const [coords, setCoords] = useState(true);
  const [judge, setJudge] = useState<Judge>('accept');
  const [feedback, setFeedback] = useState<Feedback | undefined>();
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | undefined>();
  const [log, setLog] = useState<string[]>([]);
  const [lastTarget, setLastTarget] = useState<Square>('e4');
  const [reduceMotion, setReduceMotion] = useState(
    () => document.documentElement.getAttribute('data-reduce-motion') === 'true',
  );
  const [dark, setDark] = useState(
    () => document.documentElement.getAttribute('data-theme') === 'dark',
  );

  function loadPosition(i: number) {
    const p = POSITIONS[i]!;
    setPosIndex(i);
    setFen(p.fen);
    setLastMove(undefined);
    setFeedback(undefined);
    const chess = loadChess(p.fen);
    setOrientation(chess ? turnColor(chess) : 'white');
  }

  function onMove(move: Move) {
    const uci = `${move.from}${move.to}${move.promotion ?? ''}`;
    setLog((l) => [`onMove ${uci}`, ...l].slice(0, 8));
    setLastTarget(move.to);
    if (judge === 'accept') {
      const result = applyMove(fen, move);
      if (!result) return;
      setFen(result.after);
      setLastMove({ from: move.from, to: move.to });
      setFeedback({ kind: 'correct', square: move.to, at: Date.now() });
    } else if (judge === 'reject') {
      setFeedback({ kind: 'wrong', square: move.to, at: Date.now() });
    }
  }

  const fire = (kind: Feedback['kind']) =>
    setFeedback({ kind, square: lastTarget, at: Date.now() });

  const btn =
    'rounded-full border-2 border-border bg-surface px-3 py-1.5 text-sm font-bold text-text hover:border-primary';
  const on =
    'rounded-full border-2 border-primary bg-primary px-3 py-1.5 text-sm font-bold text-surface';

  return (
    <main
      className="mx-auto flex min-h-full max-w-[1100px] flex-col gap-4 px-4 py-4 md:flex-row md:items-start"
      style={{ ['--board-reserved-height' as string]: '120px' }}
    >
      <div className="flex min-w-0 flex-1 flex-col items-center gap-2">
        <h1 className="font-display text-xl font-bold text-primary">PuzzleBoard demo</h1>
        <PuzzleBoard
          fen={fen}
          orientation={orientation}
          interactive={interactive}
          lastMove={lastMove}
          feedback={feedback}
          showCoordinates={coords}
          onMove={onMove}
        />
      </div>

      <aside className="flex flex-col gap-3 text-sm md:w-72">
        <section className="flex flex-wrap gap-2">
          <button className={btn} onClick={() => fire('correct')}>
            ✓ Fire correct on {lastTarget}
          </button>
          <button className={btn} onClick={() => fire('wrong')}>
            ✕ Fire wrong on {lastTarget}
          </button>
        </section>

        <section className="flex flex-wrap gap-2">
          <button className={interactive ? on : btn} onClick={() => setInteractive((v) => !v)}>
            Interactive: {interactive ? 'on' : 'off'}
          </button>
          <button
            className={btn}
            onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
          >
            Flip ({orientation} at bottom)
          </button>
          <button className={coords ? on : btn} onClick={() => setCoords((v) => !v)}>
            Coordinates
          </button>
          <button
            className={reduceMotion ? on : btn}
            onClick={() => {
              const next = !reduceMotion;
              setReduceMotion(next);
              document.documentElement.setAttribute('data-reduce-motion', String(next));
            }}
          >
            Reduce motion
          </button>
          <button
            className={dark ? on : btn}
            onClick={() => {
              const next = !dark;
              setDark(next);
              document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
            }}
          >
            Dark
          </button>
        </section>

        <section className="flex flex-col gap-1">
          <span className="font-bold text-muted">Fake engine answers moves with</span>
          <div className="flex flex-wrap gap-2">
            {(['accept', 'reject', 'none'] as const).map((j) => (
              <button key={j} className={judge === j ? on : btn} onClick={() => setJudge(j)}>
                {j === 'accept' ? 'correct' : j === 'reject' ? 'wrong' : 'nothing'}
              </button>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-1">
          <span className="font-bold text-muted">Position</span>
          <div className="flex flex-wrap gap-2">
            {POSITIONS.map((p, i) => (
              <button
                key={p.label}
                className={posIndex === i ? on : btn}
                onClick={() => loadPosition(i)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </section>

        <section>
          <span className="font-bold text-muted">Reported moves</span>
          <ul className="font-mono text-xs">
            {log.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </section>
      </aside>
    </main>
  );
}
