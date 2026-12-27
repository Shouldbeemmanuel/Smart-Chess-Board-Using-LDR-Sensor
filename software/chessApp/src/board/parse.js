// The Pico sends lines like "52341,80.1%" (raw reading 0-65535, light percentage).
// Other lines, such as the ESP-01S's "ESP started", are not readings.

// The README suggests ~35% as the cut-off between an empty and an occupied square.
// It has not been tested under different room lighting yet.
export const OCCUPIED_BELOW_PERCENT = 35;

export function parseReading(text) {
  const match = /^\s*(\d+)\s*,\s*(\d+(?:\.\d+)?)\s*%?\s*$/.exec(text);
  if (!match) return null;
  const raw = Number(match[1]);
  const percent = Number(match[2]);
  if (raw > 65535 || percent > 100) return null;
  return { raw, percent, occupied: percent < OCCUPIED_BELOW_PERCENT };
}
