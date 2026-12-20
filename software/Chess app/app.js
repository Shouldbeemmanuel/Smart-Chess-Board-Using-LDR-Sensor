const BACK_RANK = ["rook", "knight", "bishop", "queen", "king", "bishop", "knight", "rook"];
// U+FE0E keeps the symbols flat text instead of emoji.
const SYMBOLS = {
  king: "\u265A\uFE0E",
  queen: "\u265B\uFE0E",
  rook: "\u265C\uFE0E",
  bishop: "\u265D\uFE0E",
  knight: "\u265E\uFE0E",
  pawn: "\u265F\uFE0E",
};

const evalBar = document.getElementById("eval");
const evalWhite = document.getElementById("eval-white");
const evalScore = document.getElementById("eval-score");
const movesBody = document.getElementById("moves");
const historyScroll = document.getElementById("history-scroll");

const board = document.getElementById("board");
const squaresLayer = document.getElementById("squares");
const piecesLayer = document.getElementById("pieces");
const statusText = document.getElementById("status");
const turnText = document.getElementById("turn");
const backButton = document.getElementById("back");
const forwardButton = document.getElementById("forward");
const analyseButton = document.getElementById("analyse");
const reviewButton = document.getElementById("review");
const analysisPanel = document.getElementById("analysis");
const report = document.getElementById("report");
const verdict = document.getElementById("verdict");
const tally = document.getElementById("tally");

const squares = {};        // "e2" -> square button
// timeline[0] is the start; timeline[n] is the position after n half-moves.
let timeline = [];
let viewing = 0;           // which entry of the timeline is on the board
let pieces = new Map();    // "e2" -> { type, color, moved, element }, as shown
let turn = "white";
let selected = null;
let drag = null;

// Screen position of a square: column 0 is file a, row 0 is rank 8.
function position(name) {
  return { col: FILES.indexOf(name[0]), row: 8 - Number(name[1]) };
}

function place(piece, name) {
  const { col, row } = position(name);
  piece.element.style.transform = `translate(${col * 100}%, ${row * 100}%)`;
}

function updateSquare(name) {
  const piece = pieces.get(name);
  squares[name].classList.toggle("movable", piece?.color === turn && atLatest());
  squares[name].setAttribute("aria-label", piece ? `${name}, ${piece.color} ${piece.type}` : `${name}, empty`);
}

const atLatest = () => viewing === timeline.length - 1;
const moveNumber = (ply) => `${Math.ceil(ply / 2)}${ply % 2 ? "." : "..."}`;

// "1-0", "0-1" or "½-½" once the game is over at `ply`, otherwise null.
function resultAt(ply) {
  const { position, last } = timeline[ply];
  const side = ply % 2 ? "black" : "white";
  if (hasLegalMove(position, side, last)) return null;
  if (!inCheck(position, side)) return "½-½";
  return side === "white" ? "0-1" : "1-0";
}

function drawBar(share, text, description) {
  evalWhite.style.height = `${share}%`;
  evalScore.textContent = text;
  evalBar.classList.toggle("black-ahead", share < 50);
  evalBar.setAttribute("aria-valuenow", Math.round(share));
  evalBar.setAttribute("aria-valuetext", description);
}

const signed = (number) => (number > 0 ? `+${number}` : `${number}`);
const scoreText = ({ pawns, mate }) => (mate ? `M${Math.abs(mate)}` : signed(Number(pawns.toFixed(1))));
const leader = (share) => (share > 50 ? "White is better" : share < 50 ? "Black is better" : "Level");

// Used only when the engine cannot be reached.
function drawMaterial() {
  let score = 0;
  for (const { type, color } of pieces.values()) score += color === "white" ? VALUES[type] : -VALUES[type];
  const share = 50 + 50 * Math.tanh(score / 6);
  drawBar(share, signed(score), `${leader(share)} on material, ${signed(score)}`);
}

// The engine's expected continuation, written in the usual notation.
function describeLine(entry, ply, moves) {
  let { position, last } = entry;
  const text = [];
  for (const move of moves.slice(0, 6)) {
    const from = move.slice(0, 2);
    const to = move.slice(2, 4);
    if (!position.has(from) || !isLegal(position, from, to, last)) break;
    text.push(notate(position, from, to, last));
    position = applyMove(position, from, to, last);
    last = { from, to };
  }
  return text;
}

