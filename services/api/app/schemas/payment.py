import uuid
from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, ConfigDict

from services.api.app.models.order import PaymentStatus
from services.api.app.models.payment import PaymentMethod, PaymentRecordStatus, PaymentAuditAction


class PaymentRecordRequest(BaseModel):
    amount_minor: int = Field(..., gt=0, description="Amount paid in minor units (e.g. paise / cents)")
    method: PaymentMethod = Field(default=PaymentMethod.CASH)
    notes: Optional[str] = Field(default=None, max_length=255)


class PaymentVoidRequest(BaseModel):
    reason: str = Field(..., min_length=3, max_length=255, description="Reason for voiding the payment record")


class PaymentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    restaurant_id: uuid.UUID
    order_id: uuid.UUID
    amount_minor: int
    formatted_amount: str
    currency: str
    method: PaymentMethod
    status: PaymentRecordStatus
    recorded_by: str
    paid_at: datetime
    notes: Optional[str] = None
    created_at: datetime


class PaymentAuditEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    order_id: uuid.UUID
    payment_id: Optional[uuid.UUID] = None
    actor_id: str
    action: PaymentAuditAction
    before_state: Dict[str, Any]
    after_state: Dict[str, Any]
    reason: Optional[str] = None
    timestamp: datetime


class OrderSettlementSummaryResponse(BaseModel):
    order_id: uuid.UUID
    currency: str
    total_minor: int
    formatted_total: str
    paid_minor: int
    formatted_paid: str
    remaining_balance_minor: int
    formatted_remaining_balance: str
    payment_status: PaymentStatus
    payments: List[PaymentResponse] = Field(default_factory=list)
    audit_events: List[PaymentAuditEventResponse] = Field(default_factory=list)
