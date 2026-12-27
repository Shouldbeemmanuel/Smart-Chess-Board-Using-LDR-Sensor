// Sunfish chess engine, ported to JavaScript so it runs inside the app with no
// network. Based on Thomas Ahle's Sunfish (https://github.com/thomasahle/sunfish,
// GPL-3.0): a 120-square mailbox board, piece-square tables, and an MTD-bi
// search with a transposition table, null-move pruning and quiescence search.
//
// The board is always seen from the side to move (that side's pieces are
// upper case and move "up"). After each move the position is rotated.

const A1 = 91, H1 = 98, A8 = 21, H8 = 28;
const N = -10, E = 1, S = 10, W = -1;

const DIRECTIONS = {
  P: [N, N + N, N + W, N + E],
  N: [N + N + E, E + N + E, E + S + E, S + S + E, S + S + W, W + S + W, W + N + W, N + N + W],
  B: [N + E, S + E, S + W, N + W],
  R: [N, E, S, W],
  Q: [N, E, S, W, N + E, S + E, S + W, N + W],
  K: [N, E, S, W, N + E, S + E, S + W, N + W],
};

const PIECE = { P: 100, N: 280, B: 320, R: 479, Q: 929, K: 60000 };

const PST_ROWS = {
  P: [0, 0, 0, 0, 0, 0, 0, 0,
      78, 83, 86, 73, 102, 82, 85, 90,
      7, 29, 21, 44, 40, 31, 44, 7,
      -17, 16, -2, 15, 14, 0, 15, -13,
      -26, 3, 10, 9, 6, 1, 0, -23,
      -22, 9, 5, -11, -10, -2, 3, -19,
      -31, 8, -7, -37, -36, -14, 3, -31,
      0, 0, 0, 0, 0, 0, 0, 0],
  N: [-66, -53, -75, -75, -10, -55, -58, -70,
      -3, -6, 100, -36, 4, 62, -4, -14,
      10, 67, 1, 74, 73, 27, 62, -2,
      24, 24, 45, 37, 33, 41, 25, 17,
      -1, 5, 31, 21, 22, 35, 2, 0,
      -18, 10, 13, 22, 18, 15, 11, -14,
      -23, -15, 2, 0, 2, 0, -23, -20,
      -74, -23, -26, -24, -19, -35, -22, -69],
  B: [-59, -78, -82, -76, -23, -107, -37, -50,
      -11, 20, 35, -42, -39, 31, 2, -22,
      -9, 39, -32, 41, 52, -10, 28, -14,
      25, 17, 20, 34, 26, 25, 15, 10,
      13, 10, 17, 23, 17, 16, 0, 7,
      14, 25, 24, 15, 8, 25, 20, 15,
      19, 20, 11, 6, 7, 6, 20, 16,
      -7, 2, -15, -12, -14, -15, -10, -10],
  R: [35, 29, 33, 4, 37, 33, 56, 50,
      55, 29, 56, 67, 55, 62, 34, 60,
      19, 35, 28, 33, 45, 27, 25, 15,
      0, 5, 16, 13, 18, -4, -9, -6,
      -28, -35, -16, -21, -13, -29, -46, -30,
      -42, -28, -42, -25, -25, -35, -26, -46,
      -53, -38, -31, -26, -29, -43, -44, -53,
      -30, -24, -18, 5, -2, -18, -31, -32],
  Q: [6, 1, -8, -104, 69, 24, 88, 26,
      14, 32, 60, -10, 20, 76, 57, 24,
      -2, 43, 32, 60, 72, 63, 43, 2,
      1, -16, 22, 17, 25, 20, -13, -6,
      -14, -15, -2, -5, -1, -10, -20, -22,
      -30, -6, -13, -11, -16, -11, -16, -27,
      -36, -18, 0, -19, -15, -15, -21, -38,
      -39, -30, -31, -13, -31, -36, -34, -42],
  K: [4, 54, 47, -99, -99, 60, 83, -62,
      -32, 10, 55, 56, 56, 55, 10, 3,
      -62, 12, -57, 44, -67, 28, 37, -31,
      -55, 50, 11, -4, -19, 13, 0, -49,
      -55, -43, -52, -28, -51, -47, -8, -50,
      -47, -42, -43, -79, -64, -32, -29, -32,
      -4, 3, -14, -50, -57, -18, 13, 4,
      17, 30, -3, -14, 6, -1, 40, 18],
};

