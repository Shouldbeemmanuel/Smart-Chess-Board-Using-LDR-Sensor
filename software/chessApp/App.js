import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import GameScreen from "./src/screens/GameScreen";
import HomeScreen from "./src/screens/HomeScreen";
import ReviewScreen from "./src/screens/ReviewScreen";

// A tiny screen switcher: home -> game (computer or board) -> game review.
// The game screen stays mounted (just hidden) while its review is open, so
// "Back" returns to the finished game instead of a new one.
export default function App() {
  const [screen, setScreen] = useState({ name: "home" });
  const inGame = screen.name === "game" || screen.name === "review";

  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: "#1f2328" }}>
      <StatusBar style="light" />
      {screen.name === "home" && (
        <HomeScreen
          onComputer={() => setScreen({ name: "game", mode: "computer" })}
          onBoard={() => setScreen({ name: "game", mode: "board" })}
        />
      )}
      {inGame && (
        <View style={{ flex: 1, display: screen.name === "game" ? "flex" : "none" }}>
          <GameScreen
            key={screen.mode}
            mode={screen.mode}
            onHome={() => setScreen({ name: "home" })}
            onGameReview={(sans) => setScreen({ name: "review", mode: screen.mode, sans })}
          />
        </View>
      )}
      {screen.name === "review" && (
        <ReviewScreen sans={screen.sans} onBack={() => setScreen({ name: "game", mode: screen.mode })} />
      )}
    </SafeAreaProvider>
  );
}
