import { Pressable, StyleSheet, Text, View } from "react-native";

const FILES = "abcdefgh";
// U+FE0E keeps the symbols flat text instead of emoji.
const GLYPH = { k: "\u265A", q: "\u265B", r: "\u265C", b: "\u265D", n: "\u265E", p: "\u265F" };

const LIGHT = "#f0d9b5";
const DARK = "#b58863";

// `board` is chess.js's game.board(): 8 rows from rank 8 down to rank 1.
// `orientation` is the colour shown at the bottom.
export default function Board({ board, size, orientation, selected, targets, lastMove, checkSquare, onSquare }) {
  const cell = size / 8;
  const rows = [...Array(8).keys()];
  const order = orientation === "w" ? rows : [...rows].reverse();

  return (
    <View style={{ width: size, height: size, borderRadius: 6, overflow: "hidden" }} accessibilityLabel="Chessboard">
      {order.map((row) => (
        <View key={row} style={styles.row}>
          {order.map((col) => {
            const name = FILES[col] + (8 - row);
            const piece = board[row][col];
            const dark = (row + col) % 2 === 1;
            const isTarget = targets.includes(name);
            const highlighted = name === selected || name === lastMove?.from || name === lastMove?.to;
            return (
              <Pressable
                key={name}
                onPress={() => onSquare(name)}
                accessibilityRole="button"
                accessibilityLabel={`${name}, ${piece ? `${piece.color === "w" ? "white" : "black"} ${GLYPH_NAME[piece.type]}` : "empty"}${isTarget ? ", legal move" : ""}`}
                style={[
                  { width: cell, height: cell, backgroundColor: dark ? DARK : LIGHT },
                  highlighted && styles.highlight,
                  name === checkSquare && styles.check,
                ]}
              >
                {piece && (
                  <Text
                    style={[
                      styles.piece,
                      { fontSize: cell * 0.78, lineHeight: cell },
                      piece.color === "w" ? styles.white : styles.black,
                    ]}
                  >
                    {GLYPH[piece.type] + "\uFE0E"}
                  </Text>
                )}
                {isTarget && (
                  <View
                    pointerEvents="none"
                    style={[styles.dot, piece ? { width: cell, height: cell, borderRadius: cell / 2, borderWidth: cell * 0.09 } : { width: cell * 0.3, height: cell * 0.3, borderRadius: cell * 0.15, backgroundColor: "rgba(20,85,30,0.5)" }, piece && styles.ring]}
                  />
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const GLYPH_NAME = { k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" };

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  piece: { textAlign: "center" },
  // One text layer only: stacked layers rendered both sides black on Android.
  // The dark halo keeps white pieces readable on the light squares.
  white: { color: "#fff", textShadowColor: "#000", textShadowRadius: 3, textShadowOffset: { width: 0, height: 0 } },
  black: { color: "#111" },
  highlight: { backgroundColor: "#cdd26a" },
  check: { backgroundColor: "#e45b4f" },
  dot: { position: "absolute", alignSelf: "center", top: "35%" },
  ring: { top: 0, borderColor: "rgba(20,85,30,0.5)", backgroundColor: "transparent" },
});
