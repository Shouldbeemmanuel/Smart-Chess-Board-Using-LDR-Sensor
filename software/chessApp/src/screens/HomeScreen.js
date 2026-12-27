import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, colors, ui } from "../ui";

export default function HomeScreen({ onComputer, onBoard }) {
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.center}>
        <Text style={styles.logo}>{"\u265E\uFE0E"}</Text>
        <Text style={ui.title}>Smart Chess Board</Text>
        <Text style={styles.sub}>Choose how you want to play</Text>
        <View style={styles.options}>
          <Button primary text="Play with computer" onPress={onComputer} style={styles.big} />
          <Button text="Connect board" onPress={onBoard} style={styles.big} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 24 },
  logo: { color: "#fff", fontSize: 72 },
  sub: { color: colors.muted, fontSize: 15 },
  options: { alignSelf: "stretch", maxWidth: 360, width: "100%", gap: 12, marginTop: 24 },
  big: { paddingVertical: 16 },
});
