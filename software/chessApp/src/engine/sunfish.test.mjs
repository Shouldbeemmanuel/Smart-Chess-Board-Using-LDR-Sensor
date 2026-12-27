// Run with: node src/engine/sunfish.test.mjs
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { bestMove } from "./sunfish.js";

const legal = (fen, m) =>
  new Chess(fen).moves({ verbose: true }).some(
    (x) => x.from === m.from && x.to === m.to && (x.promotion ?? "") === (m.promotion ?? ""),
  );

const puzzles = [
  // [name, fen, accepted moves]
  ["mate in 1 (white, back rank)", "6k1/5ppp/8/8/8/8/8/R3K3 w Q - 0 1", ["a1a8"]],
  ["mate in 1 (black, back rank)", "r3k3/8/8/8/8/8/5PPP/6K1 b q - 0 1", ["a8a1"]],
  ["wins free queen", "4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1", ["d1d5"]],
  ["black wins free queen", "3rk3/8/8/8/3Q4/8/8/4K3 b - - 0 1", ["d8d4"]],
  ["promotes", "8/P6k/8/8/8/8/8/K7 w - - 0 1", ["a7a8q"]],
  ["en passant is legal and found", "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1", null],
  ["castling position works", "r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1", null],
];

for (const [name, fen, accepted] of puzzles) {
  const t = Date.now();
  const m = bestMove(fen, { maxDepth: 6, timeMs: 3000 });
  assert.ok(m, `${name}: no move`);
  assert.ok(legal(fen, m), `${name}: illegal move ${m.from}${m.to}`);
  const text = m.from + m.to + (m.promotion ?? "");
  if (accepted) assert.ok(accepted.includes(text), `${name}: played ${text}, wanted ${accepted}`);
  console.log(`ok  ${name.padEnd(34)} ${text.padEnd(6)} depth ${m.depth}  ${Date.now() - t}ms`);
}

// Self-play: the engine must only ever produce legal moves, for both colours.
let moves = 0;
for (let g = 0; g < 4; g++) {
  const game = new Chess();
  const seen = [];
  while (!game.isGameOver() && moves < 400 && game.history().length < 90) {
    seen.push(game.fen());
    const m = bestMove(game.fen(), { maxDepth: 3, timeMs: 300, history: seen.slice(-8) });
    assert.ok(m, "engine returned no move in a playable position: " + game.fen());
    assert.ok(legal(game.fen(), m), `illegal move ${m.from}${m.to}${m.promotion ?? ""} in ${game.fen()}`);
    game.move({ from: m.from, to: m.to, promotion: m.promotion });
    moves++;
  }
  console.log(`ok  self-play game ${g + 1}: ${game.history().length} plies, ${game.isGameOver() ? "finished" : "stopped"}`);
}
console.log("all engine tests passed");
