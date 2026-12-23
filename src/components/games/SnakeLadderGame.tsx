import { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, Users, RotateCcw, Dices, Trophy } from 'lucide-react';

type Mode = 'bot' | 'friend';
type Player = 0 | 1; // 0 = P1 (Red), 1 = P2 / Bot (Gold)

const BOARD_PX = 400;
const CELL = BOARD_PX / 10;

// 7 classic ladders (bottom -> top)
const LADDERS: Record<number, number> = {
  4: 14,
  9: 31,
  21: 42,
  28: 84,
  51: 67,
  71: 91,
  80: 99,
};

// 7 lively snakes (head -> tail)
const SNAKES: Record<number, number> = {
  17: 7,
  54: 34,
  62: 19,
  64: 60,
  87: 24,
  93: 73,
  98: 78,
};

function squareCenter(num: number): { x: number; y: number } {
  const zero = num - 1;
  const rowFromBottom = Math.floor(zero / 10);
  const colRaw = zero % 10;
  const col = rowFromBottom % 2 === 0 ? colRaw : 9 - colRaw;
  const rowFromTop = 9 - rowFromBottom;
  return {
    x: col * CELL + CELL / 2,
    y: rowFromTop * CELL + CELL / 2,
  };
}

function buildDicePips(value: number): Array<[number, number]> {
  const c = 50;
  const lo = 26;
  const hi = 74;
  switch (value) {
    case 1:
      return [[c, c]];
    case 2:
      return [
        [lo, lo],
        [hi, hi],
      ];
    case 3:
      return [
        [lo, lo],
        [c, c],
        [hi, hi],
      ];
    case 4:
      return [
        [lo, lo],
        [hi, lo],
        [lo, hi],
        [hi, hi],
      ];
    case 5:
      return [
        [lo, lo],
        [hi, lo],
        [c, c],
        [lo, hi],
        [hi, hi],
      ];
    default:
      return [
        [lo, lo],
        [hi, lo],
        [lo, c],
        [hi, c],
        [lo, hi],
        [hi, hi],
      ];
  }
}

function DiceFace({ value, rolling }: { value: number; rolling: boolean }) {
  const pips = buildDicePips(value);
  return (
    <svg
      viewBox="0 0 100 100"
      className={`h-13 w-13 shrink-0 rounded-2xl border-2 border-[#FACC15]/85 shadow-[0_8px_22px_-6px_rgba(250,204,21,0.55),inset_0_2px_0_rgba(255,255,255,0.22)] transition-transform ${
        rolling ? 'animate-spin' : ''
      }`}
      aria-label={`Dice showing ${value}`}
    >
      <defs>
        <linearGradient id="slDiceBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#262B40" />
          <stop offset="100%" stopColor="#121420" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="100" height="100" rx="18" fill="url(#slDiceBg)" />
      <rect x="4" y="4" width="92" height="92" rx="14" fill="none" stroke="rgba(255,244,200,0.16)" strokeWidth="2" />
      {pips.map(([cx, cy], idx) => (
        <g key={idx}>
          <circle cx={cx} cy={cy + 2} r="9.5" fill="rgba(0,0,0,0.45)" />
          <circle cx={cx} cy={cy} r="9" fill="#FEF08A" />
          <circle cx={cx - 2.4} cy={cy - 2.4} r="2.6" fill="#FFFFFF" opacity="0.65" />
        </g>
      ))}
    </svg>
  );
}

