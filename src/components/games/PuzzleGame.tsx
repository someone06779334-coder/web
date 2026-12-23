import { useCallback, useEffect, useState } from 'react';
import { Eye, Shuffle, Trophy, Timer, ChevronRight, Upload } from 'lucide-react';
import spiderImg from '../../assets/images/puzzle_spider_1797687513162.jpg';
import tigerImg from '../../assets/images/puzzle_tiger_1797687513124.jpg';
import rocketImg from '../../assets/images/puzzle_rocket_1797687513145.jpg';
import castleImg from '../../assets/images/puzzle_castle_1797687514408.jpg';

type GridSize = 3 | 4 | 5;

interface PuzzleArt {
  id: string;
  label: string;
  src: string;
}

const DEFAULT_ART: PuzzleArt[] = [
  { id: 'spider', label: 'Spider', src: spiderImg },
  { id: 'tiger', label: 'Tiger', src: tigerImg },
  { id: 'rocket', label: 'Rocket', src: rocketImg },
  { id: 'castle', label: 'Castle', src: castleImg },
];

const BEST_KEY = 'web_games_image_puzzle_best_v1';

function shufflePieces(size: GridSize): number[] {
  const total = size * size;
  const arr = Array.from({ length: total }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  // Ensure it never starts already solved
  if (arr.every((val, idx) => val === idx)) {
    [arr[0], arr[1]] = [arr[1], arr[0]];
  }
  return arr;
}

function isSolved(pieces: number[]): boolean {
  return pieces.every((val, idx) => val === idx);
}

function loadBest(): Record<string, number> {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const val = Number(v);
      if (Number.isFinite(val) && val > 0) clean[k] = Math.floor(val);
    }
    return clean;
  } catch {
    return {};
  }
}

