import { useEffect, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  applyChessMove,
  createInitialChessState,
  getAllLegalMoves,
  getLegalMovesForSquare,
  isInCheck,
  pickBotMove,
  type ChessMove,
  type ChessState,
  type Piece,
  type PieceColor,
  type Square,
} from './chessEngine.ts';

const GLYPHS: Record<PieceColor, Record<Piece['type'], string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

export function ChessGame() {
  const [state, setState] = useState<ChessState>(() => createInitialChessState());
  const [mode, setMode] = useState<'bot' | 'friend'>('bot');
  const [difficulty, setDifficulty] = useState<'easy' | 'smart'>('smart');
  const [selected, setSelected] = useState<Square | null>(null);
  const [capturedByW, setCapturedByW] = useState<Piece[]>([]);
  const [capturedByB, setCapturedByB] = useState<Piece[]>([]);

  const legalAll = useMemo(() => getAllLegalMoves(state), [state]);
  const inCheckNow = useMemo(() => isInCheck(state.board, state.turn), [state]);
  const isCheckmate = legalAll.length === 0 && inCheckNow;
  const isStalemate = legalAll.length === 0 && !inCheckNow;
  const isOver = isCheckmate || isStalemate;

  const selectedMoves = useMemo<ChessMove[]>(() => {
    if (!selected) return [];
    return getLegalMovesForSquare(state, selected.r, selected.c);
  }, [selected, state]);

  const executeMove = (move: ChessMove) => {
    if (move.capture) {
      if (state.turn === 'w') {
        setCapturedByW((prev) => [...prev, move.capture!]);
      } else {
        setCapturedByB((prev) => [...prev, move.capture!]);
      }
    }
    setState((prev) => applyChessMove(prev, move));
    setSelected(null);
  };

  // Bot plays Black automatically
  useEffect(() => {
    if (mode !== 'bot' || state.turn !== 'b' || isOver) return;
    const timer = window.setTimeout(() => {
      const move = pickBotMove(state, difficulty);
      if (move) {
        if (move.capture) {
          setCapturedByB((prev) => [...prev, move.capture!]);
        }
        setState((prev) => applyChessMove(prev, move));
      }
    }, 340);
    return () => window.clearTimeout(timer);
  }, [difficulty, isOver, mode, state]);

  const handleSquareClick = (r: number, c: number) => {
    if (isOver) return;
    if (mode === 'bot' && state.turn !== 'w') return;

    const matchingMove = selectedMoves.find((m) => m.to.r === r && m.to.c === c);
    if (matchingMove) {
      executeMove(matchingMove);
      return;
    }

    const piece = state.board[r][c];
    if (piece && piece.color === state.turn) {
      if (selected && selected.r === r && selected.c === c) {
        setSelected(null);
      } else {
        setSelected({ r, c });
      }
    } else {
      setSelected(null);
    }
  };

  const reset = () => {
    setState(createInitialChessState());
    setSelected(null);
    setCapturedByW([]);
    setCapturedByB([]);
  };

  const statusText = isCheckmate
    ? state.turn === 'w'
      ? mode === 'bot'
        ? 'Checkmate · Bot wins'
        : 'Checkmate · Gold (P2) wins'
      : mode === 'bot'
        ? 'Checkmate · You win!'
        : 'Checkmate · Red (P1) wins!'
    : isStalemate
      ? 'Stalemate · Draw'
      : state.turn === 'w'
        ? inCheckNow
          ? 'Red (White) in Check!'
          : mode === 'bot'
            ? 'Your turn (Red)'
            : 'P1 turn (Red)'
        : inCheckNow
          ? 'Gold (Black) in Check!'
          : mode === 'bot'
            ? 'Bot thinking…'
            : 'P2 turn (Gold)';

  return (
    <div className="flex flex-col gap-2.5 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className={inCheckNow || isCheckmate ? 'silk-text-glow font-semibold' : 'text-[#D6DCE5] font-medium'}>
          {statusText}
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-0.5 rounded-lg bg-[#0A0C12] p-0.5">
            {(['bot', 'friend'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  reset();
                }}
                className={`cursor-pointer rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  mode === m ? 'bg-[#1D212E] text-[#F5BE6B]' : 'text-[#8D97A8] hover:text-white'
                }`}
              >
                {m === 'bot' ? 'vs Bot' : 'vs Friend'}
              </button>
            ))}
          </div>

          {mode === 'bot' && (
            <div className="flex items-center gap-0.5 rounded-lg bg-[#0A0C12] p-0.5">
              {(['easy', 'smart'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`cursor-pointer rounded-md px-2 py-0.5 text-[11px] font-medium capitalize transition-colors ${
                    difficulty === d ? 'bg-[#1D212E] text-[#FFE4EA]' : 'text-[#8D97A8] hover:text-white'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={reset}
            aria-label="Restart chess"
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/14 bg-white/5 px-2 py-0.5 text-[11px] text-[#E8ECF2] hover:border-[#E8A33D]/55"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#0A0C12] p-2.5">
        {/* Captured by Bot/Black */}
        <div className="flex min-h-[18px] w-full max-w-[304px] items-center gap-0.5 overflow-hidden text-sm text-[#FF6B86]">
          {capturedByB.map((p, i) => (
            <span key={i}>{GLYPHS[p.color][p.type]}</span>
          ))}
        </div>

        {/* 8x8 Chessboard */}
        <div className="grid aspect-square w-full max-w-[304px] grid-cols-8 grid-rows-8 overflow-hidden rounded-lg border border-white/16">
          {state.board.map((row, r) =>
            row.map((piece, c) => {
              const isLight = (r + c) % 2 === 0;
              const isSel = selected?.r === r && selected?.c === c;
              const isLegal = selectedMoves.some((m) => m.to.r === r && m.to.c === c);
              const isLast =
                (state.lastMove?.from.r === r && state.lastMove?.from.c === c) ||
                (state.lastMove?.to.r === r && state.lastMove?.to.c === c);

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleSquareClick(r, c)}
                  aria-label={`Square ${String.fromCharCode(97 + c)}${8 - r}`}
                  className={`relative flex items-center justify-center text-[1.4rem] leading-none transition-colors sm:text-[1.55rem] ${
                    isSel
                      ? 'bg-[#FF2D55]/45'
                      : isLast
                        ? isLight
                          ? 'bg-[#5A4624]'
                          : 'bg-[#3D2F18]'
                        : isLight
                          ? 'bg-[#1D2230]'
                          : 'bg-[#10131C]'
                  } ${
                    !isOver && (mode === 'friend' || state.turn === 'w')
                      ? 'cursor-pointer hover:brightness-115'
                      : 'cursor-default'
                  }`}
                >
                  {isLegal && !piece && (
                    <span className="h-2.5 w-2.5 rounded-full bg-[#F5BE6B]/70" />
                  )}
                  {isLegal && piece && (
                    <span className="pointer-events-none absolute inset-0.5 rounded-full border-2 border-[#F5BE6B]/85" />
                  )}
                  {piece && (
                    <span
                      className={
                        piece.color === 'w'
                          ? 'text-[#FFE9EE] drop-shadow-[0_0_7px_rgba(255,45,85,0.9)]'
                          : 'text-[#F5BE6B] drop-shadow-[0_0_7px_rgba(245,190,107,0.65)]'
                      }
                    >
                      {GLYPHS[piece.color][piece.type]}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Captured by Player/White */}
        <div className="flex min-h-[18px] w-full max-w-[304px] items-center gap-0.5 overflow-hidden text-sm text-[#F5BE6B]">
          {capturedByW.map((p, i) => (
            <span key={i}>{GLYPHS[p.color][p.type]}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
