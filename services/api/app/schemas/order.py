import html
import uuid
from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, ConfigDict, field_validator

from services.api.app.models.order import OrderSource, OrderStatus, PaymentStatus


def sanitize_text(v: Optional[str]) -> Optional[str]:
    if v is None:
        return None
    # Strip null bytes and control chars
    clean = "".join(ch for ch in v if ch in ("\n", "\t") or (ord(ch) >= 32 and ord(ch) != 127))
    clean = html.escape(clean.strip())
    return clean if clean else None


class OrderItemCreate(BaseModel):
    menu_item_id: uuid.UUID
    quantity: int = Field(default=1, ge=1, le=50)
    variant_id: Optional[uuid.UUID] = None
    addon_ids: Optional[List[uuid.UUID]] = Field(default_factory=list)
    special_instructions: Optional[str] = Field(default=None, max_length=255)

    @field_validator("special_instructions", mode="after")
    @classmethod
    def clean_instructions(cls, v: Optional[str]) -> Optional[str]:
        return sanitize_text(v)


class OrderSubmitPublic(BaseModel):
    qr_token: str = Field(..., description="Table cryptographic QR token from URL")
    items: List[OrderItemCreate] = Field(..., min_length=1, description="Order line items")
    special_instructions: Optional[str] = Field(default=None, max_length=500)
    customer_name: str = Field(..., min_length=1, max_length=100, description="Customer name is required")
    customer_phone: Optional[str] = Field(default=None, max_length=20)
    idempotency_key: Optional[str] = Field(default=None, max_length=128)

    @field_validator("customer_name", mode="after")
    @classmethod
    def validate_customer_name(cls, v: str) -> str:
        clean = sanitize_text(v)
        if not clean or len(clean.strip()) == 0:
            raise ValueError("Customer name is required to place a table order")
        return clean.strip()

    @field_validator("special_instructions", "customer_phone", mode="after")
    @classmethod
    def clean_fields(cls, v: Optional[str]) -> Optional[str]:
        return sanitize_text(v)


class OrderSubmitStaff(BaseModel):
    table_id: Optional[uuid.UUID] = None
    source: OrderSource = Field(default=OrderSource.WAITER)
    items: List[OrderItemCreate] = Field(..., min_length=1)
    special_instructions: Optional[str] = Field(default=None, max_length=500)
    customer_name: Optional[str] = Field(default=None, max_length=100)
    idempotency_key: Optional[str] = Field(default=None, max_length=128)

    @field_validator("special_instructions", "customer_name", mode="after")
    @classmethod
    def clean_fields(cls, v: Optional[str]) -> Optional[str]:
        return sanitize_text(v)


class OrderStatusUpdate(BaseModel):
    status: OrderStatus
    reason: Optional[str] = Field(default=None, max_length=255)


class OrderItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    menu_item_id: Optional[uuid.UUID] = None
    item_name_snapshot: str
    unit_price_snapshot_minor: int
    formatted_unit_price: str
    quantity: int
    options_snapshot: Dict[str, Any]
    line_total_minor: int
    formatted_line_total: str
    special_instructions: Optional[str] = None


class OrderStatusHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    prior_status: Optional[str] = None
    new_status: str
    changed_by: Optional[str] = None
    reason: Optional[str] = None
    timestamp: datetime


class OrderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    restaurant_id: uuid.UUID
    table_id: Optional[uuid.UUID] = None
    table_number: Optional[str] = None
    order_code: str
    public_order_token: str
    source: OrderSource
    status: OrderStatus
    payment_status: PaymentStatus
    currency: str
    subtotal_minor: int
    formatted_subtotal: str
    tax_minor: int
    formatted_tax: str
    total_minor: int
    formatted_total: str
    paid_minor: int = 0
    formatted_paid: str = "₹0.00"
    remaining_balance_minor: int = 0
    formatted_remaining_balance: str = "₹0.00"
    special_instructions: Optional[str] = None
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    items: List[OrderItemResponse] = Field(default_factory=list)
    status_history: List[OrderStatusHistoryResponse] = Field(default_factory=list)
    created_at: datetime


class OrderPreviewRequest(BaseModel):
    qr_token: str
    items: List[OrderItemCreate]


class OrderPreviewResponse(BaseModel):
    currency: str
    subtotal_minor: int
    formatted_subtotal: str
    tax_minor: int
    formatted_tax: str
    total_minor: int
    formatted_total: str
    items_count: int
