import type { ReactNode } from 'react';
import type { Settings as SettingsData } from '../types';
import { BOARD_THEMES } from '../styles/applySettings';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Switch } from '../components/ui/Switch';
import { CheckIcon, EyeIcon, MoonIcon, SunIcon, SystemIcon } from '../components/ui/icons';

export type SettingsProps = {
  settings: SettingsData;
  onChange: (next: SettingsData) => void;
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col">
      <h3 className="mb-1 text-sm font-extrabold tracking-wider text-muted uppercase">{title}</h3>
      {children}
    </section>
  );
}

// A few pieces on a 4×4 corner of the board, so each swatch feels like a real board.
const PREVIEW_PIECES: Record<number, string> = { 1: '♞', 6: '♟', 11: '♛', 12: '♜' };

/**
 * Mini 4×4 board using a theme's own tokens (data-board on the swatch scopes them).
 * 'auto' is drawn split along the diagonal: sunny (light mode) top-left, berry (dark) bottom-right.
 */
export function BoardSwatch({ theme }: { theme: SettingsData['boardTheme'] }) {
  const auto = theme === 'auto';
  return (
    <span
      data-board={auto ? 'sunny' : theme}
      aria-hidden="true"
      className="grid aspect-square w-full grid-cols-4 overflow-hidden rounded-[10px] border-[3px] border-[var(--board-frame)]"
    >
      {Array.from({ length: 16 }, (_, i) => {
        const row = Math.floor(i / 4);
        const dark = (row + i) % 2 === 1;
        const berryHalf = auto && row + (i % 4) >= 4;
        return (
          <span
            key={i}
            data-board={berryHalf ? 'berry' : undefined}
            className={`grid place-items-center text-[clamp(12px,3.4vw,20px)] leading-none ${dark ? 'bg-sq-dark' : 'bg-sq-light'}`}
            style={{ color: 'var(--color-on-vivid)' }}
          >
            {PREVIEW_PIECES[i]}
          </span>
        );
      })}
    </span>
  );
}

/** All Settings fields. Fully controlled: every change calls onChange with the whole object. */
export function Settings({ settings, onChange }: SettingsProps) {
  const set = <K extends keyof SettingsData>(key: K, value: SettingsData[K]) =>
    onChange({ ...settings, [key]: value });

  return (
    <div className="flex flex-col gap-6">
      <Section title="Appearance">
        <div className="flex flex-col gap-4 pt-1">
          <SegmentedControl
            label="Theme"
            value={settings.theme}
            onChange={(v) => set('theme', v)}
            options={[
              { value: 'light', label: 'Light', icon: <SunIcon size={18} /> },
              { value: 'dark', label: 'Dark', icon: <MoonIcon size={18} /> },
              { value: 'system', label: 'Auto', icon: <SystemIcon size={18} /> },
            ]}
          />
          <div role="radiogroup" aria-label="Board colors" className="grid grid-cols-4 gap-2">
            {BOARD_THEMES.map((t) => {
              const selected = settings.boardTheme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={t.id === 'auto' ? 'Auto (matches light/dark)' : undefined}
                  onClick={() => set('boardTheme', t.id)}
                  className={
                    'relative flex cursor-pointer flex-col items-center gap-1.5 rounded-ui border-[3px] p-1.5 transition-[transform,border-color] duration-150 active:scale-95 ' +
                    (selected
                      ? 'border-primary bg-primary-soft'
                      : 'border-transparent bg-surface-2 hover:border-border')
                  }
                >
                  <BoardSwatch theme={t.id} />
                  <span className="font-bold">{t.label}</span>
                  {selected && (
                    <span
                      className="absolute -top-2 -right-2 grid size-7 place-items-center rounded-full bg-primary text-on-primary shadow-pop"
                      aria-hidden="true"
                    >
                      <CheckIcon size={16} strokeWidth={3.4} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {settings.boardTheme === 'auto' && (
            <p className="-mt-1 text-sm text-muted">Sunny in light mode, Berry in dark mode.</p>
          )}
        </div>
      </Section>

      <Section title="Game">
        <div className="divide-y-2 divide-border">
          <Switch
            label="Sound effects"
            description="Chimes and buzzes on moves"
            icon={
              <span className="text-lg" aria-hidden="true">
                🔊
              </span>
            }
            checked={settings.sound}
            onChange={(v) => set('sound', v)}
          />
          <Switch
            label="Board coordinates"
            description="Show a–h and 1–8 on the edges"
            // Text colour, not the violet: violet on surface-2 is 4.45:1 in light mode (< AA 4.5).
            icon={<span className="font-display text-base font-bold text-text">a1</span>}
            checked={settings.showCoordinates}
            onChange={(v) => set('showCoordinates', v)}
          />
        </div>
      </Section>

      <Section title="Accessibility">
        <div className="divide-y-2 divide-border">
          <Switch
            label="Reduce motion"
            description="Fewer animations, no confetti"
            icon={
              <span className="text-lg" aria-hidden="true">
                🐢
              </span>
            }
            checked={settings.reduceMotion}
            onChange={(v) => set('reduceMotion', v)}
          />
          <Switch
            label="Colorblind mode"
            description="Blue for right, orange for wrong"
            icon={<EyeIcon size={20} />}
            checked={settings.colorblind}
            onChange={(v) => set('colorblind', v)}
          />
        </div>
      </Section>

      <p className="text-center text-sm text-muted">
        Puzzles from the{' '}
        <a
          href="https://database.lichess.org/#puzzles"
          target="_blank"
          rel="noopener noreferrer"
          className="font-bold underline underline-offset-2"
        >
          Lichess puzzle database
        </a>{' '}
        (CC0).
      </p>
    </div>
  );
}
