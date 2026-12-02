import { deviceEndpoints, numeric, binary, enumLookup, identify, setupConfigureForBinding } from "zigbee-herdsman-converters/lib/modernExtend";

// Constants
const METHANE_ICON = 'mdi:gas-burner';
const LEVEL_ICON = 'mdi:traffic-light';
const THRESHOLD_ICON = 'mdi:tune-variant';
const ZERO_ICON = 'mdi:target';
const endpointMapping = { sensor: 1, status: 2, alarm: 3, amber: 4, red: 5, automatic: 6, forced: 7 };  // the endpoint names also suffix the properties
const levelLookup = { Green: 0, Amber: 1, Red: 2, Warmup: 3, Fault: 4 };

// The modern extends take no 'homeassistant' argument yet, so set the Home Assistant icon on the exposes themselves
const withIcon = (extend, icon) => {
    for (const expose of extend.exposes) {
        expose.withHomeAssistant({ icon: icon });
    }
    return extend;
};

// Methane: the sensor's reading in %LEL (percent of the lower explosive limit; 100 %LEL = 5 % methane by volume = 50000 ppm),
// on the Analog Input cluster of endpoint 1 (the only cluster of its kind, so its property keeps the plain name 'methane'
// through multiEndpointSkip). The device reports it on change (0.5 %LEL) and at least every 60 s on its own, so no reporting
// is configured from Zigbee2MQTT's side (a failed configure-reporting call would abort the rest of the configure sequence);
// the cluster is bound below like the others.
const methane = withIcon(numeric({
    name: 'methane',
    cluster: 'genAnalogInput',
    attribute: 'presentValue',
    label: 'Methane',
    description: 'Methane concentration in percent of the lower explosive limit (100 %LEL = 5 % by volume = 50000 ppm); clean air reads 0',
    unit: '%LEL',
    precision: 1,
    access: 'STATE_GET',
    reporting: false,
}), METHANE_ICON);

// Gas: the alarm, on while the level is Red (Binary Input, endpoint 3; property 'gas' through multiEndpointSkip)
const gas = binary({
    name: 'gas',
    cluster: 'genBinaryInput',
    attribute: 'presentValue',
    valueOn: [true, 1],
    valueOff: [false, 0],
    label: 'Gas',
    description: 'On while the methane concentration is at or above the red threshold',
    access: 'STATE_GET',
    reporting: false,
});

// Level: the device's Green / Amber / Red decision (Multistate Input, endpoint 2, the only cluster of its kind, so its property
// keeps the plain name 'level' through multiEndpointSkip).
// The ESP Zigbee stack declares the Multistate Input present value non-reportable, so configuring reporting on it fails and
// would abort the rest of the configure sequence; the device reports every level change itself, which only needs the binding below.
const level = withIcon(enumLookup({
    name: 'level',
    lookup: levelLookup,
    cluster: 'genMultistateInput',
    attribute: 'presentValue',
    description: 'Green, Amber or Red against the thresholds; Warmup for the first minute after power-up and while the sensor warms up; Fault when the sensor does not answer',
    access: 'STATE_GET',
    reporting: false,
}), LEVEL_ICON);

// Thresholds: settable, kept by the device across power cycles (Analog Output, endpoints 4 and 5).
// The device reports a setting itself when it corrects a rejected value or after a join, so the clusters are bound below but
// no reporting is configured (the Analog and Binary Output present values are not reportable on the ESP Zigbee stack either).
const thresholds = withIcon(numeric({
    name: 'threshold',
    cluster: 'genAnalogOutput',
    attribute: 'presentValue',
    label: 'Threshold',
    description: 'Level threshold in %LEL: Amber at or above the amber value, Red at or above the red value, each with 1 %LEL hysteresis on the way down; amber must stay below red. Residential gas alarms listed to UL 1484 as revised in 2022 trip at 10 %LEL or less',
    endpointNames: ['amber', 'red'],
    unit: '%LEL',
    valueMin: 1,
    valueMax: 50,
    valueStep: 1,
    precision: 0,
    access: 'ALL',
    entityCategory: 'config',
    reporting: false,
}), THRESHOLD_ICON);

// Automatic zero: the device takes the lowest minute average of the last 24 hours as clean air and subtracts it, as long as that
// offset is small; it never changes the sensor's calibration (Binary Output, endpoint 6)
const automaticZero = withIcon(binary({
    name: 'zero',
    cluster: 'genBinaryOutput',
    attribute: 'presentValue',
    valueOn: ['ON', 1],
    valueOff: ['OFF', 0],
    label: 'Zero',
    description: 'The device takes the lowest reading of the last 24 hours as clean air (0 %LEL) and corrects small offsets to it; switch it off where the air is never clean for a whole day and zero by hand instead',
    endpointName: 'automatic',
    access: 'ALL',
    entityCategory: 'config',
    reporting: false,
}), ZERO_ICON);

// Forced zero: switching it ON after the sensor has measured clean air for at least 5 minutes zeroes the sensor itself, and the
// device switches it OFF again when it is done (Binary Output, endpoint 7)
const forcedZero = withIcon(binary({
    name: 'zero',
    cluster: 'genBinaryOutput',
    attribute: 'presentValue',
    valueOn: ['ON', 1],
    valueOff: ['OFF', 0],
    label: 'Zero',
    description: 'Switch ON to zero the sensor in the clean air it has measured for at least 5 minutes; the device switches it OFF again when it is done',
    endpointName: 'forced',
    access: 'ALL',
    entityCategory: 'config',
    reporting: false,
}), ZERO_ICON);

// Bind the measurement, level, alarm and settings endpoints, so that the reports the device sends on its own reach Zigbee2MQTT
const bindings = {
    configure: [
        setupConfigureForBinding('genAnalogInput', 'input', ['sensor']),
        setupConfigureForBinding('genMultistateInput', 'input', ['status']),
        setupConfigureForBinding('genBinaryInput', 'input', ['alarm']),
        setupConfigureForBinding('genAnalogOutput', 'input', ['amber', 'red']),
        setupConfigureForBinding('genBinaryOutput', 'input', ['automatic', 'forced']),
    ],
    isModernExtend: true,
};

// Zigbee2MQTT names a Home Assistant entity "<label> <endpoint name>"; give the entities their manual names, and the
// gas alarm its device class
const haEntityOverrides = {
    'Gas': { device_class: 'gas' },
    'Threshold amber': { name: 'Amber threshold' },
    'Threshold red': { name: 'Red threshold' },
    'Zero automatic': { name: 'Automatic zero' },
    'Zero forced': { name: 'Forced zero' },
};
const overrideHaDiscoveryPayload = (payload) => {
    const override = typeof payload.name === 'string' ? haEntityOverrides[payload.name] : undefined;
    if (override) {
        Object.assign(payload, override);
    }
};

// Default Export
export default {
    zigbeeModel: ["MethaneSensor"],
    model: "MethaneSensor",
    vendor: "ByteZoo.com",
    description: "Methane Sensor Zigbee Device",
    meta: {
        overrideHaDiscoveryPayload: overrideHaDiscoveryPayload,
    },
    extend: [
        deviceEndpoints({ endpoints: endpointMapping, multiEndpointSkip: ['methane', 'gas', 'level'] }),
        methane,
        gas,
        level,
        thresholds,
        automaticZero,
        forcedZero,
        bindings,
        identify(),  // Identify button and identify_timeout; the device chases its LEDs, any endpoint accepts the command
    ],
};