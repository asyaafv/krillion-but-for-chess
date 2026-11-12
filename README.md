# Daily Chess Puzzle (working title)

A Wordle-style daily chess puzzle: one puzzle a day, up to 5 moves, 3 lives, share your result.

```bash
npm install
npm run dev
```

See [PLAN.md](PLAN.md) for the full plan. Puzzles come from the
[Lichess puzzle database](https://database.lichess.org/#puzzles) (CC0).

## Analytics

Optional, off by default, and cookie-free (no consent banner needed). `src/lib/analytics.ts`
exports `track(event, props?)`:

| Event            | Props                        | When                            |
| ---------------- | ---------------------------- | ------------------------------- |
| `app_open`       |                              | App loaded (sent as a pageview) |
| `puzzle_started` | `{ puzzleNumber }`           | Setup move or first move played |
| `puzzle_solved`  | `{ puzzleNumber, mistakes }` | Puzzle solved                   |
| `puzzle_failed`  | `{ puzzleNumber }`           | Out of lives                    |
| `result_shared`  | `{ puzzleNumber }`           | Share button used               |

`puzzle_started`, `puzzle_solved` and `puzzle_failed` are sent at most once per puzzle per device.
No cookies, identifiers or personal data are sent, and browsers with Do Not Track or Global
Privacy Control enabled send nothing.

To turn it on, pick a provider and set the build-time variables listed in
[`.env.example`](.env.example). For the deployed site, add them as GitHub repository
**variables** (Settings → Secrets and variables → Actions → Variables); the deploy workflow
passes them to the build.

- **GoatCounter** (free for non-commercial use): create a site, then set
  `VITE_ANALYTICS_PROVIDER=goatcounter` and `VITE_ANALYTICS_URL=https://<code>.goatcounter.com`.
  Events show up as paths named after the event; GoatCounter has no event properties, so the
  puzzle number and mistakes are in the title.
- **Umami** (Umami Cloud or self-hosted): add a website, then set `VITE_ANALYTICS_PROVIDER=umami`,
  `VITE_ANALYTICS_URL=https://cloud.umami.is` (or your host) and `VITE_ANALYTICS_SITE_ID=<website id>`.
  Event props show up as event data.

With no provider set, `track` does nothing (it logs to the console in `npm run dev`).
