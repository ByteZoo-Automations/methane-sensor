from enum import Enum

from zigpy.zcl.clusters.general import AnalogInput, AnalogOutput, BinaryInput, BinaryOutput, MultistateInput
from zha.application import EntityPlatform, EntityType
from zha.application.platforms.binary_sensor.const import BinarySensorDeviceClass
from zha.application.platforms.sensor.const import SensorStateClass
from zhaquirks.builder import QuirkBuilder
from zhaquirks.builder.metadata import ReportingConfig

# ZHA quirk (v2) for the Methane Sensor Zigbee Device

MANUFACTURER = "ByteZoo.com"
MODEL = "MethaneSensor"
METHANE_ENDPOINT = 1
LEVEL_ENDPOINT = 2
GAS_ENDPOINT = 3
THRESHOLD_ENDPOINTS = {"amber": 4, "red": 5}
AUTOMATIC_ZERO_ENDPOINT = 6
FORCED_ZERO_ENDPOINT = 7
THRESHOLD_MIN = 1
THRESHOLD_MAX = 50
PERCENT_LEL = "%LEL"
METHANE_REPORTING = ReportingConfig(min_interval=0, max_interval=60, reportable_change=0.5)
LEVEL_REPORTING = ReportingConfig(min_interval=0, max_interval=60, reportable_change=1)
SETTING_REPORTING = ReportingConfig(min_interval=0, max_interval=900, reportable_change=1)


class Level(Enum):
    """Level reported by the device (Multistate Input present value)."""

    Green = 0
    Amber = 1
    Red = 2
    Warmup = 3
    Fault = 4


# Translation keys of the entities defined by this quirk
ENTITY_TRANSLATION_KEYS: set[str] = set()


def is_default_entity(entity) -> bool:
    """Return whether the entity is one of the generic ZHA entities (not defined by this quirk).

    prevent_default_entity_creation() also removes the entities this quirk adds on the same endpoint and cluster
    unless it is given this filter, which keeps every entity registered through entity_key().
    """
    return getattr(entity, "translation_key", None) not in ENTITY_TRANSLATION_KEYS


def entity_key(translation_key: str) -> str:
    """Register and return the translation key of an entity defined by this quirk."""
    ENTITY_TRANSLATION_KEYS.add(translation_key)
    return translation_key


builder = QuirkBuilder(MANUFACTURER, MODEL).friendly_name(model="Methane Sensor", manufacturer=MANUFACTURER)

# Methane in %LEL (percent of the lower explosive limit; 100 %LEL = 5 % methane by volume = 50000 ppm) on the Analog
# Input cluster of endpoint 1. ZHA would create a generic analog-input sensor for it; this entry replaces that with a
# named one. The device reports the value on change (0.5 %LEL) and at least once a minute on its own.
builder = builder.prevent_default_entity_creation(
    endpoint_id=METHANE_ENDPOINT, cluster_id=AnalogInput.cluster_id, function=is_default_entity
).sensor(
    AnalogInput.AttributeDefs.present_value.name,
    AnalogInput.cluster_id,
    endpoint_id=METHANE_ENDPOINT,
    unit=PERCENT_LEL,
    state_class=SensorStateClass.MEASUREMENT,
    entity_type=EntityType.STANDARD,
    reporting_config=METHANE_REPORTING,
    translation_key=entity_key("methane"),
    fallback_name="Methane",
)

# Level: the device's Green / Amber / Red decision, plus Warmup and Fault. The ESP Zigbee stack declares the Multistate
# Input present value non-reportable, so the configure-reporting step fails harmlessly; the reporting configuration still
# binds the cluster, which the device's own level reports need.
builder = builder.prevent_default_entity_creation(
    endpoint_id=LEVEL_ENDPOINT, cluster_id=MultistateInput.cluster_id, function=is_default_entity
).enum(
    MultistateInput.AttributeDefs.present_value.name,
    Level,
    MultistateInput.cluster_id,
    endpoint_id=LEVEL_ENDPOINT,
    entity_platform=EntityPlatform.SENSOR,
    entity_type=EntityType.STANDARD,
    reporting_config=LEVEL_REPORTING,
    translation_key=entity_key("level"),
    fallback_name="Level",
)

# Gas: the alarm, on while the level is Red (Binary Input, endpoint 3), as a gas binary sensor.
builder = builder.prevent_default_entity_creation(
    endpoint_id=GAS_ENDPOINT, cluster_id=BinaryInput.cluster_id, function=is_default_entity
).binary_sensor(
    BinaryInput.AttributeDefs.present_value.name,
    BinaryInput.cluster_id,
    endpoint_id=GAS_ENDPOINT,
    device_class=BinarySensorDeviceClass.GAS,
    entity_type=EntityType.STANDARD,
    reporting_config=LEVEL_REPORTING,
    translation_key=entity_key("gas"),
    fallback_name="Gas",
)

# Thresholds in %LEL: settable, kept by the device across power cycles (amber must stay below red). The reporting
# configuration also binds the cluster, so that the device can report a value it corrected (rejected write) and the
# saved values after a join.
for name, endpoint_id in THRESHOLD_ENDPOINTS.items():
    builder = builder.prevent_default_entity_creation(
        endpoint_id=endpoint_id, cluster_id=AnalogOutput.cluster_id, function=is_default_entity
    ).number(
        AnalogOutput.AttributeDefs.present_value.name,
        AnalogOutput.cluster_id,
        endpoint_id=endpoint_id,
        min_value=THRESHOLD_MIN,
        max_value=THRESHOLD_MAX,
        step=1,
        unit=PERCENT_LEL,
        entity_type=EntityType.CONFIG,
        reporting_config=SETTING_REPORTING,
        translation_key=entity_key(f"{name}_threshold"),
        fallback_name=f"{name.capitalize()} threshold",
    )

# Automatic zero: the device takes the lowest minute average of the last 24 hours as clean air (0 %LEL) and corrects
# small offsets to it, without touching the sensor's calibration; switch it off where the air is never clean for a whole
# day and zero by hand instead. Kept by the device.
builder = builder.prevent_default_entity_creation(
    endpoint_id=AUTOMATIC_ZERO_ENDPOINT, cluster_id=BinaryOutput.cluster_id, function=is_default_entity
).switch(
    BinaryOutput.AttributeDefs.present_value.name,
    BinaryOutput.cluster_id,
    endpoint_id=AUTOMATIC_ZERO_ENDPOINT,
    entity_type=EntityType.CONFIG,
    reporting_config=SETTING_REPORTING,
    translation_key=entity_key("automatic_zero"),
    fallback_name="Automatic zero",
)

# Forced zero: switching it on after the sensor has measured clean air for at least 5 minutes zeroes the sensor itself,
# and the device switches it off again when it is done.
builder = builder.prevent_default_entity_creation(
    endpoint_id=FORCED_ZERO_ENDPOINT, cluster_id=BinaryOutput.cluster_id, function=is_default_entity
).switch(
    BinaryOutput.AttributeDefs.present_value.name,
    BinaryOutput.cluster_id,
    endpoint_id=FORCED_ZERO_ENDPOINT,
    entity_type=EntityType.CONFIG,
    reporting_config=SETTING_REPORTING,
    translation_key=entity_key("forced_zero"),
    fallback_name="Forced zero",
)
builder.add_to_registry()