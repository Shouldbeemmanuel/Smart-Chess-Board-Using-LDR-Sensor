# Smart Chess Board Using LDR Sensor

A chessboard that detects pieces with light sensors. A piece placed over an LDR blocks
the light, so the reading for that square drops. The current stage is a **one-sensor test**.

## Hardware

- Raspberry Pi Pico (RP2040)
- LDR (light-dependent resistor)
- 10 kΩ resistor
- Breadboard and jumper wires
- ESP-01S, added later to send readings over Wi-Fi

## Stage 1: Pico and LDR

The LDR and the 10 kΩ resistor form a voltage divider. More light gives a higher reading.

```
3V3 (pin 36) ── LDR ──┬── GP27 (pin 32)
                      │
                    10 kΩ
                      │
GND (pin 38) ─────────┘
```

The percentage is calculated as:

```python
light_percent = round(light/65525*100,1)
```

## Stage 2: sending readings over Wi-Fi

The Pico reads the LDR and passes each value to the ESP-01S over serial. The ESP-01S
broadcasts it on the local network, where a computer logs it to a CSV file.
In this stage the LDR is read on **GP26**.

```
LDR -> Pico -> ESP-01S -> Wi-Fi -> computer
```

| From | To |
|---|---|
| Pico 3V3 (pin 36) | ESP 3V3, ESP EN, one LDR leg |
| Pico GND | ESP GND, one leg of the 10 kΩ resistor |
| Pico GP0 (pin 1) | ESP RX |
| Pico GP26 (pin 31) | other LDR leg, other resistor leg |

ESP TX and IO0 are left unconnected.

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
