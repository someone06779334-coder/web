import { useEffect, useRef, useState } from 'react';
import { Bug, RotateCcw, Skull } from 'lucide-react';

const BEST_KEY = 'web_games_whack_best';
const ROUND_SECONDS = 25;

function loadBest(): number {
  try {
    const n = Number(localStorage.getItem(BEST_KEY));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

function saveBest(score: number): void {
  try {
    localStorage.setItem(BEST_KEY, String(Math.floor(score)));
  } catch {
    // Ignore storage errors
  }
}

type TargetKind = 'red' | 'gold' | 'trap' | null;
type Phase = 'idle' | 'playing' | 'over';

export function WebWhackGame() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [score, setScore] = useState(0);
  const [best, setBest] = useState<number>(() => loadBest());
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [activeCell, setActiveCell] = useState<number | null>(null);
  const [targetKind, setTargetKind] = useState<TargetKind>(null);
  const [flashCell, setFlashCell] = useState<{ idx: number; ok: boolean } | null>(null);

  const scoreRef = useRef(0);

  const startGame = () => {
    scoreRef.current = 0;
    setScore(0);
    setTimeLeft(ROUND_SECONDS);
    setActiveCell(null);
    setTargetKind(null);
    setFlashCell(null);
    setPhase('playing');
  };

  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setPhase('over');
          setActiveCell(null);
          setTargetKind(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'playing') return;
    let timeoutId = 0;
    const spawn = () => {
      const idx = Math.floor(Math.random() * 9);
      const roll = Math.random();
      const kind: TargetKind = roll < 0.2 ? 'gold' : roll < 0.36 ? 'trap' : 'red';
      setActiveCell(idx);
      setTargetKind(kind);
      const wait = kind === 'gold' ? 680 : 820;
      timeoutId = window.setTimeout(spawn, wait);
    };
    spawn();
    return () => window.clearTimeout(timeoutId);
  }, [phase]);

  const handleTap = (idx: number) => {
    if (phase !== 'playing') return;
    if (idx !== activeCell || !targetKind) return;

    let delta = 0;
    let ok = true;
    if (targetKind === 'red') delta = 10;
    else if (targetKind === 'gold') delta = 25;
    else {
      delta = -15;
      ok = false;
    }

    const nextScore = Math.max(0, scoreRef.current + delta);
    scoreRef.current = nextScore;
    setScore(nextScore);
    if (nextScore > best) {
      setBest(nextScore);
      saveBest(nextScore);
    }

    setFlashCell({ idx, ok });
    window.setTimeout(() => setFlashCell(null), 180);
    setActiveCell(null);
    setTargetKind(null);
  };

  const timePct = Math.round((timeLeft / ROUND_SECONDS) * 100);

  return (
    <div className="flex flex-col gap-3 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#98A2B3]">
        <div className="flex items-center gap-2 font-mono tabular-nums">
          <span className="silk-text-glow rounded-lg border border-[#FF3B5C]/25 bg-[#190F14] px-2.5 py-0.5 font-semibold">
            Score {score}
          </span>
          <span className="rounded-lg border border-[#E8A33D]/28 bg-[#16130E] px-2.5 py-0.5 text-[#F5BE6B]">
            Best {best}
          </span>
        </div>
        <span
          className={`font-mono tabular-nums ${
            phase === 'playing' && timeLeft <= 6 ? 'font-bold text-[#FF3B5C]' : 'text-[#CBD5E1]'
          }`}
        >
          {phase === 'playing' ? `${timeLeft}s left` : 'Red +10 · Gold +25 · Avoid skull'}
        </span>
      </div>

      {/* Countdown progress track */}
      <div className="h-1 w-full overflow-hidden rounded-full bg-white/8" aria-hidden="true">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            timeLeft <= 6
              ? 'bg-gradient-to-r from-[#FF2D55] to-[#FF6B86]'
              : 'bg-gradient-to-r from-[#E8A33D] to-[#FFE4A3]'
          }`}
          style={{ width: `${phase === 'idle' ? 100 : timePct}%` }}
        />
      </div>

      <div className="game-stage flex flex-col items-center justify-center rounded-xl border border-white/12 px-4 py-5">
        <div className="grid grid-cols-3 gap-3">
          {Array.from({ length: 9 }).map((_, i) => {
            const isTarget = phase === 'playing' && activeCell === i && targetKind !== null;
            const isFlashing = flashCell?.idx === i;
            return (
              <button
                key={i}
                type="button"
                onClick={() => handleTap(i)}
                disabled={phase !== 'playing'}
                aria-label={
                  isTarget
                    ? targetKind === 'trap'
                      ? 'Trap skull'
                      : `${targetKind} spider target`
                    : `Web hole ${i + 1}`
                }
                className={`relative flex h-17 w-17 items-center justify-center overflow-hidden rounded-2xl border transition-all duration-100 sm:h-19 sm:w-19 ${
                  isFlashing
                    ? flashCell.ok
                      ? 'scale-95 border-[#FFE4A3] bg-[#F5BE6B]/28 shadow-[0_0_24px_-2px_rgba(245,190,107,0.85)]'
                      : 'scale-95 border-[#FF2D55] bg-[#FF2D55]/35 shadow-[0_0_24px_-2px_rgba(255,45,85,0.85)]'
                    : isTarget
                      ? targetKind === 'gold'
                        ? 'cursor-pointer scale-105 border-[#FFD98E] bg-[radial-gradient(circle_at_center,rgba(245,190,107,0.34)_0%,rgba(28,22,10,0.95)_78%)] text-[#FFE4A3] shadow-[0_0_26px_-2px_rgba(245,190,107,0.9)]'
                        : targetKind === 'trap'
                          ? 'cursor-pointer scale-105 border-white/45 bg-[radial-gradient(circle_at_center,rgba(203,213,225,0.22)_0%,rgba(17,20,31,0.96)_78%)] text-[#E2E8F0] shadow-[0_0_18px_-4px_rgba(255,255,255,0.35)]'
                          : 'cursor-pointer scale-105 border-[#FF3B5C] bg-[radial-gradient(circle_at_center,rgba(255,45,85,0.34)_0%,rgba(26,10,16,0.95)_78%)] text-[#FF7A93] shadow-[0_0_26px_-2px_rgba(255,45,85,0.9)]'
                      : 'cursor-default border-white/10 bg-[radial-gradient(circle_at_center,#07090F_0%,#111521_100%)] shadow-[inset_0_4px_12px_rgba(0,0,0,0.82)]'
                }`}
              >
                {/* Faint recessed web rings inside each pit */}
                <svg
                  viewBox="0 0 60 60"
                  className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
                  aria-hidden="true"
                >
                  <g stroke="#94A3B8" strokeWidth="0.9" fill="none">
                    <circle cx="30" cy="30" r="12" />
                    <circle cx="30" cy="30" r="22" strokeOpacity="0.6" />
                    <line x1="30" y1="4" x2="30" y2="56" strokeOpacity="0.45" />
                    <line x1="4" y1="30" x2="56" y2="30" strokeOpacity="0.45" />
                  </g>
                </svg>

                {isTarget ? (
                  targetKind === 'trap' ? (
                    <Skull className="game-pop-in relative h-8 w-8 drop-shadow-[0_0_8px_rgba(255,255,255,0.45)]" />
                  ) : (
                    <Bug
                      className={`game-pop-in relative h-8 w-8 ${
                        targetKind === 'gold'
                          ? 'drop-shadow-[0_0_10px_rgba(245,190,107,0.85)]'
                          : 'drop-shadow-[0_0_10px_rgba(255,45,85,0.85)]'
                      }`}
                    />
                  )
                ) : isFlashing ? (
                  <span
                    className={`game-pop-in relative font-mono text-xs font-bold ${
                      flashCell.ok ? 'text-[#FFE4A3]' : 'text-[#FF99AD]'
                    }`}
                  >
                    {flashCell.ok ? 'HIT!' : 'OUCH'}
                  </span>
                ) : (
                  <span className="relative h-1.5 w-1.5 rounded-full bg-white/15" />
                )}
              </button>
            );
          })}
        </div>

        {(phase === 'idle' || phase === 'over') && (
          <div className="mt-4 flex flex-col items-center gap-2">
            {phase === 'over' && (
              <p className="silk-text-glow game-pop-in font-display text-sm font-semibold">
                Time&apos;s up · Final score {score}
              </p>
            )}
            <button
              type="button"
              onClick={startGame}
              className="arcade-btn-gold inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold"
            >
              {phase === 'over' ? (
                <>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Play again</span>
                </>
              ) : (
                <span>Start 25s rush</span>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
