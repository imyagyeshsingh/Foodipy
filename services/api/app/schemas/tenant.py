import uuid
from datetime import datetime
from typing import Optional, List, Dict
from pydantic import BaseModel, ConfigDict
from services.api.app.models.tenant import MemberRole, RestaurantStatus


class RestaurantBase(BaseModel):
    name: str
    slug: str
    currency: str = "INR"


class RestaurantCreate(RestaurantBase):
    pass


class RestaurantResponse(RestaurantBase):
    id: uuid.UUID
    status: RestaurantStatus
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MemberResponse(BaseModel):
    id: uuid.UUID
    user_id: str
    role: MemberRole
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


class RestaurantMeResponse(BaseModel):
    restaurant: RestaurantResponse
    role: MemberRole
    user_id: str


class CafeKeyLoginRequest(BaseModel):
    slug: str
    access_pin: str


class CafeRegisterRequest(BaseModel):
    name: str
    slug: str
    currency: str = "INR"
    access_pin: str


class CafeLoginResponse(BaseModel):
    restaurant: RestaurantResponse
    user_id: str
    role: MemberRole
    access_pin: str
    token: str


class PromoBanner(BaseModel):
    id: str
    title: str
    subtitle: Optional[str] = None
    badge: Optional[str] = None
    code: Optional[str] = None
    image_url: Optional[str] = None
    bg_gradient: Optional[str] = None
    target_category: Optional[str] = None
    is_active: bool = True


class PromoBannerCreate(BaseModel):
    title: str
    subtitle: Optional[str] = None
    badge: Optional[str] = None
    code: Optional[str] = None
    image_url: Optional[str] = None
    bg_gradient: Optional[str] = None
    target_category: Optional[str] = None
    is_active: bool = True


class PromoBannerUpdate(BaseModel):
    title: Optional[str] = None
    subtitle: Optional[str] = None
    badge: Optional[str] = None
    code: Optional[str] = None
    image_url: Optional[str] = None
    bg_gradient: Optional[str] = None
    target_category: Optional[str] = None
    is_active: Optional[bool] = None


# --- Sales Analytics & Owner Dashboard Schemas ---

class SalesSummaryItem(BaseModel):
    total_sales_minor: int
    total_orders: int
    completed_orders: int
    cancelled_orders: int
    avg_order_value_minor: int
    growth_percent: Optional[float] = None
    label: str


class SalesChartPoint(BaseModel):
    label: str
    date_key: str
    sales_minor: int
    orders_count: int


class TopDishItem(BaseModel):
    name: str
    quantity: int
    revenue_minor: int
    menu_item_id: Optional[str] = None


class PaymentMethodStats(BaseModel):
    method: str
    count: int
    amount_minor: int
    percentage: float


class RecentSalesOrder(BaseModel):
    id: str
    order_code: str
    table_number: Optional[str] = None
    total_minor: int
    status: str
    payment_status: str
    created_at: str
    items_count: int


class SalesAnalyticsResponse(BaseModel):
    timeframe: str
    currency: str
    onboarding_date: str
    summary_by_timeframe: Dict[str, SalesSummaryItem]
    current_period: SalesSummaryItem
    chart_data: List[SalesChartPoint]
    top_dishes: List[TopDishItem]
    payment_methods: List[PaymentMethodStats]
    recent_orders: List[RecentSalesOrder]


