import datetime
import os
import socket

sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
sock.bind(("", 5005))
print("Waiting for data... (Ctrl+C to stop)")

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "ldr_log.csv"), "a") as f:
    while True:
        data, _ = sock.recvfrom(100)
        row = f"{datetime.datetime.now().isoformat()},{data.decode(errors='replace')}"
        print(row)
        f.write(row + "\n")
        f.flush()
