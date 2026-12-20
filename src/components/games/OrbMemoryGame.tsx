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
      <div className="flex items-center justify-between gap-2 text-xs text-[#98A2B3]">
        <div className="flex items-center gap-3 font-mono tabular-nums">
          <span className="silk-text-glow font-semibold">
            Round {phase === 'idle' ? 0 : sequence.length}
          </span>
          <span className="text-[#F5BE6B]">Best {best}</span>
        </div>
        <span>{statusText}</span>
      </div>

      <div className="flex flex-col items-center justify-center rounded-xl border border-white/12 bg-[#0A0C12] py-5">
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
                    ? 'scale-95 border-[#FF2D55] bg-[#FF2D55]/45 shadow-[0_0_24px_rgba(255,45,85,0.85)]'
                    : isLit
                      ? 'scale-105 border-[#FFD98E] bg-[#F5BE6B]/55 shadow-[0_0_26px_rgba(245,190,107,0.9)]'
                      : isHit
                        ? 'scale-95 border-[#FF5C77] bg-[#FF2D55]/35 shadow-[0_0_20px_rgba(255,45,85,0.75)]'
                        : phase === 'input'
                          ? 'cursor-pointer border-white/18 bg-[#141722] hover:border-[#E8A33D]/60 hover:bg-[#1A1F2E]'
                          : 'cursor-default border-white/12 bg-[#12151F]'
                }`}
              >
                <span
                  className={`pointer-events-none absolute inset-0 m-auto h-2.5 w-2.5 rounded-full transition-colors ${
                    isLit
                      ? 'bg-white'
                      : isErr || isHit
                        ? 'bg-[#FFE4EA]'
                        : 'bg-white/25'
                  }`}
                />
              </button>
            );
          })}
        </div>

        {(phase === 'idle' || phase === 'over') && (
          <button
            type="button"
            onClick={startGame}
            className="mt-5 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#E8A33D] px-4 py-1.5 text-xs font-semibold text-[#090A0F] transition-colors hover:bg-[#F5BE6B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5BE6B]"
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
