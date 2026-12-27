// Run with: node src/engine/review.test.mjs
import assert from "node:assert/strict";
import { classify, evaluateFen, reviewGame, winPercent } from "./review.js";
import { parseReading } from "../board/parse.js";

// Evaluation sign: positive = good for White, whoever is to move.
const up = evaluateFen("4k3/8/8/8/8/8/8/Q3K3 w - - 0 1", { maxDepth: 3, timeMs: 500 });
const upBlackToMove = evaluateFen("4k3/8/8/8/8/8/8/Q3K3 b - - 0 1", { maxDepth: 3, timeMs: 500 });
assert.ok(up.cp > 500 && upBlackToMove.cp > 500, `queen up should favour White: ${up.cp}, ${upBlackToMove.cp}`);
const down = evaluateFen("q3k3/8/8/8/8/8/8/4K3 w - - 0 1", { maxDepth: 3, timeMs: 500 });
assert.ok(down.cp < -500, `queen down should favour Black: ${down.cp}`);
console.log("ok  evaluation sign", up.cp, upBlackToMove.cp, down.cp);

const mated = evaluateFen("rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3", { maxDepth: 2, timeMs: 200 });
assert.equal(mated.over, true);
assert.ok(mated.mate && mated.cp < 0, "checkmate of White is a loss for White");
console.log("ok  checkmate scored");

const mateIn1 = evaluateFen("6k1/5ppp/8/8/8/8/8/R3K3 w Q - 0 1", { maxDepth: 3, timeMs: 500 });
assert.ok(mateIn1.mate && mateIn1.cp > 0 && mateIn1.best === "Ra8#", `mate in 1: ${JSON.stringify(mateIn1)}`);
console.log("ok  finds mate in 1 as", mateIn1.best);

assert.ok(winPercent(0) === 50 && winPercent(300) > 70 && winPercent(-300) < 30);

// Fool's mate: 2.g4 throws the game away, and 2...Qh4# is the best move.
const progress = [];
const review = await reviewGame(["f3", "e5", "g4", "Qh4#"], { onProgress: (d, t) => progress.push([d, t]) });
const byMove = Object.fromEntries(review.moves.map((m) => [m.san, m]));
assert.equal(byMove["g4"].label, "Blunder", JSON.stringify(byMove["g4"]));
assert.equal(byMove["Qh4#"].label, "Great", JSON.stringify(byMove["Qh4#"])); // mates, and punishes g4
assert.ok(["Excellent", "Great"].includes(byMove["e5"].label), JSON.stringify(byMove["e5"]));
assert.ok(review.white.accuracy < review.black.accuracy, "White played worse than Black");
assert.deepEqual(progress.at(-1), [5, 5]);
console.log("ok  fool's mate review:", review.moves.map((m) => `${m.san}=${m.label}`).join(", "));
console.log(`    accuracy white ${review.white.accuracy.toFixed(0)} black ${review.black.accuracy.toFixed(0)}`);

// Labels, by rule.
assert.equal(classify({ loss: 0 }), "Excellent");
assert.equal(classify({ loss: 40 }), "Good");
assert.equal(classify({ loss: 90 }), "Inaccuracy");
assert.equal(classify({ loss: 200 }), "Mistake");
assert.equal(classify({ loss: 400 }), "Blunder");
assert.equal(classify({ loss: 5, sacrifice: true, before: 20, after: 10 }), "Brilliant");
assert.equal(classify({ loss: 5, sacrifice: true, before: 900, after: 900 }), "Excellent", "not brilliant when already winning");
assert.equal(classify({ loss: 5, sacrifice: true, before: 20, after: -300 }), "Excellent", "not brilliant when it loses");
assert.equal(classify({ loss: 80, sacrifice: true, before: 20, after: -60 }), "Inaccuracy", "a bad sacrifice is not brilliant");
assert.equal(classify({ loss: 5, prevLoss: 300 }), "Great", "punishing a mistake");
assert.equal(classify({ loss: 5, checkmate: true }), "Great");
assert.equal(classify({ loss: 80, prevLoss: 300 }), "Inaccuracy");
console.log("ok  label rules");

// A real sacrifice is detected: 1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.Ng5 d5 5.exd5 Nxd5 6.Nxf7 (knight given up).
const sac = await reviewGame(["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6", "Ng5", "d5", "exd5", "Nxd5", "Nxf7"], { timeMs: 200 });
console.log("    Nxf7 labelled:", sac.moves.at(-1).label, "(loss", sac.moves.at(-1).loss + ")");

// The cache means a longer game only searches the new positions.
const cache = new Map();
await reviewGame(["e4", "e5"], { cache, timeMs: 100 });
const before = cache.size;
await reviewGame(["e4", "e5", "Nf3"], { cache, timeMs: 100 });
assert.equal(cache.size, before + 1, "only the new position was searched");
console.log("ok  review cache");

// Cancelling stops the review.
assert.equal(await reviewGame(["e4", "e5"], { isCancelled: () => true }), null);

// Sensor lines.
assert.deepEqual(parseReading("52341,80.1%"), { raw: 52341, percent: 80.1, occupied: false });
assert.equal(parseReading("8000,12.2%").occupied, true);
assert.equal(parseReading("ESP started"), null);
assert.equal(parseReading("70000,10%"), null);
console.log("ok  sensor line parsing");
console.log("all review tests passed");
