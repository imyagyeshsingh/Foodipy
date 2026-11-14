"use client";

import React, { useState, useEffect, useRef } from "react";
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
  Camera,
  Scissors,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Info,
} from "lucide-react";
import { api, PromoBanner, CategoryItem } from "@/lib/api";
import { cleanImageUrl, isKnownWebpageUrl } from "@/lib/dishImages";

// Fixed Banner Dimensions: 1200 × 400 px (3:1 aspect ratio) with 10% tolerance
export const TARGET_BANNER_WIDTH = 1200;
export const TARGET_BANNER_HEIGHT = 400;
export const TARGET_ASPECT_RATIO = TARGET_BANNER_WIDTH / TARGET_BANNER_HEIGHT; // 3.00
export const DIMENSION_TOLERANCE_PERCENT = 0.10; // 10%
export const MIN_ALLOWED_RATIO = TARGET_ASPECT_RATIO * (1 - DIMENSION_TOLERANCE_PERCENT); // 2.70
export const MAX_ALLOWED_RATIO = TARGET_ASPECT_RATIO * (1 + DIMENSION_TOLERANCE_PERCENT); // 3.30

export function validateBannerDimensions(width: number, height: number): {
  isValid: boolean;
  width: number;
  height: number;
  ratio: number;
  percentError: number;
  error?: string;
} {
  const ratio = width / height;
  const percentError = Math.round(
    (Math.abs(ratio - TARGET_ASPECT_RATIO) / TARGET_ASPECT_RATIO) * 100
  );

  if (width < 450 || height < 140) {
    return {
      isValid: false,
      width,
      height,
      ratio,
      percentError,
      error: `Image resolution (${width} × ${height} px) is too low for a crisp banner. Minimum 600 × 200 px required (recommended: 1200 × 400 px).`,
    };
  }

  if (ratio >= MIN_ALLOWED_RATIO && ratio <= MAX_ALLOWED_RATIO) {
    return {
      isValid: true,
      width,
      height,
      ratio,
      percentError,
    };
  }

  return {
    isValid: false,
    width,
    height,
    ratio,
    percentError,
    error: `Image dimensions (${width} × ${height} px, ${ratio.toFixed(2)}:1 ratio) exceed the allowed 10% tolerance from fixed 1200 × 400 px (3.00:1 ratio). Dimension error: ${percentError}% (allowed: max 10% error, ratio between ${MIN_ALLOWED_RATIO.toFixed(2)}:1 and ${MAX_ALLOWED_RATIO.toFixed(2)}:1).`,
  };
}

