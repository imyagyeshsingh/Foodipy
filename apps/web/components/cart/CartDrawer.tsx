"use client";

import { useState, useMemo } from "react";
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
  Check,
} from "lucide-react";
import { useCart } from "@/lib/cart";
import { api, PublicMenuItem } from "@/lib/api";

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  qrToken: string;
  tableNumber?: string;
  restaurantName?: string;
  allMenuItems?: (PublicMenuItem & { categoryName?: string; category_name?: string })[];
}

export default function CartDrawer({
  isOpen,
  onClose,
  qrToken,
  tableNumber,
  restaurantName,
  allMenuItems,
}: CartDrawerProps) {
  const router = useRouter();
  const { items, updateQuantity, removeItem, clearCart, totalCount, subtotalMinor, currency, addItem } =
    useCart();

  const [customerName, setCustomerName] = useState("");
  const [specialNotes, setSpecialNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [addedToastId, setAddedToastId] = useState<string | null>(null);

  // Handler for adding recommended dish to cart
  const handleAddRecommendation = (dish: PublicMenuItem) => {
    const defaultVariant = dish.variants && dish.variants.length > 0 ? dish.variants[0] : null;
    addItem(dish, 1, defaultVariant, []);
    setAddedToastId(dish.id);
    setTimeout(() => {
      setAddedToastId(null);
    }, 1800);
  };

  // Context-aware food pairing recommendation engine
  const { recommendations, recommendationHeader } = useMemo(() => {
    if (!allMenuItems || allMenuItems.length === 0 || items.length === 0) {
      return {
        recommendations: [],
        recommendationHeader: {
          title: "People Also Like",
          subtitle: "Popular pairings",
          icon: "✨",
        },
      };
    }

    const cartItemIds = new Set(items.map((i) => i.dish.id));

    // Analyze cart contents
    let hasBurger = false;
    let hasPizza = false;
    let hasFastFood = false;
    let hasBeverage = false;
    let hasMains = false;

    items.forEach((item) => {
      const name = item.dish.name.toLowerCase();
      const desc = (item.dish.description || "").toLowerCase();
      const combined = `${name} ${desc}`;

      if (combined.includes("burger") || combined.includes("slider") || combined.includes("patty")) {
        hasBurger = true;
      }
      if (combined.includes("pizza") || combined.includes("slice") || combined.includes("calzone")) {
        hasPizza = true;
      }
      if (
        combined.includes("sandwich") ||
        combined.includes("fries") ||
        combined.includes("fry") ||
        combined.includes("roll") ||
        combined.includes("wrap") ||
        combined.includes("momo") ||
        combined.includes("nugget") ||
        combined.includes("bite") ||
        combined.includes("snack")
      ) {
        hasFastFood = true;
      }
      if (
        combined.includes("coffee") ||
        combined.includes("shake") ||
        combined.includes("smoothie") ||
        combined.includes("beverage") ||
        combined.includes("drink") ||
        combined.includes("cooler") ||
        combined.includes("mojito") ||
        combined.includes("tea") ||
        combined.includes("soda") ||
        combined.includes("frappe")
      ) {
        hasBeverage = true;
      }
      if (
        combined.includes("curry") ||
        combined.includes("biryani") ||
        combined.includes("rice") ||
        combined.includes("roti") ||
        combined.includes("naan") ||
        combined.includes("dal") ||
        combined.includes("paneer") ||
        combined.includes("thali")
      ) {
        hasMains = true;
      }
    });

    const isOnlyBeverages = hasBeverage && !hasBurger && !hasPizza && !hasFastFood && !hasMains;

    // Contextual Header
    let header = {
      title: "People Also Liked",
      subtitle: "Popular pairings frequently ordered together",
      icon: "✨",
    };

    if (hasBurger) {
      header = {
        title: "Pairs Best With Burgers",
        subtitle: "Cold coffee & chilled beverages people also like",
        icon: "🥤",
      };
    } else if (hasPizza) {
      header = {
        title: "Complete Your Pizza Meal",
        subtitle: "Refreshing drinks & sides ordered together",
        icon: "🍕",
      };
    } else if (hasFastFood) {
      header = {
        title: "Pairs Great With Quick Bites",
        subtitle: "Cool off with coffee, shakes & beverages",
        icon: "🥤",
      };
    } else if (isOnlyBeverages) {
      header = {
        title: "Snacks For Your Drink",
        subtitle: "Crispy burgers & hot bites people also enjoy",
        icon: "🍔",
      };
    } else if (hasMains) {
      header = {
        title: "Pair With Cool Drinks",
        subtitle: "Coolers, shakes & sweet endings to complete the feast",
        icon: "🍹",
      };
    }

    // Score and rank allMenuItems
    const scoredDishes = allMenuItems
      .filter((dish) => !cartItemIds.has(dish.id) && dish.is_available !== false)
      .map((dish) => {
        let score = 10;
        const name = dish.name.toLowerCase();
        const desc = (dish.description || "").toLowerCase();
        const cat = (dish.categoryName || dish.category_name || "").toLowerCase();
        const combined = `${name} ${desc} ${cat}`;

        const isColdCoffee =
          combined.includes("cold coffee") ||
          combined.includes("iced coffee") ||
          combined.includes("frappe") ||
          combined.includes("frappuccino");
        const isShake = combined.includes("shake") || combined.includes("smoothie");
        const isDrink =
          isColdCoffee ||
          isShake ||
          combined.includes("beverage") ||
          combined.includes("drink") ||
          combined.includes("coffee") ||
          combined.includes("mojito") ||
          combined.includes("cooler") ||
          combined.includes("tea") ||
          combined.includes("soda") ||
          combined.includes("lemonade");
        const isBurgerOrBite =
          combined.includes("burger") ||
          combined.includes("sandwich") ||
          combined.includes("wrap") ||
          combined.includes("fries") ||
          combined.includes("nuggets") ||
          combined.includes("snack");
        const isDessert =
          combined.includes("dessert") ||
          combined.includes("sweet") ||
          combined.includes("ice cream") ||
          combined.includes("brownie") ||
          combined.includes("cake") ||
          combined.includes("pastry");

        if (hasBurger) {
          // If customer orders burger: Cold coffee & beverages score highest!
          if (isColdCoffee) score += 95;
          else if (isShake) score += 85;
          else if (isDrink) score += 75;
          else if (combined.includes("fries")) score += 40;
          else if (isDessert) score += 30;
        } else if (hasPizza || hasFastFood) {
          if (isColdCoffee) score += 80;
          else if (isShake || isDrink) score += 70;
          else if (combined.includes("fries") || combined.includes("garlic")) score += 40;
          else if (isDessert) score += 35;
        } else if (isOnlyBeverages) {
          if (isBurgerOrBite) score += 90;
          else if (isDessert) score += 50;
        } else if (hasMains) {
          if (isDrink) score += 70;
          else if (isDessert) score += 60;
        } else {
          // Default popular pairings
          if (isDrink) score += 40;
          if (isBurgerOrBite) score += 30;
        }

        // Slight bonus if dish has an image
        if (dish.image_url) score += 5;

        return { dish, score };
      });

    scoredDishes.sort((a, b) => b.score - a.score);

    return {
      recommendations: scoredDishes.slice(0, 5).map((s) => s.dish),
      recommendationHeader: header,
    };
  }, [allMenuItems, items]);

  if (!isOpen) return null;

  // 5% standard restaurant GST
  const taxMinor = Math.round(subtotalMinor * 0.05);
  const grandTotalMinor = subtotalMinor + taxMinor;
  const currencySymbol = currency === "INR" ? "₹" : "$";

  const handlePlaceOrder = async () => {
    if (items.length === 0 || isSubmitting) return;

    const trimmedName = customerName.trim();
    if (!trimmedName) {
      setErrorMessage("Please enter your name so our server can greet you at your table.");
      const inputEl = document.getElementById("cart-customer-name");
      if (inputEl) inputEl.focus();
      return;
    }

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
        customer_name: trimmedName,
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

          {/* Smart Pairing Recommendation System */}
          {items.length > 0 && recommendations.length > 0 && (
            <div className="pt-3 pb-1 border-t border-[#E3E0DE]/70">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h4 className="text-xs font-bold text-[#5C5346] flex items-center gap-1.5">
                    <span>{recommendationHeader.icon}</span>
                    <span>{recommendationHeader.title}</span>
                    <span className="px-1.5 py-0.5 rounded-full bg-[#D9EAD6] text-[#433C32] text-[10px] font-semibold flex items-center gap-0.5">
                      <Sparkles className="w-2.5 h-2.5 text-[#5C5346]" />
                      Smart Match
                    </span>
                  </h4>
                  <p className="text-[10px] text-[#7E7465] font-medium mt-0.5">
                    {recommendationHeader.subtitle}
                  </p>
                </div>
              </div>

              {/* Horizontal Scrollable Pairings List */}
              <div className="flex gap-2.5 overflow-x-auto pb-2 pt-0.5 -mx-1 px-1 scrollbar-thin">
                {recommendations.map((rec) => {
                  const isAdded = addedToastId === rec.id;
                  const formattedPrice = `${currencySymbol}${(rec.price_minor / 100).toFixed(2)}`;
                  const isVeg = rec.dietary_flags?.some(
                    (f) => f.toUpperCase().includes("VEG") && !f.toUpperCase().includes("NON")
                  );

                  return (
                    <div
                      key={rec.id}
                      className="w-40 shrink-0 p-2.5 rounded-2xl bg-white border border-[#E3E0DE] hover:border-[#8C6057]/40 flex flex-col justify-between transition-all cute-shadow-xs group"
                    >
                      <div>
                        {/* Thumbnail */}
                        <div className="relative w-full h-24 rounded-xl overflow-hidden bg-[#F0F2EF] mb-2 border border-[#E3E0DE]">
                          {rec.image_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={rec.image_url}
                              alt={rec.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              loading="lazy"
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src =
                                  "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80";
                              }}
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-xl bg-[#F0F2EF]">
                              🍽️
                            </div>
                          )}
                          {/* Dietary indicator dot */}
                          <span
                            className={`absolute top-1.5 left-1.5 w-2.5 h-2.5 rounded-full border border-white shadow-xs ${
                              isVeg ? "bg-emerald-500" : "bg-rose-500"
                            }`}
                            title={isVeg ? "Veg" : "Non-Veg"}
                          />
                        </div>

                        {/* Title & Category */}
                        <h5
                          className="text-[11px] font-bold text-[#5C5346] line-clamp-1 group-hover:text-[#8C6057] transition-colors"
                          title={rec.name}
                        >
                          {rec.name}
                        </h5>
                        <p className="text-[10px] text-[#7E7465] truncate mt-0.5">
                          {rec.categoryName || rec.category_name || "Popular Choice"}
                        </p>
                      </div>

                      {/* Price & 1-tap Add Button */}
                      <div className="flex items-center justify-between mt-2 pt-2 border-t border-[#E3E0DE]/60">
                        <span className="text-[11px] font-bold text-[#5C5346]">
                          {formattedPrice}
                        </span>

                        <button
                          type="button"
                          onClick={() => handleAddRecommendation(rec)}
                          disabled={isAdded}
                          className={`px-2.5 py-1 rounded-xl text-[10px] font-bold flex items-center gap-1 transition-all active:scale-95 cursor-pointer shadow-xs ${
                            isAdded
                              ? "bg-[#D9EAD6] text-[#2F5233] border border-[#2F5233]/20"
                              : "bg-[#8C6057] hover:bg-[#785149] text-white"
                          }`}
                        >
                          {isAdded ? (
                            <>
                              <Check className="w-3 h-3 stroke-[2.5]" />
                              <span>Added</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3 h-3 stroke-[2.5]" />
                              <span>Add</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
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
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#E3E0DE] text-sm sm:text-xs text-[#5C5346] placeholder-[#A89F91] focus:outline-none focus:border-[#8C6057] transition-colors"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="cart-customer-name" className="text-[11px] font-bold text-[#5C5346] flex items-center gap-1">
                    <span>✍️</span> Your Name <span className="text-red-500 font-bold">*</span>
                  </label>
                  <span className="text-[10px] text-[#8C6057] font-semibold">Required</span>
                </div>
                <input
                  id="cart-customer-name"
                  type="text"
                  placeholder="Enter your name (e.g. Ashu)"
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-2xl bg-white border text-sm sm:text-xs text-[#5C5346] placeholder-[#A89F91] focus:outline-none transition-colors ${
                    errorMessage && !customerName.trim()
                      ? "border-red-400 focus:border-red-500 ring-2 ring-red-100"
                      : "border-[#E3E0DE] focus:border-[#8C6057]"
                  }`}
                  required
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
