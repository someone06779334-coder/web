import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { Bot, Users, RotateCcw, Trophy } from 'lucide-react';

type Mode = 'bot' | 'friend';
type Player = 0 | 1; // 0 = P1 (White, bottom baseline), 1 = P2 / Bot (Black, top baseline)

interface Piece {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  kind: 'striker' | 'white' | 'black' | 'queen';
  pocketed: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

const BOARD = 390;
const WALL = 22;
const POCKET_R = 20;
const STRIKER_R = 13.5;
const COIN_R = 9.2;
const BOTTOM_Y = BOARD - WALL - 50;
const TOP_Y = WALL + 50;
const BASE_MIN_X = WALL + 52;
const BASE_MAX_X = BOARD - WALL - 52;
const MAX_PULL = 96;
const MAX_SPEED = 780;
const FRICTION = 0.986;

const POCKETS = [
  { x: WALL + 10, y: WALL + 10 },
  { x: BOARD - WALL - 10, y: WALL + 10 },
  { x: WALL + 10, y: BOARD - WALL - 10 },
  { x: BOARD - WALL - 10, y: BOARD - WALL - 10 },
];

function buildInitialBreak(): Piece[] {
  const cx = BOARD / 2;
  const cy = BOARD / 2;
  const pieces: Piece[] = [
    {
      id: 'striker',
      x: cx,
      y: BOTTOM_Y,
      vx: 0,
      vy: 0,
      r: STRIKER_R,
      kind: 'striker',
      pocketed: false,
    },
    // Red Queen at exact center
    {
      id: 'queen',
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      r: COIN_R,
      kind: 'queen',
      pocketed: false,
    },
  ];

  // Inner ring of 6 coins (alternating white/black)
  const r1 = COIN_R * 2.15;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    pieces.push({
      id: `inner-${i}`,
      x: cx + Math.cos(a) * r1,
      y: cy + Math.sin(a) * r1,
      vx: 0,
      vy: 0,
      r: COIN_R,
      kind: i % 2 === 0 ? 'white' : 'black',
      pocketed: false,
    });
  }

  // Outer ring of 12 coins (alternating pairs for classic Carrom rosette)
  const r2 = COIN_R * 4.15;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const isWhite = i % 2 === 0;
    pieces.push({
      id: `outer-${i}`,
      x: cx + Math.cos(a) * r2,
      y: cy + Math.sin(a) * r2,
      vx: 0,
      vy: 0,
      r: COIN_R,
      kind: isWhite ? 'white' : 'black',
      pocketed: false,
    });
  }

  return pieces;
}