// Add the piece value and pad each 8x8 table out to the 120-square board.
const PST = {};
for (const k of Object.keys(PST_ROWS)) {
  const padded = new Array(20).fill(0);
  for (let r = 0; r < 8; r++) {
    padded.push(0);
    for (let c = 0; c < 8; c++) padded.push(PST_ROWS[k][r * 8 + c] + PIECE[k]);
    padded.push(0);
  }
  PST[k] = padded.concat(new Array(20).fill(0));
}

const MATE_LOWER = PIECE.K - 10 * PIECE.Q;
const MATE_UPPER = PIECE.K + 10 * PIECE.Q;
const QS_LIMIT = 219;
const EVAL_ROUGHNESS = 13;

const isUpper = (c) => c >= "A" && c <= "Z";
const isLower = (c) => c >= "a" && c <= "z";
const swapCase = (s) => {
  let out = "";
  for (const c of s) out += isUpper(c) ? c.toLowerCase() : isLower(c) ? c.toUpperCase() : c;
  return out;
};
const reverse = (s) => s.split("").reverse().join("");
const put = (board, i, p) => board.slice(0, i) + p + board.slice(i + 1);

class Position {
  // wc/bc: [queen-side-or-king-side flags] exactly as in Sunfish. ep and kp are
  // square indices (0 = none): en passant target, and the square the king
  // crossed while castling.
  constructor(board, score, wc, bc, ep, kp) {
    this.board = board;
    this.score = score;
    this.wc = wc;
    this.bc = bc;
    this.ep = ep;
    this.kp = kp;
    this._key = null;
  }

  get key() {
    if (this._key === null) {
      this._key = `${this.board}${this.wc[0] | 0}${this.wc[1] | 0}${this.bc[0] | 0}${this.bc[1] | 0}${this.ep},${this.kp}`;
    }
    return this._key;
  }

  *genMoves() {
    const { board, wc, ep, kp } = this;
    for (let i = 0; i < 120; i++) {
      const p = board[i];
      if (!isUpper(p)) continue;
      for (const d of DIRECTIONS[p]) {
        for (let j = i + d; ; j += d) {
          const q = board[j];
          if (q === " " || q === "\n" || isUpper(q)) break;
          if (p === "P") {
            if ((d === N || d === N + N) && q !== ".") break;
            if (d === N + N && (i < A1 + N || board[i + N] !== ".")) break;
            if (d === N + W || d === N + E) {
              if (q === "." && j !== ep && j !== kp && j !== kp - 1 && j !== kp + 1) break;
            }
            if (j >= A8 && j <= H8) {
              for (const prom of "NBRQ") yield [i, j, prom];
              break;
            }
          }
          yield [i, j, ""];
          if (p === "P" || p === "N" || p === "K" || isLower(q)) break;
          if (i === A1 && board[j + E] === "K" && wc[0]) yield [j + E, j + W, ""];
          if (i === H1 && board[j + W] === "K" && wc[1]) yield [j + W, j + E, ""];
        }
      }
    }
  }

  rotate(nullmove = false) {
    return new Position(
      swapCase(reverse(this.board)),
      -this.score,
      this.bc,
      this.wc,
      this.ep && !nullmove ? 119 - this.ep : 0,
      this.kp && !nullmove ? 119 - this.kp : 0,
    );
  }

  nullmove() {
    return this.rotate(true);
  }

