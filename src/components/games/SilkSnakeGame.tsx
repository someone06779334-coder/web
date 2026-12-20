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

    const draw = () => {
      const size = 240;
      const cell = size / GRID;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(size * dpr) || canvas.height !== Math.round(size * dpr)) {
        canvas.width = Math.round(size * dpr);
        canvas.height = Math.round(size * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Background grid
      ctx.fillStyle = '#0A0C12';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = 'rgba(214, 222, 234, 0.05)';
      ctx.lineWidth = 1;
      for (let i = 1; i < GRID; i++) {
        ctx.beginPath();
        ctx.moveTo(i * cell, 0);
        ctx.lineTo(i * cell, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * cell);
        ctx.lineTo(size, i * cell);
        ctx.stroke();
      }

      const s = stateRef.current;

      // Food dewdrop
      const fx = (s.food.x + 0.5) * cell;
      const fy = (s.food.y + 0.5) * cell;
      const glow = ctx.createRadialGradient(fx, fy, 1, fx, fy, cell * 0.85);
      glow.addColorStop(0, 'rgba(255, 224, 153, 0.95)');
      glow.addColorStop(0.5, 'rgba(232, 163, 61, 0.45)');
      glow.addColorStop(1, 'rgba(232, 163, 61, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(fx, fy, cell * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFE4A3';
      ctx.beginPath();
      ctx.arc(fx, fy, cell * 0.34, 0, Math.PI * 2);
      ctx.fill();

      // Snake segments
      s.snake.forEach((seg, idx) => {
        const px = seg.x * cell + 1.5;
        const py = seg.y * cell + 1.5;
        const side = cell - 3;
        if (idx === 0) {
          ctx.fillStyle = '#FF2D55';
          ctx.shadowColor = 'rgba(255, 45, 85, 0.85)';
          ctx.shadowBlur = 10;
        } else {
          const fade = Math.max(0.35, 1 - idx / (s.snake.length + 4));
          ctx.fillStyle = `rgba(255, 59, 92, ${fade})`;
          ctx.shadowBlur = 0;
        }
        ctx.beginPath();
        ctx.roundRect(px, py, side, side, 4);
        ctx.fill();
        ctx.shadowBlur = 0;
      });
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

      draw();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="flex flex-col gap-2.5 p-3.5">
      <div className="flex items-center justify-between gap-2 text-xs text-[#98A2B3]">
        <div className="flex items-center gap-3 font-mono tabular-nums">
          <span className="silk-text-glow font-semibold">Score {score}</span>
          <span className="text-[#F5BE6B]">Best {best}</span>
        </div>
        <span>Arrow / WASD or D-pad</span>
      </div>

      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-white/12 bg-[#0A0C12] p-3.5 sm:flex-row sm:gap-6">
        <div className="relative h-[220px] w-[220px] overflow-hidden rounded-lg border border-white/12 sm:h-[240px] sm:w-[240px]">
          <canvas ref={canvasRef} className="h-full w-full" />
          {phase !== 'playing' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#090A0F]/72 backdrop-blur-[2px]">
              <p className="silk-text-glow font-display text-base font-semibold">
                {phase === 'over' ? `Game Over · ${score}` : 'Silk Snake'}
              </p>
              <button
                type="button"
                onClick={startGame}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#E8A33D] px-3.5 py-1.5 text-xs font-semibold text-[#090A0F] transition-colors hover:bg-[#F5BE6B]"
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

        {/* Touch/click D-pad */}
        <div className="grid grid-cols-3 gap-1.5">
          <div />
          <button
            type="button"
            aria-label="Move up"
            onClick={() => setDirection(0, -1)}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-white/14 bg-[#141722] text-[#E8ECF2] hover:border-[#E8A33D]/55 hover:text-[#F5BE6B]"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <div />
          <button
            type="button"
            aria-label="Move left"
            onClick={() => setDirection(-1, 0)}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-white/14 bg-[#141722] text-[#E8ECF2] hover:border-[#E8A33D]/55 hover:text-[#F5BE6B]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Move down"
            onClick={() => setDirection(0, 1)}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-white/14 bg-[#141722] text-[#E8ECF2] hover:border-[#E8A33D]/55 hover:text-[#F5BE6B]"
          >
            <ArrowDown className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Move right"
            onClick={() => setDirection(1, 0)}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-white/14 bg-[#141722] text-[#E8ECF2] hover:border-[#E8A33D]/55 hover:text-[#F5BE6B]"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
