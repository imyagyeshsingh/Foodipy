export function getApiBaseUrl(): string {
  let url = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8001";
  url = url.replace("localhost:8001", "127.0.0.1:8001").replace(/\/+$/, "");
  return url;
}

export function getWsBaseUrl(): string {
  let url =
    process.env.NEXT_PUBLIC_WS_URL ||
    process.env.NEXT_PUBLIC_API_URL?.replace(/^http/, "ws") ||
    "ws://127.0.0.1:8001";
  url = url.replace("localhost:8001", "127.0.0.1:8001").replace(/\/+$/, "");
  return url;
}

export class ApiError extends Error {
  status: number;
  data: any;

  constructor(status: number, message: string, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
    this.name = "ApiError";
  }
}

export interface RequestOptions extends RequestInit {
  userId?: string;
  restaurantId?: string;
}

export async function fetchApi<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  const url = `${baseUrl}${cleanEndpoint}`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  const effectiveToken =
    typeof window !== "undefined" ? localStorage.getItem("auth_token") || undefined : undefined;
  const effectiveUserId =
    options.userId ||
    (typeof window !== "undefined" ? localStorage.getItem("auth_user_id") || undefined : undefined);

  if (effectiveToken && !headers["Authorization"]) {
    headers["Authorization"] = `Bearer ${effectiveToken}`;
  }
  if (effectiveUserId) {
    headers["X-User-ID"] = effectiveUserId;
  }

  const effectiveRestId =
    options.restaurantId ||
    (typeof window !== "undefined" ? localStorage.getItem("active_restaurant_id") || undefined : undefined);
  if (effectiveRestId) {
    headers["X-Restaurant-ID"] = effectiveRestId;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 120000);

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      signal: options.signal || controller.signal,
    });
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err.name === "AbortError") {
      throw new ApiError(408, "Backend server is waking up. Please try again in a few seconds.");
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    // If unauthorized, clear stale credentials and redirect to login
    if (response.status === 401 && typeof window !== "undefined") {
      if (!window.location.pathname.startsWith("/login") && !window.location.pathname.startsWith("/menu")) {
        localStorage.removeItem("auth_token");
        localStorage.removeItem("auth_user_id");
        localStorage.removeItem("active_restaurant_id");
        localStorage.removeItem("active_restaurant_name");
        localStorage.removeItem("active_restaurant_slug");
        localStorage.removeItem("active_restaurant_pin");
        sessionStorage.clear();
        window.location.href = "/login";
      }
    }

    let errorData = null;
    try {
      errorData = await response.json();
    } catch {
      // response is not JSON
    }
    throw new ApiError(
      response.status,
      errorData?.detail || `API request failed with status ${response.status}`,
      errorData
    );
  }

  if (response.status === 204) {
    return {} as T;
  }

  return response.json();
}

export interface HealthStatus {
  status: string;
  app_name: string;
  environment: string;
  version: string;
}

export interface ReadinessStatus {
  status: string;
  database: string;
  error?: string;
}

export interface Restaurant {
  id: string;
  name: string;
  slug: string;
  currency: string;
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED";
  created_at: string;
}

export interface RestaurantMeResponse {
  restaurant: Restaurant;
  role: "OWNER" | "MANAGER" | "STAFF";
  user_id: string;
}

