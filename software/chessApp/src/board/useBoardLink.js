import { useEffect, useState } from "react";
import { startLink } from "./link";

const STALE_AFTER_MS = 5000;   // the Pico sends one reading per second

// state: "unavailable" | "error" | "waiting" | "connected"
export function useBoardLink(enabled) {
  const [status, setStatus] = useState({ state: "waiting", message: "Starting…" });
  const [reading, setReading] = useState(null);
  const [lastAt, setLastAt] = useState(0);
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;
    const stop = startLink({
      onStatus: setStatus,
      onReading: (r) => { const t = Date.now(); setReading(r); setLastAt(t); setNow(t); },
    });
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => { stop(); clearInterval(tick); };
  }, [enabled]);

  const fresh = reading && now - lastAt < STALE_AFTER_MS;
  if (status.state === "waiting" && fresh) return { state: "connected", message: "Board connected", reading };
  if (status.state === "waiting" && reading) return { state: "waiting", message: "Lost the board. Waiting for readings…", reading };
  return { ...status, reading };
}
