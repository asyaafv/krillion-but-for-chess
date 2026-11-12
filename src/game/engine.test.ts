import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MAX_LIVES } from '../config';
import type { GameAction, GameState, PromotionPiece, Puzzle, PuzzleFile } from '../types';
import {
  createInitialState,
  currentPlayerMoveIndex,
  expectedMove,
  fenAtPly,
  gameReducer,
  isGameOver,
  isPlayerTurn,
  mistakeCount,
  parseUci,
  playerColor,
  playerMoveCount,
  toSavedProgress,
} from './index';

// ---------- fixtures ----------

const PUZZLE_DIR = join(__dirname, '..', '..', 'public', 'puzzles');
const sampleFiles = readdirSync(PUZZLE_DIR).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f));

function sample(date: string): Puzzle {
  return (JSON.parse(readFileSync(join(PUZZLE_DIR, `${date}.json`), 'utf8')) as PuzzleFile).puzzle;
}

const mateIn1 = sample('2026-11-09'); // c5c4, a1a8#
const winRook = sample('2026-11-10'); // 2 player moves, not mate
const mateIn2 = sample('2026-11-12'); // e2e8 d8e8 e1e8#
const mateIn5 = sample('2026-11-15'); // 5 player moves

function custom(id: string, fen: string, moves: string[]): Puzzle {
  return {
    id,
    number: 0,
    date: '2026-01-01',
    fen,
    moves,
    rating: 1500,
    themes: [],
    gameUrl: '',
    title: 'Test',
  };
}

/** Two mates in one (Ra8# and Rb8#); the listed line is a longer, slower route. */
const twoRooks = custom('two-rooks', '7k/6pp/8/2p5/8/8/1R6/R5K1 b - - 0 1', [
  'c5c4',
  'b2b7',
  'c4c3',
  'a1a8',
]);
/** e7e8q# is listed; e7e8r# also mates; e8=N and e8=B don't. */
const promoteMate = custom('promote-mate', 'k7/4P3/1K6/8/8/8/8/8 b - - 0 1', ['a8b8', 'e7e8q']);
/** Knight underpromotion with check; a queen on e8 is neither the listed move nor mate. */
const promoteKnight = custom('promote-knight', '8/4P3/8/3k4/8/8/8/K7 b - - 0 1', ['d5d6', 'e7e8n']);

// ---------- helpers ----------

let clock = 1000;

function move(uci: string, promotion?: PromotionPiece): GameAction {
  const parsed = parseUci(uci);
  if (!parsed) throw new Error(`bad uci ${uci}`);
  const promo = promotion ?? parsed.promotion;
  return {
    type: 'playerMove',
    from: parsed.from,
    to: parsed.to,
    ...(promo ? { promotion: promo } : {}),
    at: ++clock,
  };
}

function run(state: GameState, ...actions: GameAction[]): GameState {
  return actions.reduce(gameReducer, state);
}

/** Starts the puzzle and plays the setup move. */
function started(puzzle: Puzzle): GameState {
  return run(createInitialState(puzzle), { type: 'playSetupMove' });
}

/** Plays the whole listed line perfectly. */
function solvePerfectly(puzzle: Puzzle): GameState {
  let state = started(puzzle);
  for (let ply = 1; ply < puzzle.moves.length; ply += 2) {
    expect(state.status).toBe('awaitingMove');
    state = gameReducer(state, move(puzzle.moves[ply]!));
    if (state.status === 'opponentReply') state = gameReducer(state, { type: 'playOpponentReply' });
  }
  return state;
}

/** A legal move for the player that isn't the expected one (and doesn't mate). */
const WRONG: Record<string, string> = {
  'sample-1': 'g1f1',
  'sample-2': 'g1f1',
  'sample-4': 'h2h3',
};

// ---------- tests ----------

describe('custom fixtures', () => {
  it.each([twoRooks, promoteMate, promoteKnight])('$id replays legally', (puzzle) => {
    expect(() => fenAtPly(puzzle, puzzle.moves.length)).not.toThrow();
  });
});

