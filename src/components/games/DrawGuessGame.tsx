import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import {
  Eraser,
  RotateCcw,
  Send,
  Trash2,
  AlertCircle,
  Skull,
  Sparkles,
  Plus,
} from 'lucide-react';
import { WebWeavingLoader } from '../WebWeavingLoader.tsx';

type Phase = 'draw' | 'guessing' | 'result';
type Outcome = 'guessed' | 'scribble';

interface GuessData {
  isRecognizableObject: boolean;
  guess: string;
  alternatives: string[];
  reason: string;
  snapshot: string;
}

interface Stats {
  guessed: number;
  scribbles: number;
}

const STATS_KEY = 'web_games_draw_guess_stats_v2';
const ROUND_SECONDS = 30;
const EXTRA_SECONDS = 25;
const MAX_SECONDS = 180;
const CANVAS_W = 480;
const CANVAS_H = 260;

const INK_COLORS = [
  { id: 'black', label: 'Black', hex: '#111827' },
  { id: 'red', label: 'Red', hex: '#E11D48' },
  { id: 'blue', label: 'Blue', hex: '#2563EB' },
  { id: 'green', label: 'Green', hex: '#16A34A' },
];

const BRUSH_SIZES = [
  { id: 'thin', label: 'Fine', size: 3.5 },
  { id: 'medium', label: 'Medium', size: 6.5 },
  { id: 'thick', label: 'Bold', size: 11 },
];

function loadStats(): Stats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return { guessed: 0, scribbles: 0 };
    const parsed = JSON.parse(raw) as Partial<Stats>;
    return {
      guessed: typeof parsed.guessed === 'number' && Number.isFinite(parsed.guessed) ? Math.max(0, Math.floor(parsed.guessed)) : 0,
      scribbles: typeof parsed.scribbles === 'number' && Number.isFinite(parsed.scribbles) ? Math.max(0, Math.floor(parsed.scribbles)) : 0,
    };
  } catch {
    return { guessed: 0, scribbles: 0 };
  }
}

function saveStats(stats: Stats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore quota errors
  }
}

function HangingSpider() {
  return (
    <svg
      viewBox="0 0 64 76"
      className="pointer-events-none absolute -top-4 right-2 z-10 h-[72px] w-[60px] select-none"
      aria-hidden="true"
    >
      {/* Grey silk hanging thread */}
      <line x1="30" y1="0" x2="30" y2="28" stroke="#94A3B8" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="33" y1="0" x2="33" y2="30" stroke="#CBD5E1" strokeWidth="0.9" strokeOpacity="0.65" />
      {/* Spider legs */}
      <g stroke="#FF2D55" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M 27 32 L 16 24 L 8 18" />
        <path d="M 26 36 L 13 33 L 5 30" />
        <path d="M 26 40 L 14 44 L 8 52" />
        <path d="M 28 43 L 18 54 L 15 64" />
        <path d="M 36 32 L 47 24 L 55 18" />
        <path d="M 37 36 L 50 33 L 58 30" />
        <path d="M 37 40 L 49 44 L 55 52" />
        <path d="M 35 43 L 45 54 L 48 64" />
      </g>
      {/* Cephalothorax */}
      <ellipse cx="31.5" cy="36" rx="6.5" ry="6" fill="#0B0C12" stroke="#FF2D55" strokeWidth="1.8" />
      {/* Abdomen */}
      <ellipse cx="31.5" cy="48.5" rx="7.5" ry="8.5" fill="#0B0C12" stroke="#FF2D55" strokeWidth="1.8" />
      {/* Hourglass mark */}
      <path d="M 28.5 45 L 34.5 45 L 31.5 48.5 L 34.5 52 L 28.5 52 L 31.5 48.5 Z" fill="#FF2D55" />
      {/* Eyes */}
      <circle cx="29.3" cy="34.5" r="1.1" fill="#FFD1DC" />
      <circle cx="33.7" cy="34.5" r="1.1" fill="#FFD1DC" />
    </svg>
  );
}

