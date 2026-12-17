import time
import board
import analogio
import busio

ldr = analogio.AnalogIn(board.GP26)
uart = busio.UART(board.GP0, board.GP1, baudrate=9600)

while True:
    light = ldr.value   # raw reading, higher = brighter
    light_percent = round(light/65525*100,1)
    print("Light level:", light, " Light:", str(light_percent) + "%")
    uart.write((str(light) + "," + str(light_percent) + "%\n").encode())
    time.sleep(1)