export interface TableItem {
  id: string;
  restaurant_id: string;
  table_number: string;
  qr_token: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface TablePublicContext {
  restaurant_id: string;
  restaurant_name: string;
  restaurant_slug: string;
  currency: string;
  table_id: string;
  table_number: string;
  qr_token: string;
  menu?: PublicMenuResponse;
}

export interface VideoInfo {
  id: string;
  platform: "INSTAGRAM_REEL" | "YOUTUBE_VIDEO" | "YOUTUBE_SHORTS";
  source_url: string;
  embed_id: string;
  is_active: boolean;
}

export interface VariantInfo {
  id: string;
  name: string;
  price_delta_minor: number;
  is_default: boolean;
}

export interface AddonInfo {
  id: string;
  name: string;
  price_minor: number;
  is_active: boolean;
}

export interface PublicMenuItem {
  id: string;
  name: string;
  description?: string;
  price_minor: number;
  currency: string;
  formatted_price: string;
  is_available: boolean;
  prep_time_minutes: number;
  dietary_flags: string[];
  image_url?: string | null;
  model_3d_url?: string | null;
  video?: VideoInfo | null;
  variants: VariantInfo[];
  addons: AddonInfo[];
}

export interface PublicCategoryWithItems {
  id: string;
  name: string;
  display_order: number;
  image_url?: string | null;
  items: PublicMenuItem[];
}

export interface PromoBanner {
  id: string;
  title: string;
  subtitle?: string;
  badge?: string;
  code?: string;
  image_url?: string;
  bg_gradient?: string;
  target_category?: string;
  is_active: boolean;
}

export interface PublicMenuResponse {
  restaurant_id: string;
  restaurant_name: string;
  restaurant_slug: string;
  currency: string;
  categories: PublicCategoryWithItems[];
  banners?: PromoBanner[];
}

export interface CategoryItem {
  id: string;
  restaurant_id: string;
  name: string;
  display_order: number;
  is_active: boolean;
  image_url?: string | null;
}

export interface MenuItemAdmin {
  id: string;
  restaurant_id: string;
  category_id: string;
  name: string;
  description?: string;
  price_minor: number;
  currency: string;
  is_available: boolean;
  prep_time_minutes: number;
  dietary_flags: string[];
  assets: Array<{ id: string; asset_type: "IMAGE" | "MODEL_3D"; provider_url: string }>;
  videos: VideoInfo[];
  variants: VariantInfo[];
  addons: AddonInfo[];
}

export interface CafeLoginResponse {
  restaurant: Restaurant;
  user_id: string;
  role: string;
  access_pin: string;
  token: string;
}

export const api = {
  getHealth: () => fetchApi<HealthStatus>("/health"),
  getReadiness: () => fetchApi<ReadinessStatus>("/ready"),

  // Cafe Partner Auth
  loginCafe: (data: { slug: string; access_pin: string }) =>
    fetchApi<CafeLoginResponse>("/api/v1/restaurant/auth/login", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  registerCafe: (data: { name: string; slug: string; currency?: string; access_pin: string }) =>
    fetchApi<CafeLoginResponse>("/api/v1/restaurant/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  // Restaurant Admin - Onboarding & Tables
  onboardRestaurant: (data: { name: string; slug: string; currency?: string }, userId: string) =>
    fetchApi<Restaurant>("/api/v1/restaurant/onboard", {
      method: "POST",
      body: JSON.stringify(data),
      userId,
    }),

  getRestaurantMe: (userId: string, restaurantId?: string) =>
    fetchApi<RestaurantMeResponse>("/api/v1/restaurant/me", {
      userId,
      restaurantId,
    }),

  getMyRestaurants: (userId: string) =>
    fetchApi<RestaurantMeResponse[]>("/api/v1/restaurant/my-restaurants", {
      userId,
    }),

  getTables: (userId: string, restaurantId?: string) =>
    fetchApi<TableItem[]>("/api/v1/restaurant/tables", {
      userId,
      restaurantId,
    }),

  createTable: (table_number: string, userId: string, restaurantId?: string) =>
    fetchApi<TableItem>("/api/v1/restaurant/tables", {
      method: "POST",
      body: JSON.stringify({ table_number }),
      userId,
      restaurantId,
    }),

  updateTable: (
    tableId: string,
    data: { table_number?: string; is_active?: boolean; cycle_qr_token?: boolean },
    userId: string,
    restaurantId?: string
  ) =>
    fetchApi<TableItem>(`/api/v1/restaurant/tables/${tableId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
      userId,
      restaurantId,
    }),

  deleteTable: (tableId: string, userId: string, restaurantId?: string) =>
    fetchApi<void>(`/api/v1/restaurant/tables/${tableId}`, {
      method: "DELETE",
      userId,
      restaurantId,
    }),

  // Public Diner QR Context & Menu
  getTablePublicContext: (qrToken: string) =>
    fetchApi<TablePublicContext>(`/api/v1/public/tables/${qrToken}/context`),

  getPublicMenu: (slug: string) =>
    fetchApi<PublicMenuResponse>(`/api/v1/public/restaurants/${slug}/menu`),

  // Restaurant Menu Management
  getCategories: (userId: string, restaurantId?: string) =>
    fetchApi<CategoryItem[]>("/api/v1/restaurant/categories", {
      userId,
      restaurantId,
    }),

  createCategory: (
    data: { name: string; display_order?: number; is_active?: boolean; image_url?: string },
    userId: string,
    restaurantId?: string
  ) =>
    fetchApi<CategoryItem>("/api/v1/restaurant/categories", {
      method: "POST",
      body: JSON.stringify(data),
      userId,
      restaurantId,
    }),

  updateCategory: (
    categoryId: string,
    data: { name?: string; display_order?: number; is_active?: boolean; image_url?: string | null },
    userId: string,
    restaurantId?: string
  ) =>
    fetchApi<CategoryItem>(`/api/v1/restaurant/categories/${categoryId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
      userId,
      restaurantId,
    }),

  deleteCategory: (categoryId: string, userId: string, restaurantId?: string) =>
    fetchApi<void>(`/api/v1/restaurant/categories/${categoryId}`, {
      method: "DELETE",
      userId,
      restaurantId,
    }),

  uploadDishImage: async (file: File): Promise<{ url: string; public_id?: string }> => {
    if (!file.type || !file.type.startsWith("image/")) {
      throw new Error("Only dish photos/images are permitted (JPG, PNG, WebP). Videos are not allowed.");
    }
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/upload/image", {
      method: "POST",
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to upload dish photo to Cloudinary");
    }
    return data;
  },

  importImageFromUrl: async (
    imageUrl: string
  ): Promise<{ url: string; public_id?: string; width?: number; height?: number }> => {
    const res = await fetch("/api/upload/image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageUrl }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to import image from link");
    }
    return data;
  },

  getMenuItems: (userId: string, restaurantId?: string, categoryId?: string) =>
    fetchApi<MenuItemAdmin[]>(`/api/v1/restaurant/menu-items${categoryId ? `?category_id=${categoryId}` : ""}`, {
      userId,
      restaurantId,
    }),

  createMenuItem: (data: any, userId: string, restaurantId?: string) =>
    fetchApi<MenuItemAdmin>("/api/v1/restaurant/menu-items", {
      method: "POST",
      body: JSON.stringify(data),
      userId,
      restaurantId,
    }),

  updateMenuItem: (itemId: string, data: any, userId: string, restaurantId?: string) =>
    fetchApi<MenuItemAdmin>(`/api/v1/restaurant/menu-items/${itemId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
      userId,
      restaurantId,
    }),

  deleteMenuItem: (itemId: string, userId: string, restaurantId?: string) =>
    fetchApi<void>(`/api/v1/restaurant/menu-items/${itemId}`, {
      method: "DELETE",
      userId,
      restaurantId,
    }),

  // Promo & Offer Banners (Cafe Owner Self-Management)
  getPromoBanners: (userId: string, restaurantId?: string) =>
    fetchApi<PromoBanner[]>("/api/v1/restaurant/banners", {
      userId,
      restaurantId,
    }),

  // Cafe Sales Analytics Dashboard
  getSalesAnalytics: (
    timeframe: "today" | "week" | "month" | "year" | "lifetime" = "today",
    userId: string,
    restaurantId?: string
  ) =>
    fetchApi<SalesAnalyticsResponse>(
      `/api/v1/restaurant/analytics/sales?timeframe=${timeframe}`,
      {
        userId,
        restaurantId,
      }
    ),

  createPromoBanner: (data: Omit<PromoBanner, "id">, userId: string, restaurantId?: string) =>
    fetchApi<PromoBanner>("/api/v1/restaurant/banners", {
      method: "POST",
      body: JSON.stringify(data),
      userId,
      restaurantId,
    }),

  updatePromoBanner: (id: string, data: Partial<PromoBanner>, userId: string, restaurantId?: string) =>
    fetchApi<PromoBanner>(`/api/v1/restaurant/banners/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
      userId,
      restaurantId,
    }),