  move([i, j, prom]) {
    const p = this.board[i];
    let board = put(this.board, j, p);
    board = put(board, i, ".");
    let wc = this.wc, bc = this.bc, ep = 0, kp = 0;
    const score = this.score + this.value([i, j, prom]);
    if (i === A1) wc = [false, wc[1]];
    if (i === H1) wc = [wc[0], false];
    if (j === A8) bc = [bc[0], false];
    if (j === H8) bc = [false, bc[1]];
    if (p === "K") {
      wc = [false, false];
      if (Math.abs(j - i) === 2) {
        kp = (i + j) / 2;
        board = put(board, j < i ? A1 : H1, ".");
        board = put(board, kp, "R");
      }
    }
    if (p === "P") {
      if (j >= A8 && j <= H8) board = put(board, j, prom);
      if (j - i === 2 * N) ep = i + N;
      if (j === this.ep) board = put(board, j + S, ".");
    }
    return new Position(board, score, wc, bc, ep, kp).rotate();
  }

  value([i, j, prom]) {
    const p = this.board[i], q = this.board[j];
    let score = PST[p][j] - PST[p][i];
    if (isLower(q)) score += PST[q.toUpperCase()][119 - j];
    if (Math.abs(j - this.kp) < 2) score += PST.K[119 - j];
    if (p === "K" && Math.abs(i - j) === 2) {
      score += PST.R[(i + j) / 2];
      score -= PST.R[j < i ? A1 : H1];
    }
    if (p === "P") {
      if (j >= A8 && j <= H8) score += PST[prom][j] - PST.P[j];
      if (j === this.ep) score += PST.P[119 - (j + S)];
    }
    return score;
  }
}

// ---- FEN <-> Sunfish ------------------------------------------------------

export function positionFromFEN(fen) {
  const [placement, active, castling, enPassant] = fen.trim().split(/\s+/);
  let board = " ".repeat(9) + "\n" + " ".repeat(9) + "\n";
  for (const row of placement.split("/")) {
    let line = " ";
    for (const c of row) line += /\d/.test(c) ? ".".repeat(Number(c)) : c;
    board += line + "\n";
  }
  board += " ".repeat(9) + "\n" + " ".repeat(9) + "\n";

  let score = 0;
  for (let i = 0; i < 120; i++) {
    const c = board[i];
    if (isUpper(c)) score += PST[c][i];
    else if (isLower(c)) score -= PST[c.toUpperCase()][119 - i];
  }
  const wc = [castling.includes("Q"), castling.includes("K")];
  const bc = [castling.includes("k"), castling.includes("q")];
  let ep = 0;
  if (enPassant && enPassant !== "-") {
    ep = A1 + "abcdefgh".indexOf(enPassant[0]) + S * (1 - Number(enPassant[1]));
  }
  const pos = new Position(board, score, wc, bc, ep, 0);
  return active === "b" ? pos.rotate() : pos;
}

// Sunfish square index -> "e4". `flip` is true when it is black to move.
function squareName(index, flip) {
  const i = flip ? 119 - index : index;
  const row = Math.floor(i / 10) - 2;
  const col = (i % 10) - 1;
  return "abcdefgh"[col] + (8 - row);
}

// ---- Search ----------------------------------------------------------------

class Searcher {
  constructor() {
    this.tpScore = new Map();
    this.tpMove = new Map();
    this.history = new Set();
    this.nodes = 0;
    this.deadline = Infinity;
  }

