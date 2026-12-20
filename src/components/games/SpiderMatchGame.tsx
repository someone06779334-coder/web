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

  return (
    <div className="flex flex-col gap-3 p-3.5">
      <div className="flex items-center justify-between gap-2 text-xs text-[#98A2B3]">
        <div className="flex items-center gap-3 font-mono tabular-nums">
          <span className="silk-text-glow font-semibold">Moves {moves}</span>
          <span className="text-[#F5BE6B]">Best {best ?? '—'}</span>
        </div>
        <span>{isComplete ? 'All pairs matched!' : `${matchedCount / 2}/8 pairs`}</span>
      </div>

      <div className="flex flex-col items-center justify-center rounded-xl border border-white/12 bg-[#0A0C12] py-4">
        <div className="grid grid-cols-4 gap-2.5">
          {deck.map((card, idx) => {
            const isOpen = card.matched || flipped.includes(idx);
            const iconDef = ICONS.find((item) => item.id === card.iconId);
            const Icon = iconDef?.Icon ?? Bug;
            return (
              <button
                key={card.uid}
                type="button"
                onClick={() => handleFlip(idx)}
                disabled={isOpen || locked}
                aria-label={isOpen ? card.iconId : 'Hidden card'}
                className={`flex h-13 w-13 items-center justify-center rounded-xl border transition-all duration-150 sm:h-14 sm:w-14 ${
                  card.matched
                    ? 'border-[#F5BE6B]/65 bg-[#F5BE6B]/14 text-[#FFE099] shadow-[0_0_16px_-4px_rgba(245,190,107,0.65)]'
                    : isOpen
                      ? 'border-[#FF3B5C]/70 bg-[#FF2D55]/18 text-[#FFE4EA] shadow-[0_0_16px_-4px_rgba(255,45,85,0.65)]'
                      : 'cursor-pointer border-white/14 bg-[#141722] text-white/20 hover:border-[#E8A33D]/55 hover:bg-[#1A1F2E]'
                }`}
              >
                {isOpen ? (
                  <Icon className="h-6 w-6" strokeWidth={2} />
                ) : (
                  <span className="h-2 w-2 rounded-full bg-white/25" />
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={resetGame}
          className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/14 bg-white/5 px-3 py-1 text-xs font-medium text-[#E8ECF2] transition-colors hover:border-[#E8A33D]/55 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{isComplete ? 'Play again' : 'Shuffle'}</span>
        </button>
      </div>
    </div>
  );
}
