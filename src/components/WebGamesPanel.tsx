import { useState } from 'react';
import { Gamepad2, X } from 'lucide-react';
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

const GAMES: Array<{ id: GameId; label: string }> = [
  { id: 'draw-guess', label: 'Draw vs Web' },
  { id: 'carrom-board', label: 'Carrom Board' },
  { id: 'puzzle', label: 'Puzzle' },
  { id: 'snake-ladder', label: 'Snake & Ladder' },
  { id: 'plinko', label: 'Plinko' },
  { id: 'chess', label: 'Chess' },
  { id: 'coin-flip', label: 'Coin Flip' },
  { id: 'silk-catch', label: 'Silk Catch' },
  { id: 'silk-snake', label: 'Silk Snake' },
  { id: 'web-whack', label: 'Web Whack' },
  { id: 'spider-match', label: 'Spider Match' },
  { id: 'orb-memory', label: 'Orb Memory' },
  { id: 'tic-tac-toe', label: 'Tic-Tac-Toe' },
];

interface WebGamesPanelProps {
  onClose: () => void;
}

export function WebGamesPanel({ onClose }: WebGamesPanelProps) {
  const [activeGame, setActiveGame] = useState<GameId>('draw-guess');

  return (
    <section
      aria-label="Web Games Arcade"
      className="silk-weave-in relative mb-3 w-full overflow-hidden rounded-2xl border border-[#E8A33D]/38 bg-[#0E1019]/95 shadow-[0_24px_64px_-22px_rgba(0,0,0,0.88),0_0_26px_-10px_rgba(232,163,61,0.28)] backdrop-blur-md"
    >
      {/* Header bar */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Gamepad2 className="h-4 w-4 text-[#F5BE6B]" />
          <span className="font-display text-sm font-semibold tracking-tight text-[#F8FAFC]">
            Web Games
          </span>
          <span className="text-xs text-[#8D97A8]">· {GAMES.length} games</span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#98A2B3] transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
          aria-label="Close Web Games"
          title="Close Web Games"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable single-row game tabs */}
      <div className="silk-scroll overflow-x-auto border-b border-white/8 bg-[#0A0C12]/65 px-3 py-2">
        <div className="flex w-max items-center gap-1" role="tablist" aria-label="Choose a game">
          {GAMES.map((game) => {
            const active = activeGame === game.id;
            return (
              <button
                key={game.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveGame(game.id)}
                className={`cursor-pointer whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D] ${
                  active ? 'bg-[#1D212E] text-[#F5BE6B]' : 'text-[#8D97A8] hover:text-[#E8ECF2]'
                }`}
              >
                {game.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active mini-game */}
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
    </section>
  );
}
