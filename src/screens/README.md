# src/screens

Owned by workstream D. Each screen is content only; wrap it in `<Modal>` from
`src/components/ui/Modal.tsx`.

- `HowToPlay`: rules plus an animated mini board. Optional `onPlay` button.
- `Results`: solved/failed headline, attempts grid (same order as the share text), hearts,
  streak, **Share** (`onShare`, `shareStatus` for "Copied!"), countdown, Lichess link, and the
  stats block when `stats` is passed.
- `Stats`: played, solve %, current/best streak, mistakes histogram (`highlight` today's bar).
- `Settings`: every `Settings` field, controlled (`onChange` gets the whole object).
- `Gallery`: dev-only review page. `/?demo=ui` shows every component; `/?demo=ui&view=layout`
  shows the full game layout with fake Correct/Wrong buttons. URL knobs for screenshots:
  `&theme=dark`, `&board=sunny|berry|mint` (default auto), `&colorblind=1`, `&reduce=1`,
  `&open=help|stats|settings|solved|failed`.
