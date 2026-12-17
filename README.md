# Smart Chess Board Using LDR Sensor

A chessboard that detects pieces with light sensors. A piece placed over an LDR blocks
the light, so the reading for that square drops. The current stage is a **one-sensor test**.

## Folders

- `hardware/`: parts list, circuit for each stage, and ESP-01S programming wiring.
- `software/`: Pico, ESP-01S and computer code, and how to use it.
  - `ldr_test/`: stage 1, Pico and LDR only.
  - `wifi_bridge/`: stage 2, readings sent over Wi-Fi to a computer.

## Stages

1. **Pico and LDR:** the Pico reads the LDR and prints the light level as a percentage.
2. **Wi-Fi:** the ESP-01S is added, so readings are sent over Wi-Fi to a computer.

```
LDR -> Pico -> ESP-01S -> Wi-Fi -> computer
```

## Test results

| Condition | No piece | Chess piece above the sensor |
|---|---|---|
| Sensor without a covering | ~85% | ~12–15% |
| Sensor covered with cloth | ~55–60% | ~12–13% |

- The cloth lowers the open-square reading by about 25–30 points.
- With the cloth, there is still a gap of more than 40 points between an empty and an
  occupied square, so the two can be told apart.

## Status

One sensor tested, with and without a cloth covering. Readings reach a computer over Wi-Fi.

## Next steps

- Choose a threshold between the two states (for example 35%, not yet tested).
- Test under different room lighting, since the readings depend on it.
- Scale from one sensor to all 64 squares. The Pico has only three external analog
  inputs, so this needs analog multiplexers.

## Known issues

- The ESP-01S sometimes restarted or stopped sending when powered from the Pico on a
  breadboard. Check the 3V3, EN and GND connections first.
