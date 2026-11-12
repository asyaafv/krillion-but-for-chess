import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { applyDocumentSettings } from '../../../styles/applySettings';
import { ChallengeBar } from '../ChallengeBar';
import { Hearts } from '../Hearts';
import { Modal } from '../Modal';
import { ProgressDots } from '../ProgressDots';

function ModalHarness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>open</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Hello">
        <button>first</button>
        <button>last</button>
      </Modal>
    </>
  );
}

describe('Modal', () => {
  it('opens as a labelled dialog, traps Tab, closes on Escape and restores focus', async () => {
    render(<ModalHarness />);
    const opener = screen.getByText('open');
    opener.focus();
    fireEvent.click(opener);

    const dialog = await screen.findByRole('dialog', { name: 'Hello' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveFocus();

    // Shift+Tab from the dialog itself wraps to the last focusable element...
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(screen.getByText('last')).toHaveFocus();
    // ...and Tab from the last wraps to the first (the close button).
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();

    await act(async () => {
      fireEvent.keyDown(document, { key: 'Escape' });
    });
    expect(opener).toHaveFocus();
  });
});

describe('Hearts', () => {
  it('describes lives in words, not only color', () => {
    render(<Hearts lives={2} max={3} />);
    expect(screen.getByRole('img', { name: '2 of 3 lives left' })).toBeInTheDocument();
  });
});

describe('ProgressDots', () => {
  it('labels the current move', () => {
    render(<ProgressDots attempts={['correct', 'wrong']} total={3} />);
    expect(screen.getByRole('list', { name: 'Move 2 of 3' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Move 2: current, 1 mistake' })).toBeInTheDocument();
  });
});

describe('ChallengeBar', () => {
  it('reads as one sentence for screen readers', () => {
    render(
      <ChallengeBar
        puzzle={{
          fen: '8/8/8/8/8/8/8/8 b - - 0 1',
          title: 'Mate in 2',
          rating: 2300,
          date: '2026-11-15',
        }}
      />,
    );
    expect(
      screen.getByRole('group', {
        name: 'White to move. Mate in 2. Difficulty 5 of 5. Boss puzzle.',
      }),
    ).toBeInTheDocument();
  });
});

describe('applyDocumentSettings', () => {
  it('mirrors settings onto <html> data attributes', () => {
    const root = document.documentElement;
    applyDocumentSettings({
      theme: 'dark',
      boardTheme: 'mint',
      colorblind: true,
      reduceMotion: true,
    });
    expect(root.dataset).toMatchObject({
      theme: 'dark',
      board: 'mint',
      colorblind: 'true',
      reduceMotion: 'true',
    });
    applyDocumentSettings({
      theme: 'system',
      boardTheme: 'sunny',
      colorblind: false,
      reduceMotion: false,
    });
    expect(root.dataset.theme).toBeUndefined();
    expect(root.dataset.colorblind).toBeUndefined();
    expect(root.dataset.reduceMotion).toBeUndefined();
    expect(root.dataset.board).toBe('sunny');
  });
});
