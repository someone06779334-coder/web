import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useArcadeCredits } from './arcadeCredits.ts';

type RiskLevel = 'low' | 'medium' | 'high';

const MULTIPLIERS: Record<RiskLevel, number[]> = {
  low: [5.6, 2.1, 1.4, 1.1, 0.5, 1.1, 1.4, 2.1, 5.6],
  medium: [13, 3, 1.3, 0.7, 0.4, 0.7, 1.3, 3, 13],
  high: [29, 4, 1.5, 0.3, 0.2, 0.3, 1.5, 4, 29],
};

const ROWS = 8;
const AMOUNTS = [10, 25, 50, 100];

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  wager: number;
  risk: RiskLevel;
  settled: boolean;
}

interface Peg {
  x: number;
  y: number;
  glow: number;
}

export function PlinkoGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { credits, updateCredits, refill } = useArcadeCredits();
  const [risk, setRisk] = useState<RiskLevel>('medium');
  const [wager, setWager] = useState(25);
  const [lastHits, setLastHits] = useState<Array<{ mult: number; won: number; id: number }>>([]);
  const [bucketFlash, setBucketFlash] = useState<{ idx: number; ts: number } | null>(null);

  const worldRef = useRef({
    balls: [] as Ball[],
    pegs: [] as Peg[],
    width: 380,
    height: 250,
    hitId: 0,
    bucketFlashIdx: -1,
    bucketFlashAlpha: 0,
  });

  const creditsRef = useRef(credits);
  creditsRef.current = credits;

  const updateCreditsRef = useRef(updateCredits);
  updateCreditsRef.current = updateCredits;

  const buildPegs = (w: number, h: number): Peg[] => {
    const pegs: Peg[] = [];
    const topY = 26;
    const bottomY = h - 42;
    const rowStep = (bottomY - topY) / (ROWS - 1);
    const maxCols = ROWS + 2;
    const colStep = Math.min(38, (w - 48) / (maxCols - 1));

    for (let r = 0; r < ROWS; r++) {
      const count = r + 3;
      const rowWidth = (count - 1) * colStep;
      const startX = (w - rowWidth) / 2;
      for (let c = 0; c < count; c++) {
        pegs.push({
          x: startX + c * colStep,
          y: topY + r * rowStep,
          glow: 0,
        });
      }
    }
    return pegs;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, rect.width);
      const h = Math.max(220, rect.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      worldRef.current.width = w;
      worldRef.current.height = h;
      worldRef.current.pegs = buildPegs(w, h);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const tick = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.004, (now - lastTs) / 1000));
      lastTs = now;
      const world = worldRef.current;
      const { width: w, height: h, pegs } = world;

      ctx.clearRect(0, 0, w, h);
      const bg = ctx.createRadialGradient(w * 0.5, 16, 10, w * 0.5, h * 0.55, Math.max(w, h) * 0.72);
      bg.addColorStop(0, '#161A2B');
      bg.addColorStop(0.6, '#0C0F18');
      bg.addColorStop(1, '#080A10');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Compute bucket bounds matching bottom row
      const mults = MULTIPLIERS[risk];
      const bucketCount = mults.length;
      const maxCols = ROWS + 2;
      const colStep = Math.min(38, (w - 48) / (maxCols - 1));
      const boardSpan = bucketCount * colStep;
      const boardLeft = (w - boardSpan) / 2;
      const bucketY = h - 32;

      // Subtle side guide rails along pyramid
      ctx.save();
      ctx.strokeStyle = 'rgba(245, 190, 107, 0.14)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 6]);
      ctx.beginPath();
      ctx.moveTo(w / 2 - colStep * 1.15, 22);
      ctx.lineTo(boardLeft - 4, bucketY - 4);
      ctx.moveTo(w / 2 + colStep * 1.15, 22);
      ctx.lineTo(boardLeft + boardSpan + 4, bucketY - 4);
      ctx.stroke();
      ctx.restore();

      // Drop chute marker at top center
      ctx.fillStyle = 'rgba(245, 190, 107, 0.38)';
      ctx.beginPath();
      ctx.moveTo(w / 2 - 7, 4);
      ctx.lineTo(w / 2 + 7, 4);
      ctx.lineTo(w / 2, 12);
      ctx.closePath();
      ctx.fill();

      // Draw beveled metallic pegs with impact ripple ring
      for (const peg of pegs) {
        if (peg.glow > 0) peg.glow = Math.max(0, peg.glow - dt * 3.2);
        if (peg.glow > 0.01) {
          const halo = ctx.createRadialGradient(peg.x, peg.y, 1, peg.x, peg.y, 15);
          halo.addColorStop(0, `rgba(255, 228, 163, ${peg.glow * 0.8})`);
          halo.addColorStop(1, 'rgba(245, 190, 107, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(peg.x, peg.y, 15, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = `rgba(255, 228, 163, ${peg.glow * 0.65})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(peg.x, peg.y, 5 + (1 - peg.glow) * 10, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = peg.glow > 0.12 ? '#FFF3CC' : '#94A3B8';
        ctx.beginPath();
        ctx.arc(peg.x, peg.y, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = peg.glow > 0.12 ? '#FFFFFF' : '#E2E8F0';
        ctx.beginPath();
        ctx.arc(peg.x - 0.9, peg.y - 0.9, 1.15, 0, Math.PI * 2);
        ctx.fill();
      }

      if (world.bucketFlashAlpha > 0) {
        world.bucketFlashAlpha = Math.max(0, world.bucketFlashAlpha - dt * 2.5);
      }

      // Draw beveled multiplier buckets
      for (let i = 0; i < bucketCount; i++) {
        const mult = mults[i];
        const bx = boardLeft + i * colStep + 2;
        const bw = colStep - 4;
        const isFlashing = world.bucketFlashIdx === i && world.bucketFlashAlpha > 0.02;
        const flashLift = isFlashing ? world.bucketFlashAlpha * 3 : 0;
        const isBig = mult >= 4;
        const isMid = mult >= 1 && mult < 4;

        if (isFlashing) {
          ctx.save();
          ctx.shadowColor = 'rgba(255, 228, 163, 0.9)';
          ctx.shadowBlur = 16;
        }

        const bucketGrad = ctx.createLinearGradient(bx, bucketY + flashLift, bx, bucketY + 24 + flashLift);
        if (isFlashing) {
          bucketGrad.addColorStop(0, '#FFF0B8');
          bucketGrad.addColorStop(1, '#E8A33D');
        } else if (isBig) {
          bucketGrad.addColorStop(0, '#FF3B5C');
          bucketGrad.addColorStop(1, '#B31538');
        } else if (isMid) {
          bucketGrad.addColorStop(0, 'rgba(245, 190, 107, 0.45)');
          bucketGrad.addColorStop(1, 'rgba(180, 112, 22, 0.32)');
        } else {
          bucketGrad.addColorStop(0, 'rgba(148, 163, 184, 0.22)');
          bucketGrad.addColorStop(1, 'rgba(51, 65, 85, 0.28)');
        }

        ctx.fillStyle = bucketGrad;
        ctx.strokeStyle = isFlashing
          ? '#FFF5D6'
          : isBig
            ? 'rgba(255, 145, 165, 0.8)'
            : isMid
              ? 'rgba(245, 190, 107, 0.6)'
              : 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(bx, bucketY + flashLift, bw, 23, 6);
        ctx.fill();
        ctx.stroke();

        if (isFlashing) ctx.restore();

        ctx.fillStyle = isFlashing ? '#090A0F' : '#F8FAFC';
        ctx.font = '700 9.5px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${mult}x`, bx + bw / 2, bucketY + 11.5 + flashLift);
      }

      // Update & draw balls
      const gravity = 460;
      const alive: Ball[] = [];
      for (const b of world.balls) {
        if (b.settled) continue;
        b.vy += gravity * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        // Keep gently inside pyramid edges
        const minX = boardLeft + 6;
        const maxX = boardLeft + boardSpan - 6;
        if (b.x < minX) {
          b.x = minX;
          b.vx = Math.abs(b.vx) * 0.6 + 18;
        } else if (b.x > maxX) {
          b.x = maxX;
          b.vx = -Math.abs(b.vx) * 0.6 - 18;
        }

        // Peg collisions
        const minDist = 8.6;
        for (const peg of pegs) {
          const dx = b.x - peg.x;
          const dy = b.y - peg.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.001 && dist < minDist) {
            const nx = dx / dist;
            const ny = dy / dist;
            b.x = peg.x + nx * minDist;
            b.y = peg.y + ny * minDist;
            const dot = b.vx * nx + b.vy * ny;
            b.vx = (b.vx - 1.55 * dot * nx) * 0.8 + (Math.random() - 0.5) * 42;
            b.vy = (b.vy - 1.55 * dot * ny) * 0.72;
            peg.glow = 1;
          }
        }

        // Bucket landing
        if (b.y >= bucketY - 2) {
          const rel = (b.x - boardLeft) / boardSpan;
          const idx = Math.max(0, Math.min(bucketCount - 1, Math.floor(rel * bucketCount)));
          const mult = MULTIPLIERS[b.risk][idx];
          const won = Math.round(b.wager * mult);
          updateCreditsRef.current((prev) => prev + won);
          world.hitId += 1;
          world.bucketFlashIdx = idx;
          world.bucketFlashAlpha = 1;
          setBucketFlash({ idx, ts: Date.now() });
          setLastHits((prev) => [{ mult, won, id: world.hitId }, ...prev].slice(0, 6));
          continue;
        }

        // Faint motion trail behind falling ball
        ctx.strokeStyle = 'rgba(245, 190, 107, 0.32)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - b.vx * 0.032, b.y - b.vy * 0.032);
        ctx.stroke();

        // Draw glossy glowing crimson-gold ball
        const glow = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, 12);
        glow.addColorStop(0, 'rgba(255, 232, 168, 1)');
        glow.addColorStop(0.5, 'rgba(255, 45, 85, 0.72)');
        glow.addColorStop(1, 'rgba(255, 45, 85, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFE4A3';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(b.x - 1.5, b.y - 1.6, 1.5, 0, Math.PI * 2);
        ctx.fill();

        alive.push(b);
      }
      world.balls = alive;

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [risk]);

  const dropBall = () => {
    const cost = Math.max(1, Math.min(wager, creditsRef.current));
    if (creditsRef.current < 1) return;
    updateCredits((prev) => prev - cost);
    const { width } = worldRef.current;
    worldRef.current.balls.push({
      x: width / 2 + (Math.random() - 0.5) * 16,
      y: 12,
      vx: (Math.random() - 0.5) * 30,
      vy: 15,
      wager: cost,
      risk,
      settled: false,
    });
  };

  return (
    <div className="flex flex-col gap-3 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 font-mono tabular-nums">
          <span className="rounded-lg border border-[#E8A33D]/28 bg-[#16130E] px-2.5 py-1 font-semibold text-[#F5BE6B]">
            Credits {credits}
          </span>
          {credits < 25 && (
            <button
              type="button"
              onClick={refill}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#F5BE6B]/35 bg-[#F5BE6B]/10 px-2 py-1 text-[#FFE4A3] transition-colors hover:bg-[#F5BE6B]/20"
            >
              <RotateCcw className="h-3 w-3" />
              Refill 1000
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          {lastHits.map((h) => (
            <span
              key={h.id}
              className={`game-pop-in rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                h.mult >= 4
                  ? 'border-[#FF3B5C]/60 bg-[#FF2D55]/25 text-[#FFE4EA]'
                  : h.mult >= 1
                    ? 'border-[#E8A33D]/40 bg-[#E8A33D]/15 text-[#FFE4A3]'
                    : 'border-white/10 bg-white/[0.04] text-[#8D97A8]'
              }`}
            >
              {h.mult}x
            </span>
          ))}
        </div>
      </div>

      <div className="relative h-[250px] w-full overflow-hidden rounded-xl border border-white/14 bg-[#080A10] shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_16px_38px_-18px_rgba(0,0,0,0.9)]">
        <canvas ref={canvasRef} className="h-full w-full" />
        {bucketFlash && bucketFlash.idx >= 0 && (
          <span className="sr-only">Landed in bucket {bucketFlash.idx + 1}</span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0A0C12] p-0.5">
          {(['low', 'medium', 'high'] as RiskLevel[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRisk(r)}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                risk === r ? 'bg-[#1F2433] text-[#F5BE6B]' : 'text-[#8D97A8] hover:text-white'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          {AMOUNTS.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => setWager(amt)}
              className={`cursor-pointer rounded-md border px-2.5 py-1 font-mono text-xs tabular-nums transition-all ${
                wager === amt
                  ? 'border-[#FF3B5C]/65 bg-[#FF2D55]/22 text-[#FFE4EA]'
                  : 'border-white/10 bg-[#141722] text-[#98A2B3] hover:border-white/22 hover:text-white'
              }`}
            >
              {amt}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={dropBall}
          disabled={credits < 1}
          className={`rounded-lg px-4 py-1.5 text-xs font-semibold ${
            credits >= 1
              ? 'arcade-btn-gold cursor-pointer'
              : 'cursor-not-allowed bg-white/8 text-[#636C7E]'
          }`}
        >
          Drop ball
        </button>
      </div>
    </div>
  );
}