describe('createInitialState', () => {
  it('starts in intro at the puzzle position with full lives', () => {
    const state = createInitialState(mateIn2);
    expect(state).toEqual({
      puzzle: mateIn2,
      status: 'intro',
      fen: mateIn2.fen,
      ply: 0,
      livesLeft: MAX_LIVES,
      attempts: [],
    });
  });
});

describe('playSetupMove', () => {
  it("plays the opponent's first move and hands over to the player", () => {
    const state = started(mateIn2);
    expect(state.status).toBe('awaitingMove');
    expect(state.ply).toBe(1);
    expect(state.fen).toBe(fenAtPly(mateIn2, 1));
    expect(state.lastMove).toEqual({ from: 'a6', to: 'a5' });
    expect(state.attempts).toEqual([]);
  });
});

describe('solving', () => {
  it('1-move mate', () => {
    const state = gameReducer(started(mateIn1), move('a1a8'));
    expect(state.status).toBe('solved');
    expect(state.ply).toBe(2);
    expect(state.attempts).toEqual(['correct']);
    expect(state.livesLeft).toBe(MAX_LIVES);
    expect(state.lastMove).toEqual({ from: 'a1', to: 'a8' });
    expect(state.lastFeedback).toMatchObject({ kind: 'correct', square: 'a8' });
    expect(isGameOver(state)).toBe(true);
  });

  it('5-move line with automatic opponent replies', () => {
    let state = started(mateIn5);
    expect(playerMoveCount(mateIn5)).toBe(5);
    for (let i = 0; i < 5; i++) {
      expect(currentPlayerMoveIndex(state)).toBe(i);
      expect(state.status).toBe('awaitingMove');
      const expected = mateIn5.moves[1 + i * 2]!;
      expect(expectedMove(state)?.uci).toBe(expected);
      state = gameReducer(state, move(expected));
      if (i < 4) {
        expect(state.status).toBe('opponentReply');
        expect(state.lastFeedback?.kind).toBe('correct');
        state = gameReducer(state, { type: 'playOpponentReply' });
        expect(state.lastFeedback).toBeUndefined();
        expect(state.lastMove?.to).toBe(mateIn5.moves[2 + i * 2]!.slice(2, 4));
      }
    }
    expect(state.status).toBe('solved');
    expect(state.attempts).toEqual(['correct', 'correct', 'correct', 'correct', 'correct']);
    expect(state.fen).toBe(fenAtPly(mateIn5, mateIn5.moves.length));
    expect(currentPlayerMoveIndex(state)).toBe(5);
    expect(expectedMove(state)).toBeUndefined();
  });

  it.each(sampleFiles)('every sample (%s) is solvable by playing its line', (file) => {
    const puzzle = sample(file.replace('.json', ''));
    const state = solvePerfectly(puzzle);
    expect(state.status).toBe('solved');
    expect(state.attempts).toEqual(Array(playerMoveCount(puzzle)).fill('correct'));
  });
});

