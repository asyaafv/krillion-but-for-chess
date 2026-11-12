import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { IconButton } from './Button';
import { useMediaQuery } from './hooks';
import { CloseIcon } from './icons';

export type ModalProps = {
  open: boolean;
  onClose: () => void;
  /** Shown as the heading and used as the dialog's accessible name. */
  title: ReactNode;
  /** Hide the visible title (it stays available to screen readers). */
  hideTitle?: boolean;
  children: ReactNode;
  /** Sticky footer (e.g. a primary action). */
  footer?: ReactNode;
  /** Force a presentation; by default: bottom sheet below 640px, centered dialog above. */
  variant?: 'auto' | 'sheet' | 'dialog';
  /** Max width of the centered dialog. */
  size?: 'sm' | 'md';
  /**
   * false = can only be left through an action inside it (no close button, Esc, backdrop or
   * drag-down). Used for the first-visit How to play gate. Default true.
   */
  dismissible?: boolean;
};

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), ' +
  'textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Modal / BottomSheet. Phones get a sheet that slides up from the bottom (with safe-area
 * padding); wider screens get a centered card. Focus is trapped inside, Esc and the backdrop
 * close it, and focus returns to whatever opened it.
 */
export function Modal({
  open,
  onClose,
  title,
  hideTitle,
  children,
  footer,
  variant = 'auto',
  size = 'md',
  dismissible = true,
}: ModalProps) {
  const wide = useMediaQuery('(min-width: 640px)', true);
  const asSheet = variant === 'sheet' || (variant === 'auto' && !wide);
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const dragControls = useDragControls();
  const close = dismissible ? onClose : () => {};
  const onCloseRef = useRef(close);
  useEffect(() => {
    onCloseRef.current = close;
  });

  // Focus management + Esc + Tab trap + scroll lock while open.
  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const focusFirst = () => {
      const first = panel?.querySelector<HTMLElement>('[data-autofocus]') ?? panel;
      first?.focus({ preventScroll: true });
    };
    focusFirst();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => !el.closest('[inert], [hidden], [aria-hidden="true"]'),
      );
      if (items.length === 0) {
        e.preventDefault();
        panel.focus();
        return;
      }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === panel)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      } else if (!panel.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey, true);

    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.body.style.overflow = overflow;
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, [open]);

  const sheetMotion = {
    initial: { y: '100%' },
    animate: { y: 0 },
    exit: { y: '100%' },
    transition: { type: 'spring' as const, damping: 30, stiffness: 320 },
  };
  const dialogMotion = {
    initial: { opacity: 0, scale: 0.92, y: 16 },
    animate: { opacity: 1, scale: 1, y: 0 },
    exit: { opacity: 0, scale: 0.95, y: 8 },
    transition: { type: 'spring' as const, damping: 24, stiffness: 340 },
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className={`fixed inset-0 z-50 flex ${asSheet ? 'items-end' : 'items-center justify-center p-6'}`}
        >
          <motion.div
            className="absolute inset-0 bg-backdrop backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={close}
            aria-hidden="true"
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            {...(asSheet ? sheetMotion : dialogMotion)}
            drag={asSheet && dismissible ? 'y' : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 120 || info.velocity.y > 600) close();
            }}
            className={
              'relative flex max-h-[min(92dvh,900px)] w-full flex-col bg-surface text-text shadow-card outline-none ' +
              (asSheet
                ? 'rounded-t-[28px] pb-[env(safe-area-inset-bottom)]'
                : `rounded-ui-lg ${size === 'sm' ? 'max-w-sm' : 'max-w-lg'}`)
            }
          >
            {asSheet && dismissible && (
              <div
                className="flex touch-none justify-center pt-2.5 pb-1"
                aria-hidden="true"
                onPointerDown={(e) => dragControls.start(e)}
              >
                <div className="h-1.5 w-11 rounded-full bg-border" />
              </div>
            )}
            <div
              className={`flex items-center gap-2 px-5 ${asSheet ? 'pt-1' : 'pt-4'} ${hideTitle ? 'justify-end' : 'justify-between'}`}
            >
              <h2
                id={titleId}
                className={hideTitle ? 'sr-only' : 'pt-1 text-2xl font-bold tracking-tight'}
              >
                {title}
              </h2>
              {dismissible && (
                <IconButton label="Close" icon={<CloseIcon />} onClick={onClose} className="-mr-2" />
              )}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5">
              {children}
            </div>
            {footer && <div className="border-t-2 border-border px-5 py-4">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