export function DrawGuessGame() {
  const [phase, setPhase] = useState<Phase>('draw');
  const [timerStarted, setTimerStarted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [inkColor, setInkColor] = useState('#111827');
  const [brushSize, setBrushSize] = useState(6.5);
  const [isErasing, setIsErasing] = useState(false);
  const [strokeCount, setStrokeCount] = useState(0);
  const [error, setError] = useState('');
  const [guessData, setGuessData] = useState<GuessData | null>(null);
  const [outcome, setOutcome] = useState<Outcome>('guessed');
  const [stats, setStats] = useState<Stats>(() => loadStats());

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const strokePointsRef = useRef(0);
  const submittedRef = useRef(false);

  const resetCanvasWhite = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    strokePointsRef.current = 0;
    setStrokeCount(0);
  }, []);

  // Ensure crisp white canvas when entering draw phase
  useEffect(() => {
    if (phase === 'draw') {
      resetCanvasWhite();
      setError('');
      submittedRef.current = false;
    }
  }, [phase, resetCanvasWhite]);

  const recordResult = useCallback((nextOutcome: Outcome) => {
    setOutcome(nextOutcome);
    setStats((prev) => {
      const next =
        nextOutcome === 'guessed'
          ? { guessed: prev.guessed + 1, scribbles: prev.scribbles }
          : { guessed: prev.guessed, scribbles: prev.scribbles + 1 };
      saveStats(next);
      return next;
    });
    setPhase('result');
  }, []);

  const submitDrawing = useCallback(async () => {
    if (submittedRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const snapshot = canvas.toDataURL('image/png');

    // Empty / tiny dot canvas counts as an undefined scribble -> instant loss
    if (strokePointsRef.current < 8) {
      submittedRef.current = true;
      setGuessData({
        isRecognizableObject: false,
        guess: 'empty scribble',
        alternatives: [],
        reason: 'You have to draw a real, recognizable object — blank or undefined scribbles lose!',
        snapshot,
      });
      recordResult('scribble');
      return;
    }

    submittedRef.current = true;
    setError('');
    setPhase('guessing');

    try {
      const res = await fetch('/api/guess-drawing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: snapshot,
        }),
      });

      const data = (await res.json()) as {
        isRecognizableObject?: boolean;
        guess?: string;
        alternatives?: string[];
        reason?: string;
        error?: string;
      };

      if (!res.ok || !data.guess) {
        throw new Error(data.error || 'Web could not inspect your drawing. Please try again.');
      }

      const isRecognizableObject = data.isRecognizableObject === true;
      setGuessData({
        isRecognizableObject,
        guess: data.guess,
        alternatives: Array.isArray(data.alternatives) ? data.alternatives : [],
        reason:
          typeof data.reason === 'string' && data.reason.trim()
            ? data.reason.trim()
            : 'That looked like random scribbles instead of a recognizable object.',
        snapshot,
      });

      // Go straight to result: scribble loss or Web's direct guess
      recordResult(isRecognizableObject ? 'guessed' : 'scribble');
    } catch (err) {
      submittedRef.current = false;
      setError(err instanceof Error ? err.message : 'Something went wrong while guessing.');
      setPhase('draw');
      setTimeLeft((t) => Math.max(t, 10));
    }
  }, [recordResult]);

  // Countdown starts on the player's first stroke so they get the full 30 seconds
  useEffect(() => {
    if (phase !== 'draw' || !timerStarted) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, timerStarted]);

  // Auto-submit when timer expires
  useEffect(() => {
    if (phase === 'draw' && timerStarted && timeLeft === 0) {
      void submitDrawing();
    }
  }, [phase, timerStarted, timeLeft, submitDrawing]);

  const getCanvasPoint = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!timerStarted && !isErasing) {
      setTimerStarted(true);
    }

    canvas.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    isDrawingRef.current = true;
    lastPointRef.current = pt;

    ctx.beginPath();
    ctx.arc(pt.x, pt.y, (isErasing ? brushSize * 2.2 : brushSize) / 2, 0, Math.PI * 2);
    ctx.fillStyle = isErasing ? '#FFFFFF' : inkColor;
    ctx.fill();

    if (!isErasing) {
      strokePointsRef.current += 1;
      setStrokeCount(strokePointsRef.current);
    }
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.strokeStyle = isErasing ? '#FFFFFF' : inkColor;
    ctx.lineWidth = isErasing ? brushSize * 2.2 : brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    lastPointRef.current = pt;
    if (!isErasing) {
      strokePointsRef.current += 1;
      if (strokePointsRef.current % 4 === 0) {
        setStrokeCount(strokePointsRef.current);
      }
    }
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
  };

  const startNewRound = () => {
    setTimerStarted(false);
    setTimeLeft(ROUND_SECONDS);
    submittedRef.current = false;
    setGuessData(null);
    setError('');
    setIsErasing(false);
    setPhase('draw');
    resetCanvasWhite();
  };

  return (
    <div className="p-4">
      {/* Compact top scoreboard */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display text-sm font-semibold text-[#F8FAFC]">
            Draw vs Web
          </span>
          <span className="text-[#98A2B3]">
            Draw any real object — scribbles automatically lose!
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono tabular-nums">
          <span className="rounded-lg border border-[#E8A33D]/28 bg-[#16130E] px-2.5 py-0.5 text-[#F5BE6B]">
            Guessed: {stats.guessed}
          </span>
          <span className="rounded-lg border border-[#FF3B5C]/28 bg-[#1A0E14] px-2.5 py-0.5 text-[#FF7A93]">
            Scribbles: {stats.scribbles}
          </span>
        </div>
      </div>

      {/* PANEL 1: Free-draw canvas with 30s countdown + hanging red spider */}
      {phase === 'draw' && (
        <div className="game-stage relative mx-auto max-w-xl rounded-xl border border-white/12 p-3.5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 pr-14">
            <div className="flex items-center gap-2">
              <span
                className={`font-mono text-sm font-bold tabular-nums ${
                  timerStarted && timeLeft <= 10
                    ? 'animate-pulse text-[#FF3B5C]'
                    : 'text-[#F5BE6B]'
                }`}
              >
                {timeLeft} secs
              </span>
              {!timerStarted && strokeCount === 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setTimeLeft((prev) => Math.min(MAX_SECONDS, prev + EXTRA_SECONDS))
                  }
                  disabled={timeLeft >= MAX_SECONDS}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#FACC15]/60 bg-[#1B1910] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#FEF08A] transition-colors hover:border-[#FACC15] hover:bg-[#2A2512] disabled:cursor-not-allowed disabled:opacity-40"
                  title="Add 25 seconds before you start drawing"
                >
                  <Plus className="h-3 w-3" />
                  <span>25 secs</span>
                </button>
              )}
            </div>
            <span className="text-xs text-[#CBD5E1]">
              {timerStarted
                ? 'Drawing — make it a real object!'
                : 'Timer starts on your first stroke'}
            </span>
          </div>

          {/* Slim countdown track */}
          <div className="mb-2.5 h-1 w-full overflow-hidden rounded-full bg-white/8" aria-hidden="true">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                timerStarted && timeLeft <= 10
                  ? 'bg-gradient-to-r from-[#FF2D55] to-[#FF6B86]'
                  : 'bg-gradient-to-r from-[#E8A33D] to-[#FFE4A3]'
              }`}
              style={{ width: `${Math.min(100, Math.round((timeLeft / ROUND_SECONDS) * 100))}%` }}
            />
          </div>

          <div className="relative">
            <HangingSpider />
            <div className="overflow-hidden rounded-2xl border-2 border-[#FF3B5C]/85 bg-white p-0.5 shadow-[0_14px_38px_-14px_rgba(0,0,0,0.85),0_0_28px_-10px_rgba(255,45,85,0.52)]">
              <canvas
                ref={canvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onPointerLeave={handlePointerUp}
                className="block h-[240px] w-full cursor-crosshair touch-none rounded-[13px] bg-white sm:h-[260px]"
              />
            </div>
          </div>

          {error && (
            <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-[#FF3B5C]/45 bg-[#1B0B11] px-3 py-1.5 text-xs text-[#FCA5A5]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Drawing toolbar */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#0D1019] px-2.5 py-1.5 shadow-inner">
                {INK_COLORS.map((c) => {
                  const selected = !isErasing && inkColor === c.hex;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setIsErasing(false);
                        setInkColor(c.hex);
                      }}
                      title={c.label}
                      aria-label={`${c.label} ink`}
                      className={`h-5 w-5 cursor-pointer rounded-full border transition-all ${
                        selected
                          ? 'scale-115 border-white ring-2 ring-[#FACC15]'
                          : 'border-white/30 hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  );
                })}
              </div>

              <div className="flex items-center gap-1 rounded-lg border border-white/12 bg-[#0D1019] p-1">
                {BRUSH_SIZES.map((b) => {
                  const selected = brushSize === b.size;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setBrushSize(b.size)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        selected ? 'bg-[#202536] text-[#F5BE6B]' : 'text-[#8D97A8] hover:text-white'
                      }`}
                    >
                      <span
                        className="rounded-full bg-current"
                        style={{ width: b.size + 1, height: b.size + 1 }}
                        aria-hidden="true"
                      />
                      <span>{b.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setIsErasing((e) => !e)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                  isErasing
                    ? 'border-[#F5BE6B] bg-[#F5BE6B]/18 text-[#FFE4A3]'
                    : 'border-white/12 bg-[#0D1019] text-[#CBD5E1] hover:text-white'
                }`}
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>Eraser</span>
              </button>

              <button
                type="button"
                onClick={resetCanvasWhite}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/12 bg-[#0D1019] px-2.5 py-1 text-xs text-[#CBD5E1] transition-colors hover:border-[#FF3B5C]/60 hover:text-[#FCA5A5]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => void submitDrawing()}
              disabled={strokeCount < 1}
              className="arcade-btn-crimson inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Let Web Guess</span>
            </button>
          </div>
        </div>
      )}

      {/* PANEL 2: WEB is guessing */}
      {phase === 'guessing' && (
        <div className="mx-auto max-w-xl">
          <div className="game-stage flex min-h-[270px] flex-col items-center justify-center rounded-2xl border-2 border-[#FF3B5C]/75 px-6 py-10 shadow-[0_0_34px_-10px_rgba(255,45,85,0.5)]">
            <WebWeavingLoader label="WEB is guessing" size={78} />
            <p className="mt-3 text-xs text-[#CBD5E1]">
              Checking if it&apos;s a real object and making a guess
            </p>
          </div>
        </div>
      )}

      {/* PANEL 3: Direct result — Web's Guess or Scribble Loss */}
      {phase === 'result' && guessData && (
        <div className="mx-auto max-w-xl">
          <div
            className={`game-pop-in rounded-2xl border-2 p-6 text-center shadow-xl ${
              outcome === 'guessed'
                ? 'border-[#FACC15] bg-[radial-gradient(circle_at_50%_0%,rgba(250,204,21,0.16)_0%,#15130B_68%)] shadow-[0_0_34px_-10px_rgba(250,204,21,0.5)]'
                : 'border-[#FF3B5C] bg-[radial-gradient(circle_at_50%_0%,rgba(255,45,85,0.18)_0%,#160B10_68%)] shadow-[0_0_34px_-10px_rgba(255,45,85,0.62)]'
            }`}
          >
            <div className="mb-2 flex justify-center">
              {outcome === 'guessed' ? (
                <Sparkles className="h-9 w-9 text-[#FACC15] drop-shadow-[0_0_12px_rgba(250,204,21,0.65)]" />
              ) : (
                <Skull className="h-9 w-9 text-[#FF3B5C] drop-shadow-[0_0_12px_rgba(255,45,85,0.7)]" />
              )}
            </div>

            {outcome === 'scribble' ? (
              <>
                <p className="font-mono text-xs font-bold uppercase tracking-[0.22em] text-[#FF99AD]">
                  UNDEFINED SCRIBBLE!
                </p>
                <h3 className="silk-text-glow mt-1 font-display text-4xl font-bold tracking-tight">
                  You Lost
                </h3>
                <p className="mt-2 text-sm text-[#E2E8F0]">
                  {guessData.reason || 'You have to draw a real, recognizable object to play!'}
                </p>
              </>
            ) : (
              <>
                <p className="font-mono text-xs font-bold uppercase tracking-[0.22em] text-[#FEF08A]">
                  WEB GUESSED
                </p>
                <h3 className="mt-1 font-display text-4xl font-bold tracking-tight text-[#FACC15] drop-shadow-[0_0_16px_rgba(250,204,21,0.5)]">
                  &ldquo;{guessData.guess}&rdquo;
                </h3>
                {guessData.alternatives.length > 0 && (
                  <p className="mt-1.5 text-xs text-[#CBD5E1]">
                    Also could be: {guessData.alternatives.join(', ')}
                  </p>
                )}
              </>
            )}

            <div className="mx-auto mt-4 w-fit overflow-hidden rounded-xl border-2 border-white/25 bg-white p-1.5 shadow-[0_10px_28px_-10px_rgba(0,0,0,0.8)]">
              <img
                src={guessData.snapshot}
                alt="Your drawing"
                className="block h-[112px] w-auto rounded-lg object-contain"
              />
            </div>

            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={startNewRound}
                className="arcade-btn-gold inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Play again</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
