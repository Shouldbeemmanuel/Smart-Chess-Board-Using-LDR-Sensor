import machine
import network
import socket
import time
import uos

SSID = "Your wifi username"
PASSWORD = "Your wifi password"
PORT = 5005

network.phy_mode(network.MODE_11N)          # draws less power
network.WLAN(network.AP_IF).active(False)
wlan = network.WLAN(network.STA_IF)
wlan.active(True)
wlan.connect(SSID, PASSWORD)

# Restart if Wi-Fi does not connect within 30 seconds
start = time.ticks_ms()
while not wlan.isconnected():
    if time.ticks_diff(time.ticks_ms(), start) > 30000:
        machine.reset()
    time.sleep(1)

print("Wi-Fi OK. Press Ctrl+C within 10 s to stop.")
time.sleep(10)


def broadcast_address():
    ip, mask = wlan.ifconfig()[:2]
    return ".".join(str(int(i) | (255 ^ int(m)))
                    for i, m in zip(ip.split("."), mask.split(".")))


def send(message):
    try:
        sock.sendto(message, (broadcast_address(), PORT))
    except OSError:
        pass


uos.dupterm(None, 1)                        # free the serial pins
uart = machine.UART(0, 9600)
sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
send(b"ESP started")

try:
    buf = b""
    last_online = time.ticks_ms()
    while True:
        if wlan.isconnected():
            last_online = time.ticks_ms()
        elif time.ticks_diff(time.ticks_ms(), last_online) > 30000:
            machine.reset()

        if uart.any():
            buf += uart.read()
            while b"\n" in buf:
                line, buf = buf.split(b"\n", 1)
                send(line.strip())
            if len(buf) > 200:              # discard noise
                buf = b""
        time.sleep(0.05)
except Exception:
    machine.reset()
