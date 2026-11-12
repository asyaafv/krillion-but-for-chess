import { useEffect, useRef } from 'react';
import { defaultPieces } from 'react-chessboard';
import type { Color, PromotionPiece } from '../../types';

const CHOICES: { piece: PromotionPiece; label: string }[] = [
  { piece: 'q', label: 'Queen' },
  { piece: 'n', label: 'Knight' },
  { piece: 'r', label: 'Rook' },
  { piece: 'b', label: 'Bishop' },
];

type Props = {
  color: Color;
  onPick: (piece: PromotionPiece) => void;
  onCancel: () => void;
};

/** Friendly "what should your pawn become?" card shown over the board. Queen comes first. */
export function PromotionPicker({ color, onPick, onCancel }: Props) {
  const firstRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    firstRef.current?.focus({ preventScroll: true });
  }, []);

  const prefix = color === 'white' ? 'w' : 'b';

  return (
    <div
      className="pb-promo-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onCancel();
        }
      }}
    >
      <div
        className="pb-promo-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pb-promo-title"
      >
        <p id="pb-promo-title" className="pb-promo-title">
          Promote your pawn to…
        </p>
        <div className="pb-promo-choices">
          {CHOICES.map(({ piece, label }, i) => {
            const Svg = defaultPieces[`${prefix}${piece.toUpperCase()}`];
            return (
              <button
                key={piece}
                ref={i === 0 ? firstRef : undefined}
                type="button"
                className={i === 0 ? 'pb-promo-choice pb-promo-choice--first' : 'pb-promo-choice'}
                aria-label={label}
                data-promotion={piece}
                onClick={() => onPick(piece)}
              >
                <span className="pb-promo-piece" aria-hidden="true">
                  {Svg ? <Svg /> : null}
                </span>
                <span className="pb-promo-label">{label}</span>
              </button>
            );
          })}
        </div>
        <button type="button" className="pb-promo-cancel" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
