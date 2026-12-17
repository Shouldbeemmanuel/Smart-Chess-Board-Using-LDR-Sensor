from machine import ADC, Pin
from time import sleep

ldr = ADC(Pin(27))

def readLight():
    light = ldr.read_u16()
    print(light)
    light_percent = round(light/65525*100,1)
    return light_percent

while True:
    print("Light level: " + str(readLight()) +"%")
    sleep(1)