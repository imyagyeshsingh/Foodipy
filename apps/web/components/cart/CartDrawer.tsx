"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  Plus,
  Minus,
  Trash2,
  ChefHat,
  ShoppingBag,
  Sparkles,
  AlertCircle,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { useCart } from "@/lib/cart";
import { api } from "@/lib/api";

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  qrToken: string;
  tableNumber?: string;
  restaurantName?: string;
}

export default function CartDrawer({
  isOpen,
  onClose,
  qrToken,
  tableNumber,
  restaurantName,
}: CartDrawerProps) {
  const router = useRouter();
  const { items, updateQuantity, removeItem, clearCart, totalCount, subtotalMinor, currency } =
    useCart();

  const [customerName, setCustomerName] = useState("");
  const [specialNotes, setSpecialNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  // 5% standard restaurant GST
  const taxMinor = Math.round(subtotalMinor * 0.05);
  const grandTotalMinor = subtotalMinor + taxMinor;
  const currencySymbol = currency === "INR" ? "₹" : "$";

  const handlePlaceOrder = async () => {
    if (items.length === 0 || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    // Cryptographic idempotency key to prevent double charging/submitting on network stutter
    const idempotencyKey = `idem_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

    try {
      const orderPayload = {
        qr_token: qrToken,
        items: items.map((i) => ({
          menu_item_id: i.dish.id,
          quantity: i.quantity,
          variant_id: i.selectedVariant?.id,
          addon_ids: i.selectedAddons.map((a) => a.id),
          special_instructions: i.instructions,
        })),
        special_instructions: specialNotes.trim() || undefined,
        customer_name: customerName.trim() || undefined,
        idempotency_key: idempotencyKey,
      };

      const result = await api.submitOrder(orderPayload);
      clearCart();
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(`active_order_${qrToken}`, result.public_order_token);
        } catch {}
      }
      onClose();
      // Route customer to live status screen
      router.push(`/orders/${result.public_order_token}`);
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to submit order to kitchen. Please try again.");
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex justify-end bg-[#433C32]/60 backdrop-blur-sm transition-all duration-300">
      <div className="w-full max-w-md h-full bg-[#F0F2EF] border-l border-[#E3E0DE] flex flex-col justify-between shadow-2xl animate-in slide-in-from-right duration-300">
        {/* Drawer Header */}
        <div className="p-4 border-b border-[#E3E0DE] flex items-center justify-between bg-white shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#D9EAD6] border border-[#D9EAD6] flex items-center justify-center text-[#5C5346] shadow-xs">
              <ShoppingBag className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#5C5346] flex items-center gap-1.5">
                <span>Your Table Feast</span>
                <span className="text-xs">🍽️</span>
              </h2>
              <span className="text-[11px] text-[#7E7465] font-medium">
                {tableNumber || "Table"} &bull; {restaurantName || "Aura Cafe"} 🌿
              </span>
            </div>
          </div>
          <button
            id="cart-close-btn"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F0F2EF] hover:bg-[#E3E0DE] flex items-center justify-center text-[#5C5346] transition-all active:scale-95 border border-[#E3E0DE]"
          >
            <X className="w-4 h-4 stroke-[2.2]" />
          </button>
        </div>

        {/* Items List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {errorMessage && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {items.length === 0 ? (
            <div className="py-20 text-center text-[#7E7465]">
              <div className="w-16 h-16 rounded-3xl bg-white border border-[#E3E0DE] flex items-center justify-center mx-auto mb-3 animate-gentle-bounce shadow-xs">
                <ShoppingBag className="w-7 h-7 text-[#8C6057]" />
              </div>
              <h3 className="text-sm font-bold text-[#5C5346] mb-1">Your cart is empty 🍽️</h3>
              <p className="text-xs text-[#7E7465] max-w-xs mx-auto leading-relaxed">
                Explore our dishes on the menu and tap &quot;Add&quot; to begin your feast.
              </p>
            </div>
          ) : (
            items.map((item) => {
              const formattedItemPrice = `${currencySymbol}${(item.lineTotalMinor / 100).toFixed(2)}`;
              return (
                <div
                  key={item.cartItemId}
                  className="p-3.5 rounded-2xl bg-white border border-[#E3E0DE] flex flex-col justify-between gap-2.5 cute-shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold text-[#5C5346]">{item.dish.name}</h4>
                      {item.selectedVariant && (
                        <p className="text-[11px] text-[#8C6057] font-semibold mt-0.5">
                          {item.selectedVariant.name}
                        </p>
                      )}
                      {item.selectedAddons.length > 0 && (
                        <p className="text-[10px] text-[#7E7465] mt-0.5">
                          + {item.selectedAddons.map((a) => a.name).join(", ")}
                        </p>
                      )}
                      {item.instructions && (
                        <p className="text-[10px] text-[#7E7465] italic mt-0.5">
                          Note: &quot;{item.instructions}&quot;
                        </p>
                      )}
                    </div>
                    <span className="text-xs font-bold text-[#5C5346] shrink-0">
                      {formattedItemPrice}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#E3E0DE]/70">
                    <button
                      onClick={() => removeItem(item.cartItemId)}
                      className="text-[11px] text-[#7E7465] hover:text-[#8C6057] flex items-center gap-1 transition-colors active:scale-95"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remove</span>
                    </button>

                    {/* Quantity Stepper */}
                    <div className="flex items-center gap-2 bg-[#F0F2EF] px-2 py-1 rounded-xl border border-[#E3E0DE]">
                      <button
                        onClick={() => updateQuantity(item.cartItemId, -1)}
                        className="w-5 h-5 rounded-lg flex items-center justify-center text-[#5C5346] hover:bg-[#E3E0DE] active:scale-95 transition-all"
                      >
                        <Minus className="w-3 h-3 stroke-[2.5]" />
                      </button>
                      <span className="text-xs font-bold text-[#5C5346] px-1">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => updateQuantity(item.cartItemId, 1)}
                        className="w-5 h-5 rounded-lg flex items-center justify-center text-[#5C5346] hover:bg-[#E3E0DE] active:scale-95 transition-all"
                      >
                        <Plus className="w-3 h-3 stroke-[2.5]" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {items.length > 0 && (
            <div className="space-y-3 pt-2">
              <div>
                <label className="block text-[11px] font-bold text-[#5C5346] mb-1.5 flex items-center gap-1">
                  <span>📝</span> Special Chef Instructions (Optional)
                </label>
                <input
                  id="cart-special-notes"
                  type="text"
                  placeholder="Extra napkins, less spicy, sauce on side... 🌿"
                  value={specialNotes}
                  onChange={(e) => setSpecialNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#E3E0DE] text-xs text-[#5C5346] placeholder-[#A89F91] focus:outline-none focus:border-[#8C6057] transition-colors"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#5C5346] mb-1.5 flex items-center gap-1">
                  <span>✍️</span> Your Name (for the server)
                </label>
                <input
                  id="cart-customer-name"
                  type="text"
                  placeholder="Enter your name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#E3E0DE] text-xs text-[#5C5346] placeholder-[#A89F91] focus:outline-none focus:border-[#8C6057] transition-colors"
                />
              </div>
            </div>
          )}
        </div>

        {/* Summary & Submit Button */}
        {items.length > 0 && (
          <div className="p-5 border-t border-[#E3E0DE] bg-white space-y-3 shadow-lg">
            <div className="space-y-1.5 text-xs text-[#7E7465]">
              <div className="flex justify-between">
                <span>Subtotal ({totalCount} items)</span>
                <span className="text-[#5C5346] font-semibold">
                  {currencySymbol}{(subtotalMinor / 100).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>GST & Taxes (5%)</span>
                <span className="text-[#5C5346] font-semibold">
                  {currencySymbol}{(taxMinor / 100).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold text-[#5C5346] pt-2 border-t border-[#E3E0DE]">
                <span>Total Payable</span>
                <span className="text-[#8C6057] font-extrabold text-base">
                  {currencySymbol}{(grandTotalMinor / 100).toFixed(2)}
                </span>
              </div>
            </div>

            <button
              id="cart-submit-order-btn"
              onClick={handlePlaceOrder}
              disabled={isSubmitting}
              className="w-full py-3.5 rounded-2xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer active:scale-[0.98] cute-shadow-glow"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Transmitting to Kitchen... 🍳</span>
                </>
              ) : (
                <>
                  <ChefHat className="w-4 h-4 stroke-[2.5]" />
                  <span>Send Order to Kitchen 👨‍🍳 &bull; {currencySymbol}{(grandTotalMinor / 100).toFixed(2)}</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