describe('wrong moves', () => {
  it('wrong then right: loses a life, keeps the position, then continues', () => {
    const before = started(winRook);
    const wrong = gameReducer(before, move(WRONG['sample-2']!));
    expect(wrong.status).toBe('awaitingMove');
    expect(wrong.livesLeft).toBe(MAX_LIVES - 1);
    expect(wrong.fen).toBe(before.fen);
    expect(wrong.ply).toBe(before.ply);
    expect(wrong.lastMove).toEqual(before.lastMove);
    expect(wrong.attempts).toEqual(['wrong']);
    expect(wrong.lastFeedback).toMatchObject({ kind: 'wrong', square: 'f1' });
    expect(mistakeCount(wrong)).toBe(1);

    const right = run(wrong, move('d5c7'), { type: 'playOpponentReply' }, move('c7a8'));
    expect(right.status).toBe('solved');
    expect(right.attempts).toEqual(['wrong', 'correct', 'correct']);
    expect(right.livesLeft).toBe(MAX_LIVES - 1);
  });

  it('gives each wrong attempt a fresh timestamp so the UI can replay the animation', () => {
    const a = gameReducer(started(winRook), move(WRONG['sample-2']!));
    const b = gameReducer(a, move(WRONG['sample-2']!));
    expect(b.lastFeedback!.at).toBeGreaterThan(a.lastFeedback!.at);
  });

  it('3 strikes → revealing → solution plays out → failed', () => {
    const wrong = move(WRONG['sample-4']!);
    let state = run(started(mateIn2), wrong, wrong);
    expect(state.status).toBe('awaitingMove');
    expect(state.livesLeft).toBe(1);

    state = gameReducer(state, wrong);
    expect(state.status).toBe('revealing');
    expect(state.livesLeft).toBe(0);
    expect(state.attempts).toEqual(['wrong', 'wrong', 'wrong']);
    expect(isPlayerTurn(state)).toBe(false);

    // Player moves can't be made while revealing.
    expect(gameReducer(state, move('e2e8'))).toBe(state);

    expect(expectedMove(state)?.uci).toBe('e2e8');
    state = gameReducer(state, { type: 'revealStep' });
    expect(state.status).toBe('revealing');
    expect(state.lastMove).toEqual({ from: 'e2', to: 'e8' });
    expect(state.attempts).toEqual(['wrong', 'wrong', 'wrong', 'revealed']);

    state = gameReducer(state, { type: 'revealStep' }); // opponent: d8e8
    expect(state.status).toBe('revealing');
    expect(state.attempts).toHaveLength(4);

    state = gameReducer(state, { type: 'revealStep' }); // player: e1e8#
    expect(state.status).toBe('failed');
    expect(state.attempts).toEqual(['wrong', 'wrong', 'wrong', 'revealed', 'revealed']);
    expect(state.fen).toBe(fenAtPly(mateIn2, mateIn2.moves.length));
    expect(currentPlayerMoveIndex(state)).toBe(2);
    expect(isGameOver(state)).toBe(true);

    expect(gameReducer(state, { type: 'revealStep' })).toBe(state);
  });

  it('only marks the moves that were not already found as revealed', () => {
    const wrong = move('g1f1'); // still legal and wrong after the first correct pair
    let state = run(
      started(winRook),
      move('d5c7'),
      { type: 'playOpponentReply' },
      wrong,
      wrong,
      wrong,
    );
    expect(state.status).toBe('revealing');
    state = run(state, { type: 'revealStep' });
    expect(state.status).toBe('failed');
    expect(state.attempts).toEqual(['correct', 'wrong', 'wrong', 'wrong', 'revealed']);
  });
});

describe('alternate checkmate', () => {
  it('accepts a mate that is not the listed move', () => {
    const state = gameReducer(started(twoRooks), move('b2b8'));
    expect(state.status).toBe('solved');
    expect(state.attempts).toEqual(['correct']);
    expect(state.lastMove).toEqual({ from: 'b2', to: 'b8' });
  });

  it('a mate ends the puzzle early even if the listed line is longer', () => {
    const state = gameReducer(started(twoRooks), move('a1a8'));
    expect(state.status).toBe('solved');
    expect(state.ply).toBe(twoRooks.moves.length);
    expect(state.attempts).toEqual(['correct']);
    expect(currentPlayerMoveIndex(state)).toBe(playerMoveCount(twoRooks));
  });

  it('the listed (non-mating) line is still accepted', () => {
    const state = solvePerfectly(twoRooks);
    expect(state.status).toBe('solved');
    expect(state.attempts).toEqual(['correct', 'correct']);
  });
});

