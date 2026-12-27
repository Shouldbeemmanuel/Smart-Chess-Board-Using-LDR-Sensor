import { Chess } from "chess.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Board from "../components/Board";
import { MoveCounts, MovesTable } from "../components/MovesTable";
import { useBoardLink } from "../board/useBoardLink";
import { OCCUPIED_BELOW_PERCENT } from "../board/parse";
import { LABELS, reviewGame } from "../engine/review";
import { bestMove } from "../engine/sunfish";
import { Button, colors, EvalBar, ui } from "../ui";

// Search limits per level. Sunfish stops at whichever comes first.
const LEVELS = {
  Easy: { maxDepth: 2, timeMs: 300 },
  Medium: { maxDepth: 4, timeMs: 1000 },
  Hard: { maxDepth: 8, timeMs: 3000 },
};

const BAR_WIDTH = 30;
const GAP = 8;

function outcome(game) {
  if (game.isCheckmate()) return `Checkmate. ${game.turn() === "w" ? "Black" : "White"} wins.`;
  if (game.isStalemate()) return "Draw by stalemate.";
  if (game.isThreefoldRepetition()) return "Draw by repetition.";
  if (game.isInsufficientMaterial()) return "Draw: not enough material.";
  if (game.isDraw()) return "Draw.";
  return null;
}

