"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ChefHat,
  QrCode,
  Layers,
  Utensils,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertCircle,
  Plus,
  Flame,
  Check,
  ShoppingBag,
  RefreshCw,
  X,
  Filter,
  CreditCard,
  Receipt,
  History,
  ShieldCheck,
  Banknote,
  Smartphone,
  Star,
  Flag,
  MessageSquare,
  Lock,
} from "lucide-react";
import {
  api,
  getWsBaseUrl,
  OrderDetail,
  RestaurantMeResponse,
  TableItem,
  CategoryItem,
  MenuItemAdmin,
  OrderSettlementSummary,
  PaymentRecord,
  ItemReview,
} from "@/lib/api";
import { useWebSocket, playNotificationChime } from "@/lib/useWebSocket";
import { RestaurantSwitcher } from "@/components/RestaurantSwitcher";

const getEffectiveUserId = () =>
  typeof window !== "undefined"
    ? localStorage.getItem("auth_user_id") || ""
    : "";

const STATUS_FILTERS = [
  { key: "ALL", label: "All Tickets" },
  { key: "NEW", label: "New (Unaccepted)", color: "text-blue-400" },
  { key: "ACCEPTED", label: "Accepted", color: "text-amber-400" },
  { key: "PREPARING", label: "Cooking", color: "text-orange-400" },
  { key: "READY", label: "Ready to Serve", color: "text-emerald-400" },
  { key: "SERVED", label: "Served", color: "text-slate-400" },
];

