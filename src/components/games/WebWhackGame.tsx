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

  return (
    <div className="flex flex-col gap-3 p-3.5">
      <div className="flex items-center justify-between gap-2 text-xs text-[#98A2B3]">
        <div className="flex items-center gap-3 font-mono tabular-nums">
          <span className="silk-text-glow font-semibold">Score {score}</span>
          <span className="text-[#F5BE6B]">Best {best}</span>
        </div>
        <span className="font-mono tabular-nums">
          {phase === 'playing' ? `${timeLeft}s left` : 'Red +10 · Gold +25 · Avoid skull'}
        </span>
      </div>

      <div className="flex flex-col items-center justify-center rounded-xl border border-white/12 bg-[#0A0C12] py-4">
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
                className={`flex h-16 w-16 items-center justify-center rounded-xl border transition-all duration-100 sm:h-18 sm:w-18 ${
                  isFlashing
                    ? flashCell.ok
                      ? 'border-[#F5BE6B] bg-[#F5BE6B]/25'
                      : 'border-[#FF2D55] bg-[#FF2D55]/35'
                    : isTarget
                      ? targetKind === 'gold'
                        ? 'cursor-pointer scale-105 border-[#FFD98E] bg-[#F5BE6B]/22 text-[#FFE4A3] shadow-[0_0_22px_-2px_rgba(245,190,107,0.85)]'
                        : targetKind === 'trap'
                          ? 'cursor-pointer scale-105 border-white/40 bg-white/12 text-[#CBD5E1]'
                          : 'cursor-pointer scale-105 border-[#FF3B5C] bg-[#FF2D55]/24 text-[#FF6B86] shadow-[0_0_22px_-2px_rgba(255,45,85,0.85)]'
                      : 'cursor-default border-white/10 bg-[#12151F]'
                }`}
              >
                {isTarget ? (
                  targetKind === 'trap' ? (
                    <Skull className="h-7 w-7" />
                  ) : (
                    <Bug className="h-7 w-7" />
                  )
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-white/18" />
                )}
              </button>
            );
          })}
        </div>

        {(phase === 'idle' || phase === 'over') && (
          <div className="mt-4 flex flex-col items-center gap-2">
            {phase === 'over' && (
              <p className="silk-text-glow font-display text-sm font-semibold">
                Time&apos;s up · Final score {score}
              </p>
            )}
            <button
              type="button"
              onClick={startGame}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#E8A33D] px-4 py-1.5 text-xs font-semibold text-[#090A0F] transition-colors hover:bg-[#F5BE6B]"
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