// mode "computer": you against Sunfish.
// mode "board": the smart board is connected; moves are still entered on screen
// until the board can report which squares changed.
export default function GameScreen({ mode, onHome, onGameReview }) {
  const vsComputer = mode === "computer";
  const { width } = useWindowDimensions();
  const size = Math.min(width - 24, 480);
  const boardSize = size - BAR_WIDTH - GAP;

  const [game, setGame] = useState(() => new Chess());
  const [human, setHuman] = useState("w");
  const [level, setLevel] = useState("Medium");
  const [selected, setSelected] = useState(null);
  const [thinking, setThinking] = useState(false);
  const [promotion, setPromotion] = useState(null); // { from, to }
  const [ended, setEnded] = useState(false);        // resigned or stopped by the player
  const [view, setView] = useState(null);           // null = latest position, else a ply number
  const [review, setReview] = useState(null);       // { sans, result } from reviewGame
  const [progress, setProgress] = useState(null);   // [done, total] while a review runs
  const job = useRef(0);
  const reviewJob = useRef(0);
  const reviewCache = useRef(new Map());

  const link = useBoardLink(mode === "board");

  // chess.js games are mutable, so keep one object and bump a counter to redraw.
  const [version, redraw] = useState(0);
  const apply = useCallback((fn) => { fn(); redraw((n) => n + 1); }, []);

  const san = game.history();
  const total = san.length;
  const sanKey = san.join(" ");
  const result = outcome(game);
  const over = !!result || ended;
  const humanTurn = !vsComputer || game.turn() === human;

  // Which position is on the board: the latest, or an earlier one picked with the arrows.
  const viewPly = view === null || view > total ? total : view;
  const atLatest = viewPly === total;
  const fens = useMemo(() => {
    const replay = new Chess();
    const out = [replay.fen()];
    for (const m of san) { replay.move(m); out.push(replay.fen()); }
    return out;
  }, [sanKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = atLatest ? game : new Chess(fens[viewPly]);

  // Let the engine answer whenever it is its turn.
  useEffect(() => {
    if (!vsComputer || over || humanTurn) return undefined;
    const mine = ++job.current;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setThinking(true);
    // Yield first so "thinking" is drawn before the search blocks the JS thread.
    const timer = setTimeout(() => {
      const history = fens.slice(-8);
      const found = bestMove(game.fen(), { ...LEVELS[level], history });
      if (mine !== job.current) return;
      const legal = game.moves({ verbose: true });
      const choice =
        legal.find((m) => found && m.from === found.from && m.to === found.to && (m.promotion ?? "") === (found.promotion ?? "")) ??
        legal[0];
      apply(() => game.move({ from: choice.from, to: choice.to, promotion: choice.promotion }));
      setThinking(false);
    }, 60);
    return () => clearTimeout(timer);
  }, [vsComputer, game, version, over, humanTurn, level, apply]); // eslint-disable-line react-hooks/exhaustive-deps

  const targets = useMemo(
    () => (selected && humanTurn && atLatest ? game.moves({ square: selected, verbose: true }).map((m) => m.to) : []),
    [selected, humanTurn, atLatest, game, version], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const board = shown.board();
  const lastMove = viewPly > 0 ? game.history({ verbose: true })[viewPly - 1] : undefined;
  let checkSquare = null;
  if (shown.inCheck()) {
    for (const row of board) for (const p of row) if (p && p.type === "k" && p.color === shown.turn()) checkSquare = p.square;
  }

  // How much of the review still matches the game (moves may have been added or undone).
  let valid = 0;
  if (review) while (valid < review.sans.length && valid < total && review.sans[valid] === san[valid]) valid++;
  const info = (ply) => (review && ply <= valid ? review.result.moves[ply - 1] : null);
  const evaluation = review && viewPly <= valid ? review.result.evals[viewPly] : null;
  const counts = { w: {}, b: {} };
  for (const l of LABELS) { counts.w[l.name] = 0; counts.b[l.name] = 0; }
  for (let ply = 1; ply <= valid; ply++) {
    const m = review.result.moves[ply - 1];
    counts[m.color][m.label]++;
  }

  function play(from, to, promo) {
    apply(() => game.move({ from, to, promotion: promo }));
    setSelected(null);
  }

  function onSquare(name) {
    if (over || !humanTurn || thinking || !atLatest) return;
    const piece = game.get(name);
    if (selected && targets.includes(name)) {
      const isPromotion = game.moves({ square: selected, verbose: true }).some((m) => m.to === name && m.promotion);
      if (isPromotion) setPromotion({ from: selected, to: name });
      else play(selected, name);
    } else if (piece && piece.color === game.turn() && (!vsComputer || piece.color === human)) {
      setSelected(name === selected ? null : name);
    } else {
      setSelected(null);
    }
  }

  function goTo(ply) {
    setSelected(null);
    setView(ply >= total ? null : Math.max(0, ply));
  }

  function newGame(color = human) {
    job.current++;
    reviewJob.current++;
    setThinking(false);
    setSelected(null);
    setEnded(false);
    setView(null);
    setReview(null);
    setProgress(null);
    reviewCache.current = new Map();
    setHuman(color);
    setGame(new Chess());
  }

  function undo() {
    if (thinking || total === 0 || ended) return;
    job.current++;
    apply(() => {
      game.undo();
      // Take back the engine's reply too, so it is the human's turn again.
      if (vsComputer && game.turn() !== human && game.history().length) game.undo();
    });
    setView(null);
    setSelected(null);
  }

  // Review every move played so far: labels in the table, evaluations for the bar.
  async function runReview() {
    if (progress || total === 0) return;
    const mine = ++reviewJob.current;
    const moves = [...san];
    setProgress([0, moves.length + 1]);
    // Yield first so the progress text is drawn before the search blocks the JS thread.
    await new Promise((resolve) => setTimeout(resolve, 60));
    const finished = await reviewGame(moves, {
      cache: reviewCache.current,
      onProgress: (done, all) => mine === reviewJob.current && setProgress([done, all]),
      isCancelled: () => mine !== reviewJob.current,
    });
    if (mine !== reviewJob.current || !finished) return;
    setReview({ sans: moves, result: finished });
    setProgress(null);
  }

  const status =
    result ??
    (ended
      ? "Game ended."
      : !atLatest
        ? `Viewing move ${viewPly} of ${total}`
        : thinking
          ? "Sunfish is thinking…"
          : vsComputer
            ? humanTurn ? `Your move (${human === "w" ? "White" : "Black"})` : "…"
            : `${game.turn() === "w" ? "White" : "Black"} to move`);

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.top, { width: size }]}>
          <Button text="‹ Home" onPress={onHome} style={styles.home} />
          <Text style={styles.heading} numberOfLines={1}>{vsComputer ? "Play with computer" : "Connect board"}</Text>
          <View style={styles.home} />
        </View>

        {mode === "board" && <BoardPanel link={link} width={size} />}

        <View style={[styles.statusCard, { width: size }]}>
          <Text style={styles.status} accessibilityLiveRegion="polite">{status}</Text>
        </View>

        <View style={[styles.boardRow, { width: size }]}>
          <EvalBar evaluation={evaluation} height={boardSize} flipped={human === "b" && vsComputer} />
          <Board
            board={board}
            size={boardSize}
            orientation={vsComputer ? human : "w"}
            selected={atLatest ? selected : null}
            targets={targets}
            lastMove={lastMove}
            checkSquare={checkSquare}
            onSquare={onSquare}
          />
        </View>

        <View style={[styles.row, styles.arrows, { width: size }]}>
          <Button text="←" label="Back one move" onPress={() => goTo(viewPly - 1)} disabled={viewPly === 0} style={styles.arrow} />
          <Text style={styles.counter}>{viewPly === 0 ? "Start" : `Move ${viewPly} of ${total}`}</Text>
          <Button text="→" label="Forward one move" onPress={() => goTo(viewPly + 1)} disabled={atLatest} style={styles.arrow} />
        </View>

        <View style={[styles.row, { width: size }]}>
          <Button text={progress ? "Reviewing…" : "Review"} onPress={runReview} disabled={thinking || !!progress || total === 0} style={styles.flex} />
          <Button text="Undo" onPress={undo} disabled={thinking || total === 0 || ended} style={styles.flex} />
          {!over && <Button text={vsComputer ? "Resign" : "End game"} onPress={() => setEnded(true)} disabled={total === 0} style={styles.flex} />}
        </View>
        {over && total > 0 && (
          <Button primary text="Game review" onPress={() => onGameReview(san)} style={{ width: size }} />
        )}

        <View style={[ui.panel, { width: size }]}>
          <View style={styles.panelHead}>
            <Text style={ui.label}>Moves</Text>
            {progress && <Text style={styles.note}>Reviewing position {progress[0]} of {progress[1]}…</Text>}
          </View>
          <MovesTable sans={san} info={info} active={viewPly} onSelect={goTo} />
          {valid > 0 && <MoveCounts counts={counts} />}
          {!review && total > 0 && !progress && (
            <Text style={styles.note}>Press Review to name every move (Brilliant, Great, Excellent…).</Text>
          )}
        </View>

        {vsComputer && (
          <View style={[ui.panel, { width: size }]}>
            <Text style={ui.label}>Level</Text>
            <View style={styles.row}>
              {Object.keys(LEVELS).map((name) => (
                <Pressable key={name} onPress={() => setLevel(name)} style={[styles.pill, level === name && styles.pillOn]} accessibilityRole="button" accessibilityState={{ selected: level === name }}>
                  <Text style={[styles.pillText, level === name && styles.pillTextOn]}>{name}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        <View style={[styles.row, { width: size }]}>
          {vsComputer ? (
            <>
              <Button text="New game as White" onPress={() => newGame("w")} style={styles.flex} />
              <Button text="New game as Black" onPress={() => newGame("b")} style={styles.flex} />
            </>
          ) : (
            <Button text="New game" onPress={() => newGame("w")} style={styles.flex} />
          )}
        </View>
      </ScrollView>

      <Modal visible={!!promotion} transparent animationType="fade" onRequestClose={() => setPromotion(null)}>
        <View style={styles.backdrop}>
          <View style={styles.dialog}>
            <Text style={styles.dialogTitle}>Promote to</Text>
            <View style={styles.wrap}>
              {[["q", "Queen"], ["r", "Rook"], ["b", "Bishop"], ["n", "Knight"]].map(([code, label]) => (
                <Button key={code} text={label} onPress={() => { const p = promotion; setPromotion(null); play(p.from, p.to, code); }} />
              ))}
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function BoardPanel({ link, width }) {
  const dot = { connected: "#6fcf97", waiting: "#f2c94c", error: "#eb5757", unavailable: "#eb5757" }[link.state];
  return (
    <View style={[ui.panel, { width }]}>
      <View style={styles.statusRow}>
        <View style={[styles.statusDot, { backgroundColor: dot }]} />
        <Text style={[ui.body, { flex: 1 }]}>{link.message}</Text>
      </View>
      {link.reading && (
        <Text style={ui.body}>
          Sensor 1: {link.reading.percent}% light, {link.reading.occupied ? "piece present" : "square empty"} (below {OCCUPIED_BELOW_PERCENT}% counts as a piece)
        </Text>
      )}
      <Text style={styles.note}>
        Only one sensor is built so far, so the board cannot yet report moves. Enter moves on screen for now.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { alignItems: "center", paddingVertical: 12, paddingBottom: 32, gap: 12 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  home: { width: 84 },
  heading: { flex: 1, color: "#fff", fontSize: 18, fontWeight: "700", textAlign: "center" },
  statusCard: { backgroundColor: colors.panel, borderRadius: 8, paddingVertical: 10, paddingHorizontal: 12 },
  status: { color: colors.text, fontSize: 16, fontWeight: "600", textAlign: "center" },
  boardRow: { flexDirection: "row", gap: GAP },
  row: { flexDirection: "row", gap: 8 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  flex: { flex: 1 },
  arrows: { alignItems: "center" },
  arrow: { width: 72, paddingVertical: 8 },
  counter: { flex: 1, textAlign: "center", color: colors.text, fontSize: 15, fontWeight: "600" },
  panelHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  pill: { flex: 1, paddingVertical: 10, borderRadius: 8, backgroundColor: colors.button, alignItems: "center" },
  pillOn: { backgroundColor: colors.accent },
  pillText: { color: "#c9d1d9", fontWeight: "600" },
  pillTextOn: { color: "#fff" },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  note: { color: colors.muted, fontSize: 13 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", alignItems: "center" },
  dialog: { backgroundColor: colors.panel, padding: 20, borderRadius: 12, gap: 12, maxWidth: 360 },
  dialogTitle: { color: "#fff", fontSize: 18, fontWeight: "700" },
});
