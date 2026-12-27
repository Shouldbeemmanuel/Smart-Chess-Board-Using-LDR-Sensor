import { Pressable, StyleSheet, Text, View } from "react-native";
import { winPercent } from "./engine/review";

export const colors = {
  bg: "#1f2328",
  panel: "#2d333b",
  button: "#3a424c",
  text: "#e6edf3",
  muted: "#9da7b3",
  accent: "#4c8bf5",
};

export function Button({ text, onPress, disabled, primary, style, label }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[ui.button, primary && ui.primary, disabled && ui.off, style]}
    >
      <Text style={ui.buttonText}>{text}</Text>
    </Pressable>
  );
}

// "+0.4", "-2.1" or "Mate", always from White's side.
export function evalText({ cp, mate }) {
  if (mate) return cp > 0 ? "White mates" : "Black mates";
  const pawns = cp / 100;
  return `${pawns > 0 ? "+" : ""}${Math.abs(pawns) >= 10 ? pawns.toFixed(0) : pawns.toFixed(1)}`;
}

// A vertical bar for the left of the board. The white part is White's share of the
// winning chances and grows from White's side of the board (`flipped` when Black is at
// the bottom). `evaluation` is null before a review: the bar is then empty.
export function EvalBar({ evaluation, height, flipped }) {
  const known = !!evaluation;
  const share = !known ? 50 : evaluation.mate ? (evaluation.cp > 0 ? 100 : 0) : winPercent(evaluation.cp);
  const text = !known ? "–" : evaluation.mate ? "Mate" : evalText(evaluation);
  const whiteAtBottom = !flipped;
  // Put the number in the bigger half, at its far end, where it stays readable.
  const atBottom = (share >= 50) === whiteAtBottom;
  const label = known ? `Evaluation ${evalText(evaluation)}` : "Evaluation not available yet";
  return (
    <View
      style={[ui.vbar, { height }]}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(share) }}
    >
      {known && (
        <View style={[{ height: `${share}%`, backgroundColor: "#f2f2f2" }, whiteAtBottom ? { marginTop: "auto" } : null]} />
      )}
      <Text
        numberOfLines={1}
        style={[ui.vbarText, atBottom ? { bottom: 4 } : { top: 4 }, { color: !known ? "#9da7b3" : share >= 50 ? "#222" : "#eee" }]}
      >
        {text}
      </Text>
    </View>
  );
}

export const ui = StyleSheet.create({
  button: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8, backgroundColor: colors.button },
  primary: { backgroundColor: colors.accent },
  off: { opacity: 0.4 },
  buttonText: { color: "#fff", fontWeight: "600", textAlign: "center" },
  vbar: { width: 30, backgroundColor: "#3b3f45", borderRadius: 4, overflow: "hidden" },
  vbarText: { position: "absolute", left: 0, right: 0, textAlign: "center", fontSize: 10, fontWeight: "700" },
  title: { color: "#fff", fontSize: 22, fontWeight: "700" },
  label: { color: colors.muted, fontSize: 13, fontWeight: "600", marginRight: 4 },
  panel: { backgroundColor: colors.panel, borderRadius: 8, padding: 12, gap: 6 },
  body: { color: colors.text, fontSize: 15 },
});
