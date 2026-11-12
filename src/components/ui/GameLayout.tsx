import type { ReactNode } from 'react';

export type GameLayoutProps = {
  /** Usually <Header />. */
  header: ReactNode;
  /** Challenge line, hearts, progress dots. */
  top: ReactNode;
  /** The board. It's given the largest square that fits (see styles/layout.css). */
  board: ReactNode;
  /** Info panel: hints, move list, "See results" button, ... */
  panel?: ReactNode;
  /** Things layered over the board (toasts). The board box is `position: relative`. */
  boardOverlay?: ReactNode;
};

/**
 * Page frame for the game screen.
 *  - Phones/portrait: header, top, board, panel stacked; board = min(width, leftover height).
 *  - Landscape ≥ 640px (tablet landscape, desktop): board on the left, top + panel on the right.
 * Safe-area insets (notch, home bar) are applied here.
 */
export function GameLayout({ header, top, board, panel, boardOverlay }: GameLayoutProps) {
  return (
    <div className="game-layout">
      <div className="gl-header">{header}</div>
      <main className="gl-main">
        <section className="gl-top pt-2" aria-label="Today's challenge">
          {top}
        </section>
        <div className="gl-board-slot">
          <div className="gl-board relative">
            {board}
            {boardOverlay}
          </div>
        </div>
        {panel && (
          <aside className="gl-panel" aria-label="Game info">
            {panel}
          </aside>
        )}
      </main>
    </div>
  );
}
