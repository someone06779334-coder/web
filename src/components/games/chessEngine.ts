export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export interface Piece {
  color: PieceColor;
  type: PieceType;
}
export type Board = Array<Array<Piece | null>>;
export interface Square {
  r: number;
  c: number;
}
export interface ChessMove {
  from: Square;
  to: Square;
  promotion?: PieceType;
  isCastle?: 'k' | 'q';
  capture?: Piece;
}
export interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface ChessState {
  board: Board;
  turn: PieceColor;
  castling: CastlingRights;
  lastMove: ChessMove | null;
}

const PIECE_VALUE: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

export function createInitialChessState(): ChessState {
  const backRow: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  const board: Board = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (let c = 0; c < 8; c++) {
    board[0][c] = { color: 'b', type: backRow[c] };
    board[1][c] = { color: 'b', type: 'p' };
    board[6][c] = { color: 'w', type: 'p' };
    board[7][c] = { color: 'w', type: backRow[c] };
  }
  return {
    board,
    turn: 'w',
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    lastMove: null,
  };
}

function cloneBoard(board: Board): Board {
  return board.map((row) => row.map((p) => (p ? { ...p } : null)));
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

export function findKing(board: Board, color: PieceColor): Square | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'k') return { r, c };
    }
  }
  return null;
}

export function isSquareAttacked(board: Board, target: Square, byColor: PieceColor): boolean {
  // Pawn attacks
  const pawnDir = byColor === 'w' ? 1 : -1;
  for (const dc of [-1, 1]) {
    const pr = target.r + pawnDir;
    const pc = target.c + dc;
    if (inBounds(pr, pc)) {
      const p = board[pr][pc];
      if (p && p.color === byColor && p.type === 'p') return true;
    }
  }
  // Knight attacks
  const knightSteps = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightSteps) {
    const nr = target.r + dr;
    const nc = target.c + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.color === byColor && p.type === 'n') return true;
    }
  }
  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = target.r + dr;
      const kc = target.c + dc;
      if (inBounds(kr, kc)) {
        const p = board[kr][kc];
        if (p && p.color === byColor && p.type === 'k') return true;
      }
    }
  }
  // Sliding orthogonals (rook/queen)
  const ortho = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of ortho) {
    let r = target.r + dr;
    let c = target.c + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }
  // Sliding diagonals (bishop/queen)
  const diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diag) {
    let r = target.r + dr;
    let c = target.c + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }
  return false;
}

export function isInCheck(board: Board, color: PieceColor): boolean {
  const king = findKing(board, color);
  if (!king) return false;
  return isSquareAttacked(board, king, color === 'w' ? 'b' : 'w');
}

function getPseudoMovesForSquare(state: ChessState, r: number, c: number): ChessMove[] {
  const { board, castling } = state;
  const p = board[r][c];
  if (!p) return [];
  const moves: ChessMove[] = [];
  const enemy: PieceColor = p.color === 'w' ? 'b' : 'w';

  if (p.type === 'p') {
    const dir = p.color === 'w' ? -1 : 1;
    const startRow = p.color === 'w' ? 6 : 1;
    const promoRow = p.color === 'w' ? 0 : 7;

    const r1 = r + dir;
    if (inBounds(r1, c) && !board[r1][c]) {
      moves.push({
        from: { r, c },
        to: { r: r1, c },
        promotion: r1 === promoRow ? 'q' : undefined,
      });
      const r2 = r + dir * 2;
      if (r === startRow && inBounds(r2, c) && !board[r2][c]) {
        moves.push({ from: { r, c }, to: { r: r2, c } });
      }
    }
    for (const dc of [-1, 1]) {
      const nc = c + dc;
      if (inBounds(r1, nc) && board[r1][nc]?.color === enemy) {
        moves.push({
          from: { r, c },
          to: { r: r1, c: nc },
          capture: board[r1][nc] ?? undefined,
          promotion: r1 === promoRow ? 'q' : undefined,
        });
      }
    }
  } else if (p.type === 'n') {
    const steps = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [dr, dc] of steps) {
      const nr = r + dr;
      const nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      const target = board[nr][nc];
      if (!target || target.color === enemy) {
        moves.push({ from: { r, c }, to: { r: nr, c: nc }, capture: target ?? undefined });
      }
    }
  } else if (p.type === 'b' || p.type === 'r' || p.type === 'q') {
    const dirs: Array<[number, number]> = [];
    if (p.type === 'b' || p.type === 'q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    if (p.type === 'r' || p.type === 'q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc)) {
        const target = board[nr][nc];
        if (!target) {
          moves.push({ from: { r, c }, to: { r: nr, c: nc } });
        } else {
          if (target.color === enemy) {
            moves.push({ from: { r, c }, to: { r: nr, c: nc }, capture: target });
          }
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (p.type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(nr, nc)) continue;
        const target = board[nr][nc];
        if (!target || target.color === enemy) {
          moves.push({ from: { r, c }, to: { r: nr, c: nc }, capture: target ?? undefined });
        }
      }
    }
    // Castling
    if (!isSquareAttacked(board, { r, c }, enemy)) {
      const homeRow = p.color === 'w' ? 7 : 0;
      if (r === homeRow && c === 4) {
        const canK = p.color === 'w' ? castling.wK : castling.bK;
        const canQ = p.color === 'w' ? castling.wQ : castling.bQ;
        if (
          canK &&
          !board[homeRow][5] &&
          !board[homeRow][6] &&
          board[homeRow][7]?.type === 'r' &&
          board[homeRow][7]?.color === p.color &&
          !isSquareAttacked(board, { r: homeRow, c: 5 }, enemy) &&
          !isSquareAttacked(board, { r: homeRow, c: 6 }, enemy)
        ) {
          moves.push({ from: { r, c }, to: { r: homeRow, c: 6 }, isCastle: 'k' });
        }
        if (
          canQ &&
          !board[homeRow][1] &&
          !board[homeRow][2] &&
          !board[homeRow][3] &&
          board[homeRow][0]?.type === 'r' &&
          board[homeRow][0]?.color === p.color &&
          !isSquareAttacked(board, { r: homeRow, c: 3 }, enemy) &&
          !isSquareAttacked(board, { r: homeRow, c: 2 }, enemy)
        ) {
          moves.push({ from: { r, c }, to: { r: homeRow, c: 2 }, isCastle: 'q' });
        }
      }
    }
  }

  return moves;
}

