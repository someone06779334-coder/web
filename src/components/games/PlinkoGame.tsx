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
      ctx.fillStyle = '#0A0C12';
      ctx.fillRect(0, 0, w, h);

      // Draw pegs
      for (const peg of pegs) {
        if (peg.glow > 0) peg.glow = Math.max(0, peg.glow - dt * 3.5);
        if (peg.glow > 0.01) {
          const halo = ctx.createRadialGradient(peg.x, peg.y, 1, peg.x, peg.y, 12);
          halo.addColorStop(0, `rgba(245, 190, 107, ${peg.glow * 0.75})`);
          halo.addColorStop(1, 'rgba(245, 190, 107, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(peg.x, peg.y, 12, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = peg.glow > 0.1 ? '#FFE4A3' : '#CBD5E1';
        ctx.beginPath();
        ctx.arc(peg.x, peg.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Compute bucket bounds matching bottom row
      const mults = MULTIPLIERS[risk];
      const bucketCount = mults.length;
      const maxCols = ROWS + 2;
      const colStep = Math.min(38, (w - 48) / (maxCols - 1));
      const boardSpan = (bucketCount) * colStep;
      const boardLeft = (w - boardSpan) / 2;
      const bucketY = h - 30;

      if (world.bucketFlashAlpha > 0) {
        world.bucketFlashAlpha = Math.max(0, world.bucketFlashAlpha - dt * 2.5);
      }

      // Draw multiplier buckets
      for (let i = 0; i < bucketCount; i++) {
        const mult = mults[i];
        const bx = boardLeft + i * colStep + 2;
        const bw = colStep - 4;
        const isFlashing = world.bucketFlashIdx === i && world.bucketFlashAlpha > 0.02;
        const isBig = mult >= 4;
        const isMid = mult >= 1 && mult < 4;

        ctx.fillStyle = isFlashing
          ? 'rgba(255, 224, 153, 0.95)'
          : isBig
            ? 'rgba(255, 45, 85, 0.72)'
            : isMid
              ? 'rgba(232, 163, 61, 0.35)'
              : 'rgba(148, 163, 184, 0.16)';
        ctx.strokeStyle = isBig
          ? 'rgba(255, 92, 119, 0.9)'
          : isMid
            ? 'rgba(245, 190, 107, 0.6)'
            : 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(bx, bucketY, bw, 22, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isFlashing ? '#090A0F' : '#F8FAFC';
        ctx.font = '600 9.5px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${mult}x`, bx + bw / 2, bucketY + 11.5);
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

        // Draw glowing crimson-gold ball
        const glow = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, 10);
        glow.addColorStop(0, 'rgba(255, 224, 153, 1)');
        glow.addColorStop(0.55, 'rgba(255, 45, 85, 0.75)');
        glow.addColorStop(1, 'rgba(255, 45, 85, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFE4A3';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 4.8, 0, Math.PI * 2);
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
    <div className="flex flex-col gap-2.5 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3 font-mono tabular-nums">
          <span className="text-[#F5BE6B] font-semibold">Credits {credits}</span>
          {credits < 25 && (
            <button
              type="button"
              onClick={refill}
              className="inline-flex cursor-pointer items-center gap-1 text-[#FFE4A3] underline decoration-[#F5BE6B]/50 hover:text-white"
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
              className={`font-mono text-[11px] font-semibold tabular-nums ${
                h.mult >= 4 ? 'silk-text-glow' : h.mult >= 1 ? 'text-[#F5BE6B]' : 'text-[#8D97A8]'
              }`}
            >
              {h.mult}x
            </span>
          ))}
        </div>
      </div>

      <div className="relative h-[245px] w-full overflow-hidden rounded-xl border border-white/12 bg-[#0A0C12]">
        <canvas ref={canvasRef} className="h-full w-full" />
        {bucketFlash && bucketFlash.idx >= 0 && (
          <span className="sr-only">Landed in bucket {bucketFlash.idx + 1}</span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-lg bg-[#0A0C12] p-0.5">
          {(['low', 'medium', 'high'] as RiskLevel[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRisk(r)}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                risk === r ? 'bg-[#1D212E] text-[#F5BE6B]' : 'text-[#8D97A8] hover:text-white'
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
              className={`cursor-pointer rounded-md px-2 py-1 font-mono text-xs tabular-nums transition-colors ${
                wager === amt
                  ? 'bg-[#FF2D55]/25 text-[#FFE4EA] border border-[#FF3B5C]/50'
                  : 'border border-white/10 bg-[#141722] text-[#98A2B3] hover:text-white'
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
          className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
            credits >= 1
              ? 'cursor-pointer bg-[#E8A33D] text-[#090A0F] hover:bg-[#F5BE6B]'
              : 'cursor-not-allowed bg-white/8 text-[#636C7E]'
          }`}
        >
          Drop ball
        </button>
      </div>
    </div>
  );
}
