// Listens for the readings the ESP-01S broadcasts over UDP (port 5005).
// This needs a native module, so it works in a development build but not in
// Expo Go. Any failure is reported as a status instead of crashing the app.
import { parseReading } from "./parse";

export const PORT = 5005;

export function startLink({ onStatus, onReading }) {
  let socket = null;
  try {
    const dgram = require("react-native-udp").default ?? require("react-native-udp");
    socket = dgram.createSocket({ type: "udp4" });
    socket.on("error", (e) => onStatus({ state: "error", message: `Network error: ${e?.message ?? e}` }));
    socket.on("message", (data) => {
      const reading = parseReading(String(data));
      if (reading) onReading(reading);
    });
    socket.bind(PORT, (e) => {
      if (e) onStatus({ state: "error", message: `Could not listen on port ${PORT}: ${e.message ?? e}` });
      else onStatus({ state: "waiting", message: `Listening on port ${PORT} for the board…` });
    });
  } catch {
    onStatus({
      state: "unavailable",
      message: "Live board connection needs a development build of the app. Expo Go does not include UDP support.",
    });
    return () => {};
  }
  return () => {
    try { socket.close(); } catch {}
  };
}
