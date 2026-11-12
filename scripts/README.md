# scripts: puzzle pipeline (workstream A)

Builds `public/puzzles/<YYYY-MM-DD>.json`, one encoded puzzle per day, from the
[Lichess puzzle database](https://database.lichess.org/#puzzles) (CC0). Runs on Node 24+
(native TypeScript type stripping, no build step) on Windows, macOS and Linux; the `.zst`
file is decompressed in pure JS with `fzstd`, so no native tools are needed.

```bash
npm run puzzles:build      # fill every missing day from LAUNCH_DATE for ~2 years
npm run puzzles:validate   # replay every shipped puzzle with chess.js (also runs in npm test)
```

The first build downloads ~310 MB to `scripts/.cache/` (git-ignored); reading it takes ~25 s.

## Options

`npm run puzzles:build -- [options]`

| Option          | Default                  | Meaning                                                        |
| --------------- | ------------------------ | -------------------------------------------------------------- |
| `--from`        | `LAUNCH_DATE`            | First date to schedule (read from `src/config.ts`)             |
| `--days`        | `731`                    | Number of days (two years)                                     |
| `--seed`        | `daily-chess-2026`       | Selection seed; same seed + same DB + same files = same output |
| `--force`       | off                      | Regenerate days in range even if a file exists                 |
| `--refresh`     | off                      | Download the database again                                    |
| `--per-bucket`  | `200`                    | Candidates kept per weekday × theme (memory vs. variety)       |
| `--out`, `--db` | `public/puzzles/`, cache | Output folder / database path                                  |

**Append-only by default.** Existing real puzzle files are never changed (people may have
played them already), and their ids are never reused, so re-running later (even with a newer
Lichess dump) only fills days that have no file yet. To extend the schedule, raise `--days`.
Hand-made samples (id `sample-*`) are always replaced. Use `--force` only before launch.

## Selection (PLAN.md §4)

1. **Quality:** Popularity ≥ 80, NbPlays ≥ 1000, RatingDeviation ≤ 80, ≤ 5 player moves
   (`moves.length / 2`).
2. **Weekday difficulty:** rating band + player-move range per weekday (`WEEKDAY_SPECS` in
   `lib/schedule.ts`): Mon 800–1200 / 1–2 … Sun 2100+ / 3–5.
3. **Theme spread:** every puzzle gets one _main theme_ (`mainTheme` in `lib/themes.ts`: all
   mates are `mate`, otherwise the first match in a motif priority list). Each day draws a main
   theme at random (mate weighted ×6, others ×1), never the same as the previous day's, then
   takes the best-ranked unused puzzle in that weekday × theme bucket.
4. **Determinism:** candidates are ranked by `hash(seed:id)` (not CSV order), and each day's
   draw uses a PRNG seeded with `seed:date`.
5. **Validation:** every pick is replayed with chess.js before it's written; bad ones are skipped.

**Title** (`titleFor`): `Mate in N` from the `mateInN` tag; otherwise `Win the queen` /
`Win material` from the material the player nets by the end of the line (pessimistic: the
opponent gets one recapture), `Save the game` for `equality` puzzles, else `Find the best move`.

## File format

```json
{ "v": 2, "data": "<base64>" }
```

`data` = base64 of the puzzle JSON (all `Puzzle` fields except `number`, which the app
computes from `LAUNCH_DATE`) XOR'd with a fixed key. Light obfuscation so the answer isn't
readable at a glance; not security. Encoder/decoder: `src/lib/puzzleCodec.ts`, which also
still reads the plain v1 format (`{ "v": 1, "puzzle": { ... } }`). Only `src/lib/puzzles.ts`
should read these files in the app.
