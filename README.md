# Methane Sensor Zigbee Device

The Methane Sensor is a Zigbee device that watches the air in a kitchen for natural gas. An infrared methane sensor sits in a small 3D-printed case high on the wall near the stove, the device joins your Zigbee network like any other sensor, and Home Assistant or Zigbee2MQTT shows the gas concentration and a Red / Amber / Green level. From there an automation can send a message to every phone when the level changes.

> [!WARNING]
> The Methane Sensor is a hobby device. It adds information about the air; it is not a safety device and does not replace a certified gas, smoke or carbon monoxide alarm. It has no sounder of its own and reports only through the Zigbee network and the home automation behind it.

![Figure 1 (Methane Sensor Zigbee Device)](./Images/Device%20-%202.jpg)

## Description

The device is a single small box, powered through a USB-C cable:

* Sensor: An SGX Sensortech INIR2-ME5% infrared methane sensor. It comes calibrated from the factory and measures 0 to 5 % methane by volume, which is 0 to 100 % of the lower explosive limit (%LEL). Its five pins push into receptacles on the circuit board, so it is never soldered and can be replaced in a minute.
* Controller: A Seeed Studio XIAO ESP32-C6 module soldered flat onto a small custom circuit board with a voltage regulator for the sensor and three LEDs, red, amber and green. It runs the Zigbee radio and the firmware and is powered from any 5 V USB adapter that supplies 1 A.
* Enclosure: A 3D-printed base and cover, in a desk version and a wall-mount version. The cover has a round air window above the sensor, vent slots along the edge that faces the ceiling, where lighter-than-air gas arrives first, and an opening for each LED.

Everything needed to build the device is in this repository: the [Gerber files](./Gerbers) for the circuit board, the [print files](./Parts) for the enclosure, the [prebuilt firmware](./Binaries), the [Home Assistant and Zigbee2MQTT definitions](./Integrations), and the [assembly diagram and the board polarity guide](./Guides). The files are firmware version 1.0.1 and revision A of the circuit board. The design sources of the circuit board and the enclosure and the source code of the firmware are not included.

## Features

In your smart home software the Methane Sensor appears as three readings and four settings:

* Methane: The concentration in %LEL. 100 %LEL is the point where a methane-air mixture can ignite, 5 % gas by volume, and 1 %LEL is 500 parts per million. The value is reported whenever it changes and at least once a minute.
* Level and Gas: The level is `Green`, `Amber` or `Red` against two thresholds, `Warmup` for the first minute after power-up and `Fault` when something is wrong with the sensor; the three LEDs show the same. `Gas` is a plain on/off value that is on while the level is `Red`.
* Thresholds: The `Amber threshold` and the `Red threshold`, in %LEL from 1 to 50, are set from Home Assistant or Zigbee2MQTT and stored on the device. The defaults are 5 and 10 %LEL, and the level drops back only 1 %LEL below a threshold, so it does not flicker at the edge.
* Zero: The sensor keeps its calibration for years, but its zero point drifts a little with air pressure and temperature. With `Automatic zero` on, the default, the device takes the cleanest minute of the last 24 hours as clean air and corrects for it, up to 2.5 %LEL. `Forced zero` zeroes the sensor by hand after five minutes in clean air.
* Fault: If the sensor stops answering or reports an error of its own, the red LED blinks, the level reads `Fault` and the device log names the cause. `Methane` keeps its last value and `Gas` reads off during a fault, so let an automation watch the level for `Fault` as well.

An indicator LED on the module blinks until the device has joined a Zigbee network, the `Identify` function of Home Assistant and Zigbee2MQTT chases the three LEDs, and a button on the module pairs the device with a different network when you move it. The settings survive a power cut.

## Benefits

