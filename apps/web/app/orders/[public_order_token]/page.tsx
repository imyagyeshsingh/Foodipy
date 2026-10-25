"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ChefHat,
  CheckCircle2,
  Clock,
  Utensils,
  ArrowLeft,
  Sparkles,
  ShoppingBag,
  AlertCircle,
  Flame,
  Check,
  RefreshCw,
  CreditCard,
  Star,
  MessageSquare,
  Send,
} from "lucide-react";
import {
  api,
  OrderDetail,
  OrderFeedbackStatusResponse,
  OrderItemFeedbackState,
} from "@/lib/api";
import { useWebSocket, playNotificationChime } from "@/lib/useWebSocket";
import FloatingKitchenPopup from "@/components/customer/FloatingKitchenPopup";

const STATUS_STEPS = [
  { key: "NEW", label: "Order Placed", desc: "Sent directly to kitchen station" },
  { key: "ACCEPTED", label: "Accepted", desc: "Kitchen acknowledged your order" },
  { key: "PREPARING", label: "Cooking", desc: "Chef is freshly crafting your dishes" },
  { key: "READY", label: "Ready", desc: "Plated and ready for your table" },
  { key: "SERVED", label: "Served", desc: "Delivered to your table. Enjoy!" },
];

const REACTION_OPTIONS: Array<{
  key: "LOVE" | "TASTY" | "LIKE" | "AVERAGE" | "DISLIKE";
  emoji: string;
  label: string;
}> = [
  { key: "LOVE", emoji: "😍", label: "Love it" },
  { key: "TASTY", emoji: "😋", label: "Delicious" },
  { key: "LIKE", emoji: "👍", label: "Good" },
  { key: "AVERAGE", emoji: "😐", label: "Average" },
  { key: "DISLIKE", emoji: "👎", label: "Disliked" },
];

