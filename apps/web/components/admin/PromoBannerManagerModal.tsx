"use client";

import React, { useState, useEffect } from "react";
import {
  Sparkles,
  Plus,
  Trash2,
  Edit3,
  X,
  Check,
  Eye,
  Tag,
  ArrowRight,
  Image as ImageIcon,
  Loader2,
  AlertCircle,
  ExternalLink,
} from "lucide-react";
import { api, PromoBanner, CategoryItem } from "@/lib/api";

const PRESET_BANNER_IMAGES = [
  {
    name: "Woodfired Pizza",
    url: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&q=80",
  },
  {
    name: "Mango Smoothie",
    url: "https://images.unsplash.com/photo-1546173159-315724a31696?w=800&q=80",
  },
  {
    name: "Artisan Burger",
    url: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&q=80",
  },
  {
    name: "Italian Pasta",
    url: "https://images.unsplash.com/photo-1621996346565-e3d5d6281691?w=800&q=80",
  },
  {
    name: "Cold Brew & Coffee",
    url: "https://images.unsplash.com/photo-1517701604599-bb29b565090c?w=800&q=80",
  },
  {
    name: "Berry Dessert",
    url: "https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=800&q=80",
  },
];

const PRESET_BADGES = [
  "SPECIAL OFFER 🔥",
  "FLAT 20% OFF 🎉",
  "BUY 1 GET 1 FREE 🍹",
  "CHEF'S SPECIAL 👨‍🍳",
  "WEEKEND DELIGHT ✨",
  "HAPPY HOURS 🍸",
];

interface PromoBannerManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  restaurantId?: string;
  categories: CategoryItem[];
}