export function cropImageTo1200x400(file: File): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const canvas = document.createElement("canvas");
      canvas.width = TARGET_BANNER_WIDTH;
      canvas.height = TARGET_BANNER_HEIGHT;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Unable to initialize canvas context"));
        return;
      }

      // Compute centered cover crop (3:1)
      const targetRatio = TARGET_ASPECT_RATIO;
      const imgRatio = img.naturalWidth / img.naturalHeight;

      let sx = 0,
        sy = 0,
        sWidth = img.naturalWidth,
        sHeight = img.naturalHeight;

      if (imgRatio > targetRatio) {
        // Image is wider than 3:1 -> crop sides evenly
        sWidth = img.naturalHeight * targetRatio;
        sx = (img.naturalWidth - sWidth) / 2;
      } else {
        // Image is taller than 3:1 -> crop top/bottom evenly
        sHeight = img.naturalWidth / targetRatio;
        sy = (img.naturalHeight - sHeight) / 2;
      }

      ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, TARGET_BANNER_WIDTH, TARGET_BANNER_HEIGHT);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("Failed to export cropped banner"));
            return;
          }
          const croppedFile = new File(
            [blob],
            file.name.replace(/\.[^/.]+$/, "") + "-1200x400.jpg",
            { type: "image/jpeg" }
          );
          resolve(croppedFile);
        },
        "image/jpeg",
        0.92
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Failed to load image for cropping"));
    };
    img.src = objectUrl;
  });
}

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

  // Banner Image Upload & Dimension Validation State
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);
  const [dimensionStatus, setDimensionStatus] = useState<{
    type: "valid" | "invalid" | "cropped" | null;
    message?: string;
    width?: number;
    height?: number;
    ratio?: number;
  }>({ type: null });
  const [pendingCropFile, setPendingCropFile] = useState<File | null>(null);
  const bannerFileInputRef = useRef<HTMLInputElement | null>(null);
  const [isImportingUrl, setIsImportingUrl] = useState(false);
  const [urlImageLoadError, setUrlImageLoadError] = useState(false);

  // Editing / Creating State
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    subtitle: "",
    badge: "SPECIAL OFFER 🔥",
    code: "",
    image_url: "",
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
      image_url: "",
      target_category: categories[0]?.name || "All",
      is_active: true,
    });
    setDimensionStatus({ type: null });
    setPendingCropFile(null);
  };

  const handleStartEdit = (b: PromoBanner) => {
    setEditingBannerId(b.id);
    setFormData({
      title: b.title,
      subtitle: b.subtitle || "",
      badge: b.badge || "SPECIAL OFFER 🔥",
      code: b.code || "",
      image_url: b.image_url || "",
      target_category: b.target_category || "All",
      is_active: b.is_active,
    });
    setDimensionStatus({ type: null });
    setPendingCropFile(null);
  };

  const handleBannerFileSelect = (file: File) => {
    if (!file.type || !file.type.startsWith("image/")) {
      alert("⚠️ Only image files (JPG, PNG, WebP) are allowed.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      alert("⚠️ Image file is larger than 10MB. Please choose a smaller photo.");
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      URL.revokeObjectURL(objectUrl);
      const check = validateBannerDimensions(img.naturalWidth, img.naturalHeight);

      if (check.isValid) {
        // Dimensions are valid within 10%!
        setPendingCropFile(null);
        setIsUploadingBanner(true);
        try {
          const uploadRes = await api.uploadDishImage(file);
          setFormData((prev) => ({ ...prev, image_url: uploadRes.url }));
          setDimensionStatus({
            type: "valid",
            width: check.width,
            height: check.height,
            ratio: check.ratio,
            message: `✅ Dimensions Verified: ${check.width} × ${check.height} px (${check.ratio.toFixed(2)}:1 ratio, within ${check.percentError}% of 1200 × 400 px)`,
          });
        } catch (err: any) {
          alert("Banner upload failed: " + (err.message || "Unknown error"));
        } finally {
          setIsUploadingBanner(false);
        }
      } else {
        // Exceeds 10% approximation error!
        setPendingCropFile(file);
        setDimensionStatus({
          type: "invalid",
          width: check.width,
          height: check.height,
          ratio: check.ratio,
          message: check.error,
        });
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      alert("Failed to read image dimensions. Please try another image file.");
    };
    img.src = objectUrl;
  };

  const handleAutoCropTo1200x400 = async () => {
    if (!pendingCropFile) return;
    setIsUploadingBanner(true);
    try {
      const cropped = await cropImageTo1200x400(pendingCropFile);
      const uploadRes = await api.uploadDishImage(cropped);
      setFormData((prev) => ({ ...prev, image_url: uploadRes.url }));
      setPendingCropFile(null);
      setDimensionStatus({
        type: "cropped",
        width: 1200,
        height: 400,
        ratio: 3.0,
        message: "✅ Successfully auto-cropped to fixed 1200 × 400 px (3:1 ratio) and uploaded to Cloudinary!",
      });
    } catch (err: any) {
      alert("Auto-crop failed: " + (err.message || "Unknown error"));
    } finally {
      setIsUploadingBanner(false);
    }
  };

  const handleImportUrl = async (overrideUrl?: string) => {
    const target = (overrideUrl || formData.image_url).trim();
    if (!target) return;
    const cleaned = cleanImageUrl(target);
    setIsImportingUrl(true);
    setUrlImageLoadError(false);
    try {
      const res = await api.importImageFromUrl(cleaned);
      setFormData((prev) => ({ ...prev, image_url: res.url }));
      if (res.width && res.height) {
        const check = validateBannerDimensions(res.width, res.height);
        if (check.isValid) {
          setDimensionStatus({
            type: "valid",
            width: check.width,
            height: check.height,
            ratio: check.ratio,
            message: `✅ Dimensions Verified: ${check.width} × ${check.height} px (${check.ratio.toFixed(2)}:1 ratio, within ${check.percentError}% of 1200 × 400 px)`,
          });
        } else {
          setDimensionStatus({
            type: "invalid",
            width: check.width,
            height: check.height,
            ratio: check.ratio,
            message: check.error,
          });
        }
      } else {
        setDimensionStatus({
          type: "valid",
          message: "✅ Image link imported and optimized via Cloudinary!",
        });
      }
    } catch (err: any) {
      alert("Failed to import image: " + (err.message || "Invalid image link"));
      setUrlImageLoadError(true);
    } finally {
      setIsImportingUrl(false);
    }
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 overflow-y-auto">
      <div className="bg-white border border-[#E3E0DE] rounded-t-3xl sm:rounded-3xl w-full max-w-4xl max-h-[92vh] sm:max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-slideUp sm:animate-none my-0 sm:my-8">
        {/* Mobile Drag Indicator */}
        <div className="pt-2.5 pb-1 sm:hidden flex justify-center shrink-0 bg-[#F0F2EF]/60">
          <div className="w-10 h-1 bg-[#D5D0C9] rounded-full" />
        </div>

        {/* Header */}
        <div className="p-3.5 sm:p-5 border-b border-[#E3E0DE] flex items-center justify-between bg-[#F0F2EF]/60 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-[#D9EAD6] border border-[#c5dec1] flex items-center justify-center text-[#2F4F2F] shadow-xs shrink-0">
              <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-[#5C5346] flex items-center gap-2 truncate">
                <span className="truncate">Promotional & Offers Banners</span>
                <span className="hidden sm:inline-block text-[10px] px-2 py-0.5 rounded-full bg-[#8C6057] text-white font-extrabold uppercase tracking-wider shrink-0">
                  Customer Menu
                </span>
              </h2>
              <p className="text-[10.5px] sm:text-xs text-[#7E7465] font-normal truncate">
                Auto-sliding offer banners on diner phones
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white hover:bg-[#E3E0DE] border border-[#E3E0DE] flex items-center justify-center text-[#5C5346] transition-colors shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status Alerts */}
        {error && (
          <div className="mx-4 sm:mx-6 mt-3 sm:mt-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 shrink-0">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {successMessage && (
          <div className="mx-4 sm:mx-6 mt-3 sm:mt-4 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-semibold shrink-0">
            <Check className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Body Content */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 overscroll-contain">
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
                          referrerPolicy="no-referrer"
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

                {/* Banner Background Image Section with Phone Upload & Fixed 1200x400 Dimensions */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-[#5C5346]">
                      Banner Background Image
                    </label>
                    <span className="text-[10px] text-[#3D6B35] font-bold bg-[#D9EAD6] px-2 py-0.5 rounded-full border border-[#c5dec1]">
                      📐 Fixed: 1200 × 400 px (±10% error allowed)
                    </span>
                  </div>

                  {/* Hidden File Input */}
                  <input
                    type="file"
                    ref={bannerFileInputRef}
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleBannerFileSelect(file);
                      e.target.value = "";
                    }}
                    className="hidden"
                  />

                  {/* Upload Card or Ready State */}
                  {isUploadingBanner ? (
                    <div className="border border-[#E3E0DE] bg-white rounded-2xl p-4 flex items-center justify-center gap-2.5 shadow-2xs">
                      <Loader2 className="w-4 h-4 text-[#8C6057] animate-spin" />
                      <span className="text-xs font-semibold text-[#5C5346]">
                        Uploading banner image to Cloudinary...
                      </span>
                    </div>
                  ) : formData.image_url ? (
                    <div className="border border-[#E3E0DE] bg-white rounded-2xl p-3 shadow-2xs space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative w-24 h-10 sm:w-28 sm:h-11 rounded-xl overflow-hidden bg-[#5C5346] border border-[#E3E0DE] shrink-0">
                            {urlImageLoadError ? (
                              <div className="w-full h-full bg-amber-50 border border-amber-300 flex flex-col items-center justify-center text-amber-700">
                                <AlertTriangle className="w-4 h-4 text-amber-600 mb-0.5" />
                                <span className="text-[8px] font-bold uppercase tracking-wider text-center">Web Link</span>
                              </div>
                            ) : (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={formData.image_url}
                                alt="Banner Thumbnail"
                                referrerPolicy="no-referrer"
                                onError={() => setUrlImageLoadError(true)}
                                onLoad={() => setUrlImageLoadError(false)}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            {urlImageLoadError ? (
                              <div className="text-xs font-bold text-amber-800 flex items-center gap-1.5 truncate">
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 stroke-[2.5]" />
                                <span>Webpage Link (Import Needed)</span>
                              </div>
                            ) : (
                              <div className="text-xs font-bold text-[#5C5346] flex items-center gap-1.5 truncate">
                                <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[3]" />
                                <span>Banner Ready</span>
                              </div>
                            )}
                            <span className="text-[10px] text-[#7E7465] block truncate mt-0.5">
                              {formData.image_url.includes("cloudinary.com") ? "Cloudinary CDN" : formData.image_url}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => bannerFileInputRef.current?.click()}
                            className="px-2.5 py-1 rounded-lg bg-[#F0F2EF] hover:bg-[#E3E0DE] text-[#5C5346] text-xs font-semibold flex items-center gap-1 transition-colors"
                          >
                            <Camera className="w-3 h-3 text-[#8C6057]" />
                            <span>Change</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setFormData((prev) => ({ ...prev, image_url: "" }));
                              setDimensionStatus({ type: null });
                              setPendingCropFile(null);
                            }}
                            className="p-1 rounded-lg hover:bg-red-50 text-[#7E7465] hover:text-red-600 transition-colors"
                            title="Remove banner image"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Dimension Status Badge */}
                      {dimensionStatus.type && (
                        <div
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-medium flex items-center gap-1.5 ${
                            dimensionStatus.type === "valid" || dimensionStatus.type === "cropped"
                              ? "bg-[#D9EAD6]/70 text-[#2F4F2F] border border-[#c5dec1]"
                              : "bg-rose-50 text-rose-800 border border-rose-200"
                          }`}
                        >
                          {dimensionStatus.type === "valid" || dimensionStatus.type === "cropped" ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                          )}
                          <span>{dimensionStatus.message}</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div
                      onClick={() => bannerFileInputRef.current?.click()}
                      className="border-2 border-dashed border-[#8C6057]/40 hover:border-[#8C6057] bg-white rounded-2xl p-4 text-center cursor-pointer transition-all active:scale-[0.99] group shadow-2xs flex flex-col items-center justify-center gap-1.5"
                    >
                      <div className="w-10 h-10 rounded-full bg-[#F0F2EF] group-hover:bg-[#EAE5DF] flex items-center justify-center text-[#8C6057] transition-colors">
                        <Upload className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-xs font-bold text-[#5C5346] block">
                          Upload Banner from Phone Camera or Gallery
                        </span>
                        <span className="text-[10px] text-[#7E7465]">
                          Fixed size: 1200 × 400 px (3:1 ratio, max 10% dimension error allowed)
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Dimension Error Alert & 1-Click Auto-Crop */}
                  {dimensionStatus.type === "invalid" && pendingCropFile && (
                    <div className="rounded-2xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-900 space-y-2 shadow-xs animate-fadeIn">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold block text-rose-800">
                            Dimension Tolerance Exceeded (Max 10% allowed)
                          </span>
                          <p className="text-[11px] text-rose-700 mt-0.5 leading-relaxed">
                            {dimensionStatus.message}
                          </p>
                        </div>
                      </div>

                      <div className="pt-1 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleAutoCropTo1200x400}
                          className="px-3 py-1.5 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs active:scale-95 cursor-pointer"
                        >
                          <Scissors className="w-3.5 h-3.5" />
                          <span>✂️ Auto-Crop to 1200 × 400 px (3:1)</span>
                        </button>
                        <span className="text-[10px] text-[#7E7465]">
                          Crops center landscape section automatically
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Alternative: Enter URL or Quick Presets */}
                  <div className="pt-2 border-t border-[#E3E0DE]/70">
                    <label className="block text-[11px] font-bold text-[#5C5346] mb-1">
                      Or Paste Image / Web Link
                    </label>
                    <div className="flex gap-2 mb-2">
                      <input
                        type="url"
                        placeholder="Paste any image or webpage link..."
                        value={formData.image_url}
                        onChange={(e) => {
                          const cleaned = cleanImageUrl(e.target.value);
                          setFormData({ ...formData, image_url: cleaned });
                          setUrlImageLoadError(false);
                          setDimensionStatus({ type: null });
                          setPendingCropFile(null);
                          if (isKnownWebpageUrl(cleaned) && !isImportingUrl) {
                            handleImportUrl(cleaned);
                          }
                        }}
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border border-[#E3E0DE] text-xs text-[#5C5346] focus:outline-none focus:border-[#8C6057] shadow-2xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleImportUrl()}
                        disabled={isImportingUrl || !formData.image_url.trim()}
                        className="px-3 py-2 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs disabled:opacity-50 shrink-0 cursor-pointer"
                        title="Fetch, clean, and convert this link into a permanent Cloudinary CDN image"
                      >
                        {isImportingUrl ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Importing...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                            <span>Import & Fix Link</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* URL Load Error Warning with One-Click Fix */}
                    {urlImageLoadError && formData.image_url && (
                      <div className="rounded-xl border border-amber-300 bg-amber-50 p-2.5 mb-2.5 text-xs text-amber-900 flex items-center justify-between gap-2 shadow-2xs animate-fadeIn">
                        <div className="flex items-center gap-2 min-w-0">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          <div className="min-w-0">
                            <span className="font-bold block text-amber-800">
                              Image could not be loaded directly
                            </span>
                            <span className="text-[10px] text-amber-700 block truncate">
                              The link may be a webpage or protected by anti-hotlinking.
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleImportUrl()}
                          disabled={isImportingUrl}
                          className="px-2.5 py-1.5 rounded-lg bg-[#8C6057] hover:bg-[#785149] text-white text-[11px] font-bold shrink-0 transition-colors shadow-2xs"
                        >
                          {isImportingUrl ? "Importing..." : "Fix & Import via Cloudinary"}
                        </button>
                      </div>
                    )}

                    <div className="text-[10px] text-[#7E7465] font-semibold mb-1">Quick Sample Presets:</div>
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none flex-nowrap">
                      {PRESET_BANNER_IMAGES.map((img) => (
                        <button
                          key={img.name}
                          type="button"
                          onClick={() => {
                            setFormData({ ...formData, image_url: img.url });
                            setUrlImageLoadError(false);
                            setDimensionStatus({ type: null });
                            setPendingCropFile(null);
                          }}
                          className={`text-left p-1 rounded-xl border text-[10px] flex items-center gap-1.5 transition-all shrink-0 whitespace-nowrap ${
                            formData.image_url === img.url
                              ? "border-[#8C6057] bg-white ring-1 ring-[#8C6057]"
                              : "border-[#E3E0DE] bg-white hover:border-[#8C6057]/40"
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={img.url}
                            alt={img.name}
                            referrerPolicy="no-referrer"
                            className="w-5 h-5 rounded-md object-cover shrink-0"
                          />
                          <span className="truncate text-[#5C5346] font-medium">{img.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Live Real-time Banner Preview in Form */}
                <div className="space-y-1.5 pt-2 border-t border-[#E3E0DE]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#5C5346] flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5 text-[#8C6057]" />
                      <span>Live Banner Preview</span>
                    </span>
                    <span className="text-[10px] text-[#7E7465]">
                      Aspect Ratio: 3 : 1
                    </span>
                  </div>

                  <div className="relative rounded-2xl overflow-hidden shadow-xs h-28 sm:h-32 bg-[#5C5346] border border-[#E3E0DE] select-none">
                    {formData.image_url && !urlImageLoadError ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={formData.image_url}
                        alt={formData.title || "Banner Preview"}
                        referrerPolicy="no-referrer"
                        onError={() => setUrlImageLoadError(true)}
                        onLoad={() => setUrlImageLoadError(false)}
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    ) : (
                      <div className="absolute inset-0 bg-gradient-to-r from-[#8C6057] to-[#5C5346] flex items-center justify-center">
                        {urlImageLoadError && (
                          <div className="text-center p-3 text-white/90 z-20">
                            <AlertTriangle className="w-5 h-5 text-amber-300 mx-auto mb-1" />
                            <p className="text-[11px] font-bold">Webpage Link Detected</p>
                            <p className="text-[9px] text-white/70">Click &ldquo;Import & Fix Link&rdquo; to fetch the actual photo into Cloudinary</p>
                          </div>
                        )}
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-transparent" />
                    <div className="absolute inset-0 p-3 sm:p-3.5 flex flex-col justify-between z-10 text-white">
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded-full bg-[#8C6057] text-[10px] font-extrabold uppercase shadow-sm border border-white/20">
                          {formData.badge || "SPECIAL OFFER 🔥"}
                        </span>
                        {formData.code && (
                          <span className="px-2 py-0.5 rounded-lg bg-white/90 text-[#5C5346] text-[10px] font-bold shadow-xs">
                            USE: {formData.code}
                          </span>
                        )}
                      </div>
                      <div className="flex items-end justify-between">
                        <div>
                          <div className="font-extrabold text-xs sm:text-sm leading-tight">
                            {formData.title || "Your Offer Title Here"}
                          </div>
                          <div className="text-[10px] sm:text-[11px] text-[#E3E0DE] line-clamp-1">
                            {formData.subtitle || "Offer description and details"}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-lg bg-white text-[#5C5346] text-[10px] font-extrabold flex items-center gap-1 shadow-xs shrink-0">
                          View <ArrowRight className="w-2.5 h-2.5 text-[#8C6057]" />
                        </span>
                      </div>
                    </div>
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
                        referrerPolicy="no-referrer"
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