describe('promotion', () => {
  it('accepts the listed promotion', () => {
    expect(gameReducer(started(promoteMate), move('e7e8q')).status).toBe('solved');
  });

  it('defaults to a queen when no promotion piece is given', () => {
    const state = gameReducer(started(promoteMate), move('e7e8'));
    expect(state.status).toBe('solved');
    expect(state.fen.split(' ')[0]).toContain('Q');
  });

  it('accepts an underpromotion that also mates', () => {
    const state = gameReducer(started(promoteMate), move('e7e8r'));
    expect(state.status).toBe('solved');
    expect(state.fen.split(' ')[0]).toContain('R');
  });

  it('rejects the wrong promotion piece', () => {
    const state = gameReducer(started(promoteMate), move('e7e8b'));
    expect(state.status).toBe('awaitingMove');
    expect(state.attempts).toEqual(['wrong']);
    expect(state.lastFeedback).toMatchObject({ kind: 'wrong', square: 'e8' });
  });

  it('requires the exact underpromotion when it is listed', () => {
    const start = started(promoteKnight);
    expect(gameReducer(start, move('e7e8q')).attempts).toEqual(['wrong']);
    expect(gameReducer(start, move('e7e8')).attempts).toEqual(['wrong']); // queen by default
    expect(gameReducer(start, move('e7e8n')).status).toBe('solved');
  });

  it('ignores a promotion piece on a non-promotion move', () => {
    const state = gameReducer(started(mateIn1), move('a1a8', 'q'));
    expect(state.status).toBe('solved');
  });
});

describe('illegal moves', () => {
  it.each([
    ['nonsense geometry', 'a1b3'],
    ['opponent piece', 'g8h8'],
    ['empty square', 'd4d5'],
    ['off the board', 'a1a9'],
    ['onto its own piece', 'g1f2'],
  ])('ignores %s without costing a life', (_label, uci) => {
    const state = started(mateIn1);
    const [from, to] = [uci.slice(0, 2), uci.slice(2)];
    const next = gameReducer(state, { type: 'playerMove', from, to, at: 1 });
    expect(next).toBe(state);
  });
});

describe('ignored actions', () => {
  it('intro only accepts playSetupMove', () => {
    const intro = createInitialState(mateIn2);
    expect(gameReducer(intro, move('e2e8'))).toBe(intro);
    expect(gameReducer(intro, { type: 'playOpponentReply' })).toBe(intro);
    expect(gameReducer(intro, { type: 'revealStep' })).toBe(intro);
  });

  it('awaitingMove ignores setup, opponent reply and reveal', () => {
    const state = started(mateIn2);
    expect(gameReducer(state, { type: 'playSetupMove' })).toBe(state);
    expect(gameReducer(state, { type: 'playOpponentReply' })).toBe(state);
    expect(gameReducer(state, { type: 'revealStep' })).toBe(state);
  });

  it('opponentReply ignores player moves', () => {
    const state = gameReducer(started(mateIn2), move('e2e8'));
    expect(state.status).toBe('opponentReply');
    expect(gameReducer(state, move('e1e8'))).toBe(state);
    expect(gameReducer(state, { type: 'revealStep' })).toBe(state);
  });

  it('solved and failed are locked', () => {
    const solved = gameReducer(started(mateIn1), move('a1a8'));
    for (const action of [
      { type: 'playSetupMove' },
      { type: 'playOpponentReply' },
      { type: 'revealStep' },
      move('a8a7'),
    ] as GameAction[]) {
      expect(gameReducer(solved, action)).toBe(solved);
    }
  });

  it('ignores unknown action types', () => {
    const state = started(mateIn1);
    expect(gameReducer(state, { type: 'nope' } as unknown as GameAction)).toBe(state);
  });
});

