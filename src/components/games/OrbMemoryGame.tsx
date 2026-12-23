import { useState, useEffect, useRef, useCallback } from 'react';
import { RotateCcw } from 'lucide-react';

const BEST_KEY = 'web_games_orb_memory_best';

function loadBest(): number {
  try {
    const n = Number(localStorage.getItem(BEST_KEY));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

function saveBest(level: number): void {
  try {
    localStorage.setItem(BEST_KEY, String(Math.floor(level)));
  } catch {
    // Ignore storage errors
  }
}

const NODE_COUNT = 9;

type Phase = 'idle' | 'showing' | 'input' | 'over';

export function OrbMemoryGame() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [sequence, setSequence] = useState<number[]>([]);
  const [playerIdx, setPlayerIdx] = useState(0);
  const [activeNode, setActiveNode] = useState<number | null>(null);
  const [hitNode, setHitNode] = useState<number | null>(null);
  const [errorNode, setErrorNode] = useState<number | null>(null);
  const [best, setBest] = useState<number>(() => loadBest());

  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return clearTimers;
  }, [clearTimers]);

  const playSequence = useCallback(
    (seq: number[]) => {
      clearTimers();
      setPhase('showing');
      setPlayerIdx(0);
      setActiveNode(null);
      setErrorNode(null);

      seq.forEach((nodeId, idx) => {
        const startAt = 320 + idx * 540;
        timersRef.current.push(
          window.setTimeout(() => setActiveNode(nodeId), startAt),
          window.setTimeout(() => setActiveNode(null), startAt + 340)
        );
      });

      const endAt = 320 + seq.length * 540 + 80;
      timersRef.current.push(
        window.setTimeout(() => {
          setActiveNode(null);
          setPhase('input');
        }, endAt)
      );
    },
    [clearTimers]
  );

  const startGame = () => {
    const first = Math.floor(Math.random() * NODE_COUNT);
    const nextSeq = [first];
    setSequence(nextSeq);
    playSequence(nextSeq);
  };

  const handleNodeClick = (nodeId: number) => {
    if (phase !== 'input') return;
    if (sequence[playerIdx] === nodeId) {
      setHitNode(nodeId);
      timersRef.current.push(window.setTimeout(() => setHitNode(null), 190));

      const nextIdx = playerIdx + 1;
      if (nextIdx >= sequence.length) {
        const cleared = sequence.length;
        if (cleared > best) {
          setBest(cleared);
          saveBest(cleared);
        }
        const nextSeq = [...sequence, Math.floor(Math.random() * NODE_COUNT)];
        setSequence(nextSeq);
        timersRef.current.push(window.setTimeout(() => playSequence(nextSeq), 420));
      } else {
        setPlayerIdx(nextIdx);
      }
    } else {
      setErrorNode(nodeId);
      setPhase('over');
    }
  };

  const statusText =
    phase === 'showing'
      ? 'Watch the web glow…'
      : phase === 'input'
        ? `Repeat the sequence (${playerIdx}/${sequence.length})`
        : phase === 'over'
          ? `Wrong node · Reached round ${sequence.length}`
          : 'Tap the glowing orb nodes in order.';

  return (
    <div className="flex flex-col gap-3 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#98A2B3]">
        <div className="flex items-center gap-2 font-mono tabular-nums">
          <span className="silk-text-glow rounded-lg border border-[#FF3B5C]/25 bg-[#190F14] px-2.5 py-0.5 font-semibold">
            Round {phase === 'idle' ? 0 : sequence.length}
          </span>
          <span className="rounded-lg border border-[#E8A33D]/28 bg-[#16130E] px-2.5 py-0.5 text-[#F5BE6B]">
            Best {best}
          </span>
        </div>
        <span className={phase === 'over' ? 'text-[#FF99AD]' : 'text-[#CBD5E1]'}>{statusText}</span>
      </div>

      <div className="game-stage flex flex-col items-center justify-center rounded-xl border border-white/12 px-4 py-5">
        {/* Sequence progress dots */}
        {sequence.length > 0 && phase !== 'idle' && (
          <div className="mb-4 flex max-w-[260px] flex-wrap items-center justify-center gap-1.5" aria-hidden="true">
            {sequence.map((_, idx) => {
              const done = phase === 'input' && idx < playerIdx;
              const current = phase === 'input' && idx === playerIdx;
              return (
                <span
                  key={idx}
                  className={`h-2 rounded-full transition-all duration-150 ${
                    done
                      ? 'w-2 bg-[#F5BE6B] shadow-[0_0_8px_rgba(245,190,107,0.8)]'
                      : current
                        ? 'w-4 bg-[#FF3B5C] shadow-[0_0_8px_rgba(255,45,85,0.8)]'
                        : 'w-2 bg-white/16'
                  }`}
                />
              );
            })}
          </div>
        )}

        <div className="relative">
          {/* Connecting silk web filament lattice */}
          <svg
            viewBox="0 0 220 220"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
            aria-hidden="true"
          >
            <g stroke="rgba(214,222,234,0.18)" strokeWidth="1" fill="none">
              <line x1="34" y1="34" x2="186" y2="34" />
              <line x1="34" y1="110" x2="186" y2="110" />
              <line x1="34" y1="186" x2="186" y2="186" />
              <line x1="34" y1="34" x2="34" y2="186" />
              <line x1="110" y1="34" x2="110" y2="186" />
              <line x1="186" y1="34" x2="186" y2="186" />
              <line x1="34" y1="34" x2="186" y2="186" strokeDasharray="3 5" stroke="rgba(245,190,107,0.22)" />
              <line x1="186" y1="34" x2="34" y2="186" strokeDasharray="3 5" stroke="rgba(245,190,107,0.22)" />
              <circle cx="110" cy="110" r="76" stroke="rgba(232,163,61,0.12)" />
            </g>
          </svg>

          <div className="relative grid grid-cols-3 gap-4 sm:gap-5">
            {Array.from({ length: NODE_COUNT }).map((_, i) => {
              const isLit = activeNode === i;
              const isHit = hitNode === i;
              const isErr = errorNode === i;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={phase !== 'input'}
                  onClick={() => handleNodeClick(i)}
                  aria-label={`Web node ${i + 1}`}
                  className={`relative h-14 w-14 rounded-full border transition-all duration-150 sm:h-16 sm:w-16 ${
                    isErr
                      ? 'scale-95 border-[#FF5C77] bg-[radial-gradient(circle_at_35%_30%,#FF8FA3_0%,#FF2D55_52%,#5C0D1E_100%)] shadow-[0_0_28px_rgba(255,45,85,0.9)]'
                      : isLit
                        ? 'scale-108 border-[#FFF0C2] bg-[radial-gradient(circle_at_35%_30%,#FFFFFF_0%,#F5BE6B_48%,#8C5611_100%)] shadow-[0_0_30px_rgba(245,190,107,0.95)]'
                        : isHit
                          ? 'scale-95 border-[#FF8FA3] bg-[radial-gradient(circle_at_35%_30%,#FFD1DC_0%,#FF2D55_55%,#5C0D1E_100%)] shadow-[0_0_24px_rgba(255,45,85,0.8)]'
                          : phase === 'input'
                            ? 'cursor-pointer border-white/18 bg-[radial-gradient(circle_at_35%_30%,#272D42_0%,#141724_62%,#0B0D14_100%)] shadow-[inset_0_1px_1px_rgba(255,255,255,0.16),0_6px_14px_-6px_rgba(0,0,0,0.85)] hover:scale-105 hover:border-[#E8A33D]/65'
                            : 'cursor-default border-white/12 bg-[radial-gradient(circle_at_35%_30%,#1E2233_0%,#111420_65%,#090B11_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                  }`}
                >
                  {/* Specular glass glint */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-2.5 left-3.5 h-2.5 w-4 -rotate-25 rounded-full bg-white/20 blur-[1px]"
                  />
                  {/* Inner core gem */}
                  <span
                    className={`pointer-events-none absolute inset-0 m-auto rounded-full transition-all duration-150 ${
                      isLit
                        ? 'h-3.5 w-3.5 bg-white shadow-[0_0_10px_#fff]'
                        : isErr || isHit
                          ? 'h-3 w-3 bg-[#FFE4EA]'
                          : 'h-2.5 w-2.5 bg-white/25'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {(phase === 'idle' || phase === 'over') && (
          <button
            type="button"
            onClick={startGame}
            className="arcade-btn-gold mt-5 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5BE6B]"
          >
            {phase === 'over' ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Play again</span>
              </>
            ) : (
              <span>Start memory</span>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
