# Project notes for Claude sessions

Daily chess puzzle game (Wordle-style). **Read PLAN.md first**: it has the product decisions,
the game rules, the folder ownership per workstream, and the build phases.

## Commands

- `npm run dev`: local dev server
- `npm test`: Vitest (unit + puzzle file checks)
- `npm run lint`, `npm run typecheck`, `npm run build`: all must pass before a PR (CI runs them)

## Ground rules

- Shared shapes live in `src/types.ts`; constants in `src/config.ts`. Prefer adding optional
  fields to renaming. Call out any breaking change to these in the PR description.
- Stay inside the folders your workstream owns (PLAN.md §7). If you need something from another
  workstream that doesn't exist yet, stub it locally behind the shared types, don't build it there.
- Colors come from CSS variables in `src/styles/tokens.css` (Tailwind names in `src/index.css`).
  Never hard-code colors.
- Build URLs from `import.meta.env.BASE_URL` (the site is served under `/krillion-but-for-chess/`
  on GitHub Pages).
- Phone first: test layouts at 375px wide as well as desktop.
- Licensing: only MIT/BSD/CC0-style dependencies and assets. No chessground, no Lichess piece
  sets (GPL).