  bound(pos, gamma, depth, root) {
    if (++this.nodes % 2048 === 0 && Date.now() > this.deadline) throw new TimeUp();
    depth = Math.max(depth, 0);
    if (pos.score <= -MATE_LOWER) return -MATE_UPPER;

    if (!root && depth > 0 && this.history.has(pos.key)) return 0;

    const scoreKey = `${pos.key}|${depth}|${root | 0}`;
    const entry = this.tpScore.get(scoreKey) || { lower: -MATE_UPPER, upper: MATE_UPPER };
    if (entry.lower >= gamma && (!root || this.tpMove.get(pos.key) !== undefined)) return entry.lower;
    if (entry.upper < gamma) return entry.upper;

    let best = -MATE_UPPER;
    const consider = (move, score) => {
      if (score > best) best = score;
      if (best >= gamma) {
        if (move) this.tpMove.set(pos.key, move);
        return true;
      }
      return false;
    };

    search: {
      // Null move: let the opponent move twice. Skipped with only pawns left.
      if (depth > 0 && !root && /[RBNQ]/.test(pos.board)) {
        if (consider(null, -this.bound(pos.nullmove(), 1 - gamma, depth - 3, false))) break search;
      }
      // Quiescence: standing pat.
      if (depth === 0 && consider(null, pos.score)) break search;

      const killer = this.tpMove.get(pos.key);
      if (killer && (depth > 0 || pos.value(killer) >= QS_LIMIT)) {
        if (consider(killer, -this.bound(pos.move(killer), 1 - gamma, depth - 1, false))) break search;
      }

      const moves = [];
      for (const m of pos.genMoves()) moves.push([pos.value(m), m]);
      moves.sort((a, b) => b[0] - a[0]);
      for (const [val, m] of moves) {
        if (depth > 0 || val >= QS_LIMIT) {
          if (consider(m, -this.bound(pos.move(m), 1 - gamma, depth - 1, false))) break search;
        }
      }
    }

    // No move saves the king: checkmate or stalemate.
    if (best < gamma && best < 0 && depth > 0) {
      const isDead = (p) => {
        for (const m of p.genMoves()) if (p.value(m) >= MATE_LOWER) return true;
        return false;
      };
      let allDead = true;
      for (const m of pos.genMoves()) {
        if (!isDead(pos.move(m))) { allDead = false; break; }
      }
      if (allDead) best = isDead(pos.nullmove()) ? -MATE_UPPER : 0;
    }

    if (best >= gamma) this.tpScore.set(scoreKey, { lower: best, upper: entry.upper });
    else this.tpScore.set(scoreKey, { lower: entry.lower, upper: best });
    return best;
  }

  // Iterative deepening with MTD-bi. Returns the move from the last depth that
  // finished before the time ran out.
  search(pos, { maxDepth, timeMs }) {
    this.nodes = 0;
    this.tpScore.clear();
    this.deadline = Date.now() + timeMs;
    let gamma = 0;
    let result = null;
    try {
      for (let depth = 1; depth <= maxDepth; depth++) {
        let lower = -MATE_UPPER, upper = MATE_UPPER;
        while (lower < upper - EVAL_ROUGHNESS) {
          const score = this.bound(pos, gamma, depth, true);
          if (score >= gamma) {
            lower = score;
            const move = this.tpMove.get(pos.key);
            if (move) result = { move, score, depth };
          }
          if (score < gamma) upper = score;
          gamma = Math.floor((lower + upper + 1) / 2);
        }
      }
    } catch (e) {
      if (!(e instanceof TimeUp)) throw e;
    }
    return result;
  }
}

class TimeUp extends Error {}

/**
 * Best move for a FEN position.
 * @param {string} fen
 * @param {{maxDepth?: number, timeMs?: number, history?: string[]}} options
 *   history: earlier positions' keys are not needed; pass FENs to avoid repeating.
 * @returns {{from: string, to: string, promotion?: string, score: number, depth: number} | null}
 */
export function bestMove(fen, { maxDepth = 8, timeMs = 1000, history = [] } = {}) {
  const pos = positionFromFEN(fen);
  const flip = fen.trim().split(/\s+/)[1] === "b";
  const searcher = new Searcher();
  for (const h of history) searcher.history.add(positionFromFEN(h).key);
  const found = searcher.search(pos, { maxDepth, timeMs });
  if (!found) return null;
  const [i, j, prom] = found.move;
  const out = { from: squareName(i, flip), to: squareName(j, flip), score: found.score, depth: found.depth };
  if (prom) out.promotion = prom.toLowerCase();
  return out;
}
