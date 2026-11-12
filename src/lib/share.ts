/**
 * Share text (PLAN.md §5) and sharing it via the native share sheet or the clipboard.
 *
 *   Daily Chess Puzzle #142 ♞ Mate in 3
 *   🟩🟥🟩🟩  ❤️❤️🖤
 *   🔥 Streak: 12
 *   https://example.github.io/krillion-but-for-chess/
 */
import { APP_NAME, MAX_LIVES } from '../config';
import type { MoveResult, Puzzle } from '../types';

export type ShareTextInput = {
  puzzle: Pick<Puzzle, 'number' | 'title'>;
  /** Every move attempt in order, as in GameState.attempts. */
  attempts: readonly MoveResult[];
  livesLeft: number;
  /** Current streak to show; the line is left out when it is 0. */
  streak: number;
  /** Link to the game; defaults to `siteUrl()`. Left out when empty. */
  url?: string;
  /** Blue/orange instead of green/red, matching the colorblind board. */
  colorblind?: boolean;
};

const SQUARES: Record<'normal' | 'colorblind', Record<MoveResult, string>> = {
  normal: { correct: '🟩', wrong: '🟥', revealed: '⬛' },
  colorblind: { correct: '🟦', wrong: '🟧', revealed: '⬛' },
};

/** Public URL of the game: origin + Vite base path (e.g. ".../krillion-but-for-chess/"). */
export function siteUrl(): string {
  try {
    return new URL(import.meta.env.BASE_URL, window.location.origin).href;
  } catch {
    return '';
  }
}

export function buildShareText({
  puzzle,
  attempts,
  livesLeft,
  streak,
  url = siteUrl(),
  colorblind = false,
}: ShareTextInput): string {
  const squares = SQUARES[colorblind ? 'colorblind' : 'normal'];
  const grid = attempts.map((a) => squares[a]).join('');
  const lives = Math.min(MAX_LIVES, Math.max(0, Math.floor(livesLeft)));
  const hearts = '❤️'.repeat(lives) + '🖤'.repeat(MAX_LIVES - lives);

  const lines = [`${APP_NAME} #${puzzle.number} ♞ ${puzzle.title}`, `${grid}  ${hearts}`];
  if (streak > 0) lines.push(`🔥 Streak: ${streak}`);
  if (url) lines.push(url);
  return lines.join('\n');
}

/**
 * What `shareResult` did, so the UI can react:
 * - "shared": native share sheet completed → no toast needed
 * - "copied": text is on the clipboard → toast "Copied!"
 * - "cancelled": the player closed the share sheet → do nothing
 * - "failed": neither worked → show the text so they can copy it by hand
 */
export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

/** Phones and tablets (touch-first): use the native share sheet there, clipboard elsewhere. */
function prefersNativeShare(): boolean {
  try {
    const uaMobile = (navigator as Navigator & { userAgentData?: { mobile?: boolean } })
      .userAgentData?.mobile;
    if (uaMobile !== undefined) return uaMobile;
    return window.matchMedia?.('(pointer: coarse)').matches ?? false;
  } catch {
    return false;
  }
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Permission denied or insecure context: try the legacy path below.
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand?.('copy') ?? false;
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}

/**
 * Shares `text`: native share sheet on phones (when available), otherwise the clipboard.
 * Must be called from a click/tap handler (browsers require a user gesture for both).
 */
export async function shareResult(text: string): Promise<ShareOutcome> {
  const data: ShareData = { text };
  const canNativeShare =
    prefersNativeShare() &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    (typeof navigator.canShare !== 'function' || navigator.canShare(data));

  if (canNativeShare) {
    try {
      await navigator.share(data);
      return 'shared';
    } catch (error) {
      // Duck-typed: DOMException isn't an Error subclass in every engine (older Safari, jsdom).
      if ((error as { name?: unknown } | null)?.name === 'AbortError') return 'cancelled';
      // NotAllowedError etc.: fall through to the clipboard.
    }
  }
  return (await copyToClipboard(text)) ? 'copied' : 'failed';
}
