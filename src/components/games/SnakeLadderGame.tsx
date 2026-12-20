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
      className={`h-11 w-11 shrink-0 rounded-xl border-2 border-[#FACC15]/80 bg-[#181B28] shadow-[0_0_18px_-6px_rgba(250,204,21,0.5)] transition-transform ${
        rolling ? 'animate-spin' : ''
      }`}
      aria-label={`Dice showing ${value}`}
    >
      {pips.map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="9" fill="#FEF08A" />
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

        <div className="flex items-center gap-3 font-mono tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-[#FF99AD]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FF2D55]" />
            P1: {positions[0]}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#FEF08A]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FACC15]" />
            {mode === 'bot' ? 'Bot' : 'P2'}: {positions[1]}
          </span>
        </div>
      </div>

      <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start sm:justify-center sm:gap-5">
        {/* 10x10 SVG board */}
        <div className="relative overflow-hidden rounded-2xl border-2 border-[#E8A33D]/45 bg-[#0C0E16] shadow-[0_18px_40px_-14px_rgba(0,0,0,0.8)]">
          <svg
            viewBox={`0 0 ${BOARD_PX} ${BOARD_PX}`}
            className="block h-[310px] w-[310px] sm:h-[360px] sm:w-[360px]"
            aria-label="Snake and Ladder board"
          >
            {/* Squares */}
            {cells.map((cell) => {
              const isFinish = cell.num === 100;
              return (
                <g key={cell.num}>
                  <rect
                    x={cell.x}
                    y={cell.y}
                    width={CELL}
                    height={CELL}
                    fill={
                      isFinish
                        ? 'rgba(250, 204, 21, 0.25)'
                        : cell.alt
                          ? '#171B2A'
                          : '#111420'
                    }
                    stroke="rgba(255,255,255,0.06)"
                    strokeWidth="0.7"
                  />
                  <text
                    x={cell.x + 4}
                    y={cell.y + 11}
                    fontSize="8.5"
                    fontWeight="600"
                    fill={isFinish ? '#FEF08A' : 'rgba(203, 213, 225, 0.58)'}
                  >
                    {cell.num}
                  </text>
                </g>
              );
            })}

            {/* Ladders */}
            {Object.entries(LADDERS).map(([fromStr, to]) => {
              const from = Number(fromStr);
              const a = squareCenter(from);
              const b = squareCenter(to);
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const len = Math.hypot(dx, dy);
              const nx = (-dy / len) * 6.5;
              const ny = (dx / len) * 6.5;
              const rungs = Math.max(3, Math.floor(len / 22));
              return (
                <g key={`lad-${from}`} opacity="0.92">
                  <line
                    x1={a.x + nx}
                    y1={a.y + ny}
                    x2={b.x + nx}
                    y2={b.y + ny}
                    stroke="#F5BE6B"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                  <line
                    x1={a.x - nx}
                    y1={a.y - ny}
                    x2={b.x - nx}
                    y2={b.y - ny}
                    stroke="#F5BE6B"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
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
                        stroke="#FDE68A"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    );
                  })}
                </g>
              );
            })}

            {/* Snakes */}
            {Object.entries(SNAKES).map(([headStr, tail]) => {
              const head = Number(headStr);
              const a = squareCenter(head);
              const b = squareCenter(tail);
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const len = Math.hypot(dx, dy) || 1;
              const nx = (-dy / len) * 18;
              const ny = (dx / len) * 18;
              const c1x = a.x + dx * 0.33 + nx;
              const c1y = a.y + dy * 0.33 + ny;
              const c2x = a.x + dx * 0.67 - nx;
              const c2y = a.y + dy * 0.67 - ny;
              const path = `M ${a.x} ${a.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${b.x} ${b.y}`;
              return (
                <g key={`snk-${head}`} opacity="0.94">
                  <path
                    d={path}
                    fill="none"
                    stroke="#FF2D55"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                  />
                  <path
                    d={path}
                    fill="none"
                    stroke="#FF99AD"
                    strokeWidth="2"
                    strokeDasharray="4 6"
                    strokeLinecap="round"
                  />
                  {/* Snake head */}
                  <circle cx={a.x} cy={a.y} r="7" fill="#E11D48" stroke="#FFE4E6" strokeWidth="1.2" />
                  <circle cx={a.x - 2.4} cy={a.y - 1.5} r="1.4" fill="#FFF" />
                  <circle cx={a.x + 2.4} cy={a.y - 1.5} r="1.4" fill="#FFF" />
                </g>
              );
            })}

            {/* Player 1 token (Crimson Spider) */}
            <g
              transform={`translate(${p1.x + (sameSquare ? -7 : 0)}, ${p1.y})`}
              style={{ transition: 'transform 180ms ease-out' }}
            >
              <circle r="11" fill="#0B0C12" stroke="#FF2D55" strokeWidth="2.6" />
              <circle r="4.5" fill="#FF2D55" />
            </g>

            {/* Player 2 / Bot token (Amber Gold) */}
            <g
              transform={`translate(${p2.x + (sameSquare ? 7 : 0)}, ${p2.y})`}
              style={{ transition: 'transform 180ms ease-out' }}
            >
              <circle r="11" fill="#1C1910" stroke="#FACC15" strokeWidth="2.6" />
              <circle r="4.5" fill="#FACC15" />
            </g>
          </svg>

          {winner !== null && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#090A0F]/82 px-4 text-center backdrop-blur-[2px]">
              <Trophy className="mb-1 h-8 w-8 text-[#FACC15]" />
              <h3 className="font-display text-2xl font-bold text-[#FEF08A]">
                {playerLabel(winner)} Wins!
              </h3>
              <button
                type="button"
                onClick={() => resetGame()}
                className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#FACC15] bg-[#FACC15] px-4 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#FDE047]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Play again</span>
              </button>
            </div>
          )}
        </div>

        {/* Right controls panel */}
        <div className="flex w-full max-w-[230px] flex-col items-center gap-3 rounded-2xl border border-white/10 bg-[#12151F]/90 p-4 text-center">
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#98A2B3]">
            {winner !== null ? 'Game Over' : `${playerLabel(turn)}'s turn`}
          </p>

          <DiceFace value={diceValue} rolling={rolling} />

          <button
            type="button"
            onClick={() => executeTurn(turn)}
            disabled={rolling || moving || winner !== null || (mode === 'bot' && turn === 1)}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#FF3B5C]/70 bg-[#FF2D55] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#FF3B5C] disabled:cursor-not-allowed disabled:opacity-45"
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
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/12 px-3 py-1 text-[11px] text-[#98A2B3] transition-colors hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </div>
  );
}
