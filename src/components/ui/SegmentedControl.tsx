import { type KeyboardEvent, type ReactNode } from 'react';

export type SegmentOption<T extends string> = { value: T; label: string; icon?: ReactNode };

export type SegmentedControlProps<T extends string> = {
  label: string;
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
};

/** Pill-shaped radio group (arrow keys move the selection, like native radios). */
export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
}: SegmentedControlProps<T>) {
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = options.findIndex((o) => o.value === value);
    const delta =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0;
    if (!delta) return;
    e.preventDefault();
    const next = options[(i + delta + options.length) % options.length]!;
    onChange(next.value);
    (e.currentTarget.querySelector(`[data-value="${next.value}"]`) as HTMLElement | null)?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKey}
      className="grid auto-cols-fr grid-flow-col gap-1 rounded-full border-2 border-border bg-surface-2 p-1"
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            data-value={o.value}
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={
              'inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 font-bold transition-colors duration-150 ' +
              (selected ? 'bg-surface text-text shadow-pop' : 'text-muted hover:text-text')
            }
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
