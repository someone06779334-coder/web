import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw } from 'lucide-react';

const BEST_KEY = 'web_games_snake_best';
const GRID = 16;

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

type Point = { x: number; y: number };
type Phase = 'idle' | 'playing' | 'over';

function randomFood(snake: Point[]): Point {
  const occupied = new Set(snake.map((p) => `${p.x},${p.y}`));
  const open: Point[] = [];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      if (!occupied.has(`${x},${y}`)) open.push({ x, y });
    }
  }
  if (open.length === 0) return { x: 0, y: 0 };
  return open[Math.floor(Math.random() * open.length)];
}

export function SilkSnakeGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [score, setScore] = useState(0);
  const [best, setBest] = useState<number>(() => loadBest());

  const stateRef = useRef({
    phase: 'idle' as Phase,
    snake: [
      { x: 8, y: 8 },
      { x: 7, y: 8 },
      { x: 6, y: 8 },
    ] as Point[],
    dir: { x: 1, y: 0 } as Point,
    nextDir: { x: 1, y: 0 } as Point,
    food: { x: 12, y: 8 } as Point,
    score: 0,
    best: loadBest(),
    acc: 0,
  });

  const startGame = () => {
    const startSnake: Point[] = [
      { x: 8, y: 8 },
      { x: 7, y: 8 },
      { x: 6, y: 8 },
    ];
    const s = stateRef.current;
    s.phase = 'playing';
    s.snake = startSnake;
    s.dir = { x: 1, y: 0 };
    s.nextDir = { x: 1, y: 0 };
    s.food = randomFood(startSnake);
    s.score = 0;
    s.acc = 0;
    setScore(0);
    setPhase('playing');
  };

  const setDirection = (dx: number, dy: number) => {
    const s = stateRef.current;
    if (s.phase !== 'playing') return;
    if (dx === -s.dir.x && dy === -s.dir.y) return;
    s.nextDir = { x: dx, y: dy };
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (stateRef.current.phase !== 'playing') return;
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') {
        e.preventDefault();
        setDirection(0, -1);
      } else if (k === 'arrowdown' || k === 's') {
        e.preventDefault();
        setDirection(0, 1);
      } else if (k === 'arrowleft' || k === 'a') {
        e.preventDefault();
        setDirection(-1, 0);
      } else if (k === 'arrowright' || k === 'd') {
        e.preventDefault();
        setDirection(1, 0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();

    const draw = (now: number) => {
      const size = 240;
      const cell = size / GRID;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(size * dpr) || canvas.height !== Math.round(size * dpr)) {
        canvas.width = Math.round(size * dpr);
        canvas.height = Math.round(size * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Atmospheric dark obsidian canvas with soft radial glow
      const bg = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size * 0.78);
      bg.addColorStop(0, '#131624');
      bg.addColorStop(1, '#080A10');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);

      // Subtle checkerboard depth
      for (let y = 0; y < GRID; y++) {
        for (let x = 0; x < GRID; x++) {
          if ((x + y) % 2 === 0) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.018)';
            ctx.fillRect(x * cell, y * cell, cell, cell);
          }
        }
      }

      // Delicate intersection dots
      ctx.fillStyle = 'rgba(214, 222, 234, 0.09)';
      for (let y = 1; y < GRID; y++) {
        for (let x = 1; x < GRID; x++) {
          ctx.fillRect(x * cell - 0.6, y * cell - 0.6, 1.2, 1.2);
        }
      }

      const s = stateRef.current;

      // Pulsing golden dewdrop food with subtle glint rays
      const fx = (s.food.x + 0.5) * cell;
      const fy = (s.food.y + 0.5) * cell;
      const pulse = 1 + Math.sin(now * 0.0065) * 0.14;
      const glow = ctx.createRadialGradient(fx, fy, 1, fx, fy, cell * 1.15 * pulse);
      glow.addColorStop(0, 'rgba(255, 236, 179, 0.95)');
      glow.addColorStop(0.45, 'rgba(232, 163, 61, 0.42)');
      glow.addColorStop(1, 'rgba(232, 163, 61, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(fx, fy, cell * 1.15 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F5BE6B';
      ctx.beginPath();
      ctx.arc(fx, fy, cell * 0.36 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFF7DB';
      ctx.beginPath();
      ctx.arc(fx - cell * 0.1, fy - cell * 0.1, cell * 0.14, 0, Math.PI * 2);
      ctx.fill();

      // Connected glossy silk body behind individual segments
      if (s.snake.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = s.snake.length - 1; i >= 1; i--) {
          const a = s.snake[i];
          const b = s.snake[i - 1];
          const t = 1 - i / (s.snake.length + 3);
          ctx.strokeStyle = `rgba(255, 45, 85, ${Math.max(0.32, t * 0.95)})`;
          ctx.lineWidth = Math.max(cell * 0.48, (cell - 3) * (0.58 + 0.42 * t));
          ctx.beginPath();
          ctx.moveTo((a.x + 0.5) * cell, (a.y + 0.5) * cell);
          ctx.lineTo((b.x + 0.5) * cell, (b.y + 0.5) * cell);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Snake segments (head with glow + directional eyes)
      for (let idx = s.snake.length - 1; idx >= 0; idx--) {
        const seg = s.snake[idx];
        const cx = (seg.x + 0.5) * cell;
        const cy = (seg.y + 0.5) * cell;
        if (idx === 0) {
          const headGlow = ctx.createRadialGradient(cx, cy, 1, cx, cy, cell * 0.95);
          headGlow.addColorStop(0, 'rgba(255, 59, 92, 0.55)');
          headGlow.addColorStop(1, 'rgba(255, 59, 92, 0)');
          ctx.fillStyle = headGlow;
          ctx.beginPath();
          ctx.arc(cx, cy, cell * 0.95, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FF2D55';
          ctx.beginPath();
          ctx.roundRect(seg.x * cell + 1, seg.y * cell + 1, cell - 2, cell - 2, 5.5);
          ctx.fill();

          // Glossy highlight strip on head
          ctx.fillStyle = 'rgba(255, 224, 232, 0.35)';
          ctx.beginPath();
          ctx.arc(cx - 2, cy - 2.2, 2.2, 0, Math.PI * 2);
          ctx.fill();

          // Directional eyes
          const ex = s.dir.x * 2.6;
          const ey = s.dir.y * 2.6;
          const px = -s.dir.y * 2.8;
          const py = s.dir.x * 2.8;
          ctx.fillStyle = '#FFF5F7';
          ctx.beginPath();
          ctx.arc(cx + ex + px, cy + ey + py, 1.8, 0, Math.PI * 2);
          ctx.arc(cx + ex - px, cy + ey - py, 1.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#12080D';
          ctx.beginPath();
          ctx.arc(cx + ex * 1.18 + px, cy + ey * 1.18 + py, 0.9, 0, Math.PI * 2);
          ctx.arc(cx + ex * 1.18 - px, cy + ey * 1.18 - py, 0.9, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const fade = Math.max(0.32, 1 - idx / (s.snake.length + 3));
          const inset = idx > s.snake.length - 3 ? 2.6 : 2;
          ctx.fillStyle = idx % 2 === 0 ? `rgba(255, 86, 118, ${fade})` : `rgba(225, 29, 72, ${fade})`;
          ctx.beginPath();
          ctx.arc(cx, cy, (cell - inset * 2) * 0.48, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const s = stateRef.current;

      if (s.phase === 'playing') {
        const stepInterval = Math.max(0.085, 0.17 - s.score * 0.0012);
        s.acc += dt;
        if (s.acc >= stepInterval) {
          s.acc -= stepInterval;
          s.dir = s.nextDir;
          const head = s.snake[0];
          const nx = head.x + s.dir.x;
          const ny = head.y + s.dir.y;

          const hitWall = nx < 0 || ny < 0 || nx >= GRID || ny >= GRID;
          const hitSelf = s.snake.some((p) => p.x === nx && p.y === ny);
          if (hitWall || hitSelf) {
            s.phase = 'over';
            setPhase('over');
          } else {
            s.snake.unshift({ x: nx, y: ny });
            if (nx === s.food.x && ny === s.food.y) {
              s.score += 10;
              setScore(s.score);
              if (s.score > s.best) {
                s.best = s.score;
                setBest(s.score);
                saveBest(s.score);
              }
              s.food = randomFood(s.snake);
            } else {
              s.snake.pop();
            }
          }
        }
      }

      draw(now);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const dpadBtn =
    'flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-gradient-to-b from-[#1A1F2E] to-[#10131C] text-[#E8ECF2] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_4px_10px_-4px_rgba(0,0,0,0.7)] transition-all hover:border-[#E8A33D]/60 hover:text-[#FFE4A3] active:translate-y-0.5 active:scale-95';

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
        <span className="text-[#CBD5E1]">Arrow / WASD or D-pad</span>
      </div>

      <div className="game-stage flex flex-col items-center justify-center gap-4 rounded-xl border border-white/12 p-4 sm:flex-row sm:gap-7">
        <div className="relative h-[224px] w-[224px] overflow-hidden rounded-xl border border-[#FF3B5C]/30 bg-[#080A10] shadow-[0_14px_34px_-14px_rgba(0,0,0,0.9),0_0_24px_-12px_rgba(255,45,85,0.4)] sm:h-[244px] sm:w-[244px]">
          <canvas ref={canvasRef} className="h-full w-full" />
          {phase !== 'playing' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[#090A0F]/76 backdrop-blur-[3px]">
              <p className="silk-text-glow font-display text-lg font-bold">
                {phase === 'over' ? `Game Over · ${score}` : 'Silk Snake'}
              </p>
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
                  <span>Start snake</span>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Touch/click tactile D-pad */}
        <div className="grid grid-cols-3 gap-1.5">
          <div />
          <button
            type="button"
            aria-label="Move up"
            onClick={() => setDirection(0, -1)}
            className={dpadBtn}
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <div />
          <button
            type="button"
            aria-label="Move left"
            onClick={() => setDirection(-1, 0)}
            className={dpadBtn}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Move down"
            onClick={() => setDirection(0, 1)}
            className={dpadBtn}
          >
            <ArrowDown className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Move right"
            onClick={() => setDirection(1, 0)}
            className={dpadBtn}
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