// Scores the position on the board. Answers that arrive after the board has
// changed are dropped.
async function updateEvaluation() {
  const ply = viewing;
  const entry = timeline[ply];
  const current = () => viewing === ply && timeline[ply] === entry;
  const result = resultAt(ply);
  if (result) {
    const share = { "1-0": 100, "0-1": 0, "½-½": 50 }[result];
    drawBar(share, result, `Game over, ${result}`);
    analysisPanel.textContent = `Game over: ${result}`;
    return;
  }
  analysisPanel.textContent = "Engine is thinking…";
  evalScore.textContent = "…";
  try {
    const score = await askEngine(toFEN(entry.position, ply, entry.last), true);
    if (!current()) return;
    const share = winChance(score);
    const summary = score.mate
      ? `${score.mate > 0 ? "White" : "Black"} mates in ${Math.abs(score.mate)}`
      : `${leader(share)} (${scoreText(score)})`;
    drawBar(share, scoreText(score), summary);
    const [best, ...rest] = describeLine(entry, ply, score.line.length ? score.line : [score.best]);
    analysisPanel.textContent = `${summary}. Best move: ${best ?? "none"}.` +
      (rest.length ? ` Then: ${rest.join(" ")}` : "");
  } catch {
    if (!current()) return;
    drawMaterial();
    analysisPanel.textContent = "The engine could not be reached. The bar shows material only.";
  }
}

async function scorePosition(entry, ply, result) {
  if (result) return { chance: { "1-0": 100, "0-1": 0, "½-½": 50 }[result], best: null };
  const score = await askEngine(toFEN(entry.position, ply, entry.last));
  return { chance: winChance(score), best: score.best };
}

// Grades every move played so far.
async function reviewGame() {
  const game = timeline;
  const count = game.length;
  report.hidden = false;
  tally.replaceChildren();
  if (count === 1) {
    verdict.textContent = "Play some moves first.";
    return;
  }
  reviewButton.disabled = true;
  const results = game.map((_, ply) => resultAt(ply));
  const scores = [];
  try {
    for (let ply = 0; ply < count; ply++) {
      verdict.textContent = `Reviewing… ${ply + 1} of ${count} positions`;
      scores[ply] = await scorePosition(game[ply], ply, results[ply]);
      if (timeline !== game) return;   // the board was reset meanwhile
    }
    for (let ply = 1; ply < count; ply++) {
      const { position, last } = game[ply - 1];
      const { from, to } = game[ply].last;
      const best = scores[ply - 1].best;
      const bestMove = best && describeLine(game[ply - 1], ply - 1, [best])[0];
      const playedBest = bestMove === game[ply].san || results[ply] === (ply % 2 ? "1-0" : "0-1");
      game[ply].grade = gradeMove({
        color: ply % 2 ? "white" : "black",
        before: scores[ply - 1].chance,
        after: scores[ply].chance,
        playedBest,
        sacrifice: isSacrifice(position, from, to, last),
      });
      game[ply].better = playedBest ? null : bestMove;
    }
    renderHistory();
    markCurrentMove();
    renderReport();
  } catch {
    if (timeline !== game) return;
    verdict.textContent = "The review could not finish: the engine could not be reached. Try again.";
  } finally {
    reviewButton.disabled = false;
  }
}

// The comment on the move being viewed, and the count of each grade.
function renderReport() {
  const reviewed = timeline.filter((entry) => entry.grade);
  if (!reviewed.length) return;
  const { san, grade, better } = timeline[viewing];
  const missing = timeline.length - 1 - reviewed.length;
  verdict.textContent = grade
    ? `${moveNumber(viewing)} ${san}: ${GRADES[grade].label}.` + (better ? ` Best was ${better}.` : "")
    : "Click a move or use < and > to see its grade.";
  if (missing) verdict.textContent += ` ${missing} newer moves are not reviewed yet.`;
  tally.replaceChildren();
  for (const [key, { label, mark }] of Object.entries(GRADES)) {
    const row = tally.insertRow();
    const heading = document.createElement("th");
    heading.scope = "row";
    heading.textContent = `${mark} ${label}`;
    row.append(heading);
    for (const side of [1, 0]) {
      row.insertCell().textContent =
        timeline.filter((entry, ply) => entry.grade === key && ply % 2 === side).length;
    }
  }
}

