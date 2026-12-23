import { useState, useEffect } from 'react';
import { RotateCcw } from 'lucide-react';

type Cell = 'X' | 'O' | null;
type GameStats = { wins: number; ties: number; losses: number };

const STATS_KEY = 'web_games_ttt_stats';

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function loadStats(): GameStats {
  try {
    const raw = JSON.parse(localStorage.getItem(STATS_KEY) || '{}') as Partial<GameStats>;
    return {
      wins: Number(raw.wins) || 0,
      ties: Number(raw.ties) || 0,
      losses: Number(raw.losses) || 0,
    };
  } catch {
    return { wins: 0, ties: 0, losses: 0 };
  }
}

function saveStats(stats: GameStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage errors
  }
}

function getWinner(board: Cell[]): { winner: Cell; line: number[] | null } {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  return { winner: null, line: null };
}

function pickBestMove(board: Cell[]): number {
  const empty = board.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);
  if (empty.length === 0) return -1;

  // 1. Win if possible
  for (const i of empty) {
    const copy = board.slice();
    copy[i] = 'O';
    if (getWinner(copy).winner === 'O') return i;
  }
  // 2. Block player win
  for (const i of empty) {
    const copy = board.slice();
    copy[i] = 'X';
    if (getWinner(copy).winner === 'X') return i;
  }
  // 3. Center
  if (board[4] === null) return 4;
  // 4. Corners
  const corners = [0, 2, 6, 8].filter((i) => board[i] === null);
  if (corners.length > 0) return corners[Math.floor(Math.random() * corners.length)];
  // 5. Fallback
  return empty[Math.floor(Math.random() * empty.length)];
}

