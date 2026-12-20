// Engine evaluation and move review. Positions (FEN text only) are sent to
// stockfish.online, a free Stockfish service.
const ENGINE_URL = "https://stockfish.online/api/s/v2.php";
const ENGINE_DEPTH = 12;   // the service allows up to 15
const VALUES = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 0 };

const GRADES = {
  brilliant: { label: "Brilliant", mark: "!!" },
  best: { label: "Best", mark: "★" },
  good: { label: "Good", mark: "✓" },
  inaccuracy: { label: "Inaccuracy", mark: "?!" },
  mistake: { label: "Mistake", mark: "?" },
  blunder: { label: "Blunder", mark: "??" },
};

// Forsyth-Edwards Notation of the position after `ply` half-moves.
function toFEN(position, ply, last) {
  const rows = [];
  for (let rank = 8; rank >= 1; rank--) {
    let row = "";
    let empty = 0;
    for (const file of FILES) {
      const piece = position.get(file + rank);
      if (!piece) { empty++; continue; }
      const letter = LETTERS[piece.type] || "P";
      row += (empty || "") + (piece.color === "white" ? letter : letter.toLowerCase());
      empty = 0;
    }
    rows.push(row + (empty || ""));
  }

  const unmoved = (square, type, color) => {
    const piece = position.get(square);
    return piece?.type === type && piece.color === color && !piece.moved;
  };
  let castling = "";
  for (const [color, rank, short, long] of [["white", 1, "K", "Q"], ["black", 8, "k", "q"]]) {
    if (!unmoved("e" + rank, "king", color)) continue;
    if (unmoved("h" + rank, "rook", color)) castling += short;
    if (unmoved("a" + rank, "rook", color)) castling += long;
  }

  let passed = "-";
  if (last && position.get(last.to)?.type === "pawn" && Math.abs(last.to[1] - last.from[1]) === 2) {
    passed = last.to[0] + (Number(last.from[1]) + Number(last.to[1])) / 2;
  }

  // The fifty-move counter is not tracked, so it is always sent as 0.
  return `${rows.join("/")} ${ply % 2 ? "b" : "w"} ${castling || "-"} ${passed} 0 ${Math.floor(ply / 2) + 1}`;
}

// The service allows only a handful of requests in quick succession, then
// refuses for about 10 seconds. So they go one at a time, and a failed one
// waits and tries again. A refusal reaches the browser as a network error.
let retryWait = 11000;
const ATTEMPTS = 4;
let onEngineWait = () => {};

const engineCache = new Map();   // FEN -> promise of a score
const engineQueue = [];
let engineBusy = false;

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchScore(fen) {
  const url = `${ENGINE_URL}?fen=${encodeURIComponent(fen)}&depth=${ENGINE_DEPTH}`;
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
      const data = await response.json();
      if (!data.success) throw new Error("engine refused the position");
      const line = data.continuation ? data.continuation.split(" ") : [];
      return { pawns: data.evaluation, mate: data.mate, best: data.bestmove.split(" ")[1], line };
    } catch (error) {
      if (attempt === ATTEMPTS || !navigator.onLine) throw error;
      onEngineWait();
      await pause(retryWait);
    }
  }
}

async function runQueue() {
  if (engineBusy) return;
  engineBusy = true;
  while (engineQueue.length) {
    const { fen, resolve, reject } = engineQueue.shift();
    await fetchScore(fen).then(resolve, reject);
  }
  engineBusy = false;
}

// Resolves to { pawns, mate, best, line }, scored from White's side. An urgent
// position (the one on screen) goes ahead of those waiting for a review.
function askEngine(fen, urgent = false) {
  const waiting = engineQueue.findIndex((job) => job.fen === fen);
  if (urgent && waiting > 0) engineQueue.unshift(...engineQueue.splice(waiting, 1));
  if (!engineCache.has(fen)) {
    const answer = new Promise((resolve, reject) => {
      engineQueue[urgent ? "unshift" : "push"]({ fen, resolve, reject });
    });
    engineCache.set(fen, answer);
    answer.catch(() => engineCache.delete(fen));
    runQueue();
  }
  return engineCache.get(fen);
}

// White's chance of winning, 0 to 100, using the curve Lichess publishes.
function winChance({ pawns, mate }) {
  if (mate) return mate > 0 ? 100 : 0;
  const centipawns = Math.max(-1000, Math.min(1000, pawns * 100));
  return 100 / (1 + Math.exp(-0.00368208 * centipawns));
}

// Material `color` can win by trading on `square`, cheapest attacker first.
function exchangeGain(position, square, color) {
  const order = (from) => (position.get(from).type === "king" ? 100 : VALUES[position.get(from).type]);
  const [from] = [...position.keys()]
    .filter((s) => position.get(s).color === color && isLegal(position, s, square, null))
    .sort((a, b) => order(a) - order(b));
  if (!from) return 0;
  const won = VALUES[position.get(square).type];
  return Math.max(0, won - exchangeGain(applyMove(position, from, square, null), square, opponent(color)));
}

// A piece (not a pawn) left where at least two points of material can be won.
function isSacrifice(position, from, to, last) {
  const piece = position.get(from);
  if (piece.type === "pawn" || piece.type === "king") return false;
  const taken = position.has(to) ? VALUES[position.get(to).type] : 0;
  const after = applyMove(position, from, to, last);
  return exchangeGain(after, to, opponent(piece.color)) - taken >= 2;
}

// Grades one move by how much winning chance the mover gave away.
// `before` and `after` are White's winning chances around the move.
function gradeMove({ color, before, after, playedBest, sacrifice }) {
  const mine = (chance) => (color === "white" ? chance : 100 - chance);
  const loss = playedBest ? 0 : mine(before) - mine(after);
  // Brilliant: a sound sacrifice in a game that was not already won.
  if (sacrifice && loss < 2 && mine(after) >= 45 && mine(before) <= 90) return "brilliant";
  if (playedBest) return "best";
  if (loss >= 20) return "blunder";
  if (loss >= 10) return "mistake";
  if (loss >= 5) return "inaccuracy";
  return "good";
}
