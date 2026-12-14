from datetime import date
from typing import Any, Literal, Optional
from pydantic import BaseModel, Field

class LoginRequest(BaseModel):
    username: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: str
    username: str
    full_name: str
    role: str
    entity_ref_id: Optional[str] = None

class SourceCreate(BaseModel):
    desa_code: str
    desa_name: str
    kk_number: str = Field(..., min_length=6, max_length=20)
    head_of_family: str

class BatchCreate(BaseModel):
    source_id: str
    category_id: Literal["ORG", "PLS", "KRT", "LGK", "RSD"]
    source_weight_kg: float = Field(..., gt=0)
    client_sync_uuid: str

class WeighingVerifyRequest(BaseModel):
    batch_code: str
    tps3r_id: str
    gross_weight_kg: float = Field(..., gt=0)
    contamination_pct: float = Field(..., ge=0, le=100)
    grade_code: Literal["GRADE_A", "GRADE_B", "GRADE_C"]
    client_sync_uuid: str

class TransactionCollectRequest(BaseModel):
    batch_code: str
    collector_id: Optional[str] = None
    sold_weight_kg: float = Field(..., gt=0)
    unit_price_idr: float = Field(..., ge=0)
    client_sync_uuid: str

class IncentiveClaimRequest(BaseModel):
    batch_code: str
    notes: Optional[str] = None

class PickupScheduleCreate(BaseModel):
    desa_code: str
    tps3r_id: str
    scheduled_date: date
    vehicle_plate: str

class TpaTicketCreate(BaseModel):
    tps3r_id: str
    ticket_number: str
    residue_weight_ton: float = Field(..., gt=0)
    disposal_cost_idr: float = Field(..., ge=0)

class SyncItem(BaseModel):
    entity_type: Literal["BATCH_CREATE", "WEIGHING_VERIFY", "TRANSACTION_COLLECT"]
    client_sync_uuid: str
    payload: dict[str, Any]

class SyncPushRequest(BaseModel):
    items: list[SyncItem]
