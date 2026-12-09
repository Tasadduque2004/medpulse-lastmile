from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


class PersonaType(str, Enum):
    PHC_PHARMACIST = "phc_pharmacist"
    COLD_CHAIN_OFFICER = "cold_chain_officer"
    STATE_COORDINATOR = "state_coordinator"


class RiskLevel(str, Enum):
    CRITICAL = "CRITICAL"
    WARNING = "WARNING"
    HEALTHY = "HEALTHY"


class ClinicMedicine(BaseModel):
    id: str
    clinic_name: str
    district: str
    distance_km_from_hub: float = Field(ge=0)
    medicine_name: str
    category: str
    cold_chain_required: bool = False
    current_stock: int = Field(ge=0)
    daily_consumption: float = Field(gt=0)
    lead_time_days: float = Field(gt=0)
    safety_stock: int = Field(ge=0)
    unit: str = "units"


class SimulationParams(BaseModel):
    demand_multiplier: float = Field(default=1.0, ge=0.5, le=3.0)
    lead_time_delay_days: float = Field(default=0.0, ge=0.0, le=14.0)
    cold_chain_disruption: bool = False


class RiskAssessment(BaseModel):
    item: ClinicMedicine
    adjusted_daily_burn: float
    effective_lead_time_days: float
    days_of_stock_remaining: float
    dynamic_reorder_point: int
    recommended_order_qty: int
    risk_level: RiskLevel
    priority_score: float
    suggested_donor_id: Optional[str] = None
    suggested_donor_clinic: Optional[str] = None
    suggested_transfer_qty: int = 0
    action_summary: str


class TransferRequest(BaseModel):
    from_id: str
    to_id: str
    quantity: int = Field(gt=0)
    requested_by_persona: PersonaType = PersonaType.STATE_COORDINATOR


class RestockRequest(BaseModel):
    item_id: str
    quantity: int = Field(gt=0)
    requested_by_persona: PersonaType = PersonaType.PHC_PHARMACIST


class AssistantQuery(BaseModel):
    message: str = Field(min_length=2, max_length=500)
    persona: PersonaType = PersonaType.STATE_COORDINATOR
    simulation: SimulationParams = Field(default_factory=SimulationParams)


class AuthRequest(BaseModel):
    email: str = Field(min_length=5, max_length=120)
    password: str = Field(min_length=6, max_length=128)
    clinic_label: Optional[str] = Field(default="District Health Node", max_length=80)