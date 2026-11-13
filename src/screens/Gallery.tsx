/**
 * Dev-only UI gallery: every component and screen with fake data.
 * Open with `?demo=ui` (all components) or `?demo=ui&view=layout` (full game layout, playable
 * with fake moves). Only bundled in dev builds (see main.tsx).
 */
import { Chess } from 'chess.js';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Chessboard } from 'react-chessboard';
import { MAX_LIVES } from '../config';
import type { MoveResult, Puzzle, Settings as SettingsData, Stats as StatsData } from '../types';
import { Button, IconButton } from '../components/ui/Button';
import { ChallengeBar } from '../components/ui/ChallengeBar';
import { Countdown } from '../components/ui/Countdown';
import { celebrate, flashWrong } from '../components/ui/effects';
import { GameLayout } from '../components/ui/GameLayout';
import { Header } from '../components/ui/Header';
import { Hearts } from '../components/ui/Hearts';
import { CloseIcon, HelpIcon, ShareIcon } from '../components/ui/icons';
import { Modal } from '../components/ui/Modal';
import { MotionProvider } from '../components/ui/MotionProvider';
import { ProgressDots } from '../components/ui/ProgressDots';
import { playerColor } from '../components/ui/challenge';
import { playerMoveCount } from '../components/ui/progress';
import { ToastViewport } from '../components/ui/Toast';
import { useToast } from '../components/ui/useToast';
import { applyDocumentSettings } from '../styles/applySettings';
import { HowToPlay } from './HowToPlay';
import { Results } from './Results';
import { Settings } from './Settings';
import { Stats } from './Stats';

// ---- Fake data ---------------------------------------------------------------------------

const PUZZLE: Puzzle = {
  id: 'sample-5',
  number: 142,
  date: '2026-11-13',
  fen: '5r1k/pp3Npp/8/3Q4/8/8/5PPP/6K1 b - - 0 1',
  moves: ['h8g8', 'f7h6', 'g8h8', 'd5g8', 'f8g8', 'h6f7'],
  rating: 1850,
  themes: ['mateIn3', 'smotheredMate'],
  gameUrl: 'https://lichess.org/',
  title: 'Mate in 3',
};
const BOSS: Puzzle = {
  ...PUZZLE,
  date: '2026-11-15',
  rating: 2250,
  title: 'Mate in 5',
  fen: '5rk1/pp4pp/8/6N1/8/8/5PPP/3Q2K1 b - - 0 1',
};
const EASY: Puzzle = {
  ...PUZZLE,
  date: '2026-11-09',
  rating: 650,
  title: 'Mate in 1',
  fen: '6k1/5ppp/8/2p5/8/8/5PPP/R5K1 b - - 0 1',
};

const STATS: StatsData = {
  played: 23,
  solved: 20,
  currentStreak: 12,
  maxStreak: 15,
  histogram: { 0: 11, 1: 6, 2: 3, failed: 3 },
};
const EMPTY_STATS: StatsData = {
  played: 0,
  solved: 0,
  currentStreak: 0,
  maxStreak: 0,
  histogram: { 0: 0, 1: 0, 2: 0, failed: 0 },
};

const DEFAULT_SETTINGS: SettingsData = {
  theme: 'system',
  boardTheme: 'auto',
  sound: true,
  showCoordinates: true,
  reduceMotion: false,
  colorblind: false,
};

/** FEN after each ply of the fake puzzle, computed with chess.js. */
function fensFor(p: Puzzle): string[] {
  const chess = new Chess(p.fen);
  const out = [chess.fen()];
  for (const m of p.moves) {
    chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
    out.push(chess.fen());
  }
  return out;
}

// ---- Shared bits -------------------------------------------------------------------------

type ModalName = 'help' | 'stats' | 'settings' | 'solved' | 'failed' | null;

// URL knobs, handy for screenshots: &theme=dark&board=berry&colorblind=1&open=solved
const params = new URLSearchParams(window.location.search);
const MODALS = ['help', 'stats', 'settings', 'solved', 'failed'] as const;
const initialModal = (MODALS as readonly string[]).includes(params.get('open') ?? '')
  ? (params.get('open') as ModalName)
  : null;
