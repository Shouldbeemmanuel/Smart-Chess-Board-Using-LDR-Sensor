// The movement rules of chess and Standard Algebraic Notation (FIDE Laws of
// Chess, Article 3 and Appendix C). A position is a Map of square -> { type, color, moved }.
const FILES = "abcdefgh";
// Letters used in move notation; pawns have none.
const LETTERS = { king: "K", queen: "Q", rook: "R", bishop: "B", knight: "N", pawn: "" };
const SQUARES = [...FILES].flatMap((file) => [1, 2, 3, 4, 5, 6, 7, 8].map((rank) => file + rank));

const opponent = (color) => (color === "white" ? "black" : "white");

function offset(from, to) {
  return [FILES.indexOf(to[0]) - FILES.indexOf(from[0]), Number(to[1]) - Number(from[1])];
}

function pathClear(position, from, to) {
  const [files, ranks] = offset(from, to);
  const steps = Math.max(Math.abs(files), Math.abs(ranks));
  for (let i = 1; i < steps; i++) {
    const square = FILES[FILES.indexOf(from[0]) + Math.sign(files) * i] + (Number(from[1]) + Math.sign(ranks) * i);
    if (position.has(square)) return false;
  }
  return true;
}

// Whether the piece on `from` attacks `to`.
function attacks(position, from, to) {
  const { type, color } = position.get(from);
  const [files, ranks] = offset(from, to);
  const x = Math.abs(files);
  const y = Math.abs(ranks);
  if (!x && !y) return false;
  if (type === "pawn") return x === 1 && ranks === (color === "white" ? 1 : -1);
  if (type === "knight") return x * y === 2;
  if (type === "king") return x <= 1 && y <= 1;
  const straight = !x || !y;
  const diagonal = x === y;
  const shape = type === "rook" ? straight : type === "bishop" ? diagonal : straight || diagonal;
  return shape && pathClear(position, from, to);
}

function isAttacked(position, square, by) {
  return [...position].some(([from, piece]) => piece.color === by && attacks(position, from, square));
}

function inCheck(position, color) {
  const king = [...position].find(([, p]) => p.type === "king" && p.color === color);
  return Boolean(king) && isAttacked(position, king[0], opponent(color));
}

// `last` is the previous move, { from, to }, or null.
function isEnPassant(position, from, to, last) {
  const piece = position.get(from);
  if (piece.type !== "pawn" || position.has(to) || !last || !attacks(position, from, to)) return false;
  const passed = position.get(last.to);
  return passed?.type === "pawn" && passed.color !== piece.color &&
    Math.abs(offset(last.from, last.to)[1]) === 2 && last.to === to[0] + from[1];
}

// The rook's { from, to } if this king move is a legal castling, otherwise null.
function castlingRook(position, from, to) {
  const king = position.get(from);
  const rank = king.color === "white" ? "1" : "8";
  if (king.type !== "king" || king.moved || from !== "e" + rank) return null;
  if (to !== "g" + rank && to !== "c" + rank) return null;
  const short = to[0] === "g";
  const rookFrom = (short ? "h" : "a") + rank;
  const rook = position.get(rookFrom);
  if (rook?.type !== "rook" || rook.color !== king.color || rook.moved) return null;
  if (!pathClear(position, from, rookFrom)) return null;
  const rookTo = (short ? "f" : "d") + rank;
  if ([from, rookTo, to].some((square) => isAttacked(position, square, opponent(king.color)))) return null;
  return { from: rookFrom, to: rookTo };
}

// The position after a move, including castling, en passant and promotion
// (always to a queen).
function applyMove(position, from, to, last) {
  const next = new Map(position);
  const piece = position.get(from);
  const rook = castlingRook(position, from, to);
  if (rook) {
    next.set(rook.to, { ...next.get(rook.from), moved: true });
    next.delete(rook.from);
  }
  if (isEnPassant(position, from, to, last)) next.delete(last.to);
  const promotes = piece.type === "pawn" && (to[1] === "8" || to[1] === "1");
  next.delete(from);
  next.set(to, { ...piece, type: promotes ? "queen" : piece.type, moved: true });
  return next;
}

// A move by the laws of chess, apart from leaving the king in check.
function canMove(position, from, to, last) {
  const piece = position.get(from);
  const target = position.get(to);
  if (target?.color === piece.color) return false;
  if (piece.type !== "pawn") return attacks(position, from, to);
  if (attacks(position, from, to)) return Boolean(target) || isEnPassant(position, from, to, last);
  const [files, ranks] = offset(from, to);
  const forward = piece.color === "white" ? 1 : -1;
  const home = piece.color === "white" ? "2" : "7";
  if (files || target) return false;
  return ranks === forward || (ranks === 2 * forward && from[1] === home && pathClear(position, from, to));
}

function isLegal(position, from, to, last) {
  return (canMove(position, from, to, last) || Boolean(castlingRook(position, from, to))) &&
    !inCheck(applyMove(position, from, to, last), position.get(from).color);
}

function hasLegalMove(position, color, last) {
  return [...position].some(([from, piece]) =>
    piece.color === color && SQUARES.some((to) => isLegal(position, from, to, last)));
}

function notate(position, from, to, last) {
  const piece = position.get(from);
  const next = applyMove(position, from, to, last);
  let text;
  if (castlingRook(position, from, to)) {
    text = to[0] === "g" ? "O-O" : "O-O-O";
  } else {
    const capture = position.has(to) || isEnPassant(position, from, to, last);
    let origin = "";
    if (piece.type === "pawn") {
      if (capture) origin = from[0];
    } else {
      // Name the file, else the rank, else both, when a twin could also go there.
      const twins = [...position.keys()].filter((square) => {
        const other = position.get(square);
        return square !== from && other.type === piece.type && other.color === piece.color &&
          isLegal(position, square, to, last);
      });
      if (twins.length) {
        if (!twins.some((s) => s[0] === from[0])) origin = from[0];
        else if (!twins.some((s) => s[1] === from[1])) origin = from[1];
        else origin = from;
      }
    }
    text = LETTERS[piece.type] + origin + (capture ? "x" : "") + to;
    if (next.get(to).type !== piece.type) text += "=Q";
  }
  const enemy = opponent(piece.color);
  if (inCheck(next, enemy)) text += hasLegalMove(next, enemy, { from, to }) ? "+" : "#";
  return text;
}