// One row per move number: White's half-move, then Black's.
function renderHistory() {
  movesBody.replaceChildren();
  timeline.slice(1).forEach(({ san }, i) => {
    const ply = i + 1;
    if (ply % 2) {
      const number = document.createElement("th");
      number.scope = "row";
      number.textContent = moveNumber(ply);
      movesBody.insertRow().append(number);
    }
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = san;
    button.addEventListener("click", () => show(ply));
    const { grade } = timeline[ply];
    if (grade) {
      button.dataset.grade = grade;
      button.dataset.mark = GRADES[grade].mark;
      button.setAttribute("aria-label", `${san}, ${GRADES[grade].label}`);
    }
    movesBody.rows[movesBody.rows.length - 1].insertCell().append(button);
  });
}

// Scrolls the history only, never the page.
function markCurrentMove() {
  const buttons = movesBody.querySelectorAll("button");
  buttons.forEach((button, i) => button.toggleAttribute("aria-current", i + 1 === viewing));
  const current = buttons[viewing - 1];
  if (!current) {
    historyScroll.scrollTop = 0;
    return;
  }
  const box = historyScroll.getBoundingClientRect();
  const item = current.getBoundingClientRect();
  const header = historyScroll.querySelector("thead").offsetHeight;
  if (item.top < box.top + header) historyScroll.scrollTop -= box.top + header - item.top;
  else if (item.bottom > box.bottom) historyScroll.scrollTop += item.bottom - box.bottom;
}

// Puts the position after `ply` half-moves on the board.
function show(ply) {
  viewing = ply;
  drag = null;
  select(null);
  const { position, san } = timeline[ply];
  pieces = position;
  for (const element of piecesLayer.children) element.hidden = true;
  for (const [name, piece] of pieces) {
    piece.element.hidden = false;
    piece.element.classList.remove("dragging");
    piece.element.textContent = SYMBOLS[piece.type];
    place(piece, name);
  }
  turn = ply % 2 ? "black" : "white";
  const { last } = timeline[ply];
  if (hasLegalMove(pieces, turn, last)) {
    turnText.textContent = turn === "white" ? "White's turn" : "Black's turn";
    if (inCheck(pieces, turn)) turnText.textContent += " (check)";
  } else if (inCheck(pieces, turn)) {
    turnText.textContent = `Checkmate. ${turn === "white" ? "Black" : "White"} wins.`;
  } else {
    turnText.textContent = "Stalemate. The game is drawn.";
  }
  Object.keys(squares).forEach(updateSquare);
  updateEvaluation();
  renderReport();
  markCurrentMove();
  backButton.disabled = ply === 0;
  forwardButton.disabled = atLatest();
  statusText.textContent = ply ? `${moveNumber(ply)} ${san}` : "Starting position.";
  if (!atLatest()) statusText.textContent += " Go to the latest move to keep playing.";
}

function refuseOutOfTurn(piece) {
  if (piece && piece.color !== turn) statusText.textContent = `It is ${turn}'s turn.`;
}

function select(name) {
  if (selected) squares[selected].classList.remove("selected");
  selected = name;
  if (selected) squares[selected].classList.add("selected");
}

function explainRefusal(from, to) {
  const piece = pieces.get(from);
  if (piece.color !== turn) return refuseOutOfTurn(piece);
  statusText.textContent = `The ${piece.type} on ${from} cannot move to ${to}.`;
  if (inCheck(pieces, turn)) statusText.textContent += " Your king is in check.";
}

// Makes a move if the laws of chess allow it. Moves can only be made from the
// latest position, so looking back never loses history.
function movePiece(from, to) {
  const piece = pieces.get(from);
  const { last } = timeline[viewing];
  if (!atLatest() || !piece || piece.color !== turn || !isLegal(pieces, from, to, last)) return false;
  const san = notate(pieces, from, to, last);
  timeline.push({ position: applyMove(pieces, from, to, last), last: { from, to }, san });
  renderHistory();
  show(timeline.length - 1);
  return true;
}