function OrderTrackingContent() {
  const params = useParams();
  const router = useRouter();
  const publicToken = params.public_order_token as string;

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Phase 7: Post-Dining Feedback State
  const [feedbackStatus, setFeedbackStatus] = useState<OrderFeedbackStatusResponse | null>(null);
  const [reviewTexts, setReviewTexts] = useState<Record<string, string>>({});
  const [activeTextInput, setActiveTextInput] = useState<string | null>(null);
  const [submittingItem, setSubmittingItem] = useState<string | null>(null);

  const fetchFeedback = async () => {
    if (!publicToken) return;
    try {
      const fb = await api.getOrderFeedbackStatus(publicToken);
      setFeedbackStatus(fb);
      // Pre-fill review texts
      const texts: Record<string, string> = {};
      fb.items.forEach((it) => {
        if (it.review?.review_text) {
          texts[it.order_item_id] = it.review.review_text;
        }
      });
      setReviewTexts((prev) => ({ ...texts, ...prev }));
    } catch {
      // Feedback might not be ready yet
    }
  };

  const fetchOrder = async (isManual = false) => {
    if (!publicToken) return;
    if (isManual) setIsRefreshing(true);
    try {
      const data = await api.getPublicOrder(publicToken);
      setOrder(data);
      setError(null);
      if (data.status === "SERVED" || data.status === "COMPLETED") {
        fetchFeedback();
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load order status");
    } finally {
      setLoading(false);
      if (isManual) setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOrder();
    // Background polling fallback in case of network partitions
    const interval = setInterval(() => {
      fetchOrder();
    }, 8000);
    return () => clearInterval(interval);
  }, [publicToken]);

  // Live WebSocket Connection for Sub-Second Status & Feedback Tracking
  const wsUrl = publicToken
    ? `ws://${typeof window !== "undefined" ? window.location.hostname : "127.0.0.1"}:8001/ws/orders/${publicToken}`
    : null;

  const { status: wsStatus } = useWebSocket(wsUrl, {
    onMessage: (event, data) => {
      if (event === "ORDER_STATUS_UPDATED") {
        setOrder(data);
        playNotificationChime();
        if (data.status === "SERVED" || data.status === "COMPLETED") {
          fetchFeedback();
        }
      } else if (event === "PAYMENT_STATUS_UPDATED") {
        if (data.order) {
          setOrder(data.order);
          playNotificationChime();
        }
      } else if (event === "ITEM_FEEDBACK_UPDATED") {
        // Refresh local feedback state on broadcast
        fetchFeedback();
      }
    },
  });

  const handleRateItem = async (orderItemId: string, rating: number) => {
    setSubmittingItem(orderItemId);
    try {
      const currentText = reviewTexts[orderItemId] || undefined;
      await api.submitOrderItemReview(publicToken, orderItemId, rating, currentText);
      await fetchFeedback();
    } catch (err: any) {
      alert("Failed to save rating: " + err.message);
    } finally {
      setSubmittingItem(null);
    }
  };

  const handleSaveReviewText = async (orderItemId: string) => {
    const it = feedbackStatus?.items.find((x) => x.order_item_id === orderItemId);
    const rating = it?.review?.rating || 5; // default to 5 if not clicked yet
    setSubmittingItem(orderItemId);
    try {
      const text = reviewTexts[orderItemId]?.trim();
      await api.submitOrderItemReview(publicToken, orderItemId, rating, text || undefined);
      setActiveTextInput(null);
      await fetchFeedback();
    } catch (err: any) {
      alert("Failed to submit review: " + err.message);
    } finally {
      setSubmittingItem(null);
    }
  };

  const handleReactItem = async (
    orderItemId: string,
    reaction: "LOVE" | "TASTY" | "LIKE" | "AVERAGE" | "DISLIKE"
  ) => {
    setSubmittingItem(orderItemId);
    try {
      await api.submitOrderItemReaction(publicToken, orderItemId, reaction);
      await fetchFeedback();
    } catch (err: any) {
      alert("Failed to save reaction: " + err.message);
    } finally {
      setSubmittingItem(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F0F2EF] flex flex-col items-center justify-center p-6 text-center">
        <ChefHat className="w-12 h-12 text-[#8C6057] animate-bounce mb-3" />
        <h2 className="text-base font-bold text-[#5C5346]">Connecting to Kitchen...</h2>
        <p className="text-xs text-[#7E7465] mt-1">Retrieving live table order status</p>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen bg-[#F0F2EF] flex flex-col items-center justify-center p-6 text-center">
        <div className="p-4 rounded-2xl bg-white border border-[#E3E0DE] max-w-sm text-center cute-shadow-sm">
          <AlertCircle className="w-8 h-8 text-[#8C6057] mx-auto mb-2" />
          <h2 className="text-sm font-bold text-[#5C5346]">Order Not Found</h2>
          <p className="text-xs text-[#7E7465] mt-1 mb-4">{error || "Could not retrieve order details."}</p>
          <button
            onClick={() => router.back()}
            className="px-4 py-2 rounded-xl bg-[#5C5346] hover:bg-[#433C32] text-white text-xs font-semibold"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const getStepStatus = (stepKey: string) => {
    const stepOrder = ["NEW", "ACCEPTED", "PREPARING", "READY", "SERVED", "COMPLETED"];
    const currentIdx = stepOrder.indexOf(order.status);
    const stepIdx = stepOrder.indexOf(stepKey);

    if (currentIdx > stepIdx) return "COMPLETED";
    if (currentIdx === stepIdx) return "ACTIVE";
    return "UPCOMING";
  };

  const isPreparing = order.status === "PREPARING";
  const isReady = order.status === "READY" || order.status === "SERVED" || order.status === "COMPLETED";

  return (
    <div className="min-h-screen bg-[#F0F2EF] text-[#5C5346] flex flex-col justify-between">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#E3E0DE] bg-[#F0F2EF]/90 backdrop-blur-md">
        <div className="max-w-md mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#D9EAD6] border border-[#D9EAD6] flex items-center justify-center text-[#5C5346] shadow-xs">
              <ChefHat className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div>
              <span className="font-bold text-sm text-[#5C5346] block">
                {order.table_number || "Table Order"}
              </span>
              <span className="text-[11px] text-[#7E7465] font-medium">
                Live Kitchen Status
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-medium border transition-colors ${
                wsStatus === "CONNECTED"
                  ? "bg-[#D9EAD6] text-[#3D5A38] border-[#c0dec0]"
                  : wsStatus === "CONNECTING"
                  ? "bg-amber-100 text-amber-800 border-amber-200 animate-pulse"
                  : "bg-white text-[#7E7465] border-[#E3E0DE]"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  wsStatus === "CONNECTED" ? "bg-[#3D5A38]" : wsStatus === "CONNECTING" ? "bg-amber-500" : "bg-[#A89F91]"
                }`}
              />
              <span className="font-mono tracking-wide text-[9px] font-bold">
                {wsStatus === "CONNECTED" ? "LIVE SYNC" : wsStatus === "CONNECTING" ? "SYNCING..." : "POLLING"}
              </span>
            </div>

            <button
              onClick={() => fetchOrder(true)}
              className="p-1.5 rounded-xl bg-white hover:bg-[#E3E0DE] border border-[#E3E0DE] text-[#5C5346] transition-colors"
              title="Refresh order status"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-[#8C6057]" : ""}`} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Order Card */}
      <main className="max-w-md mx-auto w-full px-4 py-5 flex-1 space-y-4">
        {/* Status Highlight Banner */}
        <div className="rounded-3xl p-5 bg-white border border-[#E3E0DE] relative cute-shadow-sm">
          <div className="flex items-center justify-between mb-3.5">
            <span className="px-3 py-1 rounded-full bg-[#D9EAD6] border border-[#c5e0c5] text-xs font-bold text-[#3D5A38]">
              #{order.order_code}
            </span>
            <span className="text-[11px] text-[#7E7465]">
              {new Date(order.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>

          <div className="flex items-center gap-3.5 mb-5">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl shadow-xs ${
                isReady
                  ? "bg-[#D9EAD6] text-[#3D5A38] border border-[#c5e0c5]"
                  : isPreparing
                  ? "bg-[#8C6057]/15 text-[#8C6057] border border-[#8C6057]/30 animate-gentle-bounce"
                  : "bg-[#F0F2EF] text-[#5C5346] border border-[#E3E0DE]"
              }`}
            >
              {order.status === "NEW" && "📝"}
              {order.status === "ACCEPTED" && "👨‍🍳"}
              {order.status === "PREPARING" && "🍳"}
              {order.status === "READY" && "🛎️"}
              {order.status === "SERVED" && "😋"}
              {order.status === "COMPLETED" && "✨"}
              {order.status === "CANCELLED" && "❌"}
            </div>

            <div>
              <h1 className="text-base font-bold text-[#5C5346] tracking-tight flex items-center gap-1.5">
                <span>
                  {order.status === "NEW" && "Order Received"}
                  {order.status === "ACCEPTED" && "Kitchen Accepted"}
                  {order.status === "PREPARING" && "Currently Cooking"}
                  {order.status === "READY" && "Ready to Serve!"}
                  {order.status === "SERVED" && "Served at Table"}
                  {order.status === "COMPLETED" && "Order Complete"}
                  {order.status === "CANCELLED" && "Order Cancelled"}
                </span>
                <span className="text-xs">
                  {order.status === "PREPARING" ? "🔥" : order.status === "SERVED" ? "🍽️" : "✨"}
                </span>
              </h1>
              <p className="text-xs text-[#7E7465] mt-0.5">
                {isPreparing
                  ? "Chef is searing and seasoning your dishes fresh."
                  : isReady
                  ? "Hot food is on its way to your table right now!"
                  : order.status === "SERVED"
                  ? "Enjoy your culinary experience at Aura Cafe 🌿"
                  : "Kitchen staff has queued your order."}
              </p>
            </div>
          </div>

          {/* Stepper */}
          <div className="relative pl-5 space-y-3.5 border-l border-[#E3E0DE] ml-2.5 pt-1">
            {STATUS_STEPS.map((step) => {
              const state = getStepStatus(step.key);
              return (
                <div key={step.key} className="relative group">
                  <div
                    className={`absolute -left-[27px] top-0.5 w-3.5 h-3.5 rounded-full border flex items-center justify-center transition-all ${
                      state === "COMPLETED"
                        ? "bg-[#D9EAD6] border-[#3D5A38] text-[#3D5A38] font-bold shadow-xs"
                        : state === "ACTIVE"
                        ? "bg-[#8C6057] border-[#8C6057] text-white shadow-xs animate-pulse"
                        : "bg-[#F0F2EF] border-[#E3E0DE] text-transparent"
                    }`}
                  >
                    {state === "COMPLETED" && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </div>

                  <div>
                    <h4
                      className={`text-xs ${
                        state === "ACTIVE"
                          ? "text-[#8C6057] font-bold"
                          : state === "COMPLETED"
                          ? "text-[#5C5346] font-semibold"
                          : "text-[#A89F91] font-normal"
                      }`}
                    >
                      {step.label}
                    </h4>
                    <p className="text-[10px] text-[#7E7465]">{step.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Ordered Items Summary */}
        <div className="rounded-2xl p-4 bg-white border border-[#E3E0DE] space-y-3 cute-shadow-sm">
          <div className="flex items-center justify-between pb-2.5 border-b border-[#E3E0DE]">
            <h3 className="text-xs font-bold text-[#5C5346] flex items-center gap-2">
              <ShoppingBag className="w-3.5 h-3.5 text-[#8C6057]" />
              Order Items ({order.items.reduce((acc, i) => acc + i.quantity, 0)})
            </h3>
            <span className="text-xs text-[#5C5346] font-bold">{order.formatted_total}</span>
          </div>

          <div className="space-y-2.5">
            {order.items.map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-3 text-xs pb-2 border-b border-[#E3E0DE]/60 last:border-0 last:pb-0"
              >
                <div className="flex items-start gap-2">
                  <span className="w-4 h-4 rounded bg-[#F0F2EF] flex items-center justify-center text-[10px] font-bold text-[#5C5346] shrink-0 mt-0.5">
                    {item.quantity}x
                  </span>
                  <div>
                    <span className="font-bold text-[#5C5346] block">{item.item_name_snapshot}</span>
                    {item.options_snapshot?.variant && (
                      <span className="text-[10px] text-[#8C6057] font-semibold block">
                        {item.options_snapshot.variant.name}
                      </span>
                    )}
                    {Boolean(item.options_snapshot?.addons?.length) && (
                      <span className="text-[10px] text-[#7E7465] block">
                        + {item.options_snapshot?.addons?.map((a: any) => a.name).join(", ")}
                      </span>
                    )}
                    {item.special_instructions && (
                      <span className="text-[10px] text-[#7E7465] italic block mt-0.5">
                        &quot;{item.special_instructions}&quot;
                      </span>
                    )}
                  </div>
                </div>
                <span className="font-bold text-[#5C5346] shrink-0">{item.formatted_line_total}</span>
              </div>
            ))}
          </div>

          {/* Pricing Details */}
          <div className="pt-2.5 border-t border-[#E3E0DE] space-y-1 text-xs text-[#7E7465]">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="text-[#5C5346] font-medium">{order.formatted_subtotal}</span>
            </div>
            <div className="flex justify-between">
              <span>Taxes (5% GST)</span>
              <span className="text-[#5C5346] font-medium">{order.formatted_tax}</span>
            </div>
            <div className="flex justify-between text-xs font-bold text-[#5C5346] pt-1.5 border-t border-[#E3E0DE]">
              <span>Total</span>
              <span className="text-[#8C6057] font-extrabold">{order.formatted_total}</span>
            </div>
          </div>
        </div>

        {/* Payment Settlement Status Card */}
        <div className="rounded-2xl p-4 bg-white border border-[#E3E0DE] space-y-2.5 cute-shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#5C5346] flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-[#8C6057]" />
              Payment Status
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                order.payment_status === "PAID"
                  ? "bg-[#D9EAD6] text-[#3D5A38] border border-[#c5e0c5]"
                  : order.payment_status === "PARTIALLY_PAID"
                  ? "bg-amber-100 text-amber-800 border border-amber-200"
                  : "bg-[#F0F2EF] text-[#7E7465] border border-[#E3E0DE]"
              }`}
            >
              {order.payment_status === "PAID"
                ? "Payment Settled"
                : order.payment_status === "PARTIALLY_PAID"
                ? "Partial Payment"
                : "Unpaid Bill"}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] space-y-1.5 text-xs">
            <div className="flex justify-between text-[#7E7465]">
              <span>Total Order Amount</span>
              <span className="text-[#5C5346] font-semibold">{order.formatted_total}</span>
            </div>
            <div className="flex justify-between text-[#7E7465]">
              <span>Amount Paid</span>
              <span className="text-[#3D5A38] font-semibold">{order.formatted_paid || "₹0.00"}</span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-[#E3E0DE] text-xs font-bold">
              <span className={order.payment_status === "PAID" ? "text-[#7E7465]" : "text-[#5C5346]"}>
                {order.payment_status === "PAID" ? "Balance Settled" : "Remaining Due"}
              </span>
              <span className={order.payment_status === "PAID" ? "text-[#3D5A38]" : "text-[#8C6057]"}>
                {order.formatted_remaining_balance || (order.payment_status === "PAID" ? "₹0.00" : order.formatted_total)}
              </span>
            </div>
          </div>

          <p className="text-[11px] text-[#7E7465] text-center">
            {order.payment_status === "PAID"
              ? "Thank you! Your payment is confirmed with kitchen and counter."
              : "Please settle with your server or counter via Cash, UPI QR, or Card."}
          </p>
        </div>

        {/* Phase 7: Live Item Ratings, Reactions & Feedback Card */}
        {order.status === "SERVED" || order.status === "COMPLETED" ? (
          <div className="rounded-2xl p-4 bg-white border border-[#E3E0DE] space-y-3 cute-shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-[#5C5346] flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5 text-[#8C6057] fill-[#8C6057]" />
                  Rate Your Dishes & Feedback
                </span>
                <p className="text-[11px] text-[#7E7465] mt-0.5">
                  Your feedback helps our kitchen perfect each recipe.
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              {(feedbackStatus?.items || []).map((item) => {
                const currentRating = item.review?.rating || 0;
                const currentReaction = item.reaction?.reaction || null;
                const isWriting = activeTextInput === item.order_item_id;

                return (
                  <div
                    key={item.order_item_id}
                    className="p-3.5 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#5C5346]">
                        {item.item_name}
                      </span>
                      {currentRating > 0 && (
                        <span className="text-[11px] font-bold text-[#8C6057] flex items-center gap-1">
                          <Star className="w-3 h-3 fill-[#8C6057] text-[#8C6057]" />
                          {currentRating} / 5
                        </span>
                      )}
                    </div>

                    {/* Star Rating Picker (1-5) */}
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-[#7E7465] mr-1">Rating:</span>
                      {[1, 2, 3, 4, 5].map((starVal) => (
                        <button
                          key={starVal}
                          type="button"
                          disabled={submittingItem === item.order_item_id}
                          onClick={() => handleRateItem(item.order_item_id, starVal)}
                          className={`p-1 rounded-md transition-colors ${
                            currentRating >= starVal
                              ? "text-[#8C6057]"
                              : "text-[#A89F91] hover:text-[#5C5346]"
                          }`}
                          title={`Rate ${starVal} stars`}
                        >
                          <Star
                            className={`w-4 h-4 ${
                              currentRating >= starVal ? "fill-[#8C6057] text-[#8C6057]" : ""
                            }`}
                          />
                        </button>
                      ))}
                    </div>

                    {/* Emoji Reaction Pills */}
                    <div className="space-y-1">
                      <span className="text-[10px] text-[#7E7465] font-semibold block">
                        Quick Reaction:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {REACTION_OPTIONS.map((rx) => {
                          const isSelected = currentReaction === rx.key;
                          return (
                            <button
                              key={rx.key}
                              type="button"
                              disabled={submittingItem === item.order_item_id}
                              onClick={() => handleReactItem(item.order_item_id, rx.key)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors border ${
                                isSelected
                                  ? "bg-[#8C6057] text-white border-[#8C6057] font-bold shadow-xs"
                                  : "bg-white text-[#5C5346] border-[#E3E0DE] hover:border-[#8C6057]"
                              }`}
                            >
                              <span>{rx.emoji}</span>
                              <span className="text-[11px]">{rx.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Review Text Note Section */}
                    <div className="pt-2 border-t border-[#E3E0DE]">
                      {isWriting ? (
                        <div className="space-y-2">
                          <textarea
                            value={reviewTexts[item.order_item_id] || ""}
                            onChange={(e) =>
                              setReviewTexts({
                                ...reviewTexts,
                                [item.order_item_id]: e.target.value,
                              })
                            }
                            placeholder="Share specific flavor notes, portion size, or compliments..."
                            rows={2}
                            maxLength={500}
                            className="w-full p-2.5 rounded-xl bg-white border border-[#E3E0DE] text-xs text-[#5C5346] placeholder:text-[#A89F91] focus:outline-none focus:border-[#8C6057] resize-none"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setActiveTextInput(null)}
                              className="px-2.5 py-1 rounded-lg text-[11px] text-[#7E7465] hover:text-[#5C5346]"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={submittingItem === item.order_item_id}
                              onClick={() => handleSaveReviewText(item.order_item_id)}
                              className="px-3 py-1 rounded-lg bg-[#8C6057] hover:bg-[#785149] text-white text-[11px] font-bold flex items-center gap-1"
                            >
                              <Send className="w-3 h-3" />
                              Save Note
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] text-[#7E7465] italic truncate max-w-[240px]">
                            {item.review?.review_text ? (
                              `"${item.review.review_text}"`
                            ) : (
                              <span className="text-[#A89F91]">No written note attached</span>
                            )}
                          </p>
                          <button
                            type="button"
                            onClick={() => setActiveTextInput(item.order_item_id)}
                            className="text-[11px] font-bold text-[#8C6057] hover:underline flex items-center gap-1"
                          >
                            <MessageSquare className="w-3 h-3" />
                            {item.review?.review_text ? "Edit Note" : "Add Note"}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="p-3.5 rounded-xl bg-white border border-[#E3E0DE] text-center space-y-1 cute-shadow-sm">
            <span className="text-xs font-bold text-[#5C5346] flex items-center justify-center gap-1.5">
              <Star className="w-3.5 h-3.5 text-[#8C6057]" />
              Dish Ratings & Reactions
            </span>
            <p className="text-[11px] text-[#7E7465]">
              5-star ratings and emoji reactions unlock automatically once your food is delivered to your table.
            </p>
          </div>
        )}

        {/* Action Button: Back to Table Menu */}
        <button
          onClick={() => router.back()}
          className="w-full py-3.5 rounded-2xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] cute-shadow-glow"
        >
          <Utensils className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>Add More Treats to This Table ☕🍰</span>
        </button>
      </main>

      {/* Floating Movable Circular Kitchen Tracker Popup */}
      <FloatingKitchenPopup
        orderToken={publicToken}
        tableNumber={order?.table_number}
        restaurantName={order?.order_code}
      />
    </div>
  );
}

export default function OrderTrackingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F0F2EF] flex items-center justify-center text-[#7E7465] text-xs">
          Loading order status...
        </div>
      }
    >
      <OrderTrackingContent />
    </Suspense>
  );
}