function initialSettings(): SettingsData {
  const theme = params.get('theme');
  const board = params.get('board');
  return {
    ...DEFAULT_SETTINGS,
    theme: theme === 'light' || theme === 'dark' ? theme : DEFAULT_SETTINGS.theme,
    boardTheme:
      board === 'sunny' || board === 'berry' || board === 'mint'
        ? board
        : DEFAULT_SETTINGS.boardTheme,
    colorblind: params.get('colorblind') === '1',
    reduceMotion: params.get('reduce') === '1',
  };
}

function useGallerySettings() {
  const [settings, setSettings] = useState(initialSettings);
  useEffect(() => applyDocumentSettings(settings), [settings]);
  return [settings, setSettings] as const;
}

function DemoBoard({
  fen,
  lastMove,
  showCoordinates,
}: {
  fen: string;
  lastMove?: string;
  showCoordinates: boolean;
}) {
  const styles: Record<string, React.CSSProperties> = {};
  if (lastMove) {
    styles[lastMove.slice(0, 2)] = { backgroundColor: 'var(--sq-last-move)' };
    styles[lastMove.slice(2, 4)] = { backgroundColor: 'var(--sq-last-move)' };
  }
  return (
    <div className="size-full overflow-hidden rounded-ui-sm border-[5px] border-[var(--board-frame)] shadow-card">
      <Chessboard
        options={{
          id: 'gallery-board',
          position: fen,
          boardOrientation: playerColor(PUZZLE),
          allowDragging: false,
          showNotation: showCoordinates,
          lightSquareStyle: { backgroundColor: 'var(--sq-light)' },
          darkSquareStyle: { backgroundColor: 'var(--sq-dark)' },
          lightSquareNotationStyle: { color: 'var(--sq-light-ink)', fontWeight: 800 },
          darkSquareNotationStyle: { color: 'var(--sq-dark-ink)', fontWeight: 800 },
          squareStyles: styles,
        }}
      />
    </div>
  );
}

function Modals({
  open,
  setOpen,
  settings,
  setSettings,
  attempts,
  livesLeft,
}: {
  open: ModalName;
  setOpen: (m: ModalName) => void;
  settings: SettingsData;
  setSettings: (s: SettingsData) => void;
  attempts?: MoveResult[];
  livesLeft?: number;
}) {
  const [share, setShare] = useState<'idle' | 'copied'>('idle');
  const close = () => {
    setOpen(null);
    setShare('idle');
  };
  return (
    <>
      <Modal open={open === 'help'} onClose={close} title="How to play">
        <HowToPlay onPlay={close} />
      </Modal>
      <Modal open={open === 'stats'} onClose={close} title="Statistics">
        <Stats stats={STATS} highlight={1} />
      </Modal>
      <Modal open={open === 'settings'} onClose={close} title="Settings">
        <Settings settings={settings} onChange={setSettings} />
      </Modal>
      <Modal open={open === 'solved'} onClose={close} title="Results" hideTitle>
        <Results
          outcome="solved"
          puzzle={PUZZLE}
          attempts={attempts?.length ? attempts : ['correct', 'wrong', 'correct', 'correct']}
          livesLeft={attempts?.length ? (livesLeft ?? 2) : 2}
          streak={12}
          stats={STATS}
          onShare={() => setShare('copied')}
          shareStatus={share}
        />
      </Modal>
      <Modal open={open === 'failed'} onClose={close} title="Results" hideTitle>
        <Results
          outcome="failed"
          puzzle={PUZZLE}
          attempts={
            attempts?.length
              ? attempts
              : ['correct', 'wrong', 'wrong', 'wrong', 'revealed', 'revealed']
          }
          livesLeft={0}
          streak={0}
          stats={{ ...STATS, currentStreak: 0 }}
          onShare={() => setShare('copied')}
          shareStatus={share}
        />
      </Modal>
    </>
  );
}

// ---- Full game layout preview ------------------------------------------------------------