// Click (or Enter) on a piece, then on the destination.
function choose(name) {
  if (!atLatest()) {
    statusText.textContent = "Go to the latest move to keep playing.";
    return;
  }
  if (selected && movePiece(selected, name)) select(null);
  else if (selected === name) select(null);
  else if (pieces.get(name)?.color === turn) select(name);
  else if (selected) {
    explainRefusal(selected, name);
    select(null);
  } else refuseOutOfTurn(pieces.get(name));
}

function addPiece(position, type, color, name) {
  const element = document.createElement("div");
  element.className = `piece ${color}`;
  piecesLayer.append(element);
  position.set(name, { type, color, moved: false, element });
}

function reset() {
  const position = new Map();
  piecesLayer.replaceChildren();
  [...FILES].forEach((file, i) => {
    addPiece(position, BACK_RANK[i], "white", `${file}1`);
    addPiece(position, "pawn", "white", `${file}2`);
    addPiece(position, "pawn", "black", `${file}7`);
    addPiece(position, BACK_RANK[i], "black", `${file}8`);
  });
  timeline = [{ position, last: null, san: null }];
  renderHistory();
  report.hidden = true;
  tally.replaceChildren();
  show(0);
  statusText.textContent = "Drag a piece, or click it and then click a square.";
}

function createBoard() {
  for (let rank = 8; rank >= 1; rank--) {
    [...FILES].forEach((file, col) => {
      const name = file + rank;
      const square = document.createElement("button");
      square.type = "button";
      square.className = (col + rank) % 2 ? "square dark" : "square";
      square.dataset.square = name;
      if (rank === 1) square.dataset.file = file;
      if (col === 0) square.dataset.rank = rank;
      // detail is 0 for keyboard clicks; mouse and touch are handled below.
      square.addEventListener("click", (event) => {
        if (event.detail === 0) choose(name);
      });
      squares[name] = square;
      squaresLayer.append(square);
    });
  }
}

function squareAt(x, y) {
  const box = board.getBoundingClientRect();
  const col = Math.floor((x - box.left) / (box.width / 8));
  const row = Math.floor((y - box.top) / (box.height / 8));
  if (col < 0 || col > 7 || row < 0 || row > 7) return null;
  return FILES[col] + (8 - row);
}

board.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || drag) return;
  const from = squareAt(event.clientX, event.clientY);
  if (!from) return;
  drag = { from, x: event.clientX, y: event.clientY, moved: false };
  board.setPointerCapture(event.pointerId);
});

board.addEventListener("pointermove", (event) => {
  const piece = drag && pieces.get(drag.from);
  if (!piece) return;
  // Small wobbles still count as a click.
  if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5) return;
  drag.moved = true;
  if (!atLatest()) return;
  if (piece.color !== turn) return refuseOutOfTurn(piece);
  select(null);
  const box = board.getBoundingClientRect();
  const half = box.width / 16;
  piece.element.classList.add("dragging");
  piece.element.style.transform =
    `translate(${event.clientX - box.left - half}px, ${event.clientY - box.top - half}px)`;
});

function endDrag(event) {
  if (!drag) return;
  const { from, moved } = drag;
  drag = null;
  const to = event.type === "pointerup" ? squareAt(event.clientX, event.clientY) : null;

  if (!moved) {
    if (to) choose(to);
    return;
  }
  const piece = pieces.get(from);
  if (!piece) return;
  piece.element.classList.remove("dragging");
  // A move that is not allowed slides back.
  if (!to || !movePiece(from, to)) {
    place(piece, from);
    if (!atLatest()) statusText.textContent = "Go to the latest move to keep playing.";
    else if (to && to !== from) explainRefusal(from, to);
  }
}

board.addEventListener("pointerup", endDrag);
board.addEventListener("pointercancel", endDrag);
document.getElementById("reset").addEventListener("click", reset);
analyseButton.addEventListener("click", () => {
  const on = analysisPanel.hidden;
  analysisPanel.hidden = !on;
  analyseButton.setAttribute("aria-pressed", on);
});
reviewButton.addEventListener("click", reviewGame);
onEngineWait = () => {
  const message = "The engine is busy (it limits how often it can be asked). Retrying…";
  analysisPanel.textContent = message;
  if (reviewButton.disabled) verdict.textContent = message;
};
backButton.addEventListener("click", () => show(viewing - 1));
forwardButton.addEventListener("click", () => show(viewing + 1));

createBoard();
reset();
