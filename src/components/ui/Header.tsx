import { APP_NAME } from '../../config';
import { IconButton } from './Button';
import { HelpIcon, SettingsIcon, StatsIcon } from './icons';

export type HeaderProps = {
  puzzleNumber?: number;
  onHelp: () => void;
  onStats: () => void;
  onSettings: () => void;
  className?: string;
};

/** App bar: help on the left, name + puzzle # in the middle, stats + settings on the right. */
export function Header({ puzzleNumber, onHelp, onStats, onSettings, className = '' }: HeaderProps) {
  return (
    <header
      className={`grid h-14 grid-cols-[auto_1fr_auto] items-center gap-1 border-b-2 border-border sm:h-16 ${className}`}
    >
      <IconButton label="How to play" icon={<HelpIcon />} onClick={onHelp} />
      <h1 className="flex min-w-0 items-center justify-center gap-2 text-center">
        <span
          aria-hidden="true"
          className="hidden size-8 shrink-0 -rotate-6 place-items-center rounded-[10px] bg-primary text-xl leading-none text-on-primary shadow-[0_3px_0_var(--color-primary-strong)] min-[400px]:grid"
        >
          ♞
        </span>
        <span className="truncate font-display text-lg font-bold tracking-tight min-[400px]:text-xl sm:text-2xl">
          {APP_NAME}
        </span>
        {puzzleNumber !== undefined && (
          <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 font-display text-sm font-bold text-on-accent">
            <span className="sr-only">Puzzle number </span>#{puzzleNumber}
          </span>
        )}
      </h1>
      <div className="flex items-center">
        <IconButton label="Statistics" icon={<StatsIcon />} onClick={onStats} />
        <IconButton label="Settings" icon={<SettingsIcon />} onClick={onSettings} />
      </div>
    </header>
  );
}