function LayoutPreview() {
  const [settings, setSettings] = useGallerySettings();
  const [open, setOpen] = useState<ModalName>(initialModal);
  const fens = useMemo(() => fensFor(PUZZLE), []);
  const [ply, setPly] = useState(1); // setup move already played
  const [attempts, setAttempts] = useState<MoveResult[]>([]);
  const [lives, setLives] = useState(MAX_LIVES);
  const { toast, show } = useToast();
  const total = playerMoveCount(PUZZLE);
  const solved = ply >= PUZZLE.moves.length;
  const over = solved || lives === 0;

  const correct = () => {
    if (over) return;
    const next = ply + 1;
    setAttempts((a) => [...a, 'correct']);
    const last = next >= PUZZLE.moves.length;
    show(last ? 'brilliant' : 'correct', last ? 'Checkmate!' : undefined);
    setPly(next);
    if (last) {
      celebrate();
      window.setTimeout(() => setOpen('solved'), 1200);
    } else window.setTimeout(() => setPly(next + 1), 450);
  };
  const wrong = () => {
    if (over) return;
    setAttempts((a) => [...a, 'wrong']);
    flashWrong();
    show('wrong');
    const left = lives - 1;
    setLives(left);
    if (left === 0) {
      const remaining = Math.ceil((PUZZLE.moves.length - ply) / 2);
      setAttempts((a) => [...a, ...Array<MoveResult>(remaining).fill('revealed')]);
      window.setTimeout(() => setOpen('failed'), 1000);
    }
  };
  const reset = () => {
    setPly(1);
    setAttempts([]);
    setLives(MAX_LIVES);
  };

  return (
    <MotionProvider>
      <GameLayout
        header={
          <Header
            puzzleNumber={PUZZLE.number}
            onHelp={() => setOpen('help')}
            onStats={() => setOpen('stats')}
            onSettings={() => setOpen('settings')}
          />
        }
        top={
          <>
            <ChallengeBar puzzle={PUZZLE} />
            <div className="flex items-center justify-center gap-5">
              <Hearts lives={lives} />
              <ProgressDots attempts={attempts} total={total} finished={over} />
            </div>
          </>
        }
        board={
          <DemoBoard
            fen={fens[Math.min(ply, fens.length - 1)]!}
            lastMove={PUZZLE.moves[ply - 1]}
            showCoordinates={settings.showCoordinates}
          />
        }
        boardOverlay={<ToastViewport toast={toast} />}
        panel={
          <div className="flex flex-col gap-3 rounded-ui bg-surface p-3 shadow-card sm:p-4">
            <p className="text-center font-bold">
              {over
                ? solved
                  ? 'Solved! 🎉'
                  : 'Out of hearts'
                : 'Your move! (demo: fake the result)'}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="primary" onClick={correct} disabled={over}>
                Correct
              </Button>
              <Button variant="secondary" onClick={wrong} disabled={over}>
                Wrong
              </Button>
            </div>
            {over && (
              <div className="grid grid-cols-2 gap-2">
                <Button variant="accent" onClick={() => setOpen(solved ? 'solved' : 'failed')}>
                  Results
                </Button>
                <Button variant="ghost" onClick={reset}>
                  Play again
                </Button>
              </div>
            )}
          </div>
        }
      />
      <Modals
        open={open}
        setOpen={setOpen}
        settings={settings}
        setSettings={setSettings}
        attempts={attempts}
        livesLeft={lives}
      />
    </MotionProvider>
  );
}

// ---- Component gallery ------------------------------------------------------------------

function Card({ title, children, wide }: { title: string; children: ReactNode; wide?: boolean }) {
  return (
    <section
      className={`rounded-ui-lg bg-surface p-4 shadow-card sm:p-5 ${wide ? 'md:col-span-2' : ''}`}
    >
      <h2 className="mb-3 text-lg font-bold text-muted">{title}</h2>
      {children}
    </section>
  );
}

