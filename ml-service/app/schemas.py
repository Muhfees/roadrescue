"""Pydantic schemas for the RoadRescue ML prediction service."""

from enum import Enum
from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class VehicleType(str, Enum):
    car = "car"
    motorcycle = "motorcycle"


class AgeGroup(str, Enum):
    under_5_years = "under_5_years"
    five_to_9_years = "5_to_9_years"
    ten_plus_years = "10_plus_years"
    unknown = "unknown"


class FaultCategory(str, Enum):
    battery_starting = "battery_starting"
    electrical = "electrical"
    engine = "engine"
    cooling_overheating = "cooling_overheating"
    tyre_wheel = "tyre_wheel"
    brake = "brake"
    fuel_delivery = "fuel_delivery"
    transmission_drivetrain = "transmission_drivetrain"


class SymptomCode(str, Enum):
    does_not_start = "does_not_start"
    weak_cranking = "weak_cranking"
    clicking_on_start = "clicking_on_start"
    dim_lights = "dim_lights"
    electrical_accessories_fail = "electrical_accessories_fail"
    intermittent_electrical_power = "intermittent_electrical_power"
    warning_light = "warning_light"
    loss_of_power = "loss_of_power"
    stalling = "stalling"
    rough_running = "rough_running"
    unusual_noise = "unusual_noise"
    vibration = "vibration"
    high_temperature_indication = "high_temperature_indication"
    steam = "steam"
    smoke = "smoke"
    visible_leak = "visible_leak"
    tyre_pressure_loss = "tyre_pressure_loss"
    visible_tyre_damage = "visible_tyre_damage"
    poor_braking = "poor_braking"
    brake_noise = "brake_noise"
    low_fuel_indication = "low_fuel_indication"
    difficulty_shifting = "difficulty_shifting"
    drive_not_engaging = "drive_not_engaging"


class PredictionRequest(BaseModel):
    vehicleType: VehicleType = Field(default=VehicleType.car, description="Vehicle type: car or motorcycle")
    ageGroup: AgeGroup = Field(default=AgeGroup.unknown, description="Age band of the vehicle")
    symptoms: List[SymptomCode] = Field(..., min_length=1, max_length=30, description="List of observed symptoms")
    vehicleId: Optional[str] = Field(default=None, description="Optional vehicle ID if forwarded by API gateway")


class PredictionResponse(BaseModel):
    id: str = Field(..., description="Unique prediction identifier")
    category: FaultCategory = Field(..., description="Top predicted fault category")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Confidence probability for top category")
    probabilities: Dict[str, float] = Field(..., description="Class probability distribution")
    uncertain: bool = Field(..., description="True if top probability is below confidence threshold")
    modelVersion: str = Field(..., description="Active model release version")
    disclaimer: str = Field(
        default="Decision support only; professional inspection is needed.",
        description="Disclaimer for traveler reassurance and legal clarity",
    )