describe('resume from saved progress', () => {
  it('round-trips mid-puzzle and carries on', () => {
    const mid = run(started(mateIn5), move('d1d5'), { type: 'playOpponentReply' }, move('h2h3'));
    expect(mid.livesLeft).toBe(MAX_LIVES - 1);

    const saved = JSON.parse(JSON.stringify(toSavedProgress(mid)));
    const resumed = createInitialState(mateIn5, saved);
    expect(resumed.status).toBe('awaitingMove');
    expect(resumed.fen).toBe(mid.fen);
    expect(resumed.ply).toBe(mid.ply);
    expect(resumed.livesLeft).toBe(mid.livesLeft);
    expect(resumed.attempts).toEqual(['correct', 'wrong']);
    expect(resumed.lastMove).toEqual(mid.lastMove);
    expect(resumed.lastFeedback).toBeUndefined();

    const next = gameReducer(resumed, move('g5f7'));
    expect(next.status).toBe('opponentReply');
  });

  it('resumes during an opponent reply', () => {
    const state = gameReducer(started(mateIn2), move('e2e8'));
    const resumed = createInitialState(mateIn2, toSavedProgress(state));
    expect(resumed.status).toBe('opponentReply');
    expect(gameReducer(resumed, { type: 'playOpponentReply' }).status).toBe('awaitingMove');
  });

  it('resumes a reveal in progress', () => {
    const wrong = move(WRONG['sample-4']!);
    const state = run(started(mateIn2), wrong, wrong, wrong, { type: 'revealStep' });
    const resumed = createInitialState(mateIn2, toSavedProgress(state));
    expect(resumed.status).toBe('revealing');
    const done = run(resumed, { type: 'revealStep' }, { type: 'revealStep' });
    expect(done.status).toBe('failed');
    expect(done.attempts).toEqual(['wrong', 'wrong', 'wrong', 'revealed', 'revealed']);
  });

  it('keeps a finished day locked', () => {
    const solved = gameReducer(started(twoRooks), move('b2b8'));
    const resumed = createInitialState(twoRooks, toSavedProgress(solved));
    expect(resumed.status).toBe('solved');
    expect(resumed.fen).toBe(solved.fen);
    expect(resumed.lastMove).toEqual({ from: 'b2', to: 'b8' });
    expect(gameReducer(resumed, move('a1a8'))).toBe(resumed);
  });

  it('rebuilds the last-move highlight from the line when the save has none', () => {
    const state = started(mateIn2);
    const saved = toSavedProgress(state);
    delete saved.lastMove;
    expect(createInitialState(mateIn2, saved).lastMove).toEqual({ from: 'a6', to: 'a5' });
  });

  it('rebuilds the position from the line when the saved FEN is broken', () => {
    const state = run(started(mateIn2), move('e2e8'), { type: 'playOpponentReply' });
    const saved = { ...toSavedProgress(state), fen: 'garbage' };
    expect(createInitialState(mateIn2, saved).fen).toBe(fenAtPly(mateIn2, 3));
  });

  it.each([
    ['another puzzle', { puzzleId: 'other' }],
    ['another date', { date: '1999-01-01' }],
    ['loading status', { status: 'loading' }],
    ['ply out of range', { ply: 99 }],
    ['negative lives', { livesLeft: -1 }],
    ['too many lives', { livesLeft: MAX_LIVES + 1 }],
    ['player turn on an opponent ply', { status: 'awaitingMove', ply: 2 }],
  ] as const)('starts fresh for %s', (_label, patch) => {
    const saved = { ...toSavedProgress(started(mateIn2)), ...patch };
    expect(createInitialState(mateIn2, saved)).toEqual(createInitialState(mateIn2));
  });
});

describe('helpers', () => {
  it('playerColor is the side not to move in the starting FEN', () => {
    expect(playerColor(mateIn1)).toBe('white'); // fen has black to move
    expect(playerColor(custom('w', '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', ['e2e4', 'e8d7']))).toBe(
      'black',
    );
  });

  it('playerMoveCount counts only player moves', () => {
    expect(playerMoveCount(mateIn1)).toBe(1);
    expect(playerMoveCount(mateIn2)).toBe(2);
    expect(playerMoveCount(mateIn5)).toBe(5);
  });

  it('expectedMove exposes from/to/promotion for arrows', () => {
    expect(expectedMove(createInitialState(mateIn1))).toEqual({
      from: 'c5',
      to: 'c4',
      uci: 'c5c4',
    });
    expect(expectedMove(started(promoteMate))).toEqual({
      from: 'e7',
      to: 'e8',
      promotion: 'q',
      uci: 'e7e8q',
    });
  });

  it('toSavedProgress captures what a refresh needs', () => {
    const state = gameReducer(started(mateIn2), move('h2h3'));
    expect(toSavedProgress(state)).toEqual({
      date: mateIn2.date,
      puzzleId: mateIn2.id,
      status: 'awaitingMove',
      fen: state.fen,
      ply: 1,
      livesLeft: MAX_LIVES - 1,
      attempts: ['wrong'],
      lastMove: { from: 'a6', to: 'a5' },
    });
  });
});
