import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { X, Clock, Play, Plus, Minus, Check, Sparkles, Star, Image as ImageIcon } from "lucide-react";
import { api, PublicMenuItem, ItemAggregateFeedback } from "@/lib/api";

const SocialVideoPlayer = dynamic(() => import("@/components/menu/SocialVideoPlayer"), {
  ssr: false,
});

interface DishDetailModalProps {
  item: PublicMenuItem | null;
  onClose: () => void;
  onAddToCart?: (item: PublicMenuItem, quantity: number, selectedVariant?: any, selectedAddons?: any[]) => void;
}

function RatingStarsDisplay({ rating, max = 5 }: { rating: number; max?: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: max }, (_, i) => i + 1).map((s) => {
        const fillPercent = Math.max(0, Math.min(100, Math.round((rating - (s - 1)) * 100)));
        return (
          <div key={s} className="relative w-3.5 h-3.5 inline-block shrink-0">
            {/* Background unrated star */}
            <Star className="w-3.5 h-3.5 text-slate-600 absolute inset-0 shrink-0" />
            {/* Foreground filled star with fractional width clip */}
            {fillPercent > 0 && (
              <div
                className="absolute inset-0 top-0 left-0 h-full overflow-hidden"
                style={{ width: `${fillPercent}%` }}
              >
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 max-w-none shrink-0" />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function DishDetailModal({ item, onClose, onAddToCart }: DishDetailModalProps) {
  // Always default to PHOTO first on mobile so diners immediately see the food!
  const [activeTab, setActiveTab] = useState<"PHOTO" | "VIDEO">(
    item?.image_url ? "PHOTO" : (item?.video ? "VIDEO" : "PHOTO")
  );
  const [quantity, setQuantity] = useState(1);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    item?.variants?.find((v) => v.is_default)?.id || item?.variants?.[0]?.id || null
  );
  const [selectedAddonIds, setSelectedAddonIds] = useState<Set<string>>(new Set());
  const [feedback, setFeedback] = useState<ItemAggregateFeedback | null>(null);

  useEffect(() => {
    // Reset to photo view whenever a new dish is opened
    setActiveTab(item?.image_url ? "PHOTO" : (item?.video ? "VIDEO" : "PHOTO"));
    setQuantity(1);
    setSelectedVariantId(
      item?.variants?.find((v) => v.is_default)?.id || item?.variants?.[0]?.id || null
    );
    setSelectedAddonIds(new Set());
  }, [item?.id]);

  useEffect(() => {
    if (item?.id) {
      api.getMenuItemFeedback(item.id)
        .then(setFeedback)
        .catch(() => setFeedback(null));
    }
  }, [item?.id]);

  if (!item) return null;

  // Price Calculation with selected variant & addons in minor units
  let currentTotalMinor = item.price_minor;
  if (selectedVariantId) {
    const variant = item.variants.find((v) => v.id === selectedVariantId);
    if (variant) currentTotalMinor += variant.price_delta_minor;
  }
  selectedAddonIds.forEach((addonId) => {
    const addon = item.addons.find((a) => a.id === addonId);
    if (addon) currentTotalMinor += addon.price_minor;
  });
  const finalTotalMinor = currentTotalMinor * quantity;
  const formattedFinalPrice = `${item.currency === "INR" ? "₹" : "$"}${(finalTotalMinor / 100).toFixed(2)}`;

  const toggleAddon = (id: string) => {
    setSelectedAddonIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAdd = () => {
    const variant = item.variants.find((v) => v.id === selectedVariantId);
    const addons = item.addons.filter((a) => selectedAddonIds.has(a.id));
    if (onAddToCart) {
      onAddToCart(item, quantity, variant, addons);
    }
    onClose();
  };

  const hasBothMedia = Boolean(item.image_url && item.video);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#433C32]/60 backdrop-blur-sm p-0 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#F0F2EF] border border-[#E3E0DE] shadow-2xl flex flex-col max-h-[90vh] sm:max-h-[85vh] overflow-hidden animate-slideUp text-[#5C5346]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-[#E3E0DE] bg-white shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-base">👨‍🍳</span>
            <span className="text-xs font-bold text-[#5C5346] tracking-wide">
              Chef&apos;s Creation
            </span>
          </div>
          <button
            id="modal-close-btn"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F0F2EF] hover:bg-[#E3E0DE] flex items-center justify-center text-[#5C5346] transition-all active:scale-95 border border-[#E3E0DE]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Media Presentation Tabs (Photos & Making Videos) */}
        {hasBothMedia && (
          <div className="px-4 sm:px-6 pt-2.5 pb-1.5 flex items-center gap-2 shrink-0 bg-[#F0F2EF]">
            {item.image_url && (
              <button
                onClick={() => setActiveTab("PHOTO")}
                className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 ${
                  activeTab === "PHOTO"
                    ? "bg-[#8C6057] text-white shadow-sm"
                    : "bg-white text-[#7E7465] hover:text-[#5C5346] border border-[#E3E0DE]"
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>📸 Photo</span>
              </button>
            )}

            {item.video && (
              <button
                onClick={() => setActiveTab("VIDEO")}
                className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 ${
                  activeTab === "VIDEO"
                    ? "bg-[#8C6057] text-white shadow-sm"
                    : "bg-white text-[#7E7465] hover:text-[#5C5346] border border-[#E3E0DE]"
                }`}
              >
                <Play className="w-3.5 h-3.5" />
                <span>🎬 Making Reel</span>
              </button>
            )}
          </div>
        )}

        {/* Media Viewer Display */}
        <div className="px-4 sm:px-6 py-1.5 bg-[#F0F2EF]">
          {activeTab === "VIDEO" && item.video ? (
            <SocialVideoPlayer
              platform={item.video.platform}
              embedId={item.video.embed_id}
              sourceUrl={item.video.source_url}
              dishName={item.name}
            />
          ) : item.image_url ? (
            <div className="relative w-full h-48 sm:h-64 rounded-2xl overflow-hidden bg-white border border-[#E3E0DE]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.image_url}
                alt={item.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800&auto=format&fit=crop&q=80";
                }}
              />
              {item.video && (
                <button
                  type="button"
                  onClick={() => setActiveTab("VIDEO")}
                  className="absolute bottom-2.5 right-2.5 px-3 py-1.5 rounded-xl bg-black/70 backdrop-blur-md hover:bg-black/85 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg active:scale-95 transition-all"
                >
                  <Play className="w-3.5 h-3.5 fill-white text-white" />
                  <span>Watch Reel</span>
                </button>
              )}
            </div>
          ) : null}
        </div>

        {/* Scrollable Dish Details Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-3.5 space-y-4 bg-[#F0F2EF]">
          {/* Title & Price */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-[#5C5346] tracking-tight">{item.name}</h3>
              <div className="flex items-center gap-3 mt-1 text-xs text-[#7E7465]">
                <span className="flex items-center gap-1 font-medium">
                  <Clock className="w-3.5 h-3.5 text-[#8C6057]" />
                  {item.prep_time_minutes} mins
                </span>
                {item.dietary_flags?.map((flag) => (
                  <span
                    key={flag}
                    className="px-2.5 py-0.5 rounded-md bg-[#D9EAD6] text-[#375333] font-semibold text-[10px]"
                  >
                    {flag}
                  </span>
                ))}
              </div>
            </div>
            <span className="text-lg font-extrabold text-[#5C5346]">{item.formatted_price}</span>
          </div>

          {/* Description */}
          {item.description && (
            <p className="text-xs text-[#7E7465] leading-relaxed">{item.description}</p>
          )}

          {/* Live Item Ratings & Reactions Card */}
          {feedback && (
            <div className="p-3.5 rounded-2xl bg-white border border-[#E3E0DE] space-y-2 cute-shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <RatingStarsDisplay rating={feedback.average_rating} />
                  <span className="text-xs font-bold text-[#5C5346] ml-1">
                    {feedback.average_rating > 0 ? feedback.average_rating.toFixed(1) : "New"}
                  </span>
                  <span className="text-[10px] text-[#7E7465]">
                    ({feedback.review_count} {feedback.review_count === 1 ? "review" : "reviews"})
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  {feedback.reaction_counts.LOVE > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-[#F0F2EF] text-[#5C5346] text-[10px] font-bold border border-[#E3E0DE]">
                      😍 {feedback.reaction_counts.LOVE}
                    </span>
                  )}
                  {feedback.reaction_counts.TASTY > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-[#F0F2EF] text-[#5C5346] text-[10px] font-bold border border-[#E3E0DE]">
                      😋 {feedback.reaction_counts.TASTY}
                    </span>
                  )}
                </div>
              </div>

              {feedback.recent_reviews.length > 0 && (
                <div className="pt-2 border-t border-[#E3E0DE]">
                  <p className="text-[11px] text-[#7E7465] italic line-clamp-2">
                    &ldquo;{feedback.recent_reviews[0].review_text}&rdquo;
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Variants Selector */}
          {item.variants && item.variants.length > 0 && (
            <div>
              <span className="text-[11px] font-bold text-[#5C5346] uppercase tracking-wider block mb-2 flex items-center gap-1">
                <span>🍽️</span> Choose Size / Portion
              </span>
              <div className="grid grid-cols-2 gap-2">
                {item.variants.map((variant) => {
                  const isSelected = selectedVariantId === variant.id;
                  const deltaDisplay =
                    variant.price_delta_minor !== 0
                      ? ` (+${item.currency === "INR" ? "₹" : "$"}${(variant.price_delta_minor / 100).toFixed(2)})`
                      : "";
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={`px-3 py-2.5 rounded-2xl text-xs font-semibold border text-left flex items-center justify-between transition-all active:scale-95 ${
                        isSelected
                          ? "bg-[#D9EAD6] border-[#3D6B35]/60 text-[#375333] shadow-sm"
                          : "bg-white border-[#E3E0DE] text-[#7E7465] hover:text-[#5C5346] hover:border-[#8C6057]/40"
                      }`}
                    >
                      <span>{variant.name}</span>
                      <span className="text-[10px] font-bold">{deltaDisplay}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Add-ons */}
          {item.addons && item.addons.length > 0 && (
            <div>
              <span className="text-[11px] font-bold text-[#5C5346] uppercase tracking-wider block mb-2 flex items-center gap-1">
                <span>✨</span> Tasty Add-ons &amp; Extras
              </span>
              <div className="space-y-1.5">
                {item.addons.map((addon) => {
                  const isChecked = selectedAddonIds.has(addon.id);
                  const addonPrice = `${item.currency === "INR" ? "₹" : "$"}${(addon.price_minor / 100).toFixed(2)}`;
                  return (
                    <div
                      key={addon.id}
                      onClick={() => toggleAddon(addon.id)}
                      className={`px-3.5 py-2.5 rounded-2xl text-xs flex items-center justify-between border cursor-pointer transition-all active:scale-98 ${
                        isChecked
                          ? "bg-[#D9EAD6] border-[#3D6B35]/60 text-[#375333] font-bold"
                          : "bg-white border-[#E3E0DE] text-[#7E7465] hover:text-[#5C5346] hover:border-[#8C6057]/40"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-4 h-4 rounded-lg border flex items-center justify-center transition-colors ${
                            isChecked
                              ? "bg-[#3D6B35] border-[#3D6B35] text-white font-bold"
                              : "border-[#E3E0DE] bg-white"
                          }`}
                        >
                          {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                        <span>{addon.name}</span>
                      </div>
                      <span className="text-[#8C6057] font-bold">+{addonPrice}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-t border-[#E3E0DE] bg-white flex items-center justify-between gap-3 relative z-20 shrink-0">
          {/* Quantity Counter */}
          <div className="flex items-center gap-3 bg-[#F0F2EF] border border-[#E3E0DE] px-3.5 py-2.5 rounded-2xl">
            <button
              id="modal-qty-minus"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              className="p-1 rounded text-[#5C5346] hover:text-[#8C6057] disabled:opacity-30 transition-colors active:scale-95"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span id="modal-qty-value" className="font-extrabold text-xs text-[#5C5346] w-4 text-center">{quantity}</span>
            <button
              id="modal-qty-plus"
              onClick={() => setQuantity((q) => q + 1)}
              className="p-1 rounded text-[#5C5346] hover:text-[#8C6057] transition-colors active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Add to Cart Button */}
          {item.is_available !== false ? (
            <button
              id="modal-add-to-cart"
              onClick={handleAdd}
              className="flex-1 py-3.5 px-5 rounded-2xl bg-[#8C6057] hover:bg-[#784F47] text-white font-bold text-xs flex items-center justify-between transition-all active:scale-[0.98] cute-shadow-glow"
            >
              <span>Add to Feast 😋</span>
              <span className="font-extrabold">{formattedFinalPrice}</span>
            </button>
          ) : (
            <button
              id="modal-add-to-cart"
              disabled
              className="flex-1 py-3.5 px-5 rounded-2xl bg-[#E3E0DE] text-[#9E9486] font-bold text-xs flex items-center justify-center gap-2 cursor-not-allowed opacity-80"
            >
              <span>Sold Out Currently</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
