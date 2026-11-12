import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

/**
 * True when motion should be toned down: the OS asks for it (`prefers-reduced-motion`), or the
 * app's own setting is on (`<html data-reduce-motion="true">`, or the bare attribute).
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

function getSnapshot(): boolean {
  const attr = document.documentElement.getAttribute('data-reduce-motion');
  if (attr !== null && attr !== 'false') return true;
  return typeof window.matchMedia === 'function' && window.matchMedia(QUERY).matches;
}

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-reduce-motion'],
  });
  const mql = typeof window.matchMedia === 'function' ? window.matchMedia(QUERY) : null;
  mql?.addEventListener?.('change', onChange);
  return () => {
    observer.disconnect();
    mql?.removeEventListener?.('change', onChange);
  };
}
