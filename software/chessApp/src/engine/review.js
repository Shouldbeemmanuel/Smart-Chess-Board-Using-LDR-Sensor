// Position evaluation and game review, all done on the device by Sunfish.
import { Chess } from "chess.js";
import { bestMove } from "./sunfish.js";

const MATE_SCORE = 10000;       // what a checkmate counts as, in centipawns
const MATE_THRESHOLD = 50000;   // Sunfish scores at or above this mean a forced mate
const CLAMP = 1000;             // evaluations are capped at +-10 pawns for the maths

// Every label a move can get, best first. Colours are used by the screens.
export const LABELS = [
  { name: "Brilliant", color: "#26c9c3" },
  { name: "Great", color: "#5b8def" },
  { name: "Excellent", color: "#6fcf97" },
  { name: "Good", color: "#a6d97a" },
  { name: "Inaccuracy", color: "#f2c94c" },
  { name: "Mistake", color: "#f2994a" },
  { name: "Blunder", color: "#eb5757" },
];

// Centipawns lost compared with the engine's best move, up to each limit.
const LOSS_LIMITS = [
  [25, "Excellent"],
  [60, "Good"],
  [120, "Inaccuracy"],
  [250, "Mistake"],
  [Infinity, "Blunder"],
];

export const colorOfLabel = (name) => LABELS.find((l) => l.name === name)?.color ?? "#9da7b3";
export const labelFor = (loss) => LOSS_LIMITS.find(([max]) => loss <= max)[1];

/**
 * Name a move. Everything is in centipawns from the mover's point of view.
 *  - Brilliant: a near-best move that gives up material (a piece the opponent can take)
 *    while the player was not already winning easily, and is not losing afterwards.
 *  - Great: a near-best move that checkmates, or that punishes the opponent's last
 *    move when that move was a mistake.
 *  - otherwise by how much worse it was than the best move.
 */
export function classify({ loss, sacrifice = false, checkmate = false, prevLoss = 0, before = 0, after = 0 }) {
  const nearBest = loss <= 10;
  if (nearBest && sacrifice && before < 300 && after > -50) return "Brilliant";
  if (nearBest && (checkmate || prevLoss >= 150)) return "Great";
  return labelFor(loss);
}

// Chance of winning, 0-100, for a score in centipawns (from the player's side).
export const winPercent = (cp) => {
  const c = Math.max(-CLAMP, Math.min(CLAMP, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);
};

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

function sanFor(fen, move) {
  if (!move) return null;
  try {
    return new Chess(fen).move({ from: move.from, to: move.to, promotion: move.promotion }).san;
  } catch {
    return null;
  }
}

/**
 * Evaluate a position. `cp` is always from White's point of view.
 * @returns {{cp: number, mate: boolean, best: string|null, over: boolean}}
 */
export function evaluateFen(fen, { maxDepth = 4, timeMs = 500 } = {}) {
  const game = new Chess(fen);
  if (game.isCheckmate()) return { cp: game.turn() === "w" ? -MATE_SCORE : MATE_SCORE, mate: true, best: null, over: true };
  if (game.isDraw() || game.isStalemate()) return { cp: 0, mate: false, best: null, over: true };

  const found = bestMove(fen, { maxDepth, timeMs });
  if (!found) return { cp: 0, mate: false, best: null, over: false };
  const mate = Math.abs(found.score) >= MATE_THRESHOLD;
  const side = game.turn() === "w" ? 1 : -1;
  const cp = mate ? side * Math.sign(found.score) * MATE_SCORE : side * found.score;
  return { cp, mate, best: sanFor(fen, found), over: false };
}

const accuracyFor = (before, after) => {
  const drop = Math.max(0, before - after);
  return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669));
};

const pause = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Review a game, one position at a time.
 * @param {string[]} sans moves in SAN, from the start position
 * @param {{onProgress?: (done: number, total: number) => void, isCancelled?: () => boolean,
 *          maxDepth?: number, timeMs?: number, cache?: Map<string, object>}} options
 *   cache: evaluations by FEN, so reviewing a longer version of the same game only
 *   searches the new positions.
 */
export async function reviewGame(sans, { onProgress, isCancelled, maxDepth = 4, timeMs = 400, cache = new Map() } = {}) {
  const game = new Chess();
  const fens = [game.fen()];
  const played = [];
  for (const san of sans) {
    const mover = game.turn();
    const move = game.move(san);
    // Could the opponent now take the piece that just moved?
    const attacked = game.moves({ verbose: true }).some((m) => m.to === move.to && m.captured);
    played.push({
      color: mover,
      san,
      sacrifice: attacked && "nbrq".includes(move.piece) && VALUE[move.piece] - (VALUE[move.captured] ?? 0) >= 2,
      checkmate: game.isCheckmate(),
    });
    fens.push(game.fen());
  }

  const evals = [];
  for (let i = 0; i < fens.length; i++) {
    if (isCancelled?.()) return null;
    const key = `${fens[i]}|${maxDepth}|${timeMs}`;
    if (!cache.has(key)) {
      cache.set(key, evaluateFen(fens[i], { maxDepth, timeMs }));
      await pause();
    }
    evals.push(cache.get(key));
    onProgress?.(i + 1, fens.length);
  }

  const moves = [];
  played.forEach((p, i) => {
    const sign = p.color === "w" ? 1 : -1;
    const before = sign * evals[i].cp;      // how good it was for the mover before moving
    const after = sign * evals[i + 1].cp;   // ... and after
    const loss = Math.max(0, before - after);
    moves.push({
      ply: i + 1,
      san: p.san,
      color: p.color,
      loss,
      label: classify({
        loss,
        sacrifice: p.sacrifice,
        checkmate: p.checkmate,
        prevLoss: i > 0 ? moves[i - 1].loss : 0,
        before,
        after,
      }),
      accuracy: accuracyFor(winPercent(before), winPercent(after)),
      best: evals[i].best,
    });
  });

  const side = (color) => {
    const mine = moves.filter((m) => m.color === color);
    const counts = {};
    for (const l of LABELS) counts[l.name] = mine.filter((m) => m.label === l.name).length;
    const accuracy = mine.length ? mine.reduce((sum, m) => sum + m.accuracy, 0) / mine.length : null;
    return { accuracy, counts };
  };

  return { moves, evals, white: side("w"), black: side("b") };
}
