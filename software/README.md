# Software

| Folder | File | Runs on | What it does |
|---|---|---|---|
| `ldr_test/` | `ldrsensor.py` | Pico (MicroPython) | Prints the LDR reading as a percentage, once a second (stage 1) |
| `wifi_bridge/` | `pico_code.py` | Pico (CircuitPython) | Reads the LDR and sends the raw value and percentage to the ESP-01S |
| `wifi_bridge/` | `esp_main.py` | ESP-01S (MicroPython) | Joins Wi-Fi and broadcasts each reading on the network |
| `wifi_bridge/` | `ldr_receiver.py` | Computer (Python 3) | Receives the readings and saves them to `ldr_log.csv` |
| `chessApp/` | `App.js` | Phone (React Native / Expo) | Play against the built-in Sunfish engine (JavaScript port in `src/engine/sunfish.js`). Works offline, no API. Not yet connected to the sensor |

## Using it

1. Put `pico_code.py` on the Pico as `code.py`.
2. Edit `esp_main.py`: replace `Your wifi username` and `Your wifi password` with your own,
   then save it on the ESP-01S as `main.py`. Don't commit your real details.
3. On a computer on the same Wi-Fi, run `python3 ldr_receiver.py`. The log is saved next
   to the script.

Readings are broadcast on UDP port 5005, so any computer on the network can run the
receiver. Each line in the log is: time, raw value (0 to 65535), percentage.

The percentage is calculated as `round(light/65525*100,1)`.

## Chess app (mobile)

```
cd chessApp
npm install
npm run test:engine   # engine tests, runs in Node
npx expo start        # scan the QR code with Expo Go (iOS/Android)
```

The engine is a port of [Sunfish](https://github.com/thomasahle/sunfish) (GPL-3.0), so
the app must stay GPL-compatible if distributed. Difficulty levels limit the search depth
and time (Easy: depth 2, Medium: depth 4, Hard: depth 8 within 3 s).

The first screen offers **Play with computer** and **Connect board**. Both have a **Review**
button (Sunfish's evaluation bar and suggested move for the current position). **Game review**
(per-move labels, accuracy, evaluation graph) appears only once a game is over or resigned.

**Connect board** listens for the ESP-01S's UDP broadcasts on port 5005 and shows the live
sensor reading. This needs a development build (`npx expo run:ios` or `run:android`); it does
not work in Expo Go or a web browser. Moves are still entered on screen until the board has all
64 sensors.