export default function PromoBannerManagerModal({
  isOpen,
  onClose,
  userId,
  restaurantId,
  categories,
}: PromoBannerManagerModalProps) {
  const [banners, setBanners] = useState<PromoBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Editing / Creating State
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    subtitle: "",
    badge: "SPECIAL OFFER 🔥",
    code: "",
    image_url: PRESET_BANNER_IMAGES[0].url,
    target_category: "All",
    is_active: true,
  });

  const loadBanners = async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.getPromoBanners(userId, restaurantId);
      if (data && data.length > 0) {
        setBanners(data);
      } else {
        // Seed default starter banners if restaurant has none yet
        const defaultBanners = [
          {
            title: "Flat 20% OFF",
            subtitle: "On all Woodfired Neapolitan Pizzas today!",
            badge: "SPECIAL OFFER 🔥",
            code: "PIZZA20",
            image_url: PRESET_BANNER_IMAGES[0].url,
            target_category: "Pizzas",
            is_active: true,
          },
          {
            title: "Buy 1 Get 1 Free",
            subtitle: "Cool off with Fresh Mango Shakes & Cold Brews",
            badge: "HAPPY HOURS 🍹",
            code: "BOGO",
            image_url: PRESET_BANNER_IMAGES[1].url,
            target_category: "Shakes",
            is_active: true,
          },
        ];
        const created: PromoBanner[] = [];
        for (const b of defaultBanners) {
          const res = await api.createPromoBanner(b, userId, restaurantId);
          created.push(res);
        }
        setBanners(created);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load promo banners.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadBanners();
    }
  }, [isOpen, userId, restaurantId]);

  const handleStartCreate = () => {
    setEditingBannerId("NEW");
    setFormData({
      title: "",
      subtitle: "",
      badge: "FLAT 20% OFF 🎉",
      code: "SAVE20",
      image_url: PRESET_BANNER_IMAGES[0].url,
      target_category: categories[0]?.name || "All",
      is_active: true,
    });
  };

  const handleStartEdit = (b: PromoBanner) => {
    setEditingBannerId(b.id);
    setFormData({
      title: b.title,
      subtitle: b.subtitle || "",
      badge: b.badge || "SPECIAL OFFER 🔥",
      code: b.code || "",
      image_url: b.image_url || PRESET_BANNER_IMAGES[0].url,
      target_category: b.target_category || "All",
      is_active: b.is_active,
    });
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setError("Please enter a banner title / headline.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      if (editingBannerId === "NEW") {
        const created = await api.createPromoBanner(formData, userId, restaurantId);
        setBanners((prev) => [...prev, created]);
        setSuccessMessage("Banner published successfully! 🚀");
      } else if (editingBannerId) {
        const updated = await api.updatePromoBanner(editingBannerId, formData, userId, restaurantId);
        setBanners((prev) => prev.map((b) => (b.id === editingBannerId ? updated : b)));
        setSuccessMessage("Banner updated successfully!");
      }
      setEditingBannerId(null);
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      setError(err?.message || "Failed to save promo banner.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (b: PromoBanner) => {
    try {
      const updated = await api.updatePromoBanner(b.id, { is_active: !b.is_active }, userId, restaurantId);
      setBanners((prev) => prev.map((item) => (item.id === b.id ? updated : item)));
    } catch (err: any) {
      setError("Failed to toggle banner status.");
    }
  };

  const handleDeleteBanner = async (id: string) => {
    if (!confirm("Are you sure you want to remove this promotional banner?")) return;
    try {
      await api.deletePromoBanner(id, userId, restaurantId);
      setBanners((prev) => prev.filter((b) => b.id !== id));
      if (editingBannerId === id) setEditingBannerId(null);
      setSuccessMessage("Banner removed.");
      setTimeout(() => setSuccessMessage(null), 2500);
    } catch (err: any) {
      setError("Failed to delete banner.");
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white border border-[#E3E0DE] rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-5 border-b border-[#E3E0DE] flex items-center justify-between bg-[#F0F2EF]/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#D9EAD6] border border-[#c5dec1] flex items-center justify-center text-[#2F4F2F] shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#5C5346] flex items-center gap-2">
                <span>Promotional & Offers Banners</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#8C6057] text-white font-extrabold uppercase tracking-wider">
                  Customer Menu
                </span>
              </h2>
              <p className="text-xs text-[#7E7465] font-normal">
                Manage auto-sliding offer banners shown right below the search bar on diner phones.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white hover:bg-[#E3E0DE] border border-[#E3E0DE] flex items-center justify-center text-[#5C5346] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status Alerts */}
        {error && (
          <div className="mx-6 mt-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {successMessage && (
          <div className="mx-6 mt-4 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-semibold">
            <Check className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Body Content */}
        <div className="p-6 overflow-y-auto flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Existing Banners List */}
          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#5C5346] uppercase tracking-wider">
                Active Banners ({banners.length})
              </span>
              <button
                id="btn-add-new-promo-banner"
                onClick={handleStartCreate}
                className="px-3 py-1.5 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs cute-shadow-glow"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create New Banner</span>
              </button>
            </div>

            {loading ? (
              <div className="py-12 text-center text-xs text-[#7E7465] flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#8C6057]" />
                <span>Loading promotional banners...</span>
              </div>
            ) : banners.length === 0 ? (
              <div className="p-8 text-center border-2 border-dashed border-[#E3E0DE] rounded-2xl bg-[#F0F2EF]/40">
                <Tag className="w-8 h-8 text-[#A89F91] mx-auto mb-2" />
                <p className="text-xs font-bold text-[#5C5346]">No banners created yet</p>
                <p className="text-[11px] text-[#7E7465] mt-1">
                  Click "Create New Banner" above to add your first offer.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {banners.map((b) => (
                  <div
                    key={b.id}
                    className={`p-3.5 rounded-2xl border transition-all flex items-center gap-3.5 bg-white shadow-xs ${
                      editingBannerId === b.id
                        ? "border-[#8C6057] ring-2 ring-[#8C6057]/20"
                        : "border-[#E3E0DE] hover:border-[#8C6057]/40"
                    }`}
                  >
                    {/* Thumbnail */}
                    <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#F0F2EF] border border-[#E3E0DE] shrink-0 relative">
                      {b.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={b.image_url}
                          alt={b.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-[#8C6057] flex items-center justify-center text-white text-xs font-bold">
                          %
                        </div>
                      )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {b.badge && (
                          <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-md bg-[#8C6057] text-white uppercase">
                            {b.badge}
                          </span>
                        )}
                        {b.code && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-[#D9EAD6] text-[#2F4F2F] border border-[#c5dec1]">
                            CODE: {b.code}
                          </span>
                        )}
                      </div>
                      <h4 className="font-bold text-xs text-[#5C5346] mt-1 truncate">
                        {b.title}
                      </h4>
                      {b.subtitle && (
                        <p className="text-[11px] text-[#7E7465] line-clamp-1">
                          {b.subtitle}
                        </p>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleToggleActive(b)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors ${
                          b.is_active
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-stone-100 text-stone-500 border border-stone-200"
                        }`}
                        title="Toggle active on customer menu"
                      >
                        {b.is_active ? "Active" : "Paused"}
                      </button>

                      <button
                        onClick={() => handleStartEdit(b)}
                        className="w-7 h-7 rounded-lg bg-[#F0F2EF] hover:bg-[#E3E0DE] text-[#5C5346] flex items-center justify-center transition-colors"
                        title="Edit Banner"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => handleDeleteBanner(b.id)}
                        className="w-7 h-7 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center transition-colors"
                        title="Delete Banner"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Add / Edit Form & Live Phone Preview */}
          <div className="lg:col-span-6 space-y-5">
            {editingBannerId ? (
              <form
                onSubmit={handleSaveBanner}
                className="bg-[#F0F2EF]/50 border border-[#E3E0DE] rounded-2xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[#E3E0DE] pb-3">
                  <h3 className="font-bold text-xs text-[#5C5346] uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#8C6057]" />
                    <span>
                      {editingBannerId === "NEW" ? "New Offer Banner" : "Edit Offer Banner"}
                    </span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingBannerId(null)}
                    className="text-xs text-[#7E7465] hover:text-[#5C5346]"
                  >
                    Cancel
                  </button>
                </div>

                {/* Banner Title */}
                <div>
                  <label className="block text-xs font-bold text-[#5C5346] mb-1">
                    Banner Title / Headline *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Flat 20% OFF or Buy 1 Get 1 Free"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E3E0DE] text-xs text-[#5C5346] focus:outline-none focus:border-[#8C6057]"
                  />
                </div>

                {/* Subtitle */}
                <div>
                  <label className="block text-xs font-bold text-[#5C5346] mb-1">
                    Offer Description / Subtitle
                  </label>
                  <input
                    type="text"
                    placeholder="On all Woodfired Neapolitan Pizzas today!"
                    value={formData.subtitle}
                    onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E3E0DE] text-xs text-[#5C5346] focus:outline-none focus:border-[#8C6057]"
                  />
                </div>

                {/* Badge Tag with Presets */}
                <div>
                  <label className="block text-xs font-bold text-[#5C5346] mb-1">
                    Offer Badge Tag
                  </label>
                  <input
                    type="text"
                    placeholder="SPECIAL OFFER 🔥"
                    value={formData.badge}
                    onChange={(e) => setFormData({ ...formData, badge: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E3E0DE] text-xs text-[#5C5346] focus:outline-none focus:border-[#8C6057] mb-2"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_BADGES.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setFormData({ ...formData, badge: preset })}
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-white border border-[#E3E0DE] text-[#7E7465] hover:border-[#8C6057] hover:text-[#5C5346]"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Promo Code & Target Category */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#5C5346] mb-1">
                      Promo Code (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="PIZZA20"
                      value={formData.code}
                      onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E3E0DE] text-xs text-[#5C5346] uppercase focus:outline-none focus:border-[#8C6057]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#5C5346] mb-1">
                      Target Category
                    </label>
                    <select
                      value={formData.target_category}
                      onChange={(e) => setFormData({ ...formData, target_category: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E3E0DE] text-xs text-[#5C5346] focus:outline-none focus:border-[#8C6057]"
                    >
                      <option value="All">All Menu Items</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Dish Photo URL with 1-Click Presets */}
                <div>
                  <label className="block text-xs font-bold text-[#5C5346] mb-1">
                    Banner Background Photo URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={formData.image_url}
                    onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E3E0DE] text-xs text-[#5C5346] focus:outline-none focus:border-[#8C6057] mb-2"
                  />
                  <div className="text-[11px] text-[#7E7465] mb-1 font-medium">Quick Photo Presets:</div>
                  <div className="grid grid-cols-3 gap-2">
                    {PRESET_BANNER_IMAGES.map((img) => (
                      <button
                        key={img.name}
                        type="button"
                        onClick={() => setFormData({ ...formData, image_url: img.url })}
                        className={`text-left p-1 rounded-xl border text-[10px] flex items-center gap-1.5 transition-all ${
                          formData.image_url === img.url
                            ? "border-[#8C6057] bg-white ring-1 ring-[#8C6057]"
                            : "border-[#E3E0DE] bg-white hover:border-[#8C6057]/40"
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.url}
                          alt={img.name}
                          className="w-6 h-6 rounded-lg object-cover shrink-0"
                        />
                        <span className="truncate text-[#5C5346] font-medium">{img.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Active Switch */}
                <div className="flex items-center justify-between pt-2">
                  <label className="text-xs font-bold text-[#5C5346] flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.is_active}
                      onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                      className="rounded border-[#E3E0DE] text-[#8C6057] focus:ring-[#8C6057] w-4 h-4"
                    />
                    <span>Show this banner on customer menu</span>
                  </label>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-sm cute-shadow-glow disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving Banner...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Publish Offer Banner 🚀</span>
                    </>
                  )}
                </button>
              </form>
            ) : (
              /* Live Mobile Preview Card */
              <div className="border border-[#E3E0DE] rounded-2xl p-5 bg-[#F0F2EF]/40 space-y-3">
                <span className="text-xs font-bold text-[#5C5346] uppercase tracking-wider flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-[#8C6057]" />
                  <span>Customer Phone Preview</span>
                </span>
                <p className="text-[11px] text-[#7E7465]">
                  Select any banner on the left to edit, or click "Create New Banner" to add an offer.
                </p>

                {/* Simulated Phone Banner */}
                {banners.length > 0 && (
                  <div className="relative rounded-2xl overflow-hidden shadow-md h-32 bg-[#5C5346] border border-[#E3E0DE]">
                    {banners[0].image_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={banners[0].image_url}
                        alt="Preview"
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-transparent" />
                    <div className="absolute inset-0 p-3.5 flex flex-col justify-between z-10 text-white">
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded-full bg-[#8C6057] text-[10px] font-extrabold uppercase shadow-sm">
                          {banners[0].badge || "OFFER 🔥"}
                        </span>
                        {banners[0].code && (
                          <span className="px-2 py-0.5 rounded-lg bg-white/90 text-[#5C5346] text-[10px] font-bold">
                            USE: {banners[0].code}
                          </span>
                        )}
                      </div>
                      <div className="flex items-end justify-between">
                        <div>
                          <div className="font-extrabold text-sm">{banners[0].title}</div>
                          <div className="text-[11px] text-[#E3E0DE]">{banners[0].subtitle}</div>
                        </div>
                        <span className="px-2 py-0.5 rounded-lg bg-white text-[#5C5346] text-[10px] font-extrabold flex items-center gap-1">
                          View <ArrowRight className="w-2.5 h-2.5 text-[#8C6057]" />
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
