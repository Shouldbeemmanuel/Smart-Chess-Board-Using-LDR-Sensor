# Software

| Folder | File | Runs on | What it does |
|---|---|---|---|
| `ldr_test/` | `ldrsensor.py` | Pico (MicroPython) | Prints the LDR reading as a percentage, once a second (stage 1) |
| `wifi_bridge/` | `pico_code.py` | Pico (CircuitPython) | Reads the LDR and sends the raw value and percentage to the ESP-01S |
| `wifi_bridge/` | `esp_main.py` | ESP-01S (MicroPython) | Joins Wi-Fi and broadcasts each reading on the network |
| `wifi_bridge/` | `ldr_receiver.py` | Computer (Python 3) | Receives the readings and saves them to `ldr_log.csv` |
| `Chess app/` | `index.html` | Web browser | A 2D chessboard that allows only legal moves, with move history, engine analysis and game review (needs internet). Not yet connected to the sensor |

## Using it

1. Put `pico_code.py` on the Pico as `code.py`.
2. Edit `esp_main.py`: replace `Your wifi username` and `Your wifi password` with your own,
   then save it on the ESP-01S as `main.py`. Don't commit your real details.
3. On a computer on the same Wi-Fi, run `python3 ldr_receiver.py`. The log is saved next
   to the script.

Readings are broadcast on UDP port 5005, so any computer on the network can run the
receiver. Each line in the log is: time, raw value (0 to 65535), percentage.

The percentage is calculated as `round(light/65525*100,1)`.
