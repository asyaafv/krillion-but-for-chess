import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TIMINGS } from '../../config';
import type { Feedback } from '../../types';
import { PuzzleBoard } from './PuzzleBoard';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const PROMO = '8/1P4k1/8/8/8/8/6K1/3r4 w - - 0 1';

const sq = (square: string) => document.querySelector(`[data-square="${square}"]`) as HTMLElement;
const pieceOn = (square: string) =>
  (sq(square).querySelector('[data-piece]') as HTMLElement | null)?.dataset.piece ?? null;
const tap = (square: string) => fireEvent.click(sq(square));
const highlights = (kind: string) =>
  [...document.querySelectorAll(`[data-highlight="${kind}"]`)]
    .map((el) => (el.closest('[data-square]') as HTMLElement).dataset.square)
    .sort();

function setup(props: Partial<Parameters<typeof PuzzleBoard>[0]> = {}) {
  const onMove = vi.fn();
  const utils = render(
    <PuzzleBoard fen={START} orientation="white" interactive onMove={onMove} {...props} />,
  );
  return { onMove, ...utils };
}

beforeEach(() => {
  // jsdom has no layout, so the library's slide animation can't measure squares: turn it off.
  document.documentElement.setAttribute('data-reduce-motion', 'true');
});
afterEach(() => {
  document.documentElement.removeAttribute('data-reduce-motion');
  vi.useRealTimers();
});

describe('tap-to-move', () => {
  it('reports the move after tapping a piece and then a legal square', () => {
    const { onMove } = setup();
    tap('e2');
    expect(highlights('selected')).toEqual(['e2']);
    expect(highlights('legal')).toEqual(['e3', 'e4']);
    tap('e4');
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(onMove).toHaveBeenCalledWith({ from: 'e2', to: 'e4' });
    // Shown on the board right away while the engine decides.
    expect(pieceOn('e4')).toBe('wP');
  });

  it('marks captures with a ring instead of a dot', () => {
    setup({ fen: 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2' });
    tap('e4');
    expect(highlights('capture')).toEqual(['d5']);
    expect(highlights('legal')).toEqual(['e5']);
  });

  it('does not report illegal moves', () => {
    const { onMove } = setup();
    tap('e2');
    tap('e5');
    expect(onMove).not.toHaveBeenCalled();
    expect(highlights('selected')).toEqual([]);
  });

  it("ignores the opponent's pieces", () => {
    const { onMove } = setup();
    tap('e7');
    expect(highlights('selected')).toEqual([]);
    tap('e5');
    expect(onMove).not.toHaveBeenCalled();
  });

  it('switches selection to another own piece and cancels on a second tap', () => {
    setup();
    tap('e2');
    tap('g1');
    expect(highlights('selected')).toEqual(['g1']);
    expect(highlights('legal')).toEqual(['f3', 'h3']);
    tap('g1');
    expect(highlights('selected')).toEqual([]);
  });

  it('does nothing while not interactive', () => {
    const { onMove } = setup({ interactive: false });
    tap('e2');
    tap('e4');
    expect(onMove).not.toHaveBeenCalled();
    expect(highlights('selected')).toEqual([]);
  });
});

describe('promotion', () => {
  it('asks which piece (queen first) before reporting the move', () => {
    const { onMove } = setup({ fen: PROMO });
    tap('b7');
    tap('b8');
    expect(onMove).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog');
    const choices = [...dialog.querySelectorAll('[data-promotion]')].map(
      (b) => (b as HTMLElement).dataset.promotion,
    );
    expect(choices).toEqual(['q', 'n', 'r', 'b']);
    fireEvent.click(screen.getByRole('button', { name: 'Knight' }));
    expect(onMove).toHaveBeenCalledWith({ from: 'b7', to: 'b8', promotion: 'n' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(pieceOn('b8')).toBe('wN');
  });

  it('reports nothing when the picker is cancelled', () => {
    const { onMove } = setup({ fen: PROMO });
    tap('b7');
    tap('b8');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onMove).not.toHaveBeenCalled();
    expect(pieceOn('b7')).toBe('wP');
  });
});

describe('feedback from the engine', () => {
  it('snaps the piece back after a wrong answer', () => {
    vi.useFakeTimers();
    const onMove = vi.fn();
    const { rerender } = render(
      <PuzzleBoard fen={START} orientation="white" interactive onMove={onMove} />,
    );
    tap('g1');
    tap('f3');
    expect(pieceOn('f3')).toBe('wN');
    const wrong: Feedback = { kind: 'wrong', square: 'f3', at: 1000 };
    rerender(
      <PuzzleBoard fen={START} orientation="white" interactive onMove={onMove} feedback={wrong} />,
    );
    expect(document.querySelector('[data-feedback="wrong"]')).not.toBeNull();
    // Locked while the wrong move is on show.
    tap('e2');
    expect(highlights('selected')).toEqual([]);
    act(() => {
      vi.advanceTimersByTime(TIMINGS.wrongFeedback + 10);
    });
    expect(pieceOn('f3')).toBeNull();
    expect(pieceOn('g1')).toBe('wN');
    tap('e2');
    expect(highlights('selected')).toEqual(['e2']);
  });

  it('shows the correct glow on the square and re-triggers on every new timestamp', () => {
    const props = { fen: START, orientation: 'white' as const, interactive: true, onMove: vi.fn() };
    const { rerender } = render(<PuzzleBoard {...props} />);
    rerender(<PuzzleBoard {...props} feedback={{ kind: 'correct', square: 'e4', at: 1 }} />);
    const first = sq('e4').querySelector('[data-feedback="correct"]');
    expect(first).not.toBeNull();
    rerender(<PuzzleBoard {...props} feedback={{ kind: 'correct', square: 'e4', at: 2 }} />);
    const second = sq('e4').querySelector('[data-feedback="correct"]');
    expect(second).not.toBeNull();
    expect(second).not.toBe(first);
  });

  it('highlights the last move', () => {
    setup({ lastMove: { from: 'e2', to: 'e4' } });
    expect(highlights('last-move')).toEqual(['e2', 'e4']);
  });
});

describe('keyboard and typed input', () => {
  it('moves with the arrow-key cursor and Enter', () => {
    const { onMove } = setup();
    const board = screen.getByRole('application');
    board.focus();
    // First arrow press shows the cursor on the king.
    for (const key of ['ArrowUp', 'ArrowRight', 'ArrowRight']) fireEvent.keyDown(board, { key });
    expect(highlights('cursor')).toEqual(['g1']);
    fireEvent.keyDown(board, { key: 'Enter' });
    for (const key of ['ArrowUp', 'ArrowUp', 'ArrowLeft']) fireEvent.keyDown(board, { key });
    fireEvent.keyDown(board, { key: 'Enter' });
    expect(onMove).toHaveBeenCalledWith({ from: 'g1', to: 'f3' });
  });

  it('flips arrow directions when black is at the bottom', () => {
    setup({
      fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
      orientation: 'black',
    });
    const board = screen.getByRole('application');
    board.focus();
    for (const key of ['ArrowUp', 'ArrowUp', 'ArrowRight']) fireEvent.keyDown(board, { key });
    // Cursor starts on e8; "up" on screen is toward rank 1 and "right" toward the a-file.
    expect(highlights('cursor')).toEqual(['d7']);
  });

  it('accepts a typed SAN move and rejects nonsense', () => {
    const { onMove } = setup();
    fireEvent.click(screen.getByRole('button', { name: /type a move/i }));
    const input = screen.getByLabelText('Type a move');
    fireEvent.change(input, { target: { value: 'Nf6' } });
    fireEvent.submit(input);
    expect(screen.getByRole('alert')).toHaveTextContent("isn't a legal move");
    expect(onMove).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: 'Nf3' } });
    fireEvent.submit(input);
    expect(onMove).toHaveBeenCalledWith({ from: 'g1', to: 'f3' });
  });

  it('opens the promotion picker for a typed promotion without a piece', () => {
    const { onMove } = setup({ fen: PROMO });
    fireEvent.click(screen.getByRole('button', { name: /type a move/i }));
    const input = screen.getByLabelText('Type a move');
    fireEvent.change(input, { target: { value: 'b8' } });
    fireEvent.submit(input);
    fireEvent.click(screen.getByRole('button', { name: 'Queen' }));
    expect(onMove).toHaveBeenCalledWith({ from: 'b7', to: 'b8', promotion: 'q' });
  });
});