export default function AdminOrdersPage() {
  const DEMO_USER_ID = getEffectiveUserId();
  const [mounted, setMounted] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("auth_token");
      const userId = localStorage.getItem("auth_user_id");
      return Boolean(token && userId);
    }
    return false;
  });
  const [profile, setProfile] = useState<RestaurantMeResponse | null>(null);
  const [orders, setOrders] = useState<OrderDetail[]>([]);
  const [tables, setTables] = useState<TableItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItemAdmin[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Waiter Fast Order Modal
  const [isNewOrderModalOpen, setIsNewOrderModalOpen] = useState(false);
  const [selectedTableId, setSelectedTableId] = useState<string>("");
  const [staffOrderItems, setStaffOrderItems] = useState<Array<{ item: MenuItemAdmin; qty: number }>>([]);
  const [staffNotes, setStaffNotes] = useState("");
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Phase 6: Payment Recording Modal
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentOrder, setPaymentOrder] = useState<OrderDetail | null>(null);
  const [paymentAmountMajor, setPaymentAmountMajor] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "UPI_DIRECT" | "CARD_TERMINAL" | "OTHER">("CASH");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [submittingPayment, setSubmittingPayment] = useState(false);

  // Phase 6: Settlement & Audit Trail Modal
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [auditOrder, setAuditOrder] = useState<OrderDetail | null>(null);
  const [settlementSummary, setSettlementSummary] = useState<OrderSettlementSummary | null>(null);
  const [loadingAudit, setLoadingAudit] = useState(false);

  // Phase 7: Diner Reviews & Moderation Modal
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);
  const [reviewsList, setReviewsList] = useState<ItemReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);

  const loadData = async (isManual = false, targetRestaurantId?: string) => {
    if (isManual) setIsRefreshing(true);
    try {
      const savedId =
        targetRestaurantId ||
        (typeof window !== "undefined" ? localStorage.getItem("active_restaurant_id") || undefined : undefined);
      let me: RestaurantMeResponse | null = null;
      try {
        me = await api.getRestaurantMe(DEMO_USER_ID, savedId);
        setProfile(me);
        if (typeof window !== "undefined" && me?.restaurant?.id) {
          localStorage.setItem("active_restaurant_id", me.restaurant.id);
        }
      } catch {
        setProfile(null);
        setOrders([]);
        setTables([]);
        setCategories([]);
        setMenuItems([]);
        setLoading(false);
        if (isManual) setIsRefreshing(false);
        return;
      }

      const restId = me.restaurant.id;
      const [ordersData, tablesData, catsData, itemsData] = await Promise.all([
        api.getRestaurantOrders(
          DEMO_USER_ID,
          restId,
          selectedStatus === "ALL" ? undefined : selectedStatus
        ),
        api.getTables(DEMO_USER_ID, restId),
        api.getCategories(DEMO_USER_ID, restId),
        api.getMenuItems(DEMO_USER_ID, restId),
      ]);
      setOrders(ordersData);
      setTables(tablesData);
      setCategories(catsData);
      setMenuItems(itemsData);
      if (tablesData.length > 0 && !selectedTableId) {
        setSelectedTableId(tablesData[0].id);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load orders");
    } finally {
      setLoading(false);
      if (isManual) setIsRefreshing(false);
    }
  };

  const handleSwitchRestaurant = (restaurantId: string) => {
    loadData(false, restaurantId);
  };

  useEffect(() => {
    setMounted(true);
    if (typeof window !== "undefined") {
      const storedToken = localStorage.getItem("auth_token");
      const storedUser = localStorage.getItem("auth_user_id");
      if (!storedToken || !storedUser) {
        setIsAuthorized(false);
        sessionStorage.clear();
        window.location.href = "/login";
        return;
      }
      setIsAuthorized(true);
    }
    loadData();
    // Background polling reconciliation in case of network drops
    const interval = setInterval(() => {
      loadData();
    }, 6000);
    return () => clearInterval(interval);
  }, [selectedStatus]);

  // Live WebSocket Connection to Restaurant Kitchen Channel (Authenticated Staff Channel)
  const activeToken =
    typeof window !== "undefined"
      ? localStorage.getItem("auth_token") || profile?.user_id || DEMO_USER_ID
      : DEMO_USER_ID;

  const wsUrl = profile?.restaurant?.id
    ? `${getWsBaseUrl()}/ws/restaurant/${profile.restaurant.id}?token=${encodeURIComponent(activeToken)}`
    : null;

  const { status: wsStatus } = useWebSocket(wsUrl, {
    onMessage: (event, data) => {
      if (event === "ORDER_CREATED") {
        setOrders((prev) => [data, ...prev.filter((o) => o.id !== data.id)]);
        playNotificationChime();
      } else if (event === "ORDER_STATUS_UPDATED") {
        setOrders((prev) => prev.map((o) => (o.id === data.id ? data : o)));
      } else if (event === "PAYMENT_STATUS_UPDATED") {
        if (data.order) {
          setOrders((prev) => prev.map((o) => (o.id === data.order.id ? { ...o, ...data.order } : o)));
        }
        if (auditOrder && data.order && auditOrder.id === data.order.id) {
          loadAuditData(data.order.id);
        }
        playNotificationChime();
      }
    },
  });

  const getElapsedTime = (isoDate: string) => {
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000));
    if (diffSec < 60) return "Just now";
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    return `${hours}h ago`;
  };

  const handleStatusTransition = async (orderId: string, nextStatus: string, reason?: string) => {
    try {
      await api.updateOrderStatus(orderId, nextStatus, reason, DEMO_USER_ID);
      await loadData();
    } catch (err: any) {
      alert("Failed to update status: " + err.message);
    }
  };

  const handleOpenPaymentModal = (ord: OrderDetail) => {
    setPaymentOrder(ord);
    const dueMinor = ord.remaining_balance_minor !== undefined ? ord.remaining_balance_minor : ord.total_minor;
    setPaymentAmountMajor((dueMinor / 100).toFixed(2));
    setPaymentMethod("CASH");
    setPaymentNotes("");
    setIsPaymentModalOpen(true);
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentOrder) return;
    const amountVal = parseFloat(paymentAmountMajor);
    if (isNaN(amountVal) || amountVal <= 0) {
      alert("Please enter a valid payment amount greater than zero");
      return;
    }
    const amountMinor = Math.round(amountVal * 100);
    setSubmittingPayment(true);
    try {
      await api.recordPayment(
        paymentOrder.id,
        amountMinor,
        paymentMethod,
        paymentNotes || undefined,
        DEMO_USER_ID
      );
      setIsPaymentModalOpen(false);
      await loadData();
    } catch (err: any) {
      alert("Payment failed: " + err.message);
    } finally {
      setSubmittingPayment(false);
    }
  };

  const loadAuditData = async (orderId: string) => {
    setLoadingAudit(true);
    try {
      const data = await api.getOrderSettlement(orderId, DEMO_USER_ID);
      setSettlementSummary(data);
    } catch (err: any) {
      alert("Failed to load audit history: " + err.message);
    } finally {
      setLoadingAudit(false);
    }
  };

  const handleOpenAuditModal = (ord: OrderDetail) => {
    setAuditOrder(ord);
    setIsAuditModalOpen(true);
    loadAuditData(ord.id);
  };

  const handleVoidPayment = async (paymentId: string) => {
    if (!auditOrder) return;
    const reason = prompt("Enter mandatory audit reason for voiding this payment record:");
    if (!reason || reason.trim().length < 3) {
      alert("A valid void reason of at least 3 characters is required.");
      return;
    }
    try {
      await api.voidPayment(auditOrder.id, paymentId, reason.trim(), DEMO_USER_ID);
      await loadAuditData(auditOrder.id);
      await loadData();
    } catch (err: any) {
      alert("Failed to void payment: " + err.message);
    }
  };

  const handleOpenFeedbackModal = async () => {
    setIsFeedbackModalOpen(true);
    setLoadingReviews(true);
    try {
      const revs = await api.getRestaurantReviews(DEMO_USER_ID);
      setReviewsList(revs);
    } catch (err: any) {
      alert("Failed to load reviews: " + err.message);
    } finally {
      setLoadingReviews(false);
    }
  };

  const handleToggleFlagReview = async (reviewId: string, currentFlagged: boolean) => {
    try {
      const updated = await api.moderateReviewFlag(
        reviewId,
        !currentFlagged,
        !currentFlagged ? "Flagged inappropriate text" : undefined,
        DEMO_USER_ID
      );
      setReviewsList((prev) =>
        prev.map((r) => (r.id === reviewId ? { ...r, is_flagged: updated.is_flagged } : r))
      );
    } catch (err: any) {
      alert("Failed to moderate review: " + err.message);
    }
  };

  const handleAddDishToStaffOrder = (item: MenuItemAdmin) => {
    setStaffOrderItems((prev) => {
      const idx = prev.findIndex((p) => p.item.id === item.id);
      if (idx > -1) {
        const next = [...prev];
        next[idx].qty += 1;
        return next;
      }
      return [...prev, { item, qty: 1 }];
    });
  };

  const handleRemoveStaffItem = (itemId: string) => {
    setStaffOrderItems((prev) => prev.filter((p) => p.item.id !== itemId));
  };

  const handleSubmitStaffOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (staffOrderItems.length === 0) {
      alert("Please add at least one dish to the order");
      return;
    }

    setSubmittingOrder(true);
    try {
      const idempotencyKey = `staff_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await api.createStaffOrder(
        {
          table_id: selectedTableId || undefined,
          source: "WAITER",
          items: staffOrderItems.map((p) => ({
            menu_item_id: p.item.id,
            quantity: p.qty,
          })),
          special_instructions: staffNotes.trim() || undefined,
          idempotency_key: idempotencyKey,
        },
        DEMO_USER_ID
      );

      setIsNewOrderModalOpen(false);
      setStaffOrderItems([]);
      setStaffNotes("");
      await loadData();
    } catch (err: any) {
      alert("Failed to place waiter order: " + err.message);
    } finally {
      setSubmittingOrder(false);
    }
  };

  if (mounted && !isAuthorized) {
    return (
      <div className="min-h-screen bg-[#F0F2EF] flex items-center justify-center p-6 text-center">
        <div className="bg-white p-8 rounded-3xl border border-[#E3E0DE] cute-shadow-sm max-w-sm w-full space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#D9EAD6] border border-[#c5e0c5] flex items-center justify-center mx-auto text-[#3D5A38]">
            <Lock className="w-6 h-6 stroke-[2.2]" />
          </div>
          <h2 className="text-base font-bold text-[#5C5346]">Authorized Access Only</h2>
          <p className="text-xs text-[#7E7465]">
            Please log in with your Cafe PIN to view live orders and manage kitchen tickets.
          </p>
          <Link
            href="/login"
            className="block w-full py-2.5 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs transition-colors shadow-xs"
          >
            Go to Cafe Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F0F2EF] text-[#5C5346] selection:bg-[#E3E0DE] selection:text-[#5C5346] flex flex-col font-sans">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 w-full border-b border-[#E3E0DE] bg-[#F0F2EF]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="w-8 h-8 rounded-xl bg-white border border-[#E3E0DE] flex items-center justify-center text-[#5C5346] hover:bg-[#E3E0DE] transition-colors shadow-xs"
              title="Return to Home"
            >
              <ChefHat className="w-4 h-4 text-[#8C6057]" />
            </Link>
            <RestaurantSwitcher
              currentRestaurantId={profile?.restaurant?.id}
              onSelectRestaurant={handleSwitchRestaurant}
              userId={DEMO_USER_ID}
            />

            <nav className="hidden md:flex items-center gap-1.5 ml-4">
              <Link
                href="/admin/dashboard"
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#7E7465] hover:text-[#5C5346] hover:bg-[#E3E0DE]/50 transition-all flex items-center gap-1.5"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Sales & Analytics</span>
              </Link>
              <Link
                href="/admin/tables"
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#7E7465] hover:text-[#5C5346] hover:bg-[#E3E0DE]/50 transition-all flex items-center gap-1.5"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Tables & QR</span>
              </Link>
              <Link
                href="/admin/menu"
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#7E7465] hover:text-[#5C5346] hover:bg-[#E3E0DE]/50 transition-all flex items-center gap-1.5"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Menu & Media</span>
              </Link>
              <Link
                href="/admin/orders"
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#8C6057] text-white border border-[#8C6057] flex items-center gap-1.5 shadow-xs"
              >
                <Utensils className="w-3.5 h-3.5" />
                <span>Live Orders</span>
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className={`flex items-center gap-2 px-3 py-1 rounded-xl text-[11px] font-semibold border transition-all shadow-xs ${
                wsStatus === "CONNECTED"
                  ? "bg-[#D9EAD6] text-[#2F4F2F] border-[#C3DCC0]"
                  : wsStatus === "CONNECTING"
                  ? "bg-amber-50 text-amber-800 border-amber-200 animate-pulse"
                  : "bg-white text-[#7E7465] border-[#E3E0DE]"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  wsStatus === "CONNECTED" ? "bg-[#2F4F2F]" : wsStatus === "CONNECTING" ? "bg-amber-500" : "bg-[#A8A196]"
                }`}
              />
              <span className="font-mono text-[11px] tracking-wide">
                {wsStatus === "CONNECTED" ? "LIVE SYNC" : wsStatus === "CONNECTING" ? "CONNECTING..." : "OFFLINE"}
              </span>
            </div>

            <button
              onClick={() => loadData(true)}
              className="p-2 rounded-xl bg-white hover:bg-[#F0F2EF] border border-[#E3E0DE] text-[#5C5346] transition-colors shadow-xs cursor-pointer"
              title="Refresh tickets"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-[#8C6057]" : ""}`} />
            </button>
            <button
              onClick={handleOpenFeedbackModal}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#F0F2EF] border border-[#E3E0DE] text-[#5C5346] text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
              title="View customer reviews and ratings"
            >
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
              <span>Feedback</span>
            </button>
            <button
              onClick={() => setIsNewOrderModalOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all cursor-pointer cute-shadow-glow"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Waiter Ticket</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8 flex-1 w-full">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-xl font-bold text-[#5C5346] tracking-tight flex items-center gap-2">
              <span>Kitchen & Table Orders</span>
              <span className="text-[11px] px-2.5 py-0.5 rounded-lg bg-[#D9EAD6] text-[#2F4F2F] border border-[#C3DCC0] font-bold">
                Live Kitchen Sync
              </span>
            </h1>
            <p className="text-xs text-[#7E7465] mt-1">
              Synchronized table tickets with line-item price snapshots and workflow status control.
            </p>
          </div>

          {/* Status Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => setSelectedStatus(f.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  selectedStatus === f.key
                    ? "bg-[#8C6057] text-white shadow-xs font-bold"
                    : "bg-white border border-[#E3E0DE] text-[#7E7465] hover:text-[#5C5346] hover:bg-[#E3E0DE]/40"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Not Onboarded Alert */}
        {!loading && !profile && (
          <div className="max-w-md mx-auto py-16 text-center border border-dashed border-[#E3E0DE] rounded-2xl bg-white p-8 my-8 shadow-xs">
            <div className="w-12 h-12 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] flex items-center justify-center text-[#8C6057] mx-auto mb-4">
              <ChefHat className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-[#5C5346] tracking-tight">No Restaurant Onboarded Yet</h2>
            <p className="text-xs text-[#7E7465] mt-2 leading-relaxed">
              Please set up your restaurant and tables in the Tables & QR portal before managing orders.
            </p>
            <Link
              href="/admin/tables"
              className="mt-6 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs transition-all shadow-xs"
            >
              <span>Go to Onboarding</span>
              <span>&rarr;</span>
            </Link>
          </div>
        )}

        {/* Tickets Grid */}
        {profile && (
          loading ? (
            <div className="py-24 text-center text-[#7E7465]">
              <div className="w-7 h-7 border-2 border-[#E3E0DE] border-t-[#8C6057] rounded-full animate-spin mx-auto mb-3" />
              <p className="text-xs font-medium">Loading kitchen tickets...</p>
            </div>
          ) : orders.length === 0 ? (
          <div className="py-24 text-center border border-dashed border-[#E3E0DE] rounded-2xl bg-white/70 shadow-xs">
            <Utensils className="w-10 h-10 mx-auto text-[#A8A196] mb-3" />
            <h3 className="text-sm font-bold text-[#5C5346] mb-1">No orders found</h3>
            <p className="text-xs text-[#7E7465] max-w-sm mx-auto mb-6">
              When guests scan table QR codes or staff take orders, tickets will appear here in real time.
            </p>
            <button
              onClick={() => setIsNewOrderModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold shadow-xs cursor-pointer cute-shadow-glow"
            >
              Take First Order
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {orders.map((ord) => {
              const isNew = ord.status === "NEW";
              const isAccepted = ord.status === "ACCEPTED";
              const isCooking = ord.status === "PREPARING";
              const isReady = ord.status === "READY";
              const isServed = ord.status === "SERVED";

              return (
                <div
                  key={ord.id}
                  data-order-code={ord.order_code}
                  className={`rounded-2xl border transition-all p-4 flex flex-col justify-between bg-white shadow-xs ${
                    isNew
                      ? "border-blue-300 ring-2 ring-blue-100"
                      : isCooking
                      ? "border-[#8C6057]/50 ring-2 ring-[#8C6057]/10"
                      : isReady
                      ? "border-[#3D5A38]/40 ring-2 ring-[#D9EAD6]"
                      : "border-[#E3E0DE] hover:border-[#8C6057]/40 hover:shadow-md"
                  }`}
                >
                  <div>
                    {/* Header: Table + Customer + Code + Time */}
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap mb-1">
                          <span className="px-2.5 py-0.5 rounded-lg bg-[#F0F2EF] text-[#5C5346] font-bold text-xs inline-block border border-[#E3E0DE]">
                            {ord.table_number || "Table Order"}
                          </span>
                          {ord.customer_name && (
                            <span className="px-2 py-0.5 rounded-lg bg-[#D9EAD6] text-[#2F5233] font-bold text-xs inline-flex items-center gap-1 border border-[#2F5233]/20 shadow-xs">
                              <span>👤</span>
                              <span>{ord.customer_name}</span>
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-[#7E7465]">
                          <span className="font-mono font-bold text-[#5C5346]">#{ord.order_code}</span>
                          <span>&bull;</span>
                          <span className="capitalize">{ord.source.toLowerCase()}</span>
                        </div>
                      </div>

                      <div className="text-right flex flex-col items-end">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono text-[#7E7465] bg-[#F0F2EF] px-2 py-0.5 rounded-md border border-[#E3E0DE]">
                            ⏱ {getElapsedTime(ord.created_at)}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider ${
                              isNew
                                ? "bg-blue-50 text-blue-700 border border-blue-200"
                                : isCooking
                                ? "bg-orange-50 text-orange-700 border border-orange-200"
                                : isReady
                                ? "bg-[#D9EAD6] text-[#2F4F2F] border border-[#C3DCC0]"
                                : "bg-[#F0F2EF] text-[#7E7465] border border-[#E3E0DE]"
                            }`}
                          >
                            {ord.status}
                          </span>
                        </div>
                        <span className="text-[10px] text-[#A8A196] block mt-1">
                          {new Date(ord.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                    </div>

                    {/* Items List */}
                    <div className="space-y-2 py-3 border-y border-[#E3E0DE] text-xs">
                      {ord.items.map((item) => (
                        <div key={item.id} className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-1.5">
                            <span className="font-bold text-[#8C6057]">{item.quantity}x</span>
                            <div>
                              <span className="text-[#5C5346] font-semibold">{item.item_name_snapshot}</span>
                              {item.options_snapshot?.variant && (
                                <span className="text-[10px] text-[#7E7465] block">
                                  {item.options_snapshot.variant.name}
                                </span>
                              )}
                              {Boolean(item.options_snapshot?.addons?.length) && (
                                <span className="text-[10px] text-[#A8A196] block">
                                  + {item.options_snapshot?.addons?.map((a: any) => a.name).join(", ")}
                                </span>
                              )}
                              {item.special_instructions && (
                                <span className="text-[10px] text-[#8C6057] italic block font-medium">
                                  &quot;{item.special_instructions}&quot;
                                </span>
                              )}
                            </div>
                          </div>
                          <span className="text-[#5C5346] font-bold">{item.formatted_line_total}</span>
                        </div>
                      ))}
                    </div>

                    {ord.special_instructions && (
                      <div className="mt-2.5 p-2 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] text-[11px] text-[#5C5346]">
                        <span className="font-bold text-[#8C6057]">Guest Note:</span> {ord.special_instructions}
                      </div>
                    )}
                  </div>

                  {/* Footer: Price + Payment Status + Transition Actions */}
                  <div className="pt-3 mt-3 border-t border-[#E3E0DE] flex flex-col gap-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[10px] text-[#A8A196] block uppercase tracking-wider font-bold">Total</span>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-[#5C5346]">{ord.formatted_total}</span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              ord.payment_status === "PAID"
                                ? "bg-[#D9EAD6] text-[#2F4F2F] border border-[#C3DCC0]"
                                : ord.payment_status === "PARTIALLY_PAID"
                                ? "bg-amber-50 text-amber-800 border border-amber-200"
                                : "bg-[#F0F2EF] text-[#7E7465] border border-[#E3E0DE]"
                            }`}
                          >
                            {ord.payment_status === "PAID"
                              ? "✓ PAID"
                              : ord.payment_status === "PARTIALLY_PAID"
                              ? `PARTIAL (${ord.formatted_remaining_balance || ord.formatted_total} due)`
                              : `UNPAID (${ord.formatted_remaining_balance || ord.formatted_total} due)`}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {ord.payment_status !== "PAID" && (
                          <button
                            onClick={() => handleOpenPaymentModal(ord)}
                            className="px-2.5 py-1 rounded-xl bg-white hover:bg-[#F0F2EF] text-[#5C5346] border border-[#E3E0DE] text-xs font-semibold transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
                            title="Record table payment"
                          >
                            <CreditCard className="w-3.5 h-3.5 text-[#8C6057]" />
                            <span>Record Pay</span>
                          </button>
                        )}
                        <button
                          onClick={() => handleOpenAuditModal(ord)}
                          className="p-1.5 rounded-xl bg-white hover:bg-[#F0F2EF] text-[#7E7465] hover:text-[#5C5346] transition-all border border-[#E3E0DE] shadow-xs cursor-pointer"
                          title="View payment settlement and immutable audit log"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E3E0DE]">
                      {/* Kitchen Countdown Timer Setter */}
                      {(isNew || isAccepted || isCooking) ? (
                        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                          <span className="text-[10px] text-[#7E7465] font-semibold flex items-center gap-1 mr-0.5">
                            <Clock className="w-3 h-3 text-[#8C6057]" />
                            <span>Prep:</span>
                          </span>
                          {[10, 15, 20, 25].map((mins) => (
                            <button
                              key={mins}
                              onClick={() => {
                                const nextStatus = isCooking ? "PREPARING" : "ACCEPTED";
                                handleStatusTransition(ord.id, nextStatus, `PREP_TIME:${mins}`);
                              }}
                              className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white hover:bg-[#D9EAD6] text-[#5C5346] border border-[#E3E0DE] active:scale-95 transition-all shadow-xs cursor-pointer"
                              title={`Set countdown to ${mins} mins`}
                            >
                              {mins}m
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div />
                      )}

                      <div className="flex items-center gap-2 shrink-0">
                        {isNew && (
                          <button
                            onClick={() => handleStatusTransition(ord.id, "ACCEPTED", "PREP_TIME:15")}
                            className="px-3.5 py-1.5 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold transition-all shadow-xs cursor-pointer cute-shadow-glow"
                          >
                            Accept Ticket
                          </button>
                        )}

                        {isAccepted && (
                          <button
                            onClick={() => handleStatusTransition(ord.id, "PREPARING", "PREP_TIME:12")}
                            className="px-3.5 py-1.5 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold flex items-center gap-1 transition-all shadow-xs cursor-pointer cute-shadow-glow"
                          >
                            <Flame className="w-3.5 h-3.5" />
                            <span>Start Cooking</span>
                          </button>
                        )}

                      {isCooking && (
                        <button
                          onClick={() => handleStatusTransition(ord.id, "READY")}
                          className="px-3.5 py-1.5 rounded-xl bg-[#3D5A38] hover:bg-[#324a2e] text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                        >
                          Mark Ready
                        </button>
                      )}

                      {isReady && (
                        <button
                          onClick={() => handleStatusTransition(ord.id, "SERVED")}
                          className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-[#F0F2EF] text-[#5C5346] border border-[#E3E0DE] text-xs font-semibold transition-all shadow-xs cursor-pointer"
                        >
                          Delivered / Served
                        </button>
                      )}

                      {isServed && (
                        <button
                          onClick={() => handleStatusTransition(ord.id, "COMPLETED")}
                          className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-[#F0F2EF] border border-[#E3E0DE] text-[#7E7465] text-xs font-semibold shadow-xs cursor-pointer"
                        >
                          Close Ticket
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        )
        )}
      </main>

      {/* MODAL: Waiter Fast Order Keypad Entry */}
      {isNewOrderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#5C5346]/40 backdrop-blur-sm">
          <div className="w-full max-w-xl bg-white border border-[#E3E0DE] rounded-2xl p-6 shadow-2xl max-h-[90vh] flex flex-col justify-between">
            <div className="flex items-center justify-between pb-3 border-b border-[#E3E0DE]">
              <h2 className="text-base font-bold text-[#5C5346] flex items-center gap-2">
                <ChefHat className="w-4 h-4 text-[#8C6057]" />
                Table-Side Waiter Order Entry
              </h2>
              <button
                onClick={() => setIsNewOrderModalOpen(false)}
                className="p-1 rounded-lg hover:bg-[#F0F2EF] text-[#7E7465] hover:text-[#5C5346] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitStaffOrder} className="flex-1 overflow-y-auto py-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#5C5346] mb-1">
                  Select Dining Table *
                </label>
                <select
                  value={selectedTableId}
                  onChange={(e) => setSelectedTableId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs text-[#5C5346] font-medium focus:outline-none focus:border-[#8C6057]"
                >
                  {tables.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.table_number} ({t.is_active ? "Active" : "Inactive"})
                    </option>
                  ))}
                </select>
              </div>

              {/* Fast Dish Selector */}
              <div>
                <label className="block text-xs font-semibold text-[#5C5346] mb-1.5">
                  Tap Dishes to Add to Ticket
                </label>
                <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto p-1">
                  {menuItems.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => handleAddDishToStaffOrder(item)}
                      className="p-2.5 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] hover:border-[#8C6057]/50 text-left transition-all flex flex-col justify-between cursor-pointer"
                    >
                      <span className="text-xs font-semibold text-[#5C5346] line-clamp-1">{item.name}</span>
                      <span className="text-[11px] text-[#8C6057] font-bold mt-1">
                        ₹{(item.price_minor / 100).toFixed(2)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Added Items List */}
              {staffOrderItems.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] space-y-2">
                  <span className="text-[11px] font-bold text-[#7E7465] block uppercase tracking-wider">
                    Ticket Items ({staffOrderItems.reduce((acc, i) => acc + i.qty, 0)})
                  </span>
                  {staffOrderItems.map(({ item, qty }) => (
                    <div key={item.id} className="flex items-center justify-between text-xs">
                      <span className="text-[#5C5346] font-medium">
                        <strong className="text-[#8C6057]">{qty}x</strong> {item.name}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[#5C5346] font-bold">
                          ₹{((item.price_minor * qty) / 100).toFixed(2)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveStaffItem(item.id)}
                          className="text-[#7E7465] hover:text-red-500 text-xs px-1 font-bold cursor-pointer"
                        >
                          &times;
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#5C5346] mb-1">
                  Chef Instructions (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Rush ticket, table celebration..."
                  value={staffNotes}
                  onChange={(e) => setStaffNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs text-[#5C5346] placeholder:text-[#A8A196] focus:outline-none focus:border-[#8C6057]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E3E0DE]">
                <button
                  type="button"
                  onClick={() => setIsNewOrderModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#7E7465] hover:text-[#5C5346] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingOrder || staffOrderItems.length === 0}
                  className="px-4 py-2 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold shadow-xs disabled:opacity-50 transition-all cursor-pointer cute-shadow-glow"
                >
                  {submittingOrder ? "Submitting..." : "Send Ticket to Kitchen"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Record Table Payment */}
      {isPaymentModalOpen && paymentOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#5C5346]/40 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white border border-[#E3E0DE] rounded-2xl p-6 shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E3E0DE]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#F0F2EF] text-[#8C6057] border border-[#E3E0DE] flex items-center justify-center shadow-xs">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#5C5346] flex items-center gap-2">
                    Record Table Payment
                  </h2>
                  <span className="text-xs text-[#7E7465]">
                    #{paymentOrder.order_code} &bull; {paymentOrder.table_number || "Table Order"}
                    {paymentOrder.customer_name ? ` (${paymentOrder.customer_name})` : ""}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setIsPaymentModalOpen(false)}
                className="p-1 rounded-lg hover:bg-[#F0F2EF] text-[#7E7465] hover:text-[#5C5346] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Bill Summary Banner */}
            <div className="grid grid-cols-3 gap-2.5 p-3.5 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE]">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#7E7465] block tracking-wider">Total</span>
                <span className="text-sm font-bold text-[#5C5346]">{paymentOrder.formatted_total}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-[#7E7465] block tracking-wider">Paid</span>
                <span className="text-sm font-bold text-[#2F4F2F]">{paymentOrder.formatted_paid || "₹0.00"}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-[#7E7465] block tracking-wider">Remaining</span>
                <span className="text-sm font-bold text-[#8C6057]">
                  {paymentOrder.formatted_remaining_balance || paymentOrder.formatted_total}
                </span>
              </div>
            </div>

            <form onSubmit={handleSubmitPayment} className="space-y-4">
              {/* Payment Method Selector */}
              <div>
                <label className="block text-xs font-semibold text-[#5C5346] mb-1.5">
                  Select Payment Method *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: "CASH", label: "Cash", icon: Banknote },
                    { key: "UPI_DIRECT", label: "Direct UPI", icon: Smartphone },
                    { key: "CARD_TERMINAL", label: "Card POS", icon: CreditCard },
                  ].map((m) => {
                    const Icon = m.icon;
                    const isSelected = paymentMethod === m.key;
                    return (
                      <button
                        type="button"
                        key={m.key}
                        onClick={() => setPaymentMethod(m.key as any)}
                        className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                          isSelected
                            ? "bg-[#8C6057] text-white border-[#8C6057] shadow-xs"
                            : "bg-[#F0F2EF] border-[#E3E0DE] text-[#7E7465] hover:text-[#5C5346] hover:bg-[#E3E0DE]/40"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Amount Input */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-[#5C5346]">
                    Payment Amount (₹) *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const dueMinor =
                        paymentOrder.remaining_balance_minor !== undefined
                          ? paymentOrder.remaining_balance_minor
                          : paymentOrder.total_minor;
                      setPaymentAmountMajor((dueMinor / 100).toFixed(2));
                    }}
                    className="text-[11px] font-bold text-[#8C6057] hover:underline cursor-pointer"
                  >
                    Exact Remaining Balance
                  </button>
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={((paymentOrder.remaining_balance_minor || paymentOrder.total_minor) / 100).toFixed(2)}
                  value={paymentAmountMajor}
                  onChange={(e) => setPaymentAmountMajor(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] text-sm font-bold text-[#5C5346] focus:outline-none focus:border-[#8C6057]"
                  required
                />
              </div>

              {/* Notes Input */}
              <div>
                <label className="block text-xs font-semibold text-[#5C5346] mb-1">
                  Staff Notes / Reference (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Scanned counter UPI, Customer split note..."
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs text-[#5C5346] placeholder:text-[#A8A196] focus:outline-none focus:border-[#8C6057]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E3E0DE]">
                <button
                  type="button"
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#7E7465] hover:text-[#5C5346] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingPayment}
                  className="px-4 py-2 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold shadow-xs disabled:opacity-50 transition-all cursor-pointer cute-shadow-glow"
                >
                  {submittingPayment ? "Recording..." : "Confirm & Settle Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Payment Settlement & Immutable Audit Trail */}
      {isAuditModalOpen && auditOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#5C5346]/40 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-white border border-[#E3E0DE] rounded-2xl p-6 shadow-2xl max-h-[90vh] flex flex-col justify-between">
            <div className="flex items-center justify-between pb-3 border-b border-[#E3E0DE]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#D9EAD6] text-[#2F4F2F] border border-[#C3DCC0] flex items-center justify-center shadow-xs">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#5C5346] flex items-center gap-2">
                    Settlement & Audit Trail
                  </h2>
                  <span className="text-xs text-[#7E7465]">
                    Order #{auditOrder.order_code} &bull; {auditOrder.table_number || "Table Order"}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setIsAuditModalOpen(false)}
                className="p-1 rounded-lg hover:bg-[#F0F2EF] text-[#7E7465] hover:text-[#5C5346] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {loadingAudit ? (
              <div className="py-16 text-center text-[#7E7465] text-xs">
                <RefreshCw className="w-5 h-5 animate-spin text-[#8C6057] mx-auto mb-2" />
                Loading audit log from database...
              </div>
            ) : settlementSummary ? (
              <div className="flex-1 overflow-y-auto py-4 space-y-4">
                {/* Status Cards */}
                <div className="grid grid-cols-4 gap-2.5 p-3 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] text-center">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#7E7465] block">Total</span>
                    <span className="text-xs font-bold text-[#5C5346]">{settlementSummary.formatted_total}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#7E7465] block">Settled</span>
                    <span className="text-xs font-bold text-[#2F4F2F]">{settlementSummary.formatted_paid}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#7E7465] block">Outstanding</span>
                    <span className="text-xs font-bold text-[#8C6057]">{settlementSummary.formatted_remaining_balance}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#7E7465] block">Status</span>
                    <span className="text-xs font-bold text-[#5C5346]">{settlementSummary.payment_status}</span>
                  </div>
                </div>

                {/* Recorded Payments Section */}
                <div>
                  <h3 className="text-xs font-bold text-[#5C5346] mb-2 flex items-center gap-1.5">
                    <Receipt className="w-4 h-4 text-[#8C6057]" />
                    <span>Recorded Payments ({settlementSummary.payments.length})</span>
                  </h3>
                  {settlementSummary.payments.length === 0 ? (
                    <div className="p-4 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs text-[#7E7465] text-center">
                      No payments recorded yet for this table order.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {settlementSummary.payments.map((p) => (
                        <div
                          key={p.id}
                          className={`p-3 rounded-xl border flex items-center justify-between text-xs transition-all ${
                            p.status === "VOIDED"
                              ? "bg-[#F0F2EF] border-[#E3E0DE] text-[#A8A196] line-through"
                              : "bg-white border-[#E3E0DE] text-[#5C5346] shadow-xs"
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm text-[#5C5346]">{p.formatted_amount}</span>
                              <span className="px-2 py-0.5 rounded-md bg-[#F0F2EF] text-[10px] font-bold text-[#5C5346] border border-[#E3E0DE]">
                                {p.method}
                              </span>
                              <span className={`text-[10px] font-bold ${p.status === "PAID" ? "text-[#2F4F2F]" : "text-[#7E7465]"}`}>
                                {p.status}
                              </span>
                            </div>
                            <span className="text-[11px] text-[#7E7465] block mt-0.5">
                              Recorded by {p.recorded_by} &bull; {new Date(p.paid_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                              {p.notes && ` &bull; "${p.notes}"`}
                            </span>
                          </div>

                          {p.status === "PAID" && (
                            <button
                              onClick={() => handleVoidPayment(p.id)}
                              className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[11px] font-semibold transition-all cursor-pointer"
                            >
                              Void Payment
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Immutable Audit Trail Timeline */}
                <div>
                  <h3 className="text-xs font-bold text-[#5C5346] mb-2 flex items-center gap-1.5">
                    <History className="w-4 h-4 text-[#8C6057]" />
                    <span>Audit Log Timeline ({settlementSummary.audit_events.length})</span>
                  </h3>
                  <div className="space-y-2">
                    {settlementSummary.audit_events.map((evt) => (
                      <div
                        key={evt.id}
                        className="p-3 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs space-y-1 font-mono"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span
                            className={`font-bold uppercase tracking-wider ${
                              evt.action === "RECORDED"
                                ? "text-[#2F4F2F]"
                                : evt.action === "VOIDED"
                                ? "text-red-700"
                                : "text-[#5C5346]"
                            }`}
                          >
                            [{evt.action}]
                          </span>
                          <span className="text-[#7E7465]">
                            {new Date(evt.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                          </span>
                        </div>
                        <div className="text-[#5C5346]">
                          <span className="text-[#7E7465]">Actor:</span> {evt.actor_id}
                          {evt.reason && (
                            <span className="block text-[#8C6057] text-[11px] font-sans font-medium">Reason: &quot;{evt.reason}&quot;</span>
                          )}
                        </div>
                        <div className="text-[10px] text-[#A8A196] pt-1 border-t border-[#E3E0DE] flex items-center gap-2">
                          <span>Before: {JSON.stringify(evt.before_state)}</span>
                          <span>&rarr;</span>
                          <span>After: {JSON.stringify(evt.after_state)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            <div className="pt-3 border-t border-[#E3E0DE] flex justify-end">
              <button
                onClick={() => setIsAuditModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-white hover:bg-[#F0F2EF] border border-[#E3E0DE] text-[#5C5346] text-xs font-semibold cursor-pointer shadow-xs"
              >
                Close Audit View
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Phase 7 Diner Feedback & Review Moderation */}
      {isFeedbackModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#5C5346]/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white border border-[#E3E0DE] shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E3E0DE]">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                <div>
                  <h2 className="text-base font-bold text-[#5C5346]">Diner Reviews & Moderation</h2>
                  <p className="text-xs text-[#7E7465]">Review customer dish ratings & flag inappropriate comments</p>
                </div>
              </div>
              <button
                onClick={() => setIsFeedbackModalOpen(false)}
                className="p-1 rounded-lg text-[#7E7465] hover:text-[#5C5346] hover:bg-[#F0F2EF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {loadingReviews ? (
              <div className="py-12 text-center text-[#7E7465] text-xs">
                Loading restaurant reviews...
              </div>
            ) : reviewsList.length === 0 ? (
              <div className="py-12 text-center text-[#A8A196] text-xs">
                No customer reviews submitted yet. Once diners rate served dishes from their table QR, they will appear here.
              </div>
            ) : (
              <div className="space-y-2.5">
                {reviewsList.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-3.5 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1 text-amber-500">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              rev.rating >= s ? "fill-amber-400 text-amber-500" : "text-[#E3E0DE]"
                            }`}
                          />
                        ))}
                        <span className="font-bold text-[#5C5346] ml-1">{rev.rating} / 5</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            rev.is_flagged
                              ? "bg-red-50 text-red-700 border border-red-200"
                              : "bg-[#D9EAD6] text-[#2F4F2F] border border-[#C3DCC0]"
                          }`}
                        >
                          {rev.is_flagged ? "FLAGGED (HIDDEN)" : "PUBLIC VISIBLE"}
                        </span>
                        <span className="text-[10px] text-[#7E7465]">
                          {new Date(rev.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    <p className={`text-xs ${rev.is_flagged ? "text-red-700/80 line-through italic" : "text-[#5C5346]"}`}>
                      {rev.review_text ? `"${rev.review_text}"` : <span className="text-[#A8A196] italic">No written comment</span>}
                    </p>

                    <div className="flex items-center justify-between pt-2 border-t border-[#E3E0DE] text-[11px]">
                      <span className="text-[#A8A196] font-mono text-[10px]">Review ID: {rev.id.slice(0, 8)}...</span>
                      <button
                        type="button"
                        onClick={() => handleToggleFlagReview(rev.id, rev.is_flagged)}
                        className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                          rev.is_flagged
                            ? "bg-white text-[#5C5346] hover:bg-[#E3E0DE] border border-[#E3E0DE] shadow-xs"
                            : "bg-white text-[#7E7465] hover:text-red-700 hover:bg-red-50 border border-[#E3E0DE] shadow-xs"
                        }`}
                      >
                        <Flag className="w-3.5 h-3.5" />
                        <span>{rev.is_flagged ? "Unflag & Restore Text" : "Flag / Hide Text"}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-[#E3E0DE] flex justify-end">
              <button
                onClick={() => setIsFeedbackModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-white hover:bg-[#F0F2EF] border border-[#E3E0DE] text-[#5C5346] text-xs font-semibold cursor-pointer shadow-xs"
              >
                Close Moderation View
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