  deletePromoBanner: (id: string, userId: string, restaurantId?: string) =>
    fetchApi<void>(`/api/v1/restaurant/banners/${id}`, {
      method: "DELETE",
      userId,
      restaurantId,
    }),


  attachMenuItemAsset: (
    itemId: string,
    data: { asset_type: "IMAGE" | "MODEL_3D"; provider_url: string; file_size_bytes?: number },
    userId: string,
    restaurantId?: string
  ) =>
    fetchApi<{ id: string; asset_type: string; provider_url: string }>(
      `/api/v1/restaurant/menu-items/${itemId}/assets`,
      {
        method: "POST",
        body: JSON.stringify(data),
        userId,
        restaurantId,
      }
    ),

  removeMenuItemAsset: (itemId: string, assetId: string, userId: string, restaurantId?: string) =>
    fetchApi<void>(`/api/v1/restaurant/menu-items/${itemId}/assets/${assetId}`, {
      method: "DELETE",
      userId,
      restaurantId,
    }),

  attachMenuItemVideo: (itemId: string, sourceUrl: string, userId: string, restaurantId?: string) =>
    fetchApi<VideoInfo>(`/api/v1/restaurant/menu-items/${itemId}/videos`, {
      method: "POST",
      body: JSON.stringify({ source_url: sourceUrl }),
      userId,
      restaurantId,
    }),

