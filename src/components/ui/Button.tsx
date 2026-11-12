import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';

type Variant = 'primary' | 'secondary' | 'accent' | 'ghost';
type Size = 'md' | 'lg';

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  /** Optional icon shown before the label. */
  icon?: ReactNode;
  fullWidth?: boolean;
  ref?: Ref<HTMLButtonElement>;
};

const base =
  'inline-flex items-center justify-center gap-2 select-none font-display font-semibold ' +
  'rounded-ui transition-[transform,box-shadow,background-color] duration-100 ' +
  'disabled:opacity-50 disabled:pointer-events-none cursor-pointer';

/* "Chunky" buttons: a solid bottom edge that squashes when pressed. */
const variants: Record<Variant, string> = {
  primary:
    'bg-primary text-on-primary shadow-[0_4px_0_var(--color-primary-strong)] ' +
    'hover:brightness-105 active:translate-y-[3px] active:shadow-[0_1px_0_var(--color-primary-strong)]',
  accent:
    'bg-accent text-on-accent shadow-[0_4px_0_var(--color-accent-strong)] ' +
    'hover:brightness-105 active:translate-y-[3px] active:shadow-[0_1px_0_var(--color-accent-strong)]',
  secondary:
    'bg-surface text-text border-2 border-border shadow-[0_3px_0_var(--color-border)] ' +
    'hover:bg-surface-2 active:translate-y-[2px] active:shadow-[0_1px_0_var(--color-border)]',
  ghost: 'bg-transparent text-text hover:bg-surface-2 active:bg-primary-soft',
};

const sizes: Record<Size, string> = {
  md: 'h-11 px-4 text-base',
  lg: 'h-14 px-6 text-lg',
};

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  fullWidth,
  className = '',
  children,
  type = 'button',
  ref,
  ...rest
}: ButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      className={`${base} ${variants[variant]} ${sizes[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

export type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  /** Required: icon-only buttons need an accessible name. */
  label: string;
  icon: ReactNode;
  ref?: Ref<HTMLButtonElement>;
};

/** Round 44×44 icon button (Apple's minimum touch target). */
export function IconButton({
  label,
  icon,
  className = '',
  type = 'button',
  ref,
  ...rest
}: IconButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={
        'inline-grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-text ' +
        'transition-[transform,background-color] duration-100 hover:bg-surface-2 ' +
        `active:scale-90 active:bg-primary-soft ${className}`
      }
      {...rest}
    >
      {icon}
    </button>
  );
}