function saveBest(best: Record<string, number>) {
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(best));
  } catch {
    // ignore storage errors
  }
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function PuzzleGame() {
  const [artIdx, setArtIdx] = useState(0);
  const [customArt, setCustomArt] = useState<string | null>(null);
  const [size, setSize] = useState<GridSize>(3);
  const [pieces, setPieces] = useState<number[]>(() => shufflePieces(3));
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [started, setStarted] = useState(false);
  const [won, setWon] = useState(false);
  const [peeking, setPeeking] = useState(false);
  const [best, setBest] = useState<Record<string, number>>(() => loadBest());

  const activeArt = customArt
    ? { id: 'custom', label: 'Your Photo', src: customArt }
    : DEFAULT_ART[artIdx];

  const bestKey = `${activeArt.id}-${size}`;

  const resetPuzzle = useCallback((nextSize?: GridSize, nextArtIdx?: number, useCustom = false) => {
    const s = nextSize ?? size;
    if (nextSize !== undefined) setSize(nextSize);
    if (nextArtIdx !== undefined) {
      setArtIdx(nextArtIdx);
      if (!useCustom) setCustomArt(null);
    }
    setPieces(shufflePieces(s));
    setSelectedIdx(null);
    setDragIdx(null);
    setMoves(0);
    setSeconds(0);
    setStarted(false);
    setWon(false);
    setPeeking(false);
  }, [size]);

  useEffect(() => {
    if (!started || won) return;
    const id = window.setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [started, won]);

  const swapPieces = useCallback(
    (a: number, b: number) => {
      if (won || a === b || a < 0 || b < 0) return;
      setPieces((prev) => {
        const next = [...prev];
        [next[a], next[b]] = [next[b], next[a]];
        setStarted(true);
        setMoves((m) => {
          const nextMoves = m + 1;
          if (isSolved(next)) {
            setWon(true);
            setBest((bPrev) => {
              const cur = bPrev[bestKey];
              if (cur && cur <= nextMoves) return bPrev;
              const updated = { ...bPrev, [bestKey]: nextMoves };
              saveBest(updated);
              return updated;
            });
          }
          return nextMoves;
        });
        return next;
      });
      setSelectedIdx(null);
      setDragIdx(null);
    },
    [bestKey, won]
  );

  const handlePieceClick = (idx: number) => {
    if (won || peeking) return;
    if (selectedIdx === null) {
      setSelectedIdx(idx);
    } else if (selectedIdx === idx) {
      setSelectedIdx(null);
    } else {
      swapPieces(selectedIdx, idx);
    }
  };

  const handleUploadPhoto = (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomArt(reader.result);
        resetPuzzle(size, artIdx, true);
      }
    };
    reader.readAsDataURL(file);
  };

  const correctCount = pieces.filter((val, idx) => val === idx).length;
  const totalCount = size * size;
  const gridColsClass =
    size === 3 ? 'grid-cols-3' : size === 4 ? 'grid-cols-4' : 'grid-cols-5';

  return (
    <div className="p-4">
      {/* Picture gallery selector */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {DEFAULT_ART.map((item, idx) => {
            const active = !customArt && artIdx === idx;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => resetPuzzle(size, idx)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border p-1 pr-2.5 text-[11px] font-medium transition-colors ${
                  active
                    ? 'border-[#FACC15] bg-[#1F1C10] text-[#FEF08A]'
                    : 'border-white/10 bg-[#12151F] text-[#98A2B3] hover:text-white'
                }`}
              >
                <img
                  src={item.src}
                  alt={item.label}
                  className="h-5 w-5 rounded object-cover"
                />
                <span>{item.label}</span>
              </button>
            );
          })}

          <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/12 bg-[#12151F] px-2.5 py-1.5 text-[11px] text-[#CBD5E1] transition-colors hover:border-[#F5BE6B]/60 hover:text-[#F5BE6B]">
            <Upload className="h-3 w-3" />
            <span>Own photo</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleUploadPhoto(e.target.files?.[0])}
            />
          </label>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#12151F] p-1">
          {([
            { s: 3 as GridSize, label: '3×3' },
            { s: 4 as GridSize, label: '4×4' },
            { s: 5 as GridSize, label: '5×5' },
          ]).map((opt) => (
            <button
              key={opt.s}
              type="button"
              onClick={() => resetPuzzle(opt.s)}
              className={`cursor-pointer rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                size === opt.s ? 'bg-[#1F2433] text-[#F5BE6B]' : 'text-[#8D97A8] hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main layout: board + side preview/stats */}
      <div className="game-stage flex flex-col items-center gap-4 rounded-xl border border-white/12 p-4 sm:flex-row sm:items-start sm:justify-center">
        {/* Interactive image puzzle board */}
        <div
          className={`relative w-full max-w-[332px] overflow-hidden rounded-2xl border-2 bg-gradient-to-b from-[#1E1A14] to-[#0B0D14] p-2 shadow-[0_24px_54px_-16px_rgba(0,0,0,0.92),inset_0_1px_0_rgba(245,190,107,0.22)] transition-colors ${
            won ? 'border-[#FACC15] shadow-[0_0_34px_-8px_rgba(250,204,21,0.55)]' : 'border-[#E8A33D]/55'
          }`}
        >
          {peeking ? (
            <img
              src={activeArt.src}
              alt={`${activeArt.label} preview`}
              className="block aspect-square w-full rounded-xl object-cover"
            />
          ) : (
            <div
              className={`grid aspect-square w-full ${won ? 'gap-0' : 'gap-[3px]'} ${gridColsClass} transition-all duration-300`}
            >
              {pieces.map((pieceId, slotIdx) => {
                const srcRow = Math.floor(pieceId / size);
                const srcCol = pieceId % size;
                const posX = (srcCol / (size - 1)) * 100;
                const posY = (srcRow / (size - 1)) * 100;
                const isSelected = selectedIdx === slotIdx;
                const isCorrect = pieceId === slotIdx;

                return (
                  <button
                    key={slotIdx}
                    type="button"
                    draggable={!won}
                    onClick={() => handlePieceClick(slotIdx)}
                    onDragStart={() => setDragIdx(slotIdx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIdx !== null) swapPieces(dragIdx, slotIdx);
                    }}
                    onDragEnd={() => setDragIdx(null)}
                    aria-label={`Puzzle piece ${slotIdx + 1}`}
                    className={`relative cursor-pointer overflow-hidden bg-no-repeat shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] transition-all duration-150 focus-visible:outline-none ${
                      won
                        ? 'rounded-none border-0 shadow-none'
                        : isSelected
                          ? 'z-10 scale-[0.94] rounded-md ring-2 ring-[#FACC15] shadow-[0_0_18px_rgba(250,204,21,0.65)]'
                          : isCorrect
                            ? 'rounded-md ring-1 ring-[#FACC15]/60'
                            : 'rounded-md ring-1 ring-white/15 hover:scale-[1.02] hover:brightness-110'
                    }`}
                    style={{
                      backgroundImage: `url(${activeArt.src})`,
                      backgroundSize: `${size * 100}% ${size * 100}%`,
                      backgroundPosition: `${posX}% ${posY}%`,
                    }}
                  />
                );
              })}
            </div>
          )}

          {won && (
            <div className="game-pop-in pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-[#090A0F]/96 via-[#090A0F]/82 to-transparent px-4 pt-10 pb-3.5">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-[#FACC15] drop-shadow-[0_0_10px_rgba(250,204,21,0.6)]" />
                <div className="text-left">
                  <p className="font-display text-sm font-bold text-[#FEF08A]">Solved!</p>
                  <p className="font-mono text-[10px] text-[#CBD5E1]">
                    {moves} swaps · {formatTime(seconds)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => resetPuzzle(size, (artIdx + 1) % DEFAULT_ART.length)}
                className="arcade-btn-gold pointer-events-auto inline-flex cursor-pointer items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-semibold"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Compact side reference image + stats + controls */}
        <div className="flex w-full max-w-[208px] flex-col items-center gap-2.5 rounded-2xl border border-white/12 bg-gradient-to-b from-[#171B2B]/92 to-[#0F121D]/92 p-3 text-center text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
          <div className="w-full overflow-hidden rounded-xl border border-[#E8A33D]/30 shadow-inner">
            <img
              src={activeArt.src}
              alt={`Target: ${activeArt.label}`}
              className="block aspect-square w-full object-cover"
            />
          </div>

          <div className="h-1 w-full overflow-hidden rounded-full bg-white/8" aria-hidden="true">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#FF2D55] via-[#E8A33D] to-[#FFE4A3] transition-all duration-300"
              style={{ width: `${Math.round((correctCount / totalCount) * 100)}%` }}
            />
          </div>

          <p className="text-[11px] text-[#98A2B3]">
            Tap or drag any two pieces to swap them.
          </p>

          <div className="grid w-full grid-cols-2 gap-1.5 font-mono text-[11px] tabular-nums">
            <div className="rounded-lg border border-white/8 bg-[#0B0D14]/80 px-2 py-1 text-left text-[#98A2B3]">
              <span className="block text-[9px] uppercase">Placed</span>
              <span className="text-[#FEF08A]">{correctCount}/{totalCount}</span>
            </div>
            <div className="rounded-lg border border-white/8 bg-[#0B0D14]/80 px-2 py-1 text-right text-[#98A2B3]">
              <span className="block text-[9px] uppercase">Swaps</span>
              <span className="text-white">{moves}</span>
            </div>
            <div className="rounded-lg border border-white/8 bg-[#0B0D14]/80 px-2 py-1 text-left text-[#F5BE6B]">
              <span className="block text-[9px] uppercase text-[#98A2B3]">Time</span>
              <span className="inline-flex items-center gap-1">
                <Timer className="h-3 w-3" />
                {formatTime(seconds)}
              </span>
            </div>
            <div className="rounded-lg border border-white/8 bg-[#0B0D14]/80 px-2 py-1 text-right text-[#98A2B3]">
              <span className="block text-[9px] uppercase">Best</span>
              <span className="text-[#E2E8F0]">{best[bestKey] ?? '—'}</span>
            </div>
          </div>

          <div className="flex w-full gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() => setPeeking((p) => !p)}
              className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors ${
                peeking
                  ? 'border-[#FACC15] bg-[#FACC15]/15 text-[#FEF08A]'
                  : 'border-white/12 bg-[#0B0D14] text-[#CBD5E1] hover:border-white/25 hover:text-white'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{peeking ? 'Hide' : 'Peek'}</span>
            </button>
            <button
              type="button"
              onClick={() => resetPuzzle(size, artIdx, Boolean(customArt))}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-white/12 bg-[#0B0D14] px-2 py-1.5 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:border-[#FF3B5C]/60 hover:text-[#FF99AD]"
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>Shuffle</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