export function TicTacToeGame() {
  const [board, setBoard] = useState<Cell[]>(Array(9).fill(null));
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [mode, setMode] = useState<'ai' | '2p'>('ai');
  const [stats, setStats] = useState<GameStats>(() => loadStats());

  const { winner, line } = getWinner(board);
  const isTie = !winner && board.every(Boolean);
  const isOver = Boolean(winner || isTie);

  const finishRecorded = useState(() => ({ key: '' }))[0];

  useEffect(() => {
    if (!isOver) {
      finishRecorded.key = '';
      return;
    }
    if (mode !== 'ai') return;
    const key = board.join(',');
    if (finishRecorded.key === key) return;
    finishRecorded.key = key;

    setStats((prev) => {
      const next: GameStats = {
        wins: prev.wins + (winner === 'X' ? 1 : 0),
        ties: prev.ties + (isTie ? 1 : 0),
        losses: prev.losses + (winner === 'O' ? 1 : 0),
      };
      saveStats(next);
      return next;
    });
  }, [board, finishRecorded, isOver, isTie, mode, winner]);

  useEffect(() => {
    if (mode !== 'ai' || turn !== 'O' || isOver) return;
    const timer = window.setTimeout(() => {
      const move = pickBestMove(board);
      if (move >= 0) {
        setBoard((prev) => {
          if (prev[move] !== null) return prev;
          const next = prev.slice();
          next[move] = 'O';
          return next;
        });
        setTurn('X');
      }
    }, 260);
    return () => window.clearTimeout(timer);
  }, [board, isOver, mode, turn]);

  const handleCellClick = (idx: number) => {
    if (isOver || board[idx] !== null) return;
    if (mode === 'ai' && turn !== 'X') return;

    const next = board.slice();
    next[idx] = turn;
    setBoard(next);
    setTurn(turn === 'X' ? 'O' : 'X');
  };

  const resetBoard = () => {
    setBoard(Array(9).fill(null));
    setTurn('X');
  };

  const statusText = winner
    ? mode === 'ai'
      ? winner === 'X'
        ? 'You win!'
        : 'Web wins!'
      : `${winner} wins!`
    : isTie
      ? "It's a tie!"
      : mode === 'ai'
        ? turn === 'X'
          ? 'Your turn (X)'
          : 'Web is thinking…'
        : `${turn}'s turn`;

  return (
    <div className="flex flex-col gap-3 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#98A2B3]">
        <div className="flex items-center gap-2 font-mono tabular-nums">
          <span className="silk-text-glow rounded-lg border border-[#FF3B5C]/25 bg-[#190F14] px-2 py-0.5 font-semibold">
            W {stats.wins}
          </span>
          <span className="rounded-lg border border-white/10 bg-[#141722] px-2 py-0.5 text-[#CBD5E1]">
            T {stats.ties}
          </span>
          <span className="rounded-lg border border-[#E8A33D]/28 bg-[#16130E] px-2 py-0.5 text-[#F5BE6B]">
            L {stats.losses}
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0A0C12] p-0.5">
          {(['ai', '2p'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m);
                resetBoard();
              }}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                mode === m ? 'bg-[#1F2433] text-[#F5BE6B]' : 'text-[#8D97A8] hover:text-white'
              }`}
            >
              {m === 'ai' ? 'vs Web' : '2P'}
            </button>
          ))}
        </div>
      </div>

      <div className="game-stage flex flex-col items-center justify-center rounded-xl border border-white/12 px-4 py-5">
        <p className="mb-3.5 inline-flex items-center gap-2 text-xs font-medium text-[#E2E8F0]">
          {!isOver && (
            <span
              className={`h-2 w-2 rounded-full ${
                turn === 'X'
                  ? 'bg-[#FF3B5C] shadow-[0_0_8px_rgba(255,45,85,0.85)]'
                  : 'bg-[#F5BE6B] shadow-[0_0_8px_rgba(245,190,107,0.85)]'
              }`}
            />
          )}
          <span className={winner ? 'font-semibold text-[#FFE4A3]' : ''}>{statusText}</span>
        </p>

        <div className="rounded-2xl border border-white/10 bg-[#07090E]/90 p-2.5 shadow-[inset_0_2px_10px_rgba(0,0,0,0.65),0_16px_34px_-18px_rgba(0,0,0,0.9)]">
          <div className="grid grid-cols-3 gap-2">
            {board.map((cell, i) => {
              const isWinCell = Boolean(line?.includes(i));
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleCellClick(i)}
                  disabled={Boolean(cell) || isOver || (mode === 'ai' && turn !== 'X')}
                  aria-label={`Square ${i + 1}: ${cell || 'empty'}`}
                  className={`flex h-16 w-16 items-center justify-center rounded-xl border transition-all duration-150 sm:h-19 sm:w-19 ${
                    isWinCell
                      ? 'border-[#F5BE6B] bg-gradient-to-b from-[#2E2514] to-[#1B160C] shadow-[0_0_22px_-4px_rgba(245,190,107,0.75),inset_0_1px_0_rgba(255,235,175,0.35)]'
                      : cell
                        ? 'border-white/12 bg-gradient-to-b from-[#171B29] to-[#10131D] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                        : 'cursor-pointer border-white/10 bg-gradient-to-b from-[#131722] to-[#0D1018] hover:-translate-y-0.5 hover:border-[#E8A33D]/55 hover:from-[#1B2030] hover:to-[#131724]'
                  }`}
                >
                  {cell === 'X' && (
                    <svg
                      viewBox="0 0 40 40"
                      className="game-pop-in h-9 w-9 drop-shadow-[0_0_10px_rgba(255,45,85,0.75)]"
                      aria-hidden="true"
                    >
                      <line x1="9" y1="9" x2="31" y2="31" stroke="#FF3B5C" strokeWidth="5.2" strokeLinecap="round" />
                      <line x1="31" y1="9" x2="9" y2="31" stroke="#FF3B5C" strokeWidth="5.2" strokeLinecap="round" />
                      <line x1="9" y1="9" x2="31" y2="31" stroke="#FFD1DC" strokeWidth="1.4" strokeLinecap="round" opacity="0.65" />
                      <line x1="31" y1="9" x2="9" y2="31" stroke="#FFD1DC" strokeWidth="1.4" strokeLinecap="round" opacity="0.65" />
                    </svg>
                  )}
                  {cell === 'O' && (
                    <svg
                      viewBox="0 0 40 40"
                      className="game-pop-in h-9 w-9 drop-shadow-[0_0_10px_rgba(245,190,107,0.7)]"
                      aria-hidden="true"
                    >
                      <circle cx="20" cy="20" r="11.5" fill="none" stroke="#F5BE6B" strokeWidth="5" />
                      <circle cx="20" cy="20" r="11.5" fill="none" stroke="#FFF2CC" strokeWidth="1.2" opacity="0.6" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={resetBoard}
          className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/14 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-[#E8ECF2] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-all hover:border-[#E8A33D]/55 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>New round</span>
        </button>
      </div>
    </div>
  );
}
