import { useEffect, useState, useSyncExternalStore } from 'react';

/** Subscribe to a media query. SSR/jsdom-safe (falls back to `fallback`). */
export function useMediaQuery(query: string, fallback = false): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => {};
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    () =>
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia(query).matches
        : fallback,
    () => fallback,
  );
}

function readReduceAttr(): boolean {
  return (
    typeof document !== 'undefined' && document.documentElement.dataset.reduceMotion === 'true'
  );
}

/**
 * True when motion should be minimised: either the in-app setting (data-reduce-motion="true"
 * on <html>, see applyDocumentSettings) or the OS "reduce motion" preference.
 */
export function usePrefersReducedMotion(): boolean {
  const os = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [attr, setAttr] = useState(readReduceAttr);
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return;
    const obs = new MutationObserver(() => setAttr(readReduceAttr()));
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-reduce-motion'],
    });
    return () => obs.disconnect();
  }, []);
  return os || attr;
}

/** Non-hook version for imperative effects (confetti, etc.). */
export function prefersReducedMotionNow(): boolean {
  if (readReduceAttr()) return true;
  return typeof window !== 'undefined' && !!window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

/** Re-render every `ms` milliseconds; returns the current time. */
export function useNow(ms = 1000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}
