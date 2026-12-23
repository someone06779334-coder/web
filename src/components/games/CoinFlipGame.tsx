import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useArcadeCredits } from './arcadeCredits.ts';

type Side = 'heads' | 'tails';
const AMOUNTS = [10, 25, 50, 100];
const FLIP_DURATION_MS = 1100;

export function CoinFlipGame() {
  const { credits, updateCredits, refill } = useArcadeCredits();
  const [mode, setMode] = useState<'solo' | 'friend'>('solo');
  const [pick, setPick] = useState<Side>('heads');
  const [wager, setWager] = useState(25);
  const [flipping, setFlipping] = useState(false);
  const [result, setResult] = useState<Side | null>(null);
  const [status, setStatus] = useState<string>('Pick a side and flip the coin.');
  const [history, setHistory] = useState<Side[]>([]);
  const [streak, setStreak] = useState(0);
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const [friendPickP1, setFriendPickP1] = useState<Side>('heads');

  const coinRef = useRef<HTMLDivElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const angleRef = useRef(0);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const flipCoin = () => {
    if (flipping) return;
    const bet = Math.max(1, Math.min(wager, credits));
    if (mode === 'solo' && credits < 1) return;

    if (mode === 'solo') {
      updateCredits((prev) => prev - bet);
    }

    setFlipping(true);
    setStatus('Flipping…');

    const landed: Side = Math.random() < 0.5 ? 'heads' : 'tails';
    const startAngle = angleRef.current;
    const desiredMod = landed === 'heads' ? 0 : 180;
    const currentMod = ((startAngle % 360) + 360) % 360;
    const deltaToFace = (desiredMod - currentMod + 360) % 360;
    // Always spin at least 5 full flips forward and land squarely on the winning face
    const endAngle = startAngle + 360 * 5 + deltaToFace;
    const startTime = performance.now();

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / FLIP_DURATION_MS);

      // Smooth ease-out cubic for realistic angular deceleration
      const easedSpin = 1 - Math.pow(1 - t, 3);
      const angle = startAngle + (endAngle - startAngle) * easedSpin;

      // Parabolic toss arc with a crisp little bounce on landing
      let lift = 0;
      if (t < 0.84) {
        const u = t / 0.84;
        lift = Math.sin(u * Math.PI) * 56;
      } else {
        const u = (t - 0.84) / 0.16;
        lift = Math.sin(u * Math.PI) * 9;
      }
      const scale = 1 + (lift / 56) * 0.18;

      if (coinRef.current) {
        coinRef.current.style.transform = `translateY(${-lift.toFixed(1)}px) scale(${scale.toFixed(3)}) rotateX(${angle.toFixed(1)}deg)`;
      }
      if (shadowRef.current) {
        const shadowScale = Math.max(0.42, 1 - (lift / 56) * 0.52);
        const shadowOpacity = Math.max(0.18, 0.55 - (lift / 56) * 0.34);
        shadowRef.current.style.transform = `scaleX(${shadowScale.toFixed(3)})`;
        shadowRef.current.style.opacity = shadowOpacity.toFixed(3);
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(animate);
        return;
      }

      rafRef.current = null;
      angleRef.current = endAngle;
      if (coinRef.current) {
        coinRef.current.style.transform = `translateY(0px) scale(1) rotateX(${desiredMod}deg)`;
      }
      if (shadowRef.current) {
        shadowRef.current.style.transform = 'scaleX(1)';
        shadowRef.current.style.opacity = '0.5';
      }
      angleRef.current = desiredMod;

      setResult(landed);
      setFlipping(false);
      setHistory((prev) => [landed, ...prev].slice(0, 10));

      if (mode === 'solo') {
        if (landed === pick) {
          const payout = Math.round(bet * 1.95);
          updateCredits((prev) => prev + payout);
          setStreak((s) => s + 1);
          setStatus(`It's ${landed}! You won +${payout} credits.`);
        } else {
          setStreak(0);
          setStatus(`It's ${landed}. Better luck next flip!`);
        }
      } else {
        const p1Won = landed === friendPickP1;
        setScores((prev) => ({
          p1: prev.p1 + (p1Won ? 1 : 0),
          p2: prev.p2 + (p1Won ? 0 : 1),
        }));
        setStatus(`It's ${landed}! ${p1Won ? 'Player 1' : 'Player 2'} scores!`);
      }
    };

    rafRef.current = requestAnimationFrame(animate);
  };

  return (
    <div className="flex flex-col gap-3 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 font-mono tabular-nums">
          {mode === 'solo' ? (
            <>
              <span className="rounded-lg border border-[#E8A33D]/28 bg-[#16130E] px-2.5 py-1 font-semibold text-[#F5BE6B]">
                Credits {credits}
              </span>
              <span className="silk-text-glow rounded-lg border border-[#FF3B5C]/25 bg-[#190F14] px-2.5 py-1">
                Streak {streak}
              </span>
              {credits < 25 && (
                <button
                  type="button"
                  onClick={refill}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#F5BE6B]/35 bg-[#F5BE6B]/10 px-2 py-1 text-[#FFE4A3] transition-colors hover:bg-[#F5BE6B]/20"
                >
                  <RotateCcw className="h-3 w-3" />
                  Refill
                </button>
              )}
            </>
          ) : (
            <>
              <span className="silk-text-glow rounded-lg border border-[#FF3B5C]/25 bg-[#190F14] px-2.5 py-1 font-semibold">
                P1 {scores.p1}
              </span>
              <span className="rounded-lg border border-[#E8A33D]/28 bg-[#16130E] px-2.5 py-1 font-semibold text-[#F5BE6B]">
                P2 {scores.p2}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0A0C12] p-0.5">
          {(['solo', 'friend'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m);
                setStatus(m === 'solo' ? 'Pick a side and flip.' : 'P1 chooses side, P2 gets the other.');
              }}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                mode === m ? 'bg-[#1F2433] text-[#F5BE6B] shadow-sm' : 'text-[#8D97A8] hover:text-white'
              }`}
            >
              {m === 'solo' ? 'vs Bot' : 'vs Friend'}
            </button>
          ))}
        </div>
      </div>

      <div className="game-stage relative flex flex-col items-center justify-center gap-3 overflow-hidden rounded-xl border border-white/12 px-4 py-5">
        {/* Subtle overhead spotlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-1/2 h-44 w-72 -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(245,190,107,0.12)_0%,transparent_72%)]"
        />

        <div
          className="relative flex flex-col items-center justify-center pt-10 pb-2"
          style={{ perspective: '700px' }}
        >
          {/* Decorative etched arena ring under the coin */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 h-10 w-44 rounded-[100%] border border-[#F5BE6B]/18 bg-[radial-gradient(ellipse_at_center,rgba(245,190,107,0.08)_0%,transparent_72%)]"
          />

          <div
            ref={coinRef}
            className="relative h-24 w-24 will-change-transform"
            style={{
              transformStyle: 'preserve-3d',
              transform: `translateY(0px) scale(1) rotateX(${result === 'tails' ? 180 : 0}deg)`,
            }}
          >
            {/* Front face: original Heads look */}
            <div
              className="absolute inset-0 flex h-24 w-24 items-center justify-center rounded-full border-2 border-[#F5BE6B] bg-[#1C160C] text-center font-display text-sm font-bold uppercase tracking-wider text-[#FFE4A3] shadow-[0_0_26px_rgba(245,190,107,0.6)]"
              style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
            >
              Heads
            </div>

            {/* Back face: original Tails look */}
            <div
              className="absolute inset-0 flex h-24 w-24 items-center justify-center rounded-full border-2 border-[#FF3B5C] bg-[#210D14] text-center font-display text-sm font-bold uppercase tracking-wider text-[#FFE4EA] shadow-[0_0_26px_rgba(255,45,85,0.65)]"
              style={{
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                transform: 'rotateX(180deg)',
              }}
            >
              Tails
            </div>
          </div>

          <div
            ref={shadowRef}
            className="mt-2 h-2 w-16 rounded-full bg-black/80 blur-[2px]"
            style={{ opacity: 0.5, transform: 'scaleX(1)' }}
            aria-hidden="true"
          />
        </div>

        <p className="relative text-xs font-medium text-[#E2E8F0]">{status}</p>

        <div className="relative flex items-center gap-2">
          {(['heads', 'tails'] as Side[]).map((side) => {
            const active = mode === 'solo' ? pick === side : friendPickP1 === side;
            return (
              <button
                key={side}
                type="button"
                disabled={flipping}
                onClick={() => (mode === 'solo' ? setPick(side) : setFriendPickP1(side))}
                className={`cursor-pointer rounded-lg border px-4 py-1.5 text-xs font-semibold capitalize transition-all ${
                  active
                    ? side === 'heads'
                      ? 'border-[#F5BE6B] bg-[#F5BE6B]/18 text-[#FFE4A3] shadow-[0_0_16px_-6px_rgba(245,190,107,0.65)]'
                      : 'border-[#FF3B5C] bg-[#FF2D55]/20 text-[#FFE4EA] shadow-[0_0_16px_-6px_rgba(255,45,85,0.65)]'
                    : 'border-white/12 bg-[#141722] text-[#98A2B3] hover:border-white/25 hover:text-white'
                }`}
              >
                {mode === 'friend' ? `P1: ${side}` : side}
              </button>
            );
          })}
        </div>

        <div className="relative flex flex-wrap items-center justify-center gap-1.5">
          {mode === 'solo' &&
            AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setWager(amt)}
                className={`cursor-pointer rounded-md border px-2.5 py-1 font-mono text-xs tabular-nums transition-all ${
                  wager === amt
                    ? 'border-[#FF3B5C]/65 bg-[#FF2D55]/22 text-[#FFE4EA] shadow-[0_0_12px_-5px_rgba(255,45,85,0.6)]'
                    : 'border-white/10 bg-[#141722] text-[#98A2B3] hover:border-white/22 hover:text-white'
                }`}
              >
                {amt}
              </button>
            ))}

          <button
            type="button"
            onClick={flipCoin}
            disabled={flipping || (mode === 'solo' && credits < 1)}
            className={`rounded-lg px-5 py-1.5 text-xs font-semibold ${
              !flipping && (mode === 'friend' || credits >= 1)
                ? 'arcade-btn-gold cursor-pointer'
                : 'cursor-not-allowed bg-white/8 text-[#636C7E]'
            }`}
          >
            {flipping ? 'Flipping…' : 'Flip coin'}
          </button>
        </div>

        {history.length > 0 && (
          <div className="relative flex flex-wrap items-center justify-center gap-1.5 pt-1">
            {history.map((s, idx) => (
              <span
                key={idx}
                title={s}
                className={`game-pop-in flex h-6 w-6 items-center justify-center rounded-full border font-mono text-[10px] font-bold ${
                  s === 'heads'
                    ? 'border-[#F5BE6B]/55 bg-[#F5BE6B]/18 text-[#FFE4A3]'
                    : 'border-[#FF3B5C]/55 bg-[#FF2D55]/20 text-[#FF99AD]'
                } ${idx === 0 ? 'ring-1 ring-white/40' : 'opacity-80'}`}
              >
                {s === 'heads' ? 'H' : 'T'}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
