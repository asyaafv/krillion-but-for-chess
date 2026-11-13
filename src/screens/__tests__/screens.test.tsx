import { fireEvent, render, screen, within } from '@testing-library/react';
import type { Settings as SettingsData, Stats as StatsData } from '../../types';
import { Results } from '../Results';
import { Settings } from '../Settings';
import { Stats } from '../Stats';
import { solvePercent } from '../statsMath';

const STATS: StatsData = {
  played: 10,
  solved: 8,
  currentStreak: 3,
  maxStreak: 5,
  histogram: { 0: 4, 1: 3, 2: 1, failed: 2 },
};

const SETTINGS: SettingsData = {
  theme: 'system',
  boardTheme: 'sunny',
  sound: true,
  showCoordinates: false,
  reduceMotion: false,
  colorblind: false,
};

describe('Results', () => {
  const puzzle = { number: 7, title: 'Mate in 2', gameUrl: 'https://lichess.org/abc' };

  it('shows a solved summary, the attempts grid, and calls onShare', () => {
    const onShare = vi.fn();
    render(
      <Results
        outcome="solved"
        puzzle={puzzle}
        attempts={['correct', 'wrong', 'correct']}
        livesLeft={2}
        streak={4}
        onShare={onShare}
      />,
    );
    expect(screen.getByText('Solved!')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Your moves' }).children).toHaveLength(3);
    expect(screen.getByLabelText('Move 2: wrong')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /share/i }));
    expect(onShare).toHaveBeenCalledOnce();
    expect(screen.getByRole('link', { name: /original game on lichess/i })).toHaveAttribute(
      'href',
      'https://lichess.org/abc',
    );
  });

  it('shows the failed state and hides the Lichess link when there is no game', () => {
    render(
      <Results
        outcome="failed"
        puzzle={{ ...puzzle, gameUrl: '' }}
        attempts={['wrong', 'wrong', 'wrong', 'revealed', 'revealed']}
        livesLeft={0}
        onShare={() => {}}
        shareStatus="copied"
      />,
    );
    expect(screen.getByText('So close!')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /copied/i })).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});

describe('Stats', () => {
  it('shows the numbers and highlights today', () => {
    render(<Stats stats={STATS} highlight={1} />);
    expect(screen.getByText('80')).toBeInTheDocument();
    expect(screen.getByLabelText('1 mistake: 3 (today)')).toBeInTheDocument();
  });

  it('has an empty state', () => {
    render(<Stats stats={{ ...STATS, played: 0, solved: 0 }} />);
    expect(screen.getByText(/solve your first puzzle/i)).toBeInTheDocument();
  });

  it('computes solve percent safely', () => {
    expect(solvePercent({ played: 0, solved: 0 })).toBe(0);
    expect(solvePercent({ played: 3, solved: 2 })).toBe(67);
  });
});

describe('Settings', () => {
  it('reports every change as a whole Settings object', () => {
    const onChange = vi.fn();
    render(<Settings settings={SETTINGS} onChange={onChange} />);

    fireEvent.click(screen.getByRole('switch', { name: /colorblind mode/i }));
    expect(onChange).toHaveBeenLastCalledWith({ ...SETTINGS, colorblind: true });

    fireEvent.click(screen.getByRole('radio', { name: 'Berry' }));
    expect(onChange).toHaveBeenLastCalledWith({ ...SETTINGS, boardTheme: 'berry' });

    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(onChange).toHaveBeenLastCalledWith({ ...SETTINGS, theme: 'dark' });
  });

  it('marks the current choices as checked', () => {
    render(<Settings settings={SETTINGS} onChange={() => {}} />);
    expect(screen.getByRole('radio', { name: 'Sunny' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('switch', { name: /sound/i })).toHaveAttribute('aria-checked', 'true');
  });
});

describe('Settings board picker', () => {
  it('shows Auto first, selected by default, and keeps the palettes', () => {
    const onChange = vi.fn();
    render(<Settings settings={{ ...SETTINGS, boardTheme: 'auto' }} onChange={onChange} />);

    const group = screen.getByRole('radiogroup', { name: 'Board colors' });
    const radios = within(group).getAllByRole('radio');
    expect(radios).toHaveLength(4);
    expect(radios[0]).toHaveAccessibleName('Auto (matches light/dark)');
    expect(radios[1]).toHaveAccessibleName('Sunny');
    expect(radios[2]).toHaveAccessibleName('Berry');
    expect(radios[3]).toHaveAccessibleName('Mint');
    expect(screen.getByRole('radio', { name: 'Auto (matches light/dark)' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.getByText(/sunny in light mode, berry in dark mode/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: 'Mint' }));
    expect(onChange).toHaveBeenLastCalledWith({ ...SETTINGS, boardTheme: 'mint' });
  });

  it('can switch back to Auto', () => {
    const onChange = vi.fn();
    render(<Settings settings={SETTINGS} onChange={onChange} />);
    expect(screen.queryByText(/sunny in light mode/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Auto (matches light/dark)' }));
    expect(onChange).toHaveBeenLastCalledWith({ ...SETTINGS, boardTheme: 'auto' });
  });
});