export function CarromBoardGame() {
  const [mode, setMode] = useState<Mode>('bot');
  const [turn, setTurn] = useState<Player>(0);
  const [strikerX, setStrikerX] = useState(BOARD / 2);
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [counts, setCounts] = useState<{ white: number; black: number; queen: boolean }>({
    white: 9,
    black: 9,
    queen: true,
  });
  const [isMoving, setIsMoving] = useState(false);
  const [winner, setWinner] = useState<Player | null>(null);
  const [notice, setNotice] = useState('Slide striker, then drag back to break!');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const piecesRef = useRef<Piece[]>(buildInitialBreak());
  const sparksRef = useRef<Spark[]>([]);
  const draggingRef = useRef(false);
  const pullRef = useRef<{ dx: number; dy: number } | null>(null);
  const movingRef = useRef(false);
  const turnRef = useRef<Player>(0);
  const winnerRef = useRef<Player | null>(null);
  const modeRef = useRef<Mode>('bot');
  const scoresRef = useRef<[number, number]>([0, 0]);
  const turnPocketedOwnRef = useRef(false);
  const turnFouledRef = useRef(false);
  const botTimerRef = useRef<number | null>(null);

  modeRef.current = mode;

  const playerLabel = (p: Player) =>
    p === 0 ? 'Player 1 (White)' : mode === 'bot' ? 'Web Bot (Black)' : 'Player 2 (Black)';

  const resetStrikerForTurn = useCallback((p: Player) => {
    const striker = piecesRef.current.find((pc) => pc.kind === 'striker');
    if (striker) {
      striker.pocketed = false;
      striker.x = BOARD / 2;
      striker.y = p === 0 ? BOTTOM_Y : TOP_Y;
      striker.vx = 0;
      striker.vy = 0;
    }
    setStrikerX(BOARD / 2);
  }, []);

  const resetGame = useCallback(
    (nextMode?: Mode) => {
      if (botTimerRef.current !== null) {
        window.clearTimeout(botTimerRef.current);
        botTimerRef.current = null;
      }
      if (nextMode) {
        setMode(nextMode);
        modeRef.current = nextMode;
      }
      piecesRef.current = buildInitialBreak();
      sparksRef.current = [];
      movingRef.current = false;
      draggingRef.current = false;
      pullRef.current = null;
      setIsMoving(false);
      turnRef.current = 0;
      setTurn(0);
      winnerRef.current = null;
      setWinner(null);
      scoresRef.current = [0, 0];
      setScores([0, 0]);
      setCounts({ white: 9, black: 9, queen: true });
      setStrikerX(BOARD / 2);
      setNotice('Slide striker, then drag back to break!');
    },
    []
  );

  const handleSliderChange = (nextX: number) => {
    if (movingRef.current || winnerRef.current !== null) return;
    if (modeRef.current === 'bot' && turnRef.current === 1) return;
    const clamped = Math.max(BASE_MIN_X, Math.min(BASE_MAX_X, nextX));
    setStrikerX(clamped);
    const striker = piecesRef.current.find((p) => p.kind === 'striker');
    if (striker) {
      striker.x = clamped;
      striker.y = turnRef.current === 0 ? BOTTOM_Y : TOP_Y;
    }
  };

  // Trigger a shot from the Bot when it's Bot's turn
  const fireBotShot = useCallback(() => {
    if (movingRef.current || winnerRef.current !== null || turnRef.current !== 1) return;
    const striker = piecesRef.current.find((p) => p.kind === 'striker');
    if (!striker) return;

    const targets = piecesRef.current.filter(
      (p) => !p.pocketed && (p.kind === 'black' || p.kind === 'queen')
    );
    const fallback = piecesRef.current.filter((p) => !p.pocketed && p.kind !== 'striker');
    const pool = targets.length > 0 ? targets : fallback;
    if (pool.length === 0) return;

    // Pick a target coin closest to a pocket, favoring the Queen
    let chosen = pool[0];
    let bestScore = Infinity;
    for (const c of pool) {
      let minPocket = Infinity;
      for (const pk of POCKETS) {
        const d = Math.hypot(pk.x - c.x, pk.y - c.y);
        if (d < minPocket) minPocket = d;
      }
      const weight = c.kind === 'queen' ? 0.72 : 1;
      if (minPocket * weight < bestScore) {
        bestScore = minPocket * weight;
        chosen = c;
      }
    }

    // Position striker on top baseline nicely aligned with the target
    const sx = Math.max(
      BASE_MIN_X,
      Math.min(BASE_MAX_X, chosen.x + (Math.random() - 0.5) * 44)
    );
    striker.pocketed = false;
    striker.x = sx;
    striker.y = TOP_Y;
    setStrikerX(sx);

    const dx = chosen.x - sx + (Math.random() - 0.5) * 14;
    const dy = chosen.y - TOP_Y + (Math.random() - 0.5) * 14;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = 470 + Math.random() * 240;

    striker.vx = (dx / dist) * speed;
    striker.vy = (dy / dist) * speed;
    turnPocketedOwnRef.current = false;
    turnFouledRef.current = false;
    movingRef.current = true;
    setIsMoving(true);
    setNotice('Web Bot takes its shot…');
  }, []);

  // Schedule Bot shot cleanly whenever it becomes Bot's turn
  useEffect(() => {
    if (mode !== 'bot' || turn !== 1 || isMoving || winner !== null) return;
    botTimerRef.current = window.setTimeout(() => {
      fireBotShot();
    }, 750);
    return () => {
      if (botTimerRef.current !== null) {
        window.clearTimeout(botTimerRef.current);
        botTimerRef.current = null;
      }
    };
  }, [mode, turn, isMoving, winner, fireBotShot]);

  // Physics + Board render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    function spawnSparks(x: number, y: number, color: string, count = 10) {
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const sp = 36 + Math.random() * 105;
        sparksRef.current.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0,
          maxLife: 0.34 + Math.random() * 0.24,
          color,
        });
      }
    }

    function stepPhysics(dt: number) {
      const pieces = piecesRef.current;
      const subSteps = 4;
      const sdt = dt / subSteps;

      for (let s = 0; s < subSteps; s++) {
        for (const p of pieces) {
          if (p.pocketed) continue;
          p.x += p.vx * sdt;
          p.y += p.vy * sdt;

          if (p.x - p.r < WALL) {
            p.x = WALL + p.r;
            p.vx = Math.abs(p.vx) * 0.84;
          } else if (p.x + p.r > BOARD - WALL) {
            p.x = BOARD - WALL - p.r;
            p.vx = -Math.abs(p.vx) * 0.84;
          }
          if (p.y - p.r < WALL) {
            p.y = WALL + p.r;
            p.vy = Math.abs(p.vy) * 0.84;
          } else if (p.y + p.r > BOARD - WALL) {
            p.y = BOARD - WALL - p.r;
            p.vy = -Math.abs(p.vy) * 0.84;
          }

          for (const pk of POCKETS) {
            const dx = pk.x - p.x;
            const dy = pk.y - p.y;
            const dist = Math.hypot(dx, dy);
            if (dist < POCKET_R + 6) {
              if (dist < POCKET_R - 1.5) {
                p.pocketed = true;
                p.vx = 0;
                p.vy = 0;
                spawnSparks(
                  pk.x,
                  pk.y,
                  p.kind === 'queen' ? '#FF2D55' : p.kind === 'striker' ? '#38BDF8' : '#FACC15',
                  14
                );
                const active = turnRef.current;
                if (p.kind === 'striker') {
                  turnFouledRef.current = true;
                } else if (p.kind === 'queen') {
                  scoresRef.current[active] += 3;
                  turnPocketedOwnRef.current = true;
                  setScores([scoresRef.current[0], scoresRef.current[1]]);
                } else if (p.kind === 'white') {
                  scoresRef.current[0] += 1;
                  if (active === 0) turnPocketedOwnRef.current = true;
                  setScores([scoresRef.current[0], scoresRef.current[1]]);
                } else if (p.kind === 'black') {
                  scoresRef.current[1] += 1;
                  if (active === 1) turnPocketedOwnRef.current = true;
                  setScores([scoresRef.current[0], scoresRef.current[1]]);
                }
                break;
              } else {
                p.vx += (dx / dist) * 260 * sdt;
                p.vy += (dy / dist) * 260 * sdt;
              }
            }
          }
        }

        // Elastic coin-coin collisions
        for (let i = 0; i < pieces.length; i++) {
          const a = pieces[i];
          if (a.pocketed) continue;
          for (let j = i + 1; j < pieces.length; j++) {
            const b = pieces[j];
            if (b.pocketed) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            const minDist = a.r + b.r;
            if (dist > 0 && dist < minDist) {
              const nx = dx / dist;
              const ny = dy / dist;
              const mA = a.kind === 'striker' ? 1.85 : 1;
              const mB = b.kind === 'striker' ? 1.85 : 1;
              const inv = 1 / (mA + mB);
              const overlap = minDist - dist;
              a.x -= nx * overlap * (mB * inv);
              a.y -= ny * overlap * (mB * inv);
              b.x += nx * overlap * (mA * inv);
              b.y += ny * overlap * (mA * inv);

              const rvx = b.vx - a.vx;
              const rvy = b.vy - a.vy;
              const vel = rvx * nx + rvy * ny;
              if (vel < 0) {
                const jImp = (-(1 + 0.88) * vel) / (1 / mA + 1 / mB);
                a.vx -= (jImp / mA) * nx;
                a.vy -= (jImp / mA) * ny;
                b.vx += (jImp / mB) * nx;
                b.vy += (jImp / mB) * ny;
                if (Math.abs(vel) > 90) {
                  spawnSparks((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, '#FEF08A', 4);
                }
              }
            }
          }
        }
      }

      let anyMoving = false;
      const f = Math.pow(FRICTION, dt * 60);
      for (const p of pieces) {
        if (p.pocketed) continue;
        p.vx *= f;
        p.vy *= f;
        if (Math.hypot(p.vx, p.vy) < 8) {
          p.vx = 0;
          p.vy = 0;
        } else {
          anyMoving = true;
        }
      }

      if (movingRef.current && !anyMoving) {
        movingRef.current = false;
        setIsMoving(false);

        const whiteLeft = pieces.filter((p) => p.kind === 'white' && !p.pocketed).length;
        const blackLeft = pieces.filter((p) => p.kind === 'black' && !p.pocketed).length;
        const queenLeft = pieces.some((p) => p.kind === 'queen' && !p.pocketed);
        setCounts({ white: whiteLeft, black: blackLeft, queen: queenLeft });

        if (whiteLeft === 0 || blackLeft === 0) {
          const w: Player = whiteLeft === 0 ? 0 : 1;
          winnerRef.current = w;
          setWinner(w);
          setNotice(`${w === 0 ? 'Player 1' : modeRef.current === 'bot' ? 'Web Bot' : 'Player 2'} wins the board!`);
          return;
        }

        const fouled = turnFouledRef.current;
        const keepTurn = turnPocketedOwnRef.current && !fouled;
        const nextTurn: Player = keepTurn ? turnRef.current : turnRef.current === 0 ? 1 : 0;
        turnRef.current = nextTurn;
        setTurn(nextTurn);
        resetStrikerForTurn(nextTurn);

        if (fouled) {
          setNotice('Foul! Striker pocketed — turn switches.');
        } else if (keepTurn) {
          setNotice('Nice shot! Go again.');
        } else {
          setNotice(
            nextTurn === 0
              ? 'Player 1 (White) — your turn!'
              : modeRef.current === 'bot'
                ? 'Web Bot (Black) is lining up…'
                : 'Player 2 (Black) — your turn!'
          );
        }
      }
    }

    function drawBoard() {
      if (!ctx) return;

      // Carved rosewood outer frame with subtle bevel gradient
      const frameGrad = ctx.createLinearGradient(0, 0, BOARD, BOARD);
      frameGrad.addColorStop(0, '#5A2A14');
      frameGrad.addColorStop(0.5, '#3A1B0C');
      frameGrad.addColorStop(1, '#261006');
      ctx.fillStyle = frameGrad;
      ctx.fillRect(0, 0, BOARD, BOARD);

      // Subtle outer brass hairline
      ctx.strokeStyle = 'rgba(245, 190, 107, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(4, 4, BOARD - 8, BOARD - 8);

      // Inner brass inlay around playing surface
      ctx.strokeStyle = 'rgba(245, 190, 107, 0.45)';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(WALL - 1.5, WALL - 1.5, BOARD - WALL * 2 + 3, BOARD - WALL * 2 + 3);

      // Polished warm maple playing surface
      const grad = ctx.createRadialGradient(BOARD / 2, BOARD / 2, 18, BOARD / 2, BOARD / 2, 240);
      grad.addColorStop(0, '#F7E3B8');
      grad.addColorStop(0.65, '#E9CD92');
      grad.addColorStop(1, '#CFA968');
      ctx.fillStyle = grad;
      ctx.fillRect(WALL, WALL, BOARD - WALL * 2, BOARD - WALL * 2);

      // Delicate wood-grain texture streaks
      ctx.save();
      ctx.strokeStyle = 'rgba(120, 74, 24, 0.055)';
      ctx.lineWidth = 1;
      for (let y = WALL + 6; y < BOARD - WALL; y += 9) {
        ctx.beginPath();
        ctx.moveTo(WALL, y);
        ctx.bezierCurveTo(BOARD * 0.33, y + ((y % 18) - 9) * 0.28, BOARD * 0.66, y - ((y % 18) - 9) * 0.28, BOARD - WALL, y);
        ctx.stroke();
      }
      ctx.restore();

      const cx = BOARD / 2;
      const cy = BOARD / 2;

      // Center circle & ornate rosette star
      ctx.strokeStyle = 'rgba(120, 32, 24, 0.48)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 48, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(120, 32, 24, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, 43, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(180, 30, 50, 0.14)';
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(180, 30, 50, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const innerR = i % 2 === 0 ? 14 : 20;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
        ctx.lineTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44);
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(180, 30, 50, 0.48)' : 'rgba(60, 30, 14, 0.28)';
        ctx.lineWidth = i % 2 === 0 ? 1.4 : 0.9;
        ctx.stroke();
      }

      // Diagonal corner guides with subtle arrowheads
      ctx.strokeStyle = 'rgba(60, 30, 14, 0.28)';
      ctx.lineWidth = 1.25;
      const diag = [
        [60, 60, 134, 134],
        [BOARD - 60, 60, BOARD - 134, 134],
        [60, BOARD - 60, 134, BOARD - 134],
        [BOARD - 60, BOARD - 60, BOARD - 134, BOARD - 134],
      ];
      for (const [x1, y1, x2, y2] of diag) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x2, y2, 3.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Top & bottom striker baselines
      for (const [idx, by] of [
        [0, BOTTOM_Y],
        [1, TOP_Y],
      ] as Array<[Player, number]>) {
        const isCurrent = turnRef.current === idx && winnerRef.current === null;
        if (isCurrent) {
          ctx.fillStyle = 'rgba(225, 29, 72, 0.08)';
          ctx.fillRect(BASE_MIN_X, by - 11, BASE_MAX_X - BASE_MIN_X, 22);
        }
        ctx.strokeStyle = isCurrent ? 'rgba(200, 30, 60, 0.85)' : 'rgba(56, 28, 12, 0.42)';
        ctx.lineWidth = isCurrent ? 2 : 1.25;
        ctx.beginPath();
        ctx.moveTo(BASE_MIN_X, by - 11);
        ctx.lineTo(BASE_MAX_X, by - 11);
        ctx.moveTo(BASE_MIN_X, by + 11);
        ctx.lineTo(BASE_MAX_X, by + 11);
        ctx.stroke();

        for (const endX of [BASE_MIN_X, BASE_MAX_X]) {
          ctx.beginPath();
          ctx.arc(endX, by, 11, 0, Math.PI * 2);
          ctx.fillStyle = isCurrent ? '#E11D48' : '#8E2235';
          ctx.fill();
          ctx.strokeStyle = '#3B1D0E';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(endX, by, 5, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255, 224, 153, 0.45)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // 4 beveled corner pockets with deep shadow
      for (const pk of POCKETS) {
        ctx.beginPath();
        ctx.arc(pk.x, pk.y, POCKET_R + 3, 0, Math.PI * 2);
        ctx.fillStyle = '#5C2C12';
        ctx.fill();
        ctx.strokeStyle = 'rgba(245, 190, 107, 0.35)';
        ctx.lineWidth = 1;
        ctx.stroke();

        const pGrad = ctx.createRadialGradient(pk.x, pk.y, 3, pk.x, pk.y, POCKET_R);
        pGrad.addColorStop(0, '#040306');
        pGrad.addColorStop(0.75, '#0F0B10');
        pGrad.addColorStop(1, '#26181A');
        ctx.beginPath();
        ctx.arc(pk.x, pk.y, POCKET_R, 0, Math.PI * 2);
        ctx.fillStyle = pGrad;
        ctx.fill();
      }

      // Glowing aiming preview line & power ring
      const striker = piecesRef.current.find((p) => p.kind === 'striker');
      if (striker && !striker.pocketed && draggingRef.current && pullRef.current) {
        const { dx, dy } = pullRef.current;
        const dist = Math.hypot(dx, dy);
        if (dist > 6) {
          const ax = -dx / dist;
          const ay = -dy / dist;
          const power = Math.min(1, dist / MAX_PULL);

          ctx.save();
          ctx.strokeStyle = `rgba(225, 29, 72, ${0.3 + power * 0.55})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(striker.x, striker.y, striker.r + 5 + power * 8, 0, Math.PI * 2);
          ctx.stroke();

          ctx.setLineDash([6, 6]);
          ctx.strokeStyle = `rgba(225, 29, 72, ${0.52 + power * 0.45})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(striker.x, striker.y);
          ctx.lineTo(striker.x + ax * (65 + power * 185), striker.y + ay * (65 + power * 185));
          ctx.stroke();
          ctx.restore();

          ctx.beginPath();
          ctx.arc(striker.x + dx, striker.y + dy, 6.5, 0, Math.PI * 2);
          ctx.fillStyle = '#E11D48';
          ctx.fill();
          ctx.strokeStyle = '#FFF1F2';
          ctx.lineWidth = 1.3;
          ctx.stroke();
        }
      }

      // 3D-shaded coins & striker with specular crescents
      for (const p of piecesRef.current) {
        if (p.pocketed) continue;
        ctx.beginPath();
        ctx.arc(p.x + 1.8, p.y + 2.8, p.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(28, 12, 2, 0.38)';
        ctx.fill();

        const cg = ctx.createRadialGradient(p.x - p.r * 0.32, p.y - p.r * 0.34, 1, p.x, p.y, p.r);
        if (p.kind === 'white') {
          cg.addColorStop(0, '#FFFDF5');
          cg.addColorStop(0.7, '#F2E5C6');
          cg.addColorStop(1, '#CEB584');
          ctx.strokeStyle = '#6E512A';
        } else if (p.kind === 'black') {
          cg.addColorStop(0, '#4B5563');
          cg.addColorStop(0.55, '#1F1B26');
          cg.addColorStop(1, '#0C0A10');
          ctx.strokeStyle = '#9CA3AF';
        } else if (p.kind === 'queen') {
          cg.addColorStop(0, '#FF758F');
          cg.addColorStop(0.55, '#E11D48');
          cg.addColorStop(1, '#880E2D');
          ctx.strokeStyle = '#FFE4E8';
        } else {
          cg.addColorStop(0, '#38BDF8');
          cg.addColorStop(0.45, '#0F172A');
          cg.addColorStop(1, '#020617');
          ctx.strokeStyle = '#7DD3FC';
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = cg;
        ctx.lineWidth = p.kind === 'striker' ? 2.4 : 1.5;
        ctx.fill();
        ctx.stroke();

        // Turned inner ring
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 0.58, 0, Math.PI * 2);
        ctx.strokeStyle =
          p.kind === 'striker'
            ? '#FACC15'
            : p.kind === 'queen'
              ? 'rgba(255,255,255,0.72)'
              : p.kind === 'black'
                ? 'rgba(255,255,255,0.34)'
                : 'rgba(110,81,42,0.5)';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Specular glint
        ctx.fillStyle = 'rgba(255,255,255,0.32)';
        ctx.beginPath();
        ctx.arc(p.x - p.r * 0.28, p.y - p.r * 0.28, p.r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sparks
      for (const sp of sparksRef.current) {
        const a = Math.max(0, 1 - sp.life / sp.maxLife);
        ctx.globalAlpha = a;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 2.4 * a + 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function loop(now: number) {
      const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (movingRef.current) stepPhysics(dt);
      for (let i = sparksRef.current.length - 1; i >= 0; i--) {
        const sp = sparksRef.current[i];
        sp.life += dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        if (sp.life >= sp.maxLife) sparksRef.current.splice(i, 1);
      }
      drawBoard();
      rafId = requestAnimationFrame(loop);
    }

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetStrikerForTurn]);

  const getBoardPoint = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * BOARD,
      y: ((e.clientY - rect.top) / rect.height) * BOARD,
    };
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (movingRef.current || winnerRef.current !== null) return;
    if (modeRef.current === 'bot' && turnRef.current === 1) return;
    const striker = piecesRef.current.find((p) => p.kind === 'striker');
    if (!striker) return;
    const pt = getBoardPoint(e);
    if (Math.hypot(pt.x - striker.x, pt.y - striker.y) <= striker.r + 36) {
      e.currentTarget.setPointerCapture(e.pointerId);
      draggingRef.current = true;
      pullRef.current = { dx: 0, dy: 0 };
    }
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    const striker = piecesRef.current.find((p) => p.kind === 'striker');
    if (!striker) return;
    const pt = getBoardPoint(e);
    let dx = pt.x - striker.x;
    let dy = pt.y - striker.y;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_PULL) {
      dx = (dx / dist) * MAX_PULL;
      dy = (dy / dist) * MAX_PULL;
    }
    pullRef.current = { dx, dy };
  };

  const handlePointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    const pull = pullRef.current;
    pullRef.current = null;
    if (!pull) return;
    const dist = Math.hypot(pull.dx, pull.dy);
    if (dist < 10) return;

    const striker = piecesRef.current.find((p) => p.kind === 'striker');
    if (!striker) return;
    const power = Math.min(1, dist / MAX_PULL);
    const speed = 180 + power * (MAX_SPEED - 180);
    striker.vx = (-pull.dx / dist) * speed;
    striker.vy = (-pull.dy / dist) * speed;
    turnPocketedOwnRef.current = false;
    turnFouledRef.current = false;
    movingRef.current = true;
    setIsMoving(true);
  };

  return (
    <div className="p-4">
      {/* Mode selector & live scoreboard */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#12151F] p-1">
          <button
            type="button"
            onClick={() => resetGame('bot')}
            className={`inline-flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors ${
              mode === 'bot' ? 'bg-[#1F2433] text-[#F5BE6B]' : 'text-[#8D97A8] hover:text-white'
            }`}
          >
            <Bot className="h-3.5 w-3.5" />
            <span>vs Bot</span>
          </button>
          <button
            type="button"
            onClick={() => resetGame('friend')}
            className={`inline-flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors ${
              mode === 'friend' ? 'bg-[#1F2433] text-[#F5BE6B]' : 'text-[#8D97A8] hover:text-white'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>vs Friend</span>
          </button>
        </div>

        <div className="flex items-center gap-2 font-mono tabular-nums">
          <span
            className={`rounded-lg border px-2 py-0.5 ${
              turn === 0
                ? 'border-[#F5BE6B]/55 bg-[#1D180E] font-bold text-[#FEF08A]'
                : 'border-white/10 bg-[#12151F] text-[#CBD5E1]'
            }`}
          >
            W: {scores[0]} <span className="text-[10px] text-[#7E8799]">({counts.white})</span>
          </span>
          <span
            className={`rounded-lg border px-2 py-0.5 ${
              turn === 1
                ? 'border-[#FF3B5C]/55 bg-[#1F0F15] font-bold text-[#FF99AD]'
                : 'border-white/10 bg-[#12151F] text-[#CBD5E1]'
            }`}
          >
            B: {scores[1]} <span className="text-[10px] text-[#7E8799]">({counts.black})</span>
          </span>
          {counts.queen && (
            <span
              className="rounded-lg border border-[#FF3B5C]/40 bg-[#FF2D55]/15 px-1.5 py-0.5 font-semibold text-[#FF7A93]"
              title="Red Queen still on board (+3 pts)"
            >
              ●Q
            </span>
          )}
        </div>
      </div>

      <div className="game-stage flex flex-col items-center rounded-xl border border-white/12 p-3.5">
        <p className="mb-2.5 text-xs text-[#CBD5E1]">
          <strong className="text-[#FEF08A]">{playerLabel(turn)}</strong>
          {notice ? ` · ${notice}` : ''}
        </p>

        <div className="relative overflow-hidden rounded-2xl border-2 border-[#8E4B22] shadow-[0_22px_48px_-14px_rgba(0,0,0,0.92),0_0_24px_-12px_rgba(232,163,61,0.3)]">
          <canvas
            ref={canvasRef}
            width={BOARD}
            height={BOARD}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="block h-[330px] w-[330px] cursor-grab touch-none active:cursor-grabbing sm:h-[360px] sm:w-[360px]"
          />

          {winner !== null && (
            <div className="game-pop-in absolute inset-0 flex flex-col items-center justify-center bg-[#090A0F]/84 px-4 text-center backdrop-blur-[3px]">
              <Trophy className="mb-1 h-9 w-9 text-[#FACC15] drop-shadow-[0_0_14px_rgba(250,204,21,0.6)]" />
              <h3 className="font-display text-2xl font-bold text-[#FEF08A]">
                {winner === 0 ? 'Player 1' : mode === 'bot' ? 'Web Bot' : 'Player 2'} Wins!
              </h3>
              <p className="mt-1 font-mono text-xs text-[#CBD5E1]">
                Score — White {scores[0]} : Black {scores[1]}
              </p>
              <button
                type="button"
                onClick={() => resetGame()}
                className="arcade-btn-gold mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Play again</span>
              </button>
            </div>
          )}
        </div>

        <div className="mt-3 flex w-full max-w-[360px] items-center gap-3">
          <span className="shrink-0 font-mono text-[11px] text-[#98A2B3]">Striker</span>
          <input
            type="range"
            min={BASE_MIN_X}
            max={BASE_MAX_X}
            value={strikerX}
            disabled={isMoving || winner !== null || (mode === 'bot' && turn === 1)}
            onChange={(e) => handleSliderChange(Number(e.target.value))}
            aria-label="Position striker along baseline"
            className="h-1.5 flex-1 cursor-pointer accent-[#F5BE6B] disabled:opacity-45"
          />
          <button
            type="button"
            onClick={() => resetGame()}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-white/14 bg-white/[0.06] px-2.5 py-1 text-[11px] text-[#CBD5E1] transition-colors hover:border-[#E8A33D]/55 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </div>
  );
}