function ComponentGallery() {
  const [settings, setSettings] = useGallerySettings();
  const [open, setOpen] = useState<ModalName>(initialModal);
  const [lives, setLives] = useState(3);
  const [attempts, setAttempts] = useState<MoveResult[]>(['correct', 'wrong']);
  const [sheet, setSheet] = useState<'sheet' | 'dialog' | null>(null);
  const { toast, show } = useToast();

  return (
    <MotionProvider>
      <div className="mx-auto flex max-w-5xl flex-col gap-4 px-3 pt-[max(12px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))] sm:px-6">
        <Header
          puzzleNumber={142}
          onHelp={() => setOpen('help')}
          onStats={() => setOpen('stats')}
          onSettings={() => setOpen('settings')}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold">UI gallery</h1>
            <p className="text-muted">Workstream D components with fake data. Dev builds only.</p>
          </div>
          <a
            href="?demo=ui&view=layout"
            className="rounded-ui bg-accent px-4 py-2.5 font-display font-semibold text-on-accent shadow-[0_4px_0_var(--color-accent-strong)]"
          >
            Open game layout →
          </a>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Card title="Settings (live: drives this page)" wide>
            <Settings settings={settings} onChange={setSettings} />
          </Card>

          <Card title="Buttons">
            <div className="flex flex-wrap gap-3">
              <Button>Primary</Button>
              <Button variant="accent">Accent</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
              <Button icon={<ShareIcon />} size="lg">
                Share
              </Button>
              <Button disabled>Disabled</Button>
              <IconButton label="Help" icon={<HelpIcon />} />
              <IconButton label="Close" icon={<CloseIcon />} />
            </div>
          </Card>

          <Card title="Hearts">
            <div className="flex flex-col items-start gap-3">
              <Hearts lives={lives} size="lg" />
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setLives((l) => Math.max(0, l - 1))}>
                  Lose a heart
                </Button>
                <Button variant="ghost" onClick={() => setLives(3)}>
                  Reset
                </Button>
              </div>
            </div>
          </Card>

          <Card title="Progress dots">
            <div className="flex flex-col items-start gap-3">
              <ProgressDots attempts={attempts} total={4} />
              <ProgressDots
                attempts={['correct', 'wrong', 'wrong', 'wrong', 'revealed', 'revealed']}
                total={3}
                finished
              />
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => setAttempts((a) => [...a, 'correct'])}>
                  + correct
                </Button>
                <Button variant="secondary" onClick={() => setAttempts((a) => [...a, 'wrong'])}>
                  + wrong
                </Button>
                <Button variant="ghost" onClick={() => setAttempts([])}>
                  Reset
                </Button>
              </div>
            </div>
          </Card>

          <Card title="Toasts">
            <div className="relative flex min-h-28 flex-wrap items-end gap-2 rounded-ui bg-surface-2 p-3">
              <ToastViewport toast={toast} />
              <Button variant="secondary" onClick={() => show('correct', 'Nice!')}>
                Nice!
              </Button>
              <Button variant="secondary" onClick={() => show('brilliant', 'Brilliant!')}>
                Brilliant!
              </Button>
              <Button variant="secondary" onClick={() => show('wrong', 'Not quite')}>
                Not quite
              </Button>
            </div>
          </Card>

          <Card title="Effects">
            <div className="flex flex-wrap gap-2">
              <Button variant="accent" onClick={celebrate}>
                celebrate()
              </Button>
              <Button variant="secondary" onClick={flashWrong}>
                flashWrong()
              </Button>
            </div>
            <p className="mt-2 text-sm text-muted">Confetti is skipped with reduce motion on.</p>
          </Card>

          <Card title="Challenge bar">
            <div className="flex flex-col gap-3">
              <ChallengeBar puzzle={EASY} />
              <ChallengeBar puzzle={PUZZLE} />
              <ChallengeBar puzzle={BOSS} />
            </div>
          </Card>

          <Card title="Countdown">
            <Countdown />
          </Card>

          <Card title="Modals & screens">
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setOpen('help')}>
                How to play
              </Button>
              <Button variant="secondary" onClick={() => setOpen('solved')}>
                Results: solved
              </Button>
              <Button variant="secondary" onClick={() => setOpen('failed')}>
                Results: failed
              </Button>
              <Button variant="secondary" onClick={() => setOpen('stats')}>
                Stats
              </Button>
              <Button variant="secondary" onClick={() => setOpen('settings')}>
                Settings
              </Button>
              <Button variant="ghost" onClick={() => setSheet('sheet')}>
                Force sheet
              </Button>
              <Button variant="ghost" onClick={() => setSheet('dialog')}>
                Force dialog
              </Button>
            </div>
          </Card>

          <Card title="Stats (empty state)">
            <Stats stats={EMPTY_STATS} />
          </Card>

          <Card title="Stats inline" wide>
            <Stats stats={STATS} highlight={0} />
          </Card>
        </div>
      </div>

      <Modals open={open} setOpen={setOpen} settings={settings} setSettings={setSettings} />
      <Modal
        open={sheet !== null}
        onClose={() => setSheet(null)}
        title={sheet === 'sheet' ? 'Bottom sheet' : 'Dialog'}
        variant={sheet ?? 'auto'}
        size="sm"
        footer={
          <Button fullWidth onClick={() => setSheet(null)}>
            Got it
          </Button>
        }
      >
        <p>Esc, the backdrop, or the close button dismiss this. Tab stays inside.</p>
      </Modal>
    </MotionProvider>
  );
}

export default function Gallery() {
  const view = params.get('view');
  return view === 'layout' ? <LayoutPreview /> : <ComponentGallery />;
}
