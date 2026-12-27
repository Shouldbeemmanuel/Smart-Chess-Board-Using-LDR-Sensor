import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LABELS, reviewGame, winPercent } from "../engine/review";
import { Button, colors, ui } from "../ui";

const colorOf = (name) => LABELS.find((l) => l.name === name).color;

export default function ReviewScreen({ sans, onBack }) {
  const { width } = useWindowDimensions();
  const size = Math.min(width - 24, 480);
  const [progress, setProgress] = useState([0, sans.length + 1]);
  const [review, setReview] = useState(null);

  useEffect(() => {
    let cancelled = false;
    reviewGame(sans, {
      onProgress: (done, total) => !cancelled && setProgress([done, total]),
      isCancelled: () => cancelled,
    }).then((r) => !cancelled && setReview(r));
    return () => { cancelled = true; };
  }, [sans]);

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.top, { width: size }]}>
          <Button text="‹ Back" onPress={onBack} />
          <Text style={ui.title}>Game review</Text>
        </View>

        {!review ? (
          <View style={[ui.panel, { width: size }]}>
            <Text style={ui.body}>Reviewing position {progress[0]} of {progress[1]}…</Text>
            <View style={styles.track}><View style={[styles.fill, { width: `${(progress[0] / progress[1]) * 100}%` }]} /></View>
          </View>
        ) : (
          <>
            <View style={[ui.panel, { width: size }]}>
              <View style={styles.summary}>
                <Side title="White" side={review.white} />
                <Side title="Black" side={review.black} />
              </View>
              <Text style={styles.note}>Judged by Sunfish (about 1800–2000 Elo) with a short search, so treat labels as a guide.</Text>
            </View>

            <View style={[ui.panel, { width: size }]}>
              <Text style={ui.label}>Who was winning</Text>
              <View style={styles.graph} accessibilityLabel="Evaluation graph">
                {review.evals.map((e, i) => {
                  const share = e.mate ? (e.cp > 0 ? 100 : 0) : winPercent(e.cp);
                  return <View key={i} style={styles.graphBar}><View style={{ height: `${share}%`, backgroundColor: "#f2f2f2" }} /></View>;
                })}
              </View>
              <Text style={styles.note}>Each bar is one position. A taller white bar means White was better.</Text>
            </View>

            <View style={[ui.panel, { width: size }]}>
              <Text style={ui.label}>Moves</Text>
              {review.moves.map((m) => (
                <View key={m.ply} style={styles.moveRow}>
                  <Text style={[ui.body, styles.moveText]}>
                    {m.color === "w" ? `${Math.ceil(m.ply / 2)}. ` : `${Math.ceil(m.ply / 2)}... `}{m.san}
                  </Text>
                  <Text style={[styles.tag, { color: colorOf(m.label) }]}>{m.label}</Text>
                  {m.loss > 50 && m.best ? <Text style={styles.note}>best: {m.best}</Text> : null}
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Side({ title, side }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={ui.label}>{title}</Text>
      <Text style={styles.accuracy}>{side.accuracy === null ? "–" : `${side.accuracy.toFixed(0)}%`}</Text>
      <Text style={styles.note}>accuracy</Text>
      {LABELS.map((l) => (
        <Text key={l.name} style={[styles.count, { color: l.color }]}>{side.counts[l.name]} {l.name}</Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { alignItems: "center", paddingVertical: 16, gap: 14 },
  top: { flexDirection: "row", alignItems: "center", gap: 12 },
  track: { height: 8, backgroundColor: "#3b3f45", borderRadius: 4, overflow: "hidden" },
  fill: { height: 8, backgroundColor: colors.accent },
  summary: { flexDirection: "row", gap: 12 },
  accuracy: { color: "#fff", fontSize: 30, fontWeight: "700" },
  count: { fontSize: 14 },
  note: { color: colors.muted, fontSize: 13 },
  graph: { flexDirection: "row", height: 80, backgroundColor: "#3b3f45", alignItems: "stretch" },
  graphBar: { flex: 1, justifyContent: "flex-end", marginHorizontal: 0.5 },
  moveRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  moveText: { width: 90, fontVariant: ["tabular-nums"] },
  tag: { fontWeight: "700", fontSize: 14 },
});