describe('accessibility', () => {
  /** Elements Tab can reach, in DOM order (good enough here: no positive tabindex is used). */
  const tabbable = (root: HTMLElement) =>
    [
      ...root.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]'),
    ].filter(
      (el) =>
        el.tabIndex >= 0 &&
        !(el as HTMLButtonElement).disabled &&
        el.closest('[aria-hidden="true"]') === null,
    );
  const pieces = () => [...document.querySelectorAll('[aria-roledescription="draggable"]')];

  it('keeps pieces out of the tab order and the accessibility tree', () => {
    setup();
    expect(pieces()).toHaveLength(32);
    for (const el of pieces()) {
      expect(el).toHaveAttribute('tabindex', '-1');
      expect(el).toHaveAttribute('aria-hidden', 'true');
    }
    // No unnamed buttons: the only exposed button is the typed-move toggle.
    expect(screen.getAllByRole('button').map((b) => b.textContent?.trim())).toEqual([
      '⌨ Type a move',
    ]);
    expect(screen.getByRole('button', { name: 'Type a move' })).toBeInTheDocument();
  });

  it('tabs from the board straight to "Type a move"', () => {
    const { container } = setup();
    expect(tabbable(container)).toEqual([
      screen.getByRole('application'),
      screen.getByRole('button', { name: 'Type a move' }),
    ]);
  });

  it('keeps pieces hidden after they move', async () => {
    const { container } = setup();
    tap('g1');
    tap('f3');
    await waitFor(() => {
      const knight = sq('f3').querySelector('[aria-roledescription="draggable"]');
      expect(knight).toHaveAttribute('tabindex', '-1');
      expect(knight).toHaveAttribute('aria-hidden', 'true');
    });
    expect(tabbable(container)).toHaveLength(2);
  });

  it('moves focus from a clicked piece back to the board', () => {
    setup();
    const board = screen.getByRole('application');
    const piece = sq('e2').querySelector<HTMLElement>('[aria-roledescription="draggable"]')!;
    act(() => piece.focus());
    expect(document.activeElement).toBe(board);
  });
});
