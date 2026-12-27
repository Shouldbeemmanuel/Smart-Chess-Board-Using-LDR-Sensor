import { Pressable, StyleSheet, Text, View } from "react-native";
import { LABELS, colorOfLabel } from "../engine/review";
import { colors, ui } from "../ui";

// Two columns: White's move and Black's move, one full move per row.
// `info(ply)` returns the review of a move (or null before it is reviewed);
// `active` is the ply on the board; `onSelect(ply)` jumps to it.
export function MovesTable({ sans, info, active, onSelect }) {
  const rows = [];
  for (let i = 0; i < sans.length; i += 2) rows.push(i);
  return (
    <View accessibilityLabel="Moves table">
      <View style={styles.row}>
        <Text style={[styles.number, styles.numberHead, ui.label]}>#</Text>
        <Text style={[styles.cellHead, ui.label]}>White</Text>
        <Text style={[styles.cellHead, ui.label]}>Black</Text>
      </View>
      {rows.length === 0 && <Text style={styles.empty}>No moves yet.</Text>}
      {rows.map((i) => (
        <View key={i} style={styles.row}>
          <Text style={styles.number}>{i / 2 + 1}</Text>
          <Cell ply={i + 1} sans={sans} info={info} active={active} onSelect={onSelect} />
          <Cell ply={i + 2} sans={sans} info={info} active={active} onSelect={onSelect} />
        </View>
      ))}
    </View>
  );
}

function Cell({ ply, sans, info, active, onSelect }) {
  const san = sans[ply - 1];
  if (!san) return <View style={styles.cell} />;
  const review = info(ply);
  return (
    <Pressable
      onPress={() => onSelect(ply)}
      accessibilityRole="button"
      accessibilityLabel={`${ply % 2 ? "White" : "Black"} move ${Math.ceil(ply / 2)}: ${san}${review ? `, ${review.label}` : ""}`}
      style={[styles.cell, styles.cellOn, ply === active && styles.cellActive]}
    >
      <Text style={styles.san}>{san}</Text>
      {review && (
        <View style={styles.tag}>
          <View style={[styles.dot, { backgroundColor: colorOfLabel(review.label) }]} />
          <Text style={[styles.tagText, { color: colorOfLabel(review.label) }]} numberOfLines={1}>{review.label}</Text>
        </View>
      )}
    </Pressable>
  );
}

// How many moves of each kind each side played, below the table.
export function MoveCounts({ counts }) {
  return (
    <View style={styles.counts} accessibilityLabel="Move quality counts">
      <Text style={ui.label}>Move quality</Text>
      <View style={styles.row}>
        <View style={styles.number} />
        {["w", "b"].map((side) => (
          <View key={side} style={styles.countCol}>
            <Text style={[ui.label, styles.countHead]}>{side === "w" ? "White" : "Black"}</Text>
            {LABELS.map((l) => (
              <View key={l.name} style={styles.countLine}>
                <Text style={[styles.countNumber, { color: l.color }]}>{counts[side][l.name]}</Text>
                <Text style={[styles.countName, { color: l.color }]}>{l.name}</Text>
              </View>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "stretch", gap: 6, marginBottom: 4 },
  number: { width: 28, color: colors.muted, fontSize: 14, textAlignVertical: "center", paddingTop: 8 },
  numberHead: { paddingTop: 0 },
  cellHead: { flex: 1, textAlign: "left", paddingLeft: 8 },
  cell: { flex: 1, minHeight: 40, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, justifyContent: "center" },
  cellOn: { backgroundColor: colors.button },
  // The selected move gets an outline, so the coloured review label stays readable.
  cellActive: { borderWidth: 2, borderColor: colors.accent, backgroundColor: "#46506b" },
  san: { color: "#fff", fontSize: 15, fontWeight: "600" },
  tag: { flexDirection: "row", alignItems: "center", gap: 4 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  tagText: { fontSize: 12, fontWeight: "600", flexShrink: 1 },
  empty: { color: colors.muted, fontSize: 14, paddingVertical: 6 },
  counts: { marginTop: 10, gap: 4, borderTopWidth: 1, borderTopColor: colors.button, paddingTop: 10 },
  countCol: { flex: 1, paddingLeft: 8, gap: 2 },
  countHead: { marginBottom: 2 },
  countLine: { flexDirection: "row", gap: 6, alignItems: "baseline" },
  countNumber: { width: 18, fontSize: 14, fontWeight: "700", textAlign: "right" },
  countName: { fontSize: 13 },
});