* Thresholds in the right unit: Combustible gas detectors work in %LEL, and so does this device. UL 1484, the U.S. standard for residential gas alarms, was revised in 2022 to require an alarm at 10 %LEL or less. The default red threshold uses the same figure, and the amber level at 5 %LEL comes well before it; the device itself is not tested to that standard.
* A sensor made for the job: An infrared sensor reads methane directly, comes calibrated from the factory, keeps its span for years and is far less bothered by steam, humidity and cooking vapors than the heated metal-oxide sensors in inexpensive detectors.
* Easy to automate: The level is a plain sensor in your smart home, so a change to `Amber` or `Red` can flash an RGB LED Stick or send a notification with the automations you already use. The only additions are a small [converter file](./Integrations/Methane_Sensor.mjs) for Zigbee2MQTT or a [quirk file](./Integrations/Methane_Sensor.py) for Home Assistant, both in this repository.
* Local and private: Zigbee needs no Wi-Fi, no cloud account and no app. The device keeps working when the internet is down, and nothing about your home leaves the house.
* Good for your network: The device is mains powered and acts as a Zigbee router, relaying traffic for battery-powered sensors nearby and extending the reach of your network.

## Usage

* Kitchen with a gas stove: Mount the device high on the wall near the stove, because natural gas is lighter than air. A knob nudged open without a flame, a pot that boils over and puts out the burner, or an oven pilot that has gone out is the kind of leak the device can notice. An `Amber` level can flash an RGB LED Stick before `Red` sends everyone a message.
* Away from home: While nobody is home, or in a vacation home or a relative's kitchen, a `Red` level can send a message to the person who can look in first.
* Utility room: A gas water heater, furnace or dryer in a closet or basement gets the same watch from a device mounted near the ceiling of that room.
* Trends: The history graph shows how the reading behaves over days. A reading that rises at the same time every day, and that you cannot explain, is worth having the gas utility check. With the automatic zero on, a steady level of up to 2.5 %LEL is subtracted, so a small constant leak does not show in the reading.
* Not a gas alarm: The device is a hobby monitor, not a certified detector. Use it next to the gas, smoke and carbon monoxide alarms your home needs, never in place of them, and do not let an automation switch an appliance on a combustible gas reading.

## Getting Started

Order the circuit board with the [Gerber archive](./Gerbers/Methane_Sensor_Gerbers.zip) and print the two case parts from the [print files](./Parts). Solder the small parts, the XIAO module and the LEDs onto the board, add the five receptacles and press the sensor into them. Flash the [prebuilt firmware](./Binaries) to the XIAO ESP32-C6 over USB, close the case, mount it high on the wall near the stove and plug it into a USB adapter. Allow new devices to join in Zigbee2MQTT or Home Assistant. Once the indicator LED stops blinking and, a minute later, the blinking amber LED gives way to a steady green one, the device is reading clean air and ready for your automations.

The [Methane Sensor Zigbee Device User Manual](./Methane%20Sensor.md) has the complete bill of materials with part links, step-by-step assembly instructions with photos, the placement rules, the firmware flashing procedure and the setup of the Zigbee2MQTT converter and the Home Assistant quirk.

## Support

There are two support options:

* Free support: Use the [issues](https://github.com/ByteZoo-Automations/methane-sensor/issues) of this repository. They are answered on a best-effort basis, with no guaranteed response or resolution time (no SLA).
* Paid support: See [Support Options](https://github.com/ByteZoo-Automations/guides/blob/main/Guides/Support%20Options.md).

## Disclaimer

The Methane Sensor is a do-it-yourself design. The assembled device has not been tested or certified against any safety, radio or other regulatory standard. It is not a safety device: it has no sounder of its own, it depends on the Zigbee network and the home automation behind it, and it can miss a gas leak or stop working without notice. Its sensor is calibrated for methane and does not detect carbon monoxide or smoke. The device does not replace a certified gas, smoke or carbon monoxide alarm, and it is not built for use in explosive atmospheres. Do not rely on its readings alone to protect people or property, and do not let an automation switch an appliance on a combustible gas reading. You build and use it at your own risk, and you are responsible for its safety and for its compliance with the laws that apply to you. The content of this repository is provided "as is", without warranty of any kind, under the [MIT License](./LICENSE.md). The prebuilt firmware contains third-party software under its own licenses, listed in [THIRD-PARTY-NOTICES.md](./THIRD-PARTY-NOTICES.md).

<!--- Category: Devices, Tags: Zigbee, Methane Sensor, Natural Gas Sensor, Gas Leak Detector --->