export function SnakeLadderGame() {
  const [mode, setMode] = useState<Mode>('bot');
  const [positions, setPositions] = useState<[number, number]>([1, 1]);
  const [turn, setTurn] = useState<Player>(0);
  const [diceValue, setDiceValue] = useState(6);
  const [rolling, setRolling] = useState(false);
  const [moving, setMoving] = useState(false);
  const [winner, setWinner] = useState<Player | null>(null);
  const [message, setMessage] = useState('Roll the dice to begin!');

  const busyRef = useRef(false);
  const mountedRef = useRef(true);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      for (const id of timersRef.current) window.clearTimeout(id);
    };
  }, []);

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (mountedRef.current) fn();
    }, ms);
    timersRef.current.push(id);
  };

  const resetGame = useCallback((nextMode?: Mode) => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
    if (nextMode) setMode(nextMode);
    setPositions([1, 1]);
    setTurn(0);
    setDiceValue(6);
    setRolling(false);
    setMoving(false);
    setWinner(null);
    busyRef.current = false;
    setMessage('Roll the dice to begin!');
  }, []);

  const playerLabel = (p: Player) =>
    p === 0 ? 'Player 1' : mode === 'bot' ? 'Web Bot' : 'Player 2';

  const executeTurn = useCallback(
    (actingPlayer: Player) => {
      if (busyRef.current || winner !== null) return;
      busyRef.current = true;
      setRolling(true);

      const finalRoll = 1 + Math.floor(Math.random() * 6);
      let ticks = 0;
      const tumble = () => {
        ticks += 1;
        if (ticks < 6) {
          setDiceValue(1 + Math.floor(Math.random() * 6));
          schedule(tumble, 70);
          return;
        }
        setDiceValue(finalRoll);
        setRolling(false);

        setPositions((prev) => {
          const cur = prev[actingPlayer];
          const target = cur + finalRoll;

          if (target > 100) {
            setMessage(`${playerLabel(actingPlayer)} rolled ${finalRoll} — needs exact ${100 - cur} to finish.`);
            schedule(() => {
              busyRef.current = false;
              setTurn(actingPlayer === 0 ? 1 : 0);
            }, 520);
            return prev;
          }

          setMoving(true);
          let stepSquare = cur;

          const hop = () => {
            stepSquare += 1;
            setPositions((pNow) => {
              const next: [number, number] = [pNow[0], pNow[1]];
              next[actingPlayer] = stepSquare;
              return next;
            });

            if (stepSquare < target) {
              schedule(hop, 150);
              return;
            }

            // Landed on target — check win, ladder, or snake
            if (target === 100) {
              setMoving(false);
              busyRef.current = false;
              setWinner(actingPlayer);
              setMessage(`${playerLabel(actingPlayer)} reached 100 and wins!`);
              return;
            }

            const ladderTop = LADDERS[target];
            const snakeTail = SNAKES[target];

            if (ladderTop) {
              setMessage(`${playerLabel(actingPlayer)} climbed ladder ${target} → ${ladderTop}!`);
              schedule(() => {
                setPositions((pNow) => {
                  const next: [number, number] = [pNow[0], pNow[1]];
                  next[actingPlayer] = ladderTop;
                  return next;
                });
                setMoving(false);
                busyRef.current = false;
                if (finalRoll === 6) {
                  setMessage(`${playerLabel(actingPlayer)} rolled 6 & climbed — roll again!`);
                } else {
                  setTurn(actingPlayer === 0 ? 1 : 0);
                }
              }, 340);
              return;
            }

            if (snakeTail) {
              setMessage(`${playerLabel(actingPlayer)} hit a snake ${target} → ${snakeTail}!`);
              schedule(() => {
                setPositions((pNow) => {
                  const next: [number, number] = [pNow[0], pNow[1]];
                  next[actingPlayer] = snakeTail;
                  return next;
                });
                setMoving(false);
                busyRef.current = false;
                if (finalRoll === 6) {
                  setMessage(`${playerLabel(actingPlayer)} rolled 6 — bonus roll!`);
                } else {
                  setTurn(actingPlayer === 0 ? 1 : 0);
                }
              }, 340);
              return;
            }

            setMoving(false);
            busyRef.current = false;
            if (finalRoll === 6) {
              setMessage(`${playerLabel(actingPlayer)} rolled a 6 — roll again!`);
            } else {
              setMessage(`${playerLabel(actingPlayer)} moved to ${target}.`);
              setTurn(actingPlayer === 0 ? 1 : 0);
            }
          };

          schedule(hop, 150);
          return prev;
        });
      };

      schedule(tumble, 70);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, winner]
  );

  // Automatic Web Bot turn
  useEffect(() => {
    if (mode !== 'bot' || turn !== 1 || winner !== null || rolling || moving) return;
    const id = window.setTimeout(() => {
      if (!busyRef.current) executeTurn(1);
    }, 650);
    return () => window.clearTimeout(id);
  }, [mode, turn, winner, rolling, moving, positions, executeTurn]);

  // Precompute board cells from top row (9) to bottom row (0)
  const cells: Array<{ num: number; x: number; y: number; alt: boolean }> = [];
  for (let row = 9; row >= 0; row--) {
    for (let col = 0; col < 10; col++) {
      const num = row % 2 === 0 ? row * 10 + col + 1 : row * 10 + (10 - col);
      const rowFromTop = 9 - row;
      cells.push({
        num,
        x: col * CELL,
        y: rowFromTop * CELL,
        alt: (row + col) % 2 === 0,
      });
    }
  }

  const p1 = squareCenter(positions[0]);
  const p2 = squareCenter(positions[1]);
  const sameSquare = positions[0] === positions[1];

  return (
    <div className="p-4">
      {/* Mode bar & score */}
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
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-[#FF99AD] ${
              turn === 0 ? 'border-[#FF3B5C]/55 bg-[#201017]' : 'border-white/10 bg-[#12151F]'
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-full bg-[#FF2D55] shadow-[0_0_6px_rgba(255,45,85,0.85)]" />
            P1: {positions[0]}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-[#FEF08A] ${
              turn === 1 ? 'border-[#FACC15]/55 bg-[#1D190E]' : 'border-white/10 bg-[#12151F]'
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-full bg-[#FACC15] shadow-[0_0_6px_rgba(250,204,21,0.85)]" />
            {mode === 'bot' ? 'Bot' : 'P2'}: {positions[1]}
          </span>
        </div>
      </div>

      <div className="game-stage flex flex-col items-center gap-3.5 rounded-xl border border-white/12 p-3.5 sm:flex-row sm:items-start sm:justify-center sm:gap-5">
        {/* 10x10 SVG board */}
        <div className="relative overflow-hidden rounded-2xl border-2 border-[#E8A33D]/55 bg-[#0C0E16] shadow-[0_22px_48px_-14px_rgba(0,0,0,0.92),0_0_24px_-12px_rgba(232,163,61,0.35)]">
          <svg
            viewBox={`0 0 ${BOARD_PX} ${BOARD_PX}`}
            className="block h-[310px] w-[310px] sm:h-[360px] sm:w-[360px]"
            aria-label="Snake and Ladder board"
          >
            <defs>
              <linearGradient id="slFinishGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FACC15" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#E8A33D" stopOpacity="0.22" />
              </linearGradient>
              <linearGradient id="slStartGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FF2D55" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#881337" stopOpacity="0.18" />
              </linearGradient>
            </defs>

            {/* Squares */}
            {cells.map((cell) => {
              const isFinish = cell.num === 100;
              const isStart = cell.num === 1;
              return (
                <g key={cell.num}>
                  <rect
                    x={cell.x}
                    y={cell.y}
                    width={CELL}
                    height={CELL}
                    fill={
                      isFinish
                        ? 'url(#slFinishGrad)'
                        : isStart
                          ? 'url(#slStartGrad)'
                          : cell.alt
                            ? '#1E2438'
                            : '#131725'
                    }
                    stroke="rgba(255,255,255,0.065)"
                    strokeWidth="0.7"
                  />
                  <text
                    x={cell.x + 4}
                    y={cell.y + 11.5}
                    fontSize={isFinish ? '9.5' : '8.5'}
                    fontWeight={isFinish || isStart ? '700' : '600'}
                    fill={isFinish ? '#FEF08A' : isStart ? '#FF99AD' : 'rgba(203, 213, 225, 0.62)'}
                  >
                    {cell.num}
                  </text>
                  {isFinish && (
                    <text
                      x={cell.x + CELL / 2}
                      y={cell.y + 28}
                      fontSize="13"
                      textAnchor="middle"
                    >
                      👑
                    </text>
                  )}
                </g>
              );
            })}

            {/* Ladders with drop shadow & glossy amber rails */}
            {Object.entries(LADDERS).map(([fromStr, to]) => {
              const from = Number(fromStr);
              const a = squareCenter(from);
              const b = squareCenter(to);
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const len = Math.hypot(dx, dy);
              const nx = (-dy / len) * 6.8;
              const ny = (dx / len) * 6.8;
              const rungs = Math.max(3, Math.floor(len / 22));
              return (
                <g key={`lad-${from}`} opacity="0.96">
                  {/* Soft under shadow */}
                  <line x1={a.x + nx + 1.5} y1={a.y + ny + 2.5} x2={b.x + nx + 1.5} y2={b.y + ny + 2.5} stroke="rgba(0,0,0,0.45)" strokeWidth="4.4" strokeLinecap="round" />
                  <line x1={a.x - nx + 1.5} y1={a.y - ny + 2.5} x2={b.x - nx + 1.5} y2={b.y - ny + 2.5} stroke="rgba(0,0,0,0.45)" strokeWidth="4.4" strokeLinecap="round" />
                  {/* Main rails */}
                  <line x1={a.x + nx} y1={a.y + ny} x2={b.x + nx} y2={b.y + ny} stroke="#D97706" strokeWidth="4" strokeLinecap="round" />
                  <line x1={a.x - nx} y1={a.y - ny} x2={b.x - nx} y2={b.y - ny} stroke="#D97706" strokeWidth="4" strokeLinecap="round" />
                  <line x1={a.x + nx} y1={a.y + ny} x2={b.x + nx} y2={b.y + ny} stroke="#FCD34D" strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
                  <line x1={a.x - nx} y1={a.y - ny} x2={b.x - nx} y2={b.y - ny} stroke="#FCD34D" strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
                  {Array.from({ length: rungs }, (_, i) => {
                    const t = (i + 1) / (rungs + 1);
                    const rx = a.x + dx * t;
                    const ry = a.y + dy * t;
                    return (
                      <line
                        key={i}
                        x1={rx + nx}
                        y1={ry + ny}
                        x2={rx - nx}
                        y2={ry - ny}
                        stroke="#FEF08A"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                    );
                  })}
                </g>
              );
            })}

            {/* Shaded curved crimson snakes */}
            {Object.entries(SNAKES).map(([headStr, tail]) => {
              const head = Number(headStr);
              const a = squareCenter(head);
              const b = squareCenter(tail);
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const len = Math.hypot(dx, dy) || 1;
              const nx = (-dy / len) * 19;
              const ny = (dx / len) * 19;
              const c1x = a.x + dx * 0.33 + nx;
              const c1y = a.y + dy * 0.33 + ny;
              const c2x = a.x + dx * 0.67 - nx;
              const c2y = a.y + dy * 0.67 - ny;
              const path = `M ${a.x} ${a.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${b.x} ${b.y}`;
              return (
                <g key={`snk-${head}`} opacity="0.96">
                  {/* Drop shadow */}
                  <path d={path} fill="none" stroke="rgba(0,0,0,0.48)" strokeWidth="9" strokeLinecap="round" transform="translate(1.5, 2.5)" />
                  {/* Outer skin */}
                  <path d={path} fill="none" stroke="#9F1239" strokeWidth="7.8" strokeLinecap="round" />
                  {/* Vivid body */}
                  <path d={path} fill="none" stroke="#FF2D55" strokeWidth="5.4" strokeLinecap="round" />
                  {/* Diamond belly dashes */}
                  <path d={path} fill="none" stroke="#FFD1DC" strokeWidth="2" strokeDasharray="3.5 6.5" strokeLinecap="round" />
                  {/* Forked tongue */}
                  <path d={`M ${a.x} ${a.y - 6} L ${a.x} ${a.y - 12} M ${a.x} ${a.y - 12} L ${a.x - 2.5} ${a.y - 14.5} M ${a.x} ${a.y - 12} L ${a.x + 2.5} ${a.y - 14.5}`} stroke="#FDA4AF" strokeWidth="1.2" strokeLinecap="round" />
                  {/* Snake head */}
                  <circle cx={a.x} cy={a.y} r="7.5" fill="#BE123C" stroke="#FFE4E6" strokeWidth="1.3" />
                  <circle cx={a.x - 2.4} cy={a.y - 1.6} r="1.7" fill="#FFF" />
                  <circle cx={a.x + 2.4} cy={a.y - 1.6} r="1.7" fill="#FFF" />
                  <circle cx={a.x - 2.4} cy={a.y - 1.6} r="0.8" fill="#111" />
                  <circle cx={a.x + 2.4} cy={a.y - 1.6} r="0.8" fill="#111" />
                </g>
              );
            })}

            {/* Player 1 token (Crimson Spider) */}
            <g
              transform={`translate(${p1.x + (sameSquare ? -7 : 0)}, ${p1.y})`}
              style={{ transition: 'transform 180ms ease-out' }}
            >
              {turn === 0 && winner === null && (
                <circle r="14.5" fill="rgba(255,45,85,0.22)" stroke="rgba(255,45,85,0.65)" strokeWidth="1" />
              )}
              <circle cy="2" r="10.5" fill="rgba(0,0,0,0.45)" />
              <circle r="10.5" fill="#14090E" stroke="#FF2D55" strokeWidth="2.6" />
              <circle r="4.6" fill="#FF4D6D" />
              <circle cx="-1.5" cy="-1.5" r="1.5" fill="#FFE4EA" opacity="0.8" />
            </g>

            {/* Player 2 / Bot token (Amber Gold) */}
            <g
              transform={`translate(${p2.x + (sameSquare ? 7 : 0)}, ${p2.y})`}
              style={{ transition: 'transform 180ms ease-out' }}
            >
              {turn === 1 && winner === null && (
                <circle r="14.5" fill="rgba(250,204,21,0.22)" stroke="rgba(250,204,21,0.65)" strokeWidth="1" />
              )}
              <circle cy="2" r="10.5" fill="rgba(0,0,0,0.45)" />
              <circle r="10.5" fill="#1C1910" stroke="#FACC15" strokeWidth="2.6" />
              <circle r="4.6" fill="#FDE047" />
              <circle cx="-1.5" cy="-1.5" r="1.5" fill="#FFFFFF" opacity="0.8" />
            </g>
          </svg>

          {winner !== null && (
            <div className="game-pop-in absolute inset-0 flex flex-col items-center justify-center bg-[#090A0F]/84 px-4 text-center backdrop-blur-[3px]">
              <Trophy className="mb-1 h-9 w-9 text-[#FACC15] drop-shadow-[0_0_14px_rgba(250,204,21,0.6)]" />
              <h3 className="font-display text-2xl font-bold text-[#FEF08A]">
                {playerLabel(winner)} Wins!
              </h3>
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

        {/* Right controls panel */}
        <div className="flex w-full max-w-[230px] flex-col items-center gap-3 rounded-2xl border border-white/12 bg-gradient-to-b from-[#171B2B]/92 to-[#0F121D]/92 p-4 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#98A2B3]">
            {winner !== null ? 'Game Over' : `${playerLabel(turn)}'s turn`}
          </p>

          <DiceFace value={diceValue} rolling={rolling} />

          <button
            type="button"
            onClick={() => executeTurn(turn)}
            disabled={rolling || moving || winner !== null || (mode === 'bot' && turn === 1)}
            className="arcade-btn-crimson inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Dices className="h-4 w-4" />
            <span>
              {rolling
                ? 'Rolling…'
                : moving
                  ? 'Moving…'
                  : mode === 'bot' && turn === 1
                    ? 'Bot rolling…'
                    : 'Roll Dice'}
            </span>
          </button>

          <p className="min-h-[34px] text-xs leading-relaxed text-[#CBD5E1]">
            {message}
          </p>

          <div className="flex w-full items-center justify-center gap-3 border-t border-white/8 pt-2.5 text-[11px] text-[#98A2B3]">
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-1.5 w-3 rounded bg-[#F5BE6B]" /> Ladder
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-1.5 w-3 rounded bg-[#FF2D55]" /> Snake
            </span>
          </div>

          <button
            type="button"
            onClick={() => resetGame()}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/14 bg-white/[0.04] px-3 py-1 text-[11px] text-[#98A2B3] transition-colors hover:border-[#E8A33D]/55 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </div>
  );
}
