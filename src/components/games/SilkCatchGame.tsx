import { useEffect, useRef, useState } from 'react';
import { Heart, RotateCcw } from 'lucide-react';

const BEST_KEY = 'web_games_silk_catch_best';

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

interface FallingItem {
  x: number;
  y: number;
  vy: number;
  r: number;
  kind: 'dew' | 'thorn';
  phase: number;
}

interface PopParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

type GamePhase = 'idle' | 'playing' | 'over';

export function SilkCatchGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<GamePhase>('idle');
  const [score, setScore] = useState(0);
  const [best, setBest] = useState<number>(() => loadBest());
  const [lives, setLives] = useState(3);

  const stateRef = useRef({
    phase: 'idle' as GamePhase,
    score: 0,
    best: loadBest(),
    lives: 3,
    spiderX: 0.5,
    targetX: 0.5,
    keys: { left: false, right: false },
    items: [] as FallingItem[],
    particles: [] as PopParticle[],
    spawnTimer: 0,
    hitFlash: 0,
    elapsed: 0,
    combo: 0,
  });

  const startGame = () => {
    const s = stateRef.current;
    s.phase = 'playing';
    s.score = 0;
    s.lives = 3;
    s.spiderX = 0.5;
    s.targetX = 0.5;
    s.items = [];
    s.particles = [];
    s.spawnTimer = 0.35;
    s.hitFlash = 0;
    s.elapsed = 0;
    s.combo = 0;
    setScore(0);
    setLives(3);
    setPhase('playing');
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current.phase !== 'playing') return;
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        stateRef.current.keys.left = true;
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        stateRef.current.keys.right = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        stateRef.current.keys.left = false;
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        stateRef.current.keys.right = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(240, rect.width);
      height = Math.max(180, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const spawnBurst = (x: number, y: number, color: string, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const speed = 45 + Math.random() * 110;
        stateRef.current.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 0.35 + Math.random() * 0.25,
          color,
        });
      }
    };

    const drawSpiderPlayer = (cx: number, cy: number, now: number) => {
      // Top dragline silk thread
      ctx.save();
      ctx.strokeStyle = 'rgba(220, 228, 240, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, cy - 10);
      ctx.stroke();

      // Crimson glow aura
      const aura = ctx.createRadialGradient(cx, cy, 2, cx, cy, 26);
      aura.addColorStop(0, 'rgba(255, 45, 85, 0.35)');
      aura.addColorStop(1, 'rgba(255, 45, 85, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      ctx.fill();

      // Legs (8 articulated)
      ctx.strokeStyle = '#FF2D55';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < 4; i++) {
          const swing = Math.sin(now * 0.01 + i * 1.4 + (side > 0 ? Math.PI : 0)) * 2.5;
          const baseY = cy - 4 + i * 3;
          const kneeX = cx + side * (13 + (i === 1 || i === 2 ? 3 : 0));
          const kneeY = baseY - 6 + i * 2 + swing * 0.5;
          const footX = cx + side * (20 - Math.abs(i - 1.5) * 2);
          const footY = baseY + 6 - i * 0.5 + swing;
          ctx.beginPath();
          ctx.moveTo(cx + side * 6, baseY);
          ctx.lineTo(kneeX, kneeY);
          ctx.lineTo(footX, footY);
          ctx.stroke();
        }
      }

      // Abdomen + head
      ctx.fillStyle = '#0D0E14';
      ctx.strokeStyle = '#FF3B5C';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, 9.5, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy - 7, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Red hourglass mark
      ctx.fillStyle = '#FF2D55';
      ctx.beginPath();
      ctx.moveTo(cx - 3.5, cy);
      ctx.lineTo(cx + 3.5, cy);
      ctx.lineTo(cx, cy + 4.5);
      ctx.lineTo(cx + 3.5, cy + 9);
      ctx.lineTo(cx - 3.5, cy + 9);
      ctx.lineTo(cx, cy + 4.5);
      ctx.closePath();
      ctx.fill();

      // Glowing eyes
      ctx.fillStyle = '#FF8FA3';
      ctx.beginPath();
      ctx.arc(cx - 2.2, cy - 8, 1.15, 0, Math.PI * 2);
      ctx.arc(cx + 2.2, cy - 8, 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const s = stateRef.current;

      // Rich atmospheric twilight web backdrop
      ctx.clearRect(0, 0, width, height);
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, '#0D101B');
      bg.addColorStop(0.7, '#090B13');
      bg.addColorStop(1, '#120C14');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const topGlow = ctx.createRadialGradient(width * 0.5, -10, 10, width * 0.5, -10, width * 0.65);
      topGlow.addColorStop(0, 'rgba(232, 163, 61, 0.12)');
      topGlow.addColorStop(1, 'rgba(232, 163, 61, 0)');
      ctx.fillStyle = topGlow;
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = 'rgba(214, 222, 234, 0.07)';
      ctx.lineWidth = 1;
      const cxBg = width * 0.5;
      for (let i = 0; i < 6; i++) {
        const rx = width * (0.14 + i * 0.14);
        ctx.beginPath();
        ctx.arc(cxBg, height * 1.12, rx, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
      for (let i = 1; i < 7; i++) {
        const angle = Math.PI + (Math.PI * i) / 7;
        ctx.beginPath();
        ctx.moveTo(cxBg, height * 1.12);
        ctx.lineTo(cxBg + Math.cos(angle) * width, height * 1.12 + Math.sin(angle) * width);
        ctx.stroke();
      }

      if (s.hitFlash > 0) {
        s.hitFlash = Math.max(0, s.hitFlash - dt * 2.5);
        ctx.fillStyle = `rgba(255, 45, 85, ${s.hitFlash * 0.3})`;
        ctx.fillRect(0, 0, width, height);
      }

      const playerY = height - 34;

      if (s.phase === 'playing') {
        s.elapsed += dt;
        const speedKey = 0.92;
        if (s.keys.left) s.targetX -= speedKey * dt;
        if (s.keys.right) s.targetX += speedKey * dt;
        s.targetX = Math.max(0.06, Math.min(0.94, s.targetX));
        s.spiderX += (s.targetX - s.spiderX) * Math.min(1, dt * 16);

        s.spawnTimer -= dt;
        const difficulty = Math.min(1, s.elapsed / 45);
        if (s.spawnTimer <= 0) {
          const thornChance = 0.26 + difficulty * 0.2;
          const isThorn = Math.random() < thornChance;
          s.items.push({
            x: 0.06 + Math.random() * 0.88,
            y: -18,
            vy: (105 + difficulty * 135) * (0.85 + Math.random() * 0.35),
            r: isThorn ? 10 : 8.5,
            kind: isThorn ? 'thorn' : 'dew',
            phase: Math.random() * Math.PI * 2,
          });
          s.spawnTimer = Math.max(0.32, 0.9 - difficulty * 0.48);
        }

        const px = s.spiderX * width;
        const remaining: FallingItem[] = [];
        for (const item of s.items) {
          item.y += item.vy * dt;
          const ix = item.x * width + Math.sin(now * 0.004 + item.phase) * 6;
          const dx = ix - px;
          const dy = item.y - playerY;
          const hit = Math.hypot(dx, dy) < item.r + 20;

          if (hit) {
            if (item.kind === 'dew') {
              s.combo += 1;
              const gain = 10 + Math.min(20, Math.floor(s.combo / 4) * 5);
              s.score += gain;
              setScore(s.score);
              if (s.score > s.best) {
                s.best = s.score;
                setBest(s.score);
                saveBest(s.score);
              }
              spawnBurst(ix, item.y, '#F5BE6B', 10);
            } else {
              s.combo = 0;
              s.lives -= 1;
              s.hitFlash = 1;
              setLives(s.lives);
              spawnBurst(ix, item.y, '#FF2D55', 14);
              if (s.lives <= 0) {
                s.phase = 'over';
                setPhase('over');
              }
            }
            continue;
          }

          if (item.y > height + 24) {
            if (item.kind === 'dew') s.combo = 0;
            continue;
          }
          remaining.push(item);
        }
        s.items = remaining;
      }

      // Draw falling items with trails & richer glow
      for (const item of s.items) {
        const ix = item.x * width + Math.sin(now * 0.004 + item.phase) * 6;
        if (item.kind === 'dew') {
          // Soft falling shimmer trail
          const trail = ctx.createLinearGradient(ix, item.y - 26, ix, item.y);
          trail.addColorStop(0, 'rgba(245, 190, 107, 0)');
          trail.addColorStop(1, 'rgba(245, 190, 107, 0.35)');
          ctx.strokeStyle = trail;
          ctx.lineWidth = 2.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ix, item.y - 24);
          ctx.lineTo(ix, item.y);
          ctx.stroke();

          const glow = ctx.createRadialGradient(ix, item.y, 1, ix, item.y, item.r * 2.4);
          glow.addColorStop(0, 'rgba(255, 240, 195, 0.95)');
          glow.addColorStop(0.5, 'rgba(232, 163, 61, 0.45)');
          glow.addColorStop(1, 'rgba(232, 163, 61, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(ix, item.y, item.r * 2.4, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#F5BE6B';
          ctx.beginPath();
          ctx.arc(ix, item.y, item.r * 0.78, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFF9E6';
          ctx.beginPath();
          ctx.arc(ix - item.r * 0.22, item.y - item.r * 0.22, item.r * 0.3, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const thornGlow = ctx.createRadialGradient(ix, item.y, 1, ix, item.y, item.r * 2);
          thornGlow.addColorStop(0, 'rgba(255, 45, 85, 0.55)');
          thornGlow.addColorStop(1, 'rgba(255, 45, 85, 0)');
          ctx.fillStyle = thornGlow;
          ctx.beginPath();
          ctx.arc(ix, item.y, item.r * 2, 0, Math.PI * 2);
          ctx.fill();

          ctx.save();
          ctx.translate(ix, item.y);
          ctx.rotate(now * 0.005 + item.phase);
          ctx.fillStyle = '#FF2D55';
          ctx.strokeStyle = '#FFD1DA';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const rad = i % 2 === 0 ? item.r + 3.5 : item.r * 0.42;
            const a = (Math.PI * i) / 4;
            if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Live combo badge drawn directly on canvas
      if (s.phase === 'playing' && s.combo >= 3) {
        ctx.save();
        ctx.font = '700 12px "IBM Plex Mono", monospace';
        ctx.fillStyle = 'rgba(255, 228, 163, 0.92)';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(`COMBO ×${s.combo}`, 12, 10);
        ctx.restore();
      }

      // Draw pop particles
      const aliveParticles: PopParticle[] = [];
      for (const p of s.particles) {
        p.life += dt;
        if (p.life >= p.maxLife) continue;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const alpha = 1 - p.life / p.maxLife;
        ctx.fillStyle = p.color;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.5 * alpha + 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        aliveParticles.push(p);
      }
      s.particles = aliveParticles;

      drawSpiderPlayer(s.spiderX * width, playerY, now);

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const updatePointerX = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas || stateRef.current.phase !== 'playing') return;
    const rect = canvas.getBoundingClientRect();
    stateRef.current.targetX = (clientX - rect.left) / Math.max(1, rect.width);
  };

  return (
    <div className="flex flex-col gap-3 p-3.5">
      <div className="flex items-center justify-between gap-2 text-xs text-[#98A2B3]">
        <div className="flex items-center gap-2 font-mono tabular-nums">
          <span className="silk-text-glow rounded-lg border border-[#FF3B5C]/25 bg-[#190F14] px-2.5 py-0.5 font-semibold">
            Score {score}
          </span>
          <span className="rounded-lg border border-[#E8A33D]/28 bg-[#16130E] px-2.5 py-0.5 text-[#F5BE6B]">
            Best {best}
          </span>
        </div>
        <div className="flex items-center gap-1" aria-label={`Lives: ${lives}`}>
          {[0, 1, 2].map((i) => (
            <Heart
              key={i}
              className={`h-4 w-4 transition-all duration-200 ${
                i < lives
                  ? 'fill-[#FF2D55] text-[#FF5C77] drop-shadow-[0_0_8px_rgba(255,45,85,0.75)]'
                  : 'fill-transparent text-white/20'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="relative h-[228px] w-full overflow-hidden rounded-xl border border-white/14 bg-[#090B13] shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_16px_38px_-18px_rgba(0,0,0,0.9)] sm:h-[258px]">
        <canvas
          ref={canvasRef}
          onMouseMove={(e) => updatePointerX(e.clientX)}
          onTouchMove={(e) => {
            if (e.touches[0]) updatePointerX(e.touches[0].clientX);
          }}
          className="h-full w-full touch-none"
        />

        {phase !== 'playing' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[#090A0F]/72 backdrop-blur-[3px]">
            <p className="silk-text-glow font-display text-xl font-bold tracking-tight">
              {phase === 'over' ? `Game Over · ${score}` : 'Silk Catch'}
            </p>
            <p className="max-w-[270px] text-center text-xs leading-relaxed text-[#CBD5E1]">
              Catch golden dewdrops and dodge red thorns. Move with mouse, touch, or Arrow / A-D keys.
            </p>
            <button
              type="button"
              onClick={startGame}
              className="arcade-btn-gold mt-1 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5BE6B]"
            >
              {phase === 'over' ? (
                <>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Play again</span>
                </>
              ) : (
                <span>Start game</span>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
