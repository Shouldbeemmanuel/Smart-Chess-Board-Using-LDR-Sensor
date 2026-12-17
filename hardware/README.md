# Hardware

## Parts

- Raspberry Pi Pico (RP2040)
- LDR (light-dependent resistor)
- 10 kΩ resistor
- Breadboard and jumper wires
- ESP-01S, added later to send readings over Wi-Fi
- USB-serial adapter (YP-05), only needed to program the ESP-01S

## Stage 1: Pico and LDR

The LDR and the 10 kΩ resistor form a voltage divider. More light gives a higher reading.
The Pico reads the LDR on **GP27**.

```
3V3 (pin 36) ── LDR ──┬── GP27 (pin 32)
                      │
                    10 kΩ
                      │
GND (pin 38) ─────────┘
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

## Programming the ESP-01S

Wire it to the YP-05 adapter, with the adapter jumper on **3.3 V**:

| ESP-01S | YP-05 |
|---|---|
| 3V3 | VCC |
| EN | VCC |
| GND | GND |
| TX | RXD |
| RX | TXD |
| IO0 | GND to install firmware, unconnected otherwise |

## Power

The ESP-01S can restart or stop sending when powered from the Pico on a breadboard.
If it blinks every few seconds, check the 3V3, EN and GND connections first, then power
it from a separate 3.3 V supply (500 mA or more) with its GND joined to the Pico's.
