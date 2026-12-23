import { useEffect, useState } from 'react';
import { Bug, Crown, Flame, Gem, Moon, RotateCcw, Sparkles, Star, Zap } from 'lucide-react';

const BEST_KEY = 'web_games_match_best';

function loadBest(): number | null {
  try {
    const n = Number(localStorage.getItem(BEST_KEY));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
  } catch {
    return null;
  }
}

function saveBest(moves: number): void {
  try {
    localStorage.setItem(BEST_KEY, String(Math.floor(moves)));
  } catch {
    // Ignore storage errors
  }
}

const ICONS = [
  { id: 'bug', Icon: Bug },
  { id: 'flame', Icon: Flame },
  { id: 'moon', Icon: Moon },
  { id: 'zap', Icon: Zap },
  { id: 'crown', Icon: Crown },
  { id: 'star', Icon: Star },
  { id: 'gem', Icon: Gem },
  { id: 'sparkles', Icon: Sparkles },
] as const;

type CardItem = {
  uid: number;
  iconId: string;
  matched: boolean;
};

function createDeck(): CardItem[] {
  const raw = ICONS.flatMap((item, idx) => [
    { uid: idx * 2, iconId: item.id, matched: false },
    { uid: idx * 2 + 1, iconId: item.id, matched: false },
  ]);
  for (let i = raw.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [raw[i], raw[j]] = [raw[j], raw[i]];
  }
  return raw;
}

export function SpiderMatchGame() {
  const [deck, setDeck] = useState<CardItem[]>(() => createDeck());
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [best, setBest] = useState<number | null>(() => loadBest());
  const [locked, setLocked] = useState(false);

  const matchedCount = deck.filter((c) => c.matched).length;
  const isComplete = matchedCount === deck.length;

  useEffect(() => {
    if (flipped.length !== 2) return;
    setLocked(true);
    const [a, b] = flipped;
    const isMatch = deck[a].iconId === deck[b].iconId;

    const timer = window.setTimeout(
      () => {
        if (isMatch) {
          setDeck((prev) =>
            prev.map((card, i) => (i === a || i === b ? { ...card, matched: true } : card))
          );
        }
        setFlipped([]);
        setLocked(false);
      },
      isMatch ? 240 : 620
    );

    return () => window.clearTimeout(timer);
  }, [deck, flipped]);

  useEffect(() => {
    if (!isComplete || moves === 0) return;
    if (best === null || moves < best) {
      setBest(moves);
      saveBest(moves);
    }
  }, [best, isComplete, moves]);

  const handleFlip = (index: number) => {
    if (locked || isComplete) return;
    if (deck[index].matched || flipped.includes(index)) return;
    const nextFlipped = [...flipped, index];
    setFlipped(nextFlipped);
    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
    }
  };

  const resetGame = () => {
    setDeck(createDeck());
    setFlipped([]);
    setMoves(0);
    setLocked(false);
  };

  const progressPct = Math.round((matchedCount / deck.length) * 100);
  const iconTone: Record<string, string> = {
    bug: 'text-[#FF6B86]',
    flame: 'text-[#FB923C]',
    moon: 'text-[#A5B4FC]',
    zap: 'text-[#FDE047]',
    crown: 'text-[#F5BE6B]',
    star: 'text-[#FEF08A]',
    gem: 'text-[#38BDF8]',
    sparkles: 'text-[#F472B6]',
  };

  return (
    <div className="flex flex-col gap-3 p-3.5">
      <div className="flex items-center justify-between gap-2 text-xs text-[#98A2B3]">
        <div className="flex items-center gap-2 font-mono tabular-nums">
          <span className="silk-text-glow rounded-lg border border-[#FF3B5C]/25 bg-[#190F14] px-2.5 py-0.5 font-semibold">
            Moves {moves}
          </span>
          <span className="rounded-lg border border-[#E8A33D]/28 bg-[#16130E] px-2.5 py-0.5 text-[#F5BE6B]">
            Best {best ?? '—'}
          </span>
        </div>
        <span className={`font-medium ${isComplete ? 'text-[#FFE4A3]' : 'text-[#CBD5E1]'}`}>
          {isComplete ? 'All pairs matched!' : `${matchedCount / 2}/8 pairs`}
        </span>
      </div>

      {/* Slim match progress track */}
      <div className="h-1 w-full overflow-hidden rounded-full bg-white/8" aria-hidden="true">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#FF2D55] via-[#E8A33D] to-[#FFE4A3] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="game-stage flex flex-col items-center justify-center rounded-xl border border-white/12 px-4 py-5">
        <div className="grid grid-cols-4 gap-2.5">
          {deck.map((card, idx) => {
            const isOpen = card.matched || flipped.includes(idx);
            const iconDef = ICONS.find((item) => item.id === card.iconId);
            const Icon = iconDef?.Icon ?? Bug;
            const tone = iconTone[card.iconId] ?? 'text-[#FFE099]';
            return (
              <button
                key={card.uid}
                type="button"
                onClick={() => handleFlip(idx)}
                disabled={isOpen || locked}
                aria-label={isOpen ? card.iconId : 'Hidden card'}
                className={`relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border transition-all duration-150 sm:h-15 sm:w-15 ${
                  card.matched
                    ? 'border-[#F5BE6B]/65 bg-gradient-to-b from-[#2A2213] to-[#17130C] shadow-[0_0_18px_-5px_rgba(245,190,107,0.7),inset_0_1px_0_rgba(255,235,175,0.28)]'
                    : isOpen
                      ? 'border-[#FF3B5C]/75 bg-gradient-to-b from-[#2D121D] to-[#180C12] shadow-[0_0_18px_-5px_rgba(255,45,85,0.75),inset_0_1px_0_rgba(255,205,215,0.2)]'
                      : 'cursor-pointer border-white/14 bg-gradient-to-b from-[#191E2F] to-[#10131F] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_6px_12px_-6px_rgba(0,0,0,0.75)] hover:-translate-y-0.5 hover:border-[#E8A33D]/60 hover:from-[#22283E] hover:to-[#151928]'
                }`}
              >
                {isOpen ? (
                  <Icon className={`game-pop-in h-6 w-6 ${card.matched ? tone : 'text-[#FFE4EA]'}`} strokeWidth={2.1} />
                ) : (
                  <svg
                    viewBox="0 0 40 40"
                    className="h-8 w-8 opacity-35"
                    aria-hidden="true"
                  >
                    <g stroke="#CBD5E1" strokeWidth="1" fill="none">
                      <line x1="20" y1="4" x2="20" y2="36" />
                      <line x1="4" y1="20" x2="36" y2="20" />
                      <line x1="9" y1="9" x2="31" y2="31" />
                      <line x1="31" y1="9" x2="9" y2="31" />
                      <circle cx="20" cy="20" r="8" strokeOpacity="0.65" />
                      <circle cx="20" cy="20" r="14" strokeOpacity="0.35" />
                    </g>
                    <circle cx="20" cy="20" r="2.2" fill="#E8A33D" fillOpacity="0.65" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={resetGame}
          className={`mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold transition-all ${
            isComplete
              ? 'arcade-btn-gold'
              : 'border border-white/14 bg-white/[0.06] text-[#E8ECF2] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] hover:border-[#E8A33D]/55 hover:bg-white/10 hover:text-white'
          }`}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{isComplete ? 'Play again' : 'Shuffle'}</span>
        </button>
      </div>
    </div>
  );
}