  removeMenuItemVideo: (itemId: string, videoId: string, userId: string, restaurantId?: string) =>
    fetchApi<void>(`/api/v1/restaurant/menu-items/${itemId}/videos/${videoId}`, {
      method: "DELETE",
      userId,
      restaurantId,
    }),

  // Orders
  previewOrder: (qrToken: string, items: Array<{ menu_item_id: string; quantity: number; variant_id?: string; addon_ids?: string[]; special_instructions?: string }>) =>
    fetchApi<OrderPreviewResponse>("/api/v1/public/orders/preview", {
      method: "POST",
      body: JSON.stringify({ qr_token: qrToken, items }),
    }),

  submitOrder: (data: {
    qr_token: string;
    items: Array<{ menu_item_id: string; quantity: number; variant_id?: string; addon_ids?: string[]; special_instructions?: string }>;
    special_instructions?: string;
    customer_name: string;
    customer_phone?: string;
    idempotency_key?: string;
  }) =>
    fetchApi<OrderDetail>("/api/v1/public/orders", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  getPublicOrder: (publicOrderToken: string) =>
    fetchApi<OrderDetail>(`/api/v1/public/orders/${publicOrderToken}`),

  getRestaurantOrders: (userId: string, restaurantId?: string, status?: string) =>
    fetchApi<OrderDetail[]>(`/api/v1/restaurant/orders${status ? `?status=${status}` : ""}`, {
      userId,
      restaurantId,
    }),

  createStaffOrder: (data: any, userId: string, restaurantId?: string) =>
    fetchApi<OrderDetail>("/api/v1/restaurant/orders", {
      method: "POST",
      body: JSON.stringify(data),
      userId,
      restaurantId,
    }),

  updateOrderStatus: (orderId: string, status: string, reason?: string, userId?: string, restaurantId?: string) =>
    fetchApi<OrderDetail>(`/api/v1/restaurant/orders/${orderId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, reason }),
      userId,
      restaurantId,
    }),

  // Phase 6: Payments & Immutable Audit Trail
  recordPayment: (
    orderId: string,
    amount_minor: number,
    method: "CASH" | "UPI_DIRECT" | "CARD_TERMINAL" | "OTHER" = "CASH",
    notes?: string,
    userId?: string,
    restaurantId?: string
  ) =>
    fetchApi<{ payment: PaymentRecord; settlement: OrderSettlementSummary }>(
      `/api/v1/restaurant/orders/${orderId}/payments`,
      {
        method: "POST",
        body: JSON.stringify({ amount_minor, method, notes }),
        userId,
        restaurantId,
      }
    ),

  voidPayment: (
    orderId: string,
    paymentId: string,
    reason: string,
    userId?: string,
    restaurantId?: string
  ) =>
    fetchApi<{ payment: PaymentRecord; settlement: OrderSettlementSummary }>(
      `/api/v1/restaurant/orders/${orderId}/payments/${paymentId}/void`,
      {
        method: "POST",
        body: JSON.stringify({ reason }),
        userId,
        restaurantId,
      }
    ),

  getOrderSettlement: (orderId: string, userId?: string, restaurantId?: string) =>
    fetchApi<OrderSettlementSummary>(`/api/v1/restaurant/orders/${orderId}/settlement`, {
      userId,
      restaurantId,
    }),

  // Phase 7: Live Item Ratings, Reactions & Feedback
  submitOrderItemReview: (
    publicOrderToken: string,
    orderItemId: string,
    rating: number,
    reviewText?: string
  ) =>
    fetchApi<{ review: ItemReview; aggregate: ItemAggregateFeedback }>(
      `/api/v1/public/orders/${publicOrderToken}/items/${orderItemId}/review`,
      {
        method: "POST",
        body: JSON.stringify({ rating, review_text: reviewText }),
      }
    ),

  submitOrderItemReaction: (
    publicOrderToken: string,
    orderItemId: string,
    reaction: "LOVE" | "TASTY" | "LIKE" | "AVERAGE" | "DISLIKE"
  ) =>
    fetchApi<{ reaction: ItemReaction; aggregate: ItemAggregateFeedback }>(
      `/api/v1/public/orders/${publicOrderToken}/items/${orderItemId}/reaction`,
      {
        method: "POST",
        body: JSON.stringify({ reaction }),
      }
    ),

  getOrderFeedbackStatus: (publicOrderToken: string) =>
    fetchApi<OrderFeedbackStatusResponse>(
      `/api/v1/public/orders/${publicOrderToken}/feedback`
    ),

  getMenuItemFeedback: (itemId: string) =>
    fetchApi<ItemAggregateFeedback>(`/api/v1/public/menu-items/${itemId}/feedback`),

  getRestaurantReviews: (userId: string, restaurantId?: string) =>
    fetchApi<ItemReview[]>("/api/v1/restaurant/reviews", {
      userId,
      restaurantId,
    }),

  moderateReviewFlag: (
    reviewId: string,
    isFlagged: boolean,
    reason?: string,
    userId?: string,
    restaurantId?: string
  ) =>
    fetchApi<ItemReview>(`/api/v1/restaurant/reviews/${reviewId}/flag`, {
      method: "PATCH",
      body: JSON.stringify({ is_flagged: isFlagged, reason }),
      userId,
      restaurantId,
    }),
};

export interface ItemReview {
  id: string;
  restaurant_id: string;
  menu_item_id: string;
  order_id: string;
  order_item_id: string;
  rating: number;
  review_text?: string | null;
  is_flagged: boolean;
  created_at: string;
  updated_at: string;
}

export interface ItemReaction {
  id: string;
  restaurant_id: string;
  menu_item_id: string;
  order_id: string;
  order_item_id: string;
  reaction: "LOVE" | "TASTY" | "LIKE" | "AVERAGE" | "DISLIKE";
  created_at: string;
  updated_at: string;
}

export interface ItemAggregateFeedback {
  menu_item_id: string;
  average_rating: number;
  review_count: number;
  rating_breakdown: Record<number, number>;
  reaction_counts: {
    LOVE: number;
    TASTY: number;
    LIKE: number;
    AVERAGE: number;
    DISLIKE: number;
  };
  recent_reviews: ItemReview[];
}

export interface OrderItemFeedbackState {
  order_item_id: string;
  menu_item_id: string;
  item_name: string;
  review?: ItemReview | null;
  reaction?: ItemReaction | null;
}

export interface OrderFeedbackStatusResponse {
  order_id: string;
  public_order_token: string;
  order_status: string;
  is_eligible: boolean;
  items: OrderItemFeedbackState[];
}

export interface OrderItemSnapshot {
  id: string;
  menu_item_id?: string;
  item_name_snapshot: string;
  unit_price_snapshot_minor: number;
  formatted_unit_price: string;
  quantity: number;
  options_snapshot: {
    variant?: { id: string; name: string; price_delta_minor: number } | null;
    addons?: Array<{ id: string; name: string; price_minor: number }>;
  };
  line_total_minor: number;
  formatted_line_total: string;
  special_instructions?: string;
}

export interface OrderStatusHistoryItem {
  id: string;
  prior_status?: string | null;
  new_status: string;
  changed_by?: string | null;
  reason?: string | null;
  timestamp: string;
}

export interface PaymentRecord {
  id: string;
  restaurant_id: string;
  order_id: string;
  amount_minor: number;
  formatted_amount: string;
  currency: string;
  method: "CASH" | "UPI_DIRECT" | "CARD_TERMINAL" | "OTHER";
  status: "PAID" | "VOIDED";
  recorded_by: string;
  paid_at: string;
  notes?: string | null;
  created_at: string;
}

export interface PaymentAuditEvent {
  id: string;
  order_id: string;
  payment_id?: string | null;
  actor_id: string;
  action: "RECORDED" | "CORRECTED" | "VOIDED";
  before_state: any;
  after_state: any;
  reason?: string | null;
  timestamp: string;
}

export interface OrderSettlementSummary {
  order_id: string;
  currency: string;
  total_minor: number;
  formatted_total: string;
  paid_minor: number;
  formatted_paid: string;
  remaining_balance_minor: number;
  formatted_remaining_balance: string;
  payment_status: "UNPAID" | "PARTIALLY_PAID" | "PAID" | "REFUNDED";
  payments: PaymentRecord[];
  audit_events: PaymentAuditEvent[];
}

export interface OrderDetail {
  id: string;
  restaurant_id: string;
  table_id?: string | null;
  table_number?: string | null;
  order_code: string;
  public_order_token: string;
  source: "QR" | "WAITER" | "COUNTER";
  status: "NEW" | "ACCEPTED" | "PREPARING" | "READY" | "SERVED" | "COMPLETED" | "CANCELLED";
  payment_status: "UNPAID" | "PARTIALLY_PAID" | "PAID" | "REFUNDED";
  currency: string;
  subtotal_minor: number;
  formatted_subtotal: string;
  tax_minor: number;
  formatted_tax: string;
  total_minor: number;
  formatted_total: string;
  paid_minor: number;
  formatted_paid: string;
  remaining_balance_minor: number;
  formatted_remaining_balance: string;
  special_instructions?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  items: OrderItemSnapshot[];
  status_history: OrderStatusHistoryItem[];
  created_at: string;
}

export interface OrderPreviewResponse {
  currency: string;
  subtotal_minor: number;
  formatted_subtotal: string;
  tax_minor: number;
  formatted_tax: string;
  total_minor: number;
  formatted_total: string;
  items_count: number;
}

// --- Sales Analytics Dashboard Interfaces ---

export interface SalesSummaryItem {
  total_sales_minor: number;
  total_orders: number;
  completed_orders: number;
  cancelled_orders: number;
  avg_order_value_minor: number;
  growth_percent: number | null;
  label: string;
}

export interface SalesChartPoint {
  label: string;
  date_key: string;
  sales_minor: number;
  orders_count: number;
}

export interface TopDishItem {
  name: string;
  quantity: number;
  revenue_minor: number;
  menu_item_id?: string | null;
}

export interface PaymentMethodStats {
  method: string;
  count: number;
  amount_minor: number;
  percentage: number;
}

export interface RecentSalesOrder {
  id: string;
  order_code: string;
  table_number?: string | null;
  total_minor: number;
  status: string;
  payment_status: string;
  created_at: string;
  items_count: number;
}

export interface SalesAnalyticsResponse {
  timeframe: "today" | "week" | "month" | "year" | "lifetime";
  currency: string;
  onboarding_date: string;
  summary_by_timeframe: Record<"today" | "week" | "month" | "year" | "lifetime", SalesSummaryItem>;
  current_period: SalesSummaryItem;
  chart_data: SalesChartPoint[];
  top_dishes: TopDishItem[];
  payment_methods: PaymentMethodStats[];
  recent_orders: RecentSalesOrder[];
}


