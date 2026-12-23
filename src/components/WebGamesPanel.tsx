import { useState } from 'react';
import {
  CircleDot,
  Coins,
  Crown,
  Dices,
  Gamepad2,
  Grid3x3,
  Hammer,
  Layers,
  LayoutGrid,
  Orbit,
  Palette,
  Sparkles,
  Triangle,
  Waypoints,
  X,
} from 'lucide-react';
import { PlinkoGame } from './games/PlinkoGame.tsx';
import { ChessGame } from './games/ChessGame.tsx';
import { CoinFlipGame } from './games/CoinFlipGame.tsx';
import { CarromBoardGame } from './games/CarromBoardGame.tsx';
import { PuzzleGame } from './games/PuzzleGame.tsx';
import { SnakeLadderGame } from './games/SnakeLadderGame.tsx';
import { SilkCatchGame } from './games/SilkCatchGame.tsx';
import { OrbMemoryGame } from './games/OrbMemoryGame.tsx';
import { TicTacToeGame } from './games/TicTacToeGame.tsx';
import { SilkSnakeGame } from './games/SilkSnakeGame.tsx';
import { SpiderMatchGame } from './games/SpiderMatchGame.tsx';
import { WebWhackGame } from './games/WebWhackGame.tsx';
import { DrawGuessGame } from './games/DrawGuessGame.tsx';

type GameId =
  | 'draw-guess'
  | 'carrom-board'
  | 'puzzle'
  | 'snake-ladder'
  | 'plinko'
  | 'chess'
  | 'coin-flip'
  | 'silk-catch'
  | 'silk-snake'
  | 'web-whack'
  | 'spider-match'
  | 'orb-memory'
  | 'tic-tac-toe';

const GAMES: Array<{ id: GameId; label: string; Icon: typeof Gamepad2 }> = [
  { id: 'draw-guess', label: 'Draw vs Web', Icon: Palette },
  { id: 'carrom-board', label: 'Carrom Board', Icon: CircleDot },
  { id: 'puzzle', label: 'Puzzle', Icon: LayoutGrid },
  { id: 'snake-ladder', label: 'Snake & Ladder', Icon: Dices },
  { id: 'plinko', label: 'Plinko', Icon: Triangle },
  { id: 'chess', label: 'Chess', Icon: Crown },
  { id: 'coin-flip', label: 'Coin Flip', Icon: Coins },
  { id: 'silk-catch', label: 'Silk Catch', Icon: Sparkles },
  { id: 'silk-snake', label: 'Silk Snake', Icon: Waypoints },
  { id: 'web-whack', label: 'Web Whack', Icon: Hammer },
  { id: 'spider-match', label: 'Spider Match', Icon: Layers },
  { id: 'orb-memory', label: 'Orb Memory', Icon: Orbit },
  { id: 'tic-tac-toe', label: 'Tic-Tac-Toe', Icon: Grid3x3 },
];

interface WebGamesPanelProps {
  onClose: () => void;
}

export function WebGamesPanel({ onClose }: WebGamesPanelProps) {
  const [activeGame, setActiveGame] = useState<GameId>('draw-guess');

  return (
    <section
      aria-label="Web Games Arcade"
      className="silk-weave-in relative mb-3 w-full overflow-hidden rounded-2xl border border-[#E8A33D]/42 bg-[#0D0F18]/96 shadow-[0_28px_72px_-20px_rgba(0,0,0,0.92),0_0_32px_-12px_rgba(232,163,61,0.3)] backdrop-blur-xl"
    >
      {/* Delicate top gold specular edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none h-px w-full bg-gradient-to-r from-transparent via-[#F5BE6B]/65 to-transparent"
      />

      {/* Header bar */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-gradient-to-b from-[#171B2A]/85 to-[#10131E]/65 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E8A33D]/35 bg-[#E8A33D]/12 shadow-[inset_0_1px_0_rgba(255,244,200,0.22)]">
            <Gamepad2 className="h-3.5 w-3.5 text-[#F5BE6B]" />
          </span>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-sm font-semibold tracking-tight text-[#F8FAFC]">
              Web Games
            </span>
            <span className="font-mono text-[11px] tabular-nums text-[#8D97A8]">
              {GAMES.length} arcade games
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-transparent text-[#98A2B3] transition-colors hover:border-white/10 hover:bg-white/8 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
          aria-label="Close Web Games"
          title="Close Web Games"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable single-row game tabs */}
      <div className="silk-scroll overflow-x-auto border-b border-white/8 bg-[#090B11]/80 px-3 py-2">
        <div className="flex w-max items-center gap-1" role="tablist" aria-label="Choose a game">
          {GAMES.map(({ id, label, Icon }) => {
            const active = activeGame === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveGame(id)}
                className={`relative inline-flex cursor-pointer shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D] ${
                  active
                    ? 'border-[#E8A33D]/40 bg-gradient-to-b from-[#23201A] to-[#17161B] text-[#FFE4A3] shadow-[inset_0_1px_0_rgba(245,190,107,0.22),0_4px_14px_-6px_rgba(232,163,61,0.45)]'
                    : 'border-transparent text-[#8D97A8] hover:bg-white/[0.04] hover:text-[#E8ECF2]'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 ${active ? 'text-[#F5BE6B]' : 'text-[#6E788B]'}`}
                  strokeWidth={active ? 2.2 : 1.8}
                />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active mini-game with subtle ambient lighting */}
      <div
        key={activeGame}
        className="game-pop-in relative bg-[radial-gradient(85%_55%_at_50%_0%,rgba(232,163,61,0.06),transparent_70%)]"
      >
        {activeGame === 'draw-guess' && <DrawGuessGame />}
        {activeGame === 'carrom-board' && <CarromBoardGame />}
        {activeGame === 'puzzle' && <PuzzleGame />}
        {activeGame === 'snake-ladder' && <SnakeLadderGame />}
        {activeGame === 'plinko' && <PlinkoGame />}
        {activeGame === 'chess' && <ChessGame />}
        {activeGame === 'coin-flip' && <CoinFlipGame />}
        {activeGame === 'silk-catch' && <SilkCatchGame />}
        {activeGame === 'silk-snake' && <SilkSnakeGame />}
        {activeGame === 'web-whack' && <WebWhackGame />}
        {activeGame === 'spider-match' && <SpiderMatchGame />}
        {activeGame === 'orb-memory' && <OrbMemoryGame />}
        {activeGame === 'tic-tac-toe' && <TicTacToeGame />}
      </div>
    </section>
  );
}
