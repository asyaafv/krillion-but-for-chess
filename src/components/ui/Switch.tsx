import { motion } from 'framer-motion';
import { useId, type ReactNode } from 'react';

export type SwitchProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
};

/** Settings row with a big friendly toggle (role="switch"). The whole row is clickable. */
export function Switch({ checked, onChange, label, description, icon }: SwitchProps) {
  const id = useId();
  return (
    <div className="flex items-center gap-3 py-3">
      {icon && (
        <span
          className="grid size-10 shrink-0 place-items-center rounded-ui-sm bg-surface-2 text-primary"
          aria-hidden="true"
        >
          {icon}
        </span>
      )}
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
        <span className="block font-bold">{label}</span>
        {description && <span className="block text-sm text-muted">{description}</span>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={
          'relative h-8 w-14 shrink-0 cursor-pointer rounded-full border-2 transition-colors duration-150 ' +
          (checked ? 'border-primary bg-primary' : 'border-border bg-surface-2')
        }
      >
        <motion.span
          className="absolute top-0.5 left-0.5 block size-6 rounded-full bg-knob shadow-pop"
          initial={false}
          animate={{ x: checked ? 24 : 0 }}
          transition={{ type: 'spring', stiffness: 600, damping: 32 }}
        />
      </button>
    </div>
  );
}