export function applyChessMove(state: ChessState, move: ChessMove): ChessState {
  const board = cloneBoard(state.board);
  const piece = board[move.from.r][move.from.c];
  if (!piece) return state;

  board[move.from.r][move.from.c] = null;
  board[move.to.r][move.to.c] = move.promotion
    ? { color: piece.color, type: move.promotion }
    : piece;

  if (move.isCastle === 'k') {
    const row = move.from.r;
    board[row][5] = board[row][7];
    board[row][7] = null;
  } else if (move.isCastle === 'q') {
    const row = move.from.r;
    board[row][3] = board[row][0];
    board[row][0] = null;
  }

  const castling: CastlingRights = { ...state.castling };
  if (piece.type === 'k') {
    if (piece.color === 'w') {
      castling.wK = false;
      castling.wQ = false;
    } else {
      castling.bK = false;
      castling.bQ = false;
    }
  }
  if (piece.type === 'r') {
    if (move.from.r === 7 && move.from.c === 0) castling.wQ = false;
    if (move.from.r === 7 && move.from.c === 7) castling.wK = false;
    if (move.from.r === 0 && move.from.c === 0) castling.bQ = false;
    if (move.from.r === 0 && move.from.c === 7) castling.bK = false;
  }
  if (move.to.r === 7 && move.to.c === 0) castling.wQ = false;
  if (move.to.r === 7 && move.to.c === 7) castling.wK = false;
  if (move.to.r === 0 && move.to.c === 0) castling.bQ = false;
  if (move.to.r === 0 && move.to.c === 7) castling.bK = false;

  return {
    board,
    turn: state.turn === 'w' ? 'b' : 'w',
    castling,
    lastMove: move,
  };
}

export function getLegalMovesForSquare(state: ChessState, r: number, c: number): ChessMove[] {
  const p = state.board[r][c];
  if (!p || p.color !== state.turn) return [];
  const pseudo = getPseudoMovesForSquare(state, r, c);
  return pseudo.filter((move) => {
    const next = applyChessMove(state, move);
    return !isInCheck(next.board, p.color);
  });
}

export function getAllLegalMoves(state: ChessState): ChessMove[] {
  const all: ChessMove[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (p && p.color === state.turn) {
        all.push(...getLegalMovesForSquare(state, r, c));
      }
    }
  }
  return all;
}

function evaluateBoard(board: Board, perspective: PieceColor): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const centerBonus = (3.5 - Math.abs(c - 3.5)) * 6 + (3.5 - Math.abs(r - 3.5)) * 4;
      const pawnAdvance = p.type === 'p' ? (p.color === 'w' ? (6 - r) * 8 : (r - 1) * 8) : 0;
      const val = PIECE_VALUE[p.type] + (p.type === 'k' ? 0 : centerBonus + pawnAdvance);
      score += p.color === perspective ? val : -val;
    }
  }
  return score;
}

export function pickBotMove(state: ChessState, difficulty: 'easy' | 'smart'): ChessMove | null {
  const legal = getAllLegalMoves(state);
  if (legal.length === 0) return null;
  if (difficulty === 'easy') {
    const captures = legal.filter((m) => Boolean(m.capture));
    if (captures.length > 0 && Math.random() < 0.65) {
      return captures[Math.floor(Math.random() * captures.length)];
    }
    return legal[Math.floor(Math.random() * legal.length)];
  }

  const aiColor = state.turn;
  let bestScore = -Infinity;
  let bestMoves: ChessMove[] = [];

  for (const move of legal) {
    const next = applyChessMove(state, move);
    const enemyMoves = getAllLegalMoves(next);
    let score = evaluateBoard(next.board, aiColor);

    if (enemyMoves.length === 0) {
      score = isInCheck(next.board, next.turn) ? 999999 : 0;
    } else {
      // One-ply opponent reply lookahead (pick opponent's strongest capture/eval)
      let worstReply = Infinity;
      const sample = enemyMoves.slice(0, 28);
      for (const reply of sample) {
        const afterReply = applyChessMove(next, reply);
        const evalVal = evaluateBoard(afterReply.board, aiColor);
        if (evalVal < worstReply) worstReply = evalVal;
      }
      if (worstReply < Infinity) score = worstReply;
    }

    if (score > bestScore + 2) {
      bestScore = score;
      bestMoves = [move];
    } else if (Math.abs(score - bestScore) <= 2) {
      bestMoves.push(move);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)] ?? legal[0];
}
