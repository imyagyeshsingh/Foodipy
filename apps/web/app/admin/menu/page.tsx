"use client";

import { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  ChefHat,
  Plus,
  Play,
  Trash2,
  Edit3,
  Search,
  Check,
  X,
  Clock,
  Sparkles,
  QrCode,
  Layers,
  ExternalLink,
  AlertCircle,
  AlertTriangle,
  Eye,
  Utensils,
  TrendingUp,
  Image as ImageIcon,
  Menu,
  Lock,
  Camera,
  Loader2,
} from "lucide-react";
import {
  api,
  CategoryItem,
  MenuItemAdmin,
  RestaurantMeResponse,
} from "@/lib/api";
import { InstagramIcon, YoutubeIcon } from "@/components/icons/SocialIcons";
import { RestaurantSwitcher } from "@/components/RestaurantSwitcher";
import { getDishFoodImage, SAMPLE_PHOTO_PRESETS, optimizeImageUrl, getCategoryEmoji, cleanImageUrl, isKnownWebpageUrl } from "@/lib/dishImages";
import dynamic from "next/dynamic";

const PromoBannerManagerModal = dynamic(
  () => import("@/components/admin/PromoBannerManagerModal"),
  { ssr: false }
);

const SAMPLE_VIDEO_PRESETS = [
  {
    name: "Instagram Reel Sample",
    url: "https://www.instagram.com/reel/C3_7Z3gS1oW/",
  },
  {
    name: "YouTube Shorts Culinary Sample",
    url: "https://www.youtube.com/shorts/dQw4w9WgXcQ",
  },
  {
    name: "YouTube Masterclass Video",
    url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  },
];

export default function AdminMenuPage() {
  const [profile, setProfile] = useState<RestaurantMeResponse | null>(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = sessionStorage.getItem("admin_profile");
        if (cached) return JSON.parse(cached);
      } catch {}
    }
    return null;
  });
  const [categories, setCategories] = useState<CategoryItem[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const savedId = localStorage.getItem("active_restaurant_id");
        const cached = sessionStorage.getItem(`admin_cats_${savedId || ""}`);
        if (cached) return JSON.parse(cached);
      } catch {}
    }
    return [];
  });
  const [menuItems, setMenuItems] = useState<MenuItemAdmin[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const savedId = localStorage.getItem("active_restaurant_id");
        const cached = sessionStorage.getItem(`admin_items_${savedId || ""}`);
        if (cached) return JSON.parse(cached);
      } catch {}
    }
    return [];
  });
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  // Start with upper 6 items (top 2 rows) so user sees content immediately with zero blank screen
  const [visibleCount, setVisibleCount] = useState(6);
  const [loading, setLoading] = useState(() => {
    if (typeof window !== "undefined") {
      try {
        const savedId = localStorage.getItem("active_restaurant_id");
        const cached = sessionStorage.getItem(`admin_items_${savedId || ""}`);
        if (cached && JSON.parse(cached).length > 0) return false;
      } catch {}
    }
    return true;
  });
  const [error, setError] = useState<string | null>(null);

  const loadSentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisibleCount(6);
  }, [selectedCategoryId, searchQuery]);

  // Modals
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [isMediaModalOpen, setIsMediaModalOpen] = useState(false);
  const [isBannerModalOpen, setIsBannerModalOpen] = useState(false);
  const [targetItemForMedia, setTargetItemForMedia] = useState<MenuItemAdmin | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // New Category Form State
  const [newCatName, setNewCatName] = useState("");
  const [newCatOrder, setNewCatOrder] = useState(0);
  const [newCatImageUrl, setNewCatImageUrl] = useState("");
  const [targetCatForPhoto, setTargetCatForPhoto] = useState<CategoryItem | null>(null);
  const catPhotoFileInputRef = useRef<HTMLInputElement | null>(null);
  const targetCatFileInputRef = useRef<HTMLInputElement | null>(null);

  // New Item Form State
  const [itemCatId, setItemCatId] = useState("");
  const [itemName, setItemName] = useState("");
  const [itemDesc, setItemDesc] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [itemPrepTime, setItemPrepTime] = useState(15);
  const [itemDietary, setItemDietary] = useState<string[]>(["Vegetarian"]);
  const [itemPhotoUrl, setItemPhotoUrl] = useState("");
  const [itemVideoUrl, setItemVideoUrl] = useState("");

  // Attach Media Form State
  const [mediaType, setMediaType] = useState<"PHOTO" | "VIDEO">("VIDEO");
  const [mediaUrlInput, setMediaUrlInput] = useState("");
  const [submittingMedia, setSubmittingMedia] = useState(false);

  // Cloudinary Dish Photo Upload State (Photos Only)
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const dishPhotoFileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaPhotoFileInputRef = useRef<HTMLInputElement | null>(null);

  const handleUploadDishPhoto = async (
    file: File,
    onSuccess: (url: string) => void
  ) => {
    if (!file.type || !file.type.startsWith("image/")) {
      alert("⚠️ Only dish photos and images (JPG, PNG, WebP) are allowed. Chef making videos or reels must not be uploaded here.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      alert("⚠️ Image file is larger than 10MB. Please choose a smaller photo.");
      return;
    }

    setIsUploadingPhoto(true);
    try {
      const res = await api.uploadDishImage(file);
      onSuccess(res.url);
    } catch (err: any) {
      alert("Photo upload failed: " + (err.message || "Failed to upload photo"));
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const [isImportingDishUrl, setIsImportingDishUrl] = useState(false);
  const [dishUrlLoadError, setDishUrlLoadError] = useState(false);

  const handleImportDishUrl = async (
    rawUrl: string,
    onSuccess: (url: string) => void
  ) => {
    if (!rawUrl.trim()) return;
    const cleaned = cleanImageUrl(rawUrl);
    setIsImportingDishUrl(true);
    setDishUrlLoadError(false);
    try {
      const res = await api.importImageFromUrl(cleaned);
      onSuccess(res.url);
    } catch (err: any) {
      alert("Failed to import photo from link: " + (err.message || "Invalid link"));
      setDishUrlLoadError(true);
    } finally {
      setIsImportingDishUrl(false);
    }
  };

  // Inline Category Creator for Add Dish Modal
  const [inlineCategoryName, setInlineCategoryName] = useState("");
  const [isCreatingInlineCat, setIsCreatingInlineCat] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("auth_token");
      const userId = localStorage.getItem("auth_user_id");
      return Boolean(token && userId);
    }
    return false;
  });

  const testUserId =
    typeof window !== "undefined"
      ? localStorage.getItem("auth_user_id") || ""
      : "";

  const loadData = async (targetRestaurantId?: string) => {
    try {
      const currentToken = typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;
      const currentUserId = typeof window !== "undefined" ? localStorage.getItem("auth_user_id") : null;
      if (!currentToken || !currentUserId) {
        setIsAuthorized(false);
        setLoading(false);
        if (typeof window !== "undefined") {
          window.location.href = "/login";
        }
        return;
      }
      setIsAuthorized(true);

      // If we don't have items in cache, show skeleton; otherwise keep displaying current items
      if (menuItems.length === 0) {
        setLoading(true);
      }
      setError(null);
      let me: RestaurantMeResponse | null = null;
      try {
        const savedId =
          targetRestaurantId ||
          (typeof window !== "undefined" ? localStorage.getItem("active_restaurant_id") || undefined : undefined);
        me = await api.getRestaurantMe(testUserId, savedId);
        setProfile(me);
        if (typeof window !== "undefined" && me?.restaurant?.id) {
          localStorage.setItem("active_restaurant_id", me.restaurant.id);
          sessionStorage.setItem("admin_profile", JSON.stringify(me));
        }
      } catch {
        setProfile(null);
        setCategories([]);
        setMenuItems([]);
        setLoading(false);
        return;
      }

      const restId = me.restaurant.id;
      const [cats, items] = await Promise.all([
        api.getCategories(testUserId, restId),
        api.getMenuItems(testUserId, restId),
      ]);
      setCategories(cats);
      setMenuItems(items);
      if (typeof window !== "undefined") {
        try {
          sessionStorage.setItem(`admin_cats_${restId}`, JSON.stringify(cats));
          sessionStorage.setItem(`admin_items_${restId}`, JSON.stringify(items));
        } catch {}
      }
      if (cats.length > 0) {
        setItemCatId(cats[0].id);
      } else {
        setItemCatId("");
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load restaurant menu data");
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchRestaurant = (restaurantId: string) => {
    loadData(restaurantId);
  };

  const openAddItemModal = (catId?: string) => {
    if (categories.length === 0) {
      setIsCreatingInlineCat(true);
      setInlineCategoryName("");
      setItemCatId("");
    } else {
      setIsCreatingInlineCat(false);
      setItemCatId(catId || categories[0]?.id || "");
    }
    setIsItemModalOpen(true);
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
  }, []);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      await api.createCategory(
        {
          name: newCatName.trim(),
          display_order: Number(newCatOrder),
          image_url: newCatImageUrl.trim() || undefined,
        },
        testUserId,
        profile?.restaurant?.id
      );
      setNewCatName("");
      setNewCatOrder(0);
      setNewCatImageUrl("");
      await loadData(profile?.restaurant?.id);
    } catch (err: any) {
      alert("Failed to create category: " + err.message);
    }
  };

  const handleUpdateCategoryPhoto = async (catId: string, imageUrl: string | null) => {
    try {
      await api.updateCategory(
        catId,
        { image_url: imageUrl },
        testUserId,
        profile?.restaurant?.id
      );
      setCategories((prev) =>
        prev.map((c) => (c.id === catId ? { ...c, image_url: imageUrl } : c))
      );
      await loadData(profile?.restaurant?.id);
    } catch (err: any) {
      alert("Failed to update category image: " + err.message);
    }
  };

  const handleCreateMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;

    let targetCatId = itemCatId;

    // If no categories exist or user chose to create inline
    if (categories.length === 0 || isCreatingInlineCat) {
      if (!inlineCategoryName.trim()) {
        alert("Please enter a category name for this dish");
        return;
      }
      try {
        const createdCat = await api.createCategory(
          { name: inlineCategoryName.trim(), display_order: 0 },
          testUserId,
          profile?.restaurant?.id
        );
        targetCatId = createdCat.id;
      } catch (err: any) {
        alert("Failed to create category: " + err.message);
        return;
      }
    }

    if (!targetCatId) {
      alert("Please select or enter a category");
      return;
    }

    const parsedPrice = parseFloat(itemPrice);
    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      alert("Please enter a valid price");
      return;
    }
    const priceMinor = Math.round(parsedPrice * 100);

    try {
      await api.createMenuItem(
        {
          category_id: targetCatId,
          name: itemName.trim(),
          description: itemDesc.trim() || undefined,
          price_minor: priceMinor,
          currency: profile?.restaurant?.currency || "INR",
          prep_time_minutes: Number(itemPrepTime),
          dietary_flags: itemDietary,
          initial_photo_url: itemPhotoUrl.trim() || undefined,
          initial_video_url: itemVideoUrl.trim() || undefined,
        },
        testUserId,
        profile?.restaurant?.id
      );

      // Reset
      setItemName("");
      setItemDesc("");
      setItemPrice("");
      setItemPhotoUrl("");
      setItemVideoUrl("");
      setInlineCategoryName("");
      setIsCreatingInlineCat(false);
      setIsItemModalOpen(false);
      await loadData(profile?.restaurant?.id);
    } catch (err: any) {
      alert("Failed to create menu item: " + err.message);
    }
  };

  const handleToggleAvailability = async (item: MenuItemAdmin) => {
    try {
      await api.updateMenuItem(
        item.id,
        { is_available: !item.is_available },
        testUserId,
        profile?.restaurant?.id
      );
      setMenuItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, is_available: !i.is_available } : i))
      );
    } catch (err: any) {
      alert("Failed to update availability: " + err.message);
    }
  };

  const handleDeleteItem = async (itemId: string, name: string) => {
    if (!confirm(`Are you sure you want to delete "${name}" from the menu?`)) return;
    try {
      await api.deleteMenuItem(itemId, testUserId, profile?.restaurant?.id);
      setMenuItems((prev) => prev.filter((i) => i.id !== itemId));
    } catch (err: any) {
      alert("Failed to delete item: " + err.message);
    }
  };

  const handleDeleteCategory = async (categoryId: string, name: string, itemCount: number) => {
    const confirmMsg =
      itemCount > 0
        ? `⚠️ Are you sure you want to delete category "${name}"?\n\nThis will permanently delete this category and all ${itemCount} attached dish(es) from the menu.`
        : `Are you sure you want to delete category "${name}"?`;

    if (!confirm(confirmMsg)) return;

    try {
      await api.deleteCategory(categoryId, testUserId, profile?.restaurant?.id);
      setCategories((prev) => prev.filter((c) => c.id !== categoryId));
      setMenuItems((prev) => prev.filter((i) => i.category_id !== categoryId));
      setSelectedCategoryId((cur) => (cur === categoryId ? "ALL" : cur));
      await loadData(profile?.restaurant?.id);
    } catch (err: any) {
      alert("Failed to delete category: " + (err.message || "Unknown error"));
    }
  };

  const handleAttachMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetItemForMedia || !mediaUrlInput.trim()) return;

    setSubmittingMedia(true);
    try {
      if (mediaType === "PHOTO") {
        await api.attachMenuItemAsset(
          targetItemForMedia.id,
          {
            asset_type: "IMAGE",
            provider_url: mediaUrlInput.trim(),
          },
          testUserId,
          profile?.restaurant?.id
        );
      } else {
        await api.attachMenuItemVideo(
          targetItemForMedia.id,
          mediaUrlInput.trim(),
          testUserId,
          profile?.restaurant?.id
        );
      }
      setIsMediaModalOpen(false);
      setMediaUrlInput("");
      setTargetItemForMedia(null);
      await loadData();
    } catch (err: any) {
      alert("Failed to attach media: " + err.message);
    } finally {
      setSubmittingMedia(false);
    }
  };

  const toggleDietaryTag = (tag: string) => {
    setItemDietary((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const filteredItems = menuItems.filter((item) => {
    const matchesCategory =
      selectedCategoryId === "ALL" || item.category_id === selectedCategoryId;
    const matchesSearch =
      !searchQuery ||
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  // Automatic Infinite Scroll: loads next row automatically 350px before user reaches the bottom
  useEffect(() => {
    const sentinel = loadSentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount((prev) => {
            if (prev < filteredItems.length) {
              return Math.min(prev + 6, filteredItems.length);
            }
            return prev;
          });
        }
      },
      {
        rootMargin: "350px 0px",
        threshold: 0.01,
      }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [filteredItems.length, visibleCount]);

  // Progressive background unrolling: automatically expands subsequent rows so user never waits
  useEffect(() => {
    if (visibleCount < filteredItems.length) {
      const timer = setTimeout(() => {
        setVisibleCount((prev) => Math.min(prev + 6, filteredItems.length));
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [visibleCount, filteredItems.length]);

  if (mounted && !isAuthorized) {
    return (
      <div className="min-h-screen bg-[#F0F2EF] flex items-center justify-center p-6 text-center">
        <div className="bg-white p-8 rounded-3xl border border-[#E3E0DE] cute-shadow-sm max-w-sm w-full space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#D9EAD6] border border-[#c5e0c5] flex items-center justify-center mx-auto text-[#3D5A38]">
            <Lock className="w-6 h-6 stroke-[2.2]" />
          </div>
          <h2 className="text-base font-bold text-[#5C5346]">Authorized Access Only</h2>
          <p className="text-xs text-[#7E7465]">
            Please log in with your Cafe PIN to manage the restaurant menu, dishes, and banners.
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
    <div className="min-h-screen bg-[#F0F2EF] text-[#5C5346] selection:bg-[#E3E0DE] selection:text-[#5C5346] flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 w-full border-b border-[#E3E0DE] bg-[#F0F2EF]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="w-8 h-8 rounded-xl bg-white border border-[#E3E0DE] flex items-center justify-center text-[#5C5346] hover:bg-[#E3E0DE] transition-colors shadow-xs"
            >
              <ChefHat className="w-4 h-4 text-[#5C5346]" />
            </Link>
            <RestaurantSwitcher
              currentRestaurantId={profile?.restaurant?.id}
              onSelectRestaurant={handleSwitchRestaurant}
              userId={testUserId}
            />

            <nav className="hidden md:flex items-center gap-1.5 ml-6">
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
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#8C6057] text-white border border-[#8C6057] flex items-center gap-1.5 shadow-xs"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Menu & Media</span>
              </Link>
              <Link
                href="/admin/orders"
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#7E7465] hover:text-[#5C5346] hover:bg-[#E3E0DE]/50 transition-all flex items-center gap-1.5"
              >
                <Utensils className="w-3.5 h-3.5" />
                <span>Live Orders</span>
              </Link>
            </nav>
          </div>

          {/* Desktop Action Buttons */}
          <div className="hidden md:flex items-center gap-2.5">
            <button
              id="admin-promo-banners-btn"
              onClick={() => setIsBannerModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#E3E0DE] text-[#5C5346] border border-[#E3E0DE] text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#8C6057]" />
              <span>Offer Banners 📢</span>
            </button>
            <button
              id="admin-categories-btn"
              onClick={() => setIsCategoryModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#E3E0DE] text-[#5C5346] border border-[#E3E0DE] text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs"
            >
              <Layers className="w-3.5 h-3.5 text-[#8C6057]" />
              <span>Categories ({categories.length})</span>
            </button>
            <button
              onClick={() => openAddItemModal()}
              className="px-3.5 py-1.5 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all cute-shadow-glow"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Add Dish</span>
            </button>
          </div>

          {/* Mobile Actions: Direct + Dish button & Hamburger Menu */}
          <div className="md:hidden flex items-center gap-1.5">
            <button
              onClick={() => openAddItemModal()}
              className="px-2.5 py-1.5 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold shadow-xs flex items-center gap-1 transition-all active:scale-95"
              title="Add New Dish"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>+ Dish</span>
            </button>
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label="Toggle Studio Menu"
              className="p-1.5 rounded-xl bg-white border border-[#E3E0DE] text-[#5C5346] hover:bg-[#F0F2EF] active:scale-95 transition-all shadow-xs flex items-center justify-center"
            >
              {isMobileMenuOpen ? (
                <X className="w-5 h-5 text-[#8C6057]" />
              ) : (
                <Menu className="w-5 h-5 text-[#5C5346]" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Burger Menu Dropdown */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-[#E3E0DE] bg-white/98 backdrop-blur-md px-5 py-4 space-y-4 shadow-xl animate-fadeIn">
            <div>
              <span className="text-[10px] font-bold text-[#7E7465] uppercase tracking-wider block mb-2">
                Actions
              </span>
              <div className="space-y-2">
                {/* Add Dish */}
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    openAddItemModal();
                  }}
                  className="w-full px-4 py-3 rounded-2xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold shadow-xs flex items-center justify-between transition-all active:scale-[0.99]"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-xl bg-white/20 flex items-center justify-center">
                      <Plus className="w-4 h-4 stroke-[2.5] text-white" />
                    </div>
                    <span className="text-sm">Add Dish</span>
                  </div>
                  <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full font-semibold">+ Item</span>
                </button>

                {/* Manage Categories */}
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setIsCategoryModalOpen(true);
                  }}
                  className="w-full px-4 py-3 rounded-2xl bg-[#F0F2EF] hover:bg-[#E3E0DE] text-[#5C5346] border border-[#E3E0DE] text-xs font-bold shadow-xs flex items-center justify-between transition-all active:scale-[0.99]"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-xl bg-white flex items-center justify-center text-[#8C6057] border border-[#E3E0DE]">
                      <Layers className="w-4 h-4 text-[#8C6057]" />
                    </div>
                    <span className="text-sm">Manage Categories</span>
                  </div>
                  <span className="text-[10px] text-[#7E7465]">{categories.length} Groups</span>
                </button>

                {/* Offer Banners */}
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setIsBannerModalOpen(true);
                  }}
                  className="w-full px-4 py-3 rounded-2xl bg-[#F0F2EF] hover:bg-[#E3E0DE] text-[#5C5346] border border-[#E3E0DE] text-xs font-bold shadow-xs flex items-center justify-between transition-all active:scale-[0.99]"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-xl bg-white flex items-center justify-center text-[#8C6057] border border-[#E3E0DE]">
                      <Sparkles className="w-4 h-4 text-[#8C6057]" />
                    </div>
                    <span className="text-sm">Offer Banners 📢</span>
                  </div>
                  <span className="text-[10px] text-[#7E7465]">Promo Banners</span>
                </button>
              </div>
            </div>

            {/* Mobile Navigation Tabs */}
            <div className="pt-3 border-t border-[#E3E0DE]">
              <span className="text-[10px] font-bold text-[#7E7465] uppercase tracking-wider block mb-2">
                Navigation
              </span>
              <div className="grid grid-cols-3 gap-2">
                <Link
                  href="/admin/dashboard"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="px-2 py-2.5 rounded-xl text-center text-xs font-semibold text-[#7E7465] bg-[#F0F2EF] border border-[#E3E0DE] flex flex-col items-center gap-1 active:bg-[#E3E0DE]"
                >
                  <TrendingUp className="w-4 h-4 text-[#8C6057]" />
                  <span className="text-[10px] font-bold">Dashboard</span>
                </Link>
                <Link
                  href="/admin/tables"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="px-2 py-2.5 rounded-xl text-center text-xs font-semibold text-[#7E7465] bg-[#F0F2EF] border border-[#E3E0DE] flex flex-col items-center gap-1 active:bg-[#E3E0DE]"
                >
                  <QrCode className="w-4 h-4 text-[#8C6057]" />
                  <span className="text-[10px] font-bold">Tables & QR</span>
                </Link>
                <Link
                  href="/admin/menu"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="px-2 py-2.5 rounded-xl text-center text-xs font-bold text-white bg-[#8C6057] border border-[#8C6057] flex flex-col items-center gap-1 shadow-xs"
                >
                  <Layers className="w-4 h-4 text-white" />
                  <span className="text-[10px]">Menu Studio</span>
                </Link>
                <Link
                  href="/admin/orders"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="px-2 py-2.5 rounded-xl text-center text-xs font-semibold text-[#7E7465] bg-[#F0F2EF] border border-[#E3E0DE] flex flex-col items-center gap-1 active:bg-[#E3E0DE]"
                >
                  <Utensils className="w-4 h-4 text-[#8C6057]" />
                  <span className="text-[10px] font-bold">Live Orders</span>
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-3.5 sm:px-6 py-4 sm:py-8 flex-1 w-full">
        {/* Hidden Category File Inputs - accessible from banner and modal */}
        <input
          type="file"
          ref={catPhotoFileInputRef}
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              handleUploadDishPhoto(file, (url) => setNewCatImageUrl(url));
            }
            e.target.value = "";
          }}
          className="hidden"
        />
        <input
          type="file"
          ref={targetCatFileInputRef}
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file && targetCatForPhoto) {
              handleUploadDishPhoto(file, (url) => {
                handleUpdateCategoryPhoto(targetCatForPhoto.id, url);
              });
            }
            e.target.value = "";
          }}
          className="hidden"
        />
        {/* Banner */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-xl font-bold text-[#5C5346] tracking-tight flex items-center gap-2">
              <span>Interactive Menu & Media Studio</span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#D9EAD6] text-[#3D5A38] border border-[#c5e0c5] font-bold">
                Live Studio
              </span>
            </h1>
            <p className="text-xs text-[#7E7465] mt-1 font-medium">
              Curate dishes, upload high-resolution food photography, and attach authentic chef making videos.
            </p>
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-72">
            <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8C6057]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search dishes or ingredients..."
              className="w-full pl-9 pr-3.5 py-2.5 rounded-2xl bg-white border border-[#E3E0DE] text-xs text-[#5C5346] placeholder:text-[#A89F91] focus:outline-none focus:border-[#8C6057] transition-colors shadow-xs"
            />
          </div>
        </div>

        {/* Not Onboarded Alert */}
        {!loading && !profile && (
          <div className="max-w-md mx-auto py-16 text-center border-2 border-dashed border-[#E3E0DE] rounded-3xl p-8 my-8 bg-white cute-shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-[#D9EAD6] border border-[#D9EAD6] flex items-center justify-center text-[#5C5346] mx-auto mb-4">
              <ChefHat className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-[#5C5346] tracking-tight">No Restaurant Onboarded Yet</h2>
            <p className="text-xs text-[#7E7465] mt-2 leading-relaxed font-medium">
              Before creating categories and dishes, please set up your restaurant in the Tables & QR portal.
            </p>
            <Link
              href="/admin/tables"
              className="mt-6 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs transition-all shadow-xs cute-shadow-glow"
            >
              <span>Go to Onboarding</span>
              <span>&rarr;</span>
            </Link>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              onClick={() => loadData()}
              className="px-3 py-1 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition-colors shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Category Tabs & Quick Presets */}
        {profile && (
          <>
            {categories.length === 0 ? (
              <div className="py-6 px-6 mb-8 rounded-3xl bg-white border border-[#E3E0DE] flex flex-col md:flex-row md:items-center justify-between gap-4 cute-shadow-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#D9EAD6] text-[#3D5A38] font-bold text-[10px] uppercase tracking-wider border border-[#c5e0c5]">Setup Tip</span>
                    <h3 className="text-sm font-bold text-[#5C5346]">No categories created yet for {profile.restaurant.name}</h3>
                  </div>
                  <p className="text-xs text-[#7E7465] mt-1 max-w-xl font-medium">
                    Categories group your menu items into clear sections. Click any popular starter preset below to create it instantly, or make a custom category:
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-3">
                    {["Fresh Juices", "Shakes & Smoothies", "Pastas & Pizzas", "Quick Bites", "Hot Beverages", "Desserts"].map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={async () => {
                          try {
                            await api.createCategory({ name: sample, display_order: 0 }, testUserId, profile?.restaurant?.id);
                            await loadData(profile?.restaurant?.id);
                          } catch (err: any) {
                            alert(err?.message || "Failed to create category");
                          }
                        }}
                        className="px-2.5 py-1 rounded-xl bg-[#F0F2EF] hover:bg-[#E3E0DE] border border-[#E3E0DE] text-xs font-semibold text-[#5C5346] transition-all flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3 text-[#8C6057]" />
                        <span>{sample}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs transition-all shadow-xs flex items-center justify-center gap-1.5 whitespace-nowrap self-start md:self-center cute-shadow-glow"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Custom Category</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-3 mb-6 scrollbar-none border-b border-[#E3E0DE]">
                <button
                  onClick={() => setSelectedCategoryId("ALL")}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                    selectedCategoryId === "ALL"
                      ? "bg-[#8C6057] text-white shadow-xs"
                      : "bg-white border border-[#E3E0DE] text-[#7E7465] hover:text-[#5C5346] hover:bg-[#F0F2EF]"
                  }`}
                >
                  All Items ({menuItems.length})
                </button>
                {categories.map((cat) => {
                  const count = menuItems.filter((i) => i.category_id === cat.id).length;
                  const isSelected = selectedCategoryId === cat.id;
                  return (
                    <div
                      key={cat.id}
                      className={`inline-flex items-center rounded-xl text-xs font-bold whitespace-nowrap transition-all border ${
                        isSelected
                          ? "bg-[#8C6057] text-white border-[#8C6057] shadow-xs"
                          : "bg-white border border-[#E3E0DE] text-[#7E7465] hover:text-[#5C5346] hover:bg-[#F0F2EF]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedCategoryId(cat.id)}
                        className="pl-3.5 pr-1.5 py-1.5 flex items-center gap-1.5 focus:outline-none"
                      >
                        <span>{cat.name}</span>
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded-full font-semibold ${
                            isSelected
                              ? "bg-white/20 text-white"
                              : "bg-[#F0F2EF] text-[#7E7465]"
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteCategory(cat.id, cat.name, count);
                        }}
                        className={`p-1.5 mr-1 rounded-lg transition-colors ${
                          isSelected
                            ? "hover:bg-white/20 text-white/80 hover:text-white"
                            : "hover:bg-red-50 text-[#A89F91] hover:text-red-600"
                        }`}
                        title={`Delete "${cat.name}" category`}
                        aria-label={`Delete "${cat.name}" category`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(true)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all bg-[#F0F2EF] hover:bg-[#E3E0DE] text-[#8C6057] border border-dashed border-[#8C6057]/40 flex items-center gap-1"
                  title="Add new category"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Category</span>
                </button>
              </div>
            )}

            {/* Active Category Action Banner with Featured Image & Instant Delete */}
            {selectedCategoryId !== "ALL" && (() => {
              const selectedCat = categories.find((c) => c.id === selectedCategoryId);
              if (!selectedCat) return null;
              const count = menuItems.filter((i) => i.category_id === selectedCat.id).length;
              return (
                <div className="p-3.5 mb-5 rounded-2xl bg-white border border-[#E3E0DE] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Category Featured Image Thumbnail */}
                    <div
                      onClick={() => {
                        setTargetCatForPhoto(selectedCat);
                        targetCatFileInputRef.current?.click();
                      }}
                      className="relative w-12 h-12 rounded-2xl overflow-hidden bg-[#F0F2EF] border border-[#E3E0DE] shrink-0 cursor-pointer group shadow-2xs"
                      title="Click to upload or change category featured photo"
                    >
                      {selectedCat.image_url ? (
                        <img
                          src={optimizeImageUrl(selectedCat.image_url, 150)}
                          alt={selectedCat.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-[#D9EAD6] text-[#8C6057]">
                          <span className="text-xl select-none">{getCategoryEmoji(selectedCat.name)}</span>
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                        <Camera className="w-4 h-4" />
                      </div>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-sm text-[#5C5346] truncate">
                          {selectedCat.name}
                        </h3>
                        <span className="text-[11px] font-semibold text-[#7E7465] bg-[#F0F2EF] px-2 py-0.5 rounded-full">
                          {count} {count === 1 ? "dish" : "dishes"}
                        </span>
                        <span className="text-[10px] text-[#A89F91]">
                          Order: #{selectedCat.display_order}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[11px]">
                        {isUploadingPhoto && targetCatForPhoto?.id === selectedCat.id ? (
                          <span className="text-[#8C6057] font-semibold flex items-center gap-1.5">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Uploading featured photo...</span>
                          </span>
                        ) : selectedCat.image_url ? (
                          <>
                            <span className="text-[#3D6B35] font-semibold flex items-center gap-1">
                              <Check className="w-3 h-3 stroke-[3]" /> Featured Image Active
                            </span>
                            <span className="text-[#A89F91]">•</span>
                            <button
                              type="button"
                              onClick={() => {
                                setTargetCatForPhoto(selectedCat);
                                targetCatFileInputRef.current?.click();
                              }}
                              className="text-[#8C6057] hover:underline font-semibold"
                            >
                              Change photo
                            </button>
                            <span className="text-[#A89F91]">•</span>
                            <button
                              type="button"
                              onClick={() => handleUpdateCategoryPhoto(selectedCat.id, null)}
                              className="text-red-500 hover:underline font-medium"
                            >
                              Remove
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setTargetCatForPhoto(selectedCat);
                              targetCatFileInputRef.current?.click();
                            }}
                            className="text-[#8C6057] font-semibold hover:underline flex items-center gap-1 bg-[#F5EDE8] px-2 py-0.5 rounded-lg border border-[#8C6057]/20"
                          >
                            <Camera className="w-3 h-3" />
                            <span>+ Add Featured Image (shows on dishes)</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(selectedCat.id, selectedCat.name, count)}
                      className="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 shadow-2xs"
                      title={`Delete category "${selectedCat.name}"`}
                    >
                      <Trash2 className="w-3.5 h-3.5 text-red-600" />
                      <span>Delete Category</span>
                    </button>
                  </div>
                </div>
              );
            })()}

        {/* Dishes Grid */}
        {loading && menuItems.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="rounded-3xl border border-[#E3E0DE] bg-white overflow-hidden cute-shadow-sm animate-pulse"
              >
                <div className="h-44 w-full bg-[#EAE8E5]" />
                <div className="p-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <div className="h-4 bg-[#EAE8E5] rounded-md w-2/3" />
                    <div className="h-4 bg-[#EAE8E5] rounded-md w-16" />
                  </div>
                  <div className="h-3 bg-[#EAE8E5] rounded-md w-4/5" />
                  <div className="h-3 bg-[#EAE8E5] rounded-md w-1/2" />
                  <div className="flex justify-between items-center pt-2">
                    <div className="h-7 bg-[#EAE8E5] rounded-xl w-32" />
                    <div className="h-7 bg-[#EAE8E5] rounded-xl w-8" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-24 text-center border-2 border-dashed border-[#E3E0DE] rounded-3xl bg-white cute-shadow-sm">
            <ChefHat className="w-10 h-10 mx-auto text-[#8C6057] mb-3" />
            <h3 className="text-sm font-bold text-[#5C5346] mb-1">No menu items found</h3>
            <p className="text-xs text-[#7E7465] max-w-sm mx-auto mb-6 font-medium">
              Get started by adding your first culinary dish with interactive 3D model links and chef preparation videos.
            </p>
            <button
              onClick={() => openAddItemModal()}
              className="px-4 py-2 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold shadow-xs cute-shadow-glow"
            >
              Add First Dish
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredItems.slice(0, visibleCount).map((item, index) => {
                const photoAsset = item.assets.find((a) => a.asset_type === "IMAGE");
                const modelAsset = item.assets.find((a) => a.asset_type === "MODEL_3D");
                const activeVideo = item.videos?.[0];
                const formattedPrice = `${item.currency === "INR" ? "₹" : "$"}${(item.price_minor / 100).toFixed(2)}`;
                const itemCategory = categories.find((c) => c.id === item.category_id);
                const itemCategoryName = itemCategory?.name;
                const categoryFeaturedImg = itemCategory?.image_url;
                const rawPhotoUrl = photoAsset?.provider_url || categoryFeaturedImg || "";
                const displayPhotoUrl = optimizeImageUrl(rawPhotoUrl, 400);

                return (
                  <div
                    key={item.id}
                    className={`rounded-3xl border transition-all flex flex-col justify-between overflow-hidden bg-white cute-shadow-sm ${
                      item.is_available
                        ? "border-[#E3E0DE] hover:border-[#8C6057]/50"
                        : "border-red-200 opacity-75 bg-rose-50/20"
                    }`}
                  >
                    {/* Top Media Bar */}
                    <div
                      className="relative h-44 w-full bg-[#F0F2EF] overflow-hidden group/thumb cursor-pointer"
                      onClick={() => {
                        setTargetItemForMedia(item);
                        setIsMediaModalOpen(true);
                      }}
                      title="Tap to upload photo or attach reel"
                    >
                      {displayPhotoUrl ? (
                        <img
                          src={displayPhotoUrl}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          loading={index < 6 ? "eager" : "lazy"}
                          decoding="async"
                          className="w-full h-full object-cover group-hover/thumb:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-[#7E7465] bg-gradient-to-br from-[#F5F2EF] to-[#EAE5DF]">
                          <span className="text-3xl select-none mb-1">
                            {getCategoryEmoji(itemCategoryName || item.name)}
                          </span>
                          <span className="text-[10px] font-bold text-[#8C6057] flex items-center gap-1 bg-white/80 px-2 py-0.5 rounded-full shadow-2xs">
                            <Camera className="w-3 h-3" />
                            <span>Upload Dish Photo</span>
                          </span>
                        </div>
                      )}

                      {/* Photo Status Pill */}
                      {photoAsset ? (
                        <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-emerald-700/80 backdrop-blur-xs text-white text-[10px] font-semibold flex items-center gap-1 shadow-sm">
                          <Check className="w-2.5 h-2.5 text-white stroke-[3]" />
                          <span>Custom Photo</span>
                        </div>
                      ) : categoryFeaturedImg ? (
                        <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-[#8C6057]/90 backdrop-blur-xs text-white text-[10px] font-semibold flex items-center gap-1 shadow-sm">
                          <Layers className="w-2.5 h-2.5 text-white" />
                          <span>Category Photo</span>
                        </div>
                      ) : (
                        <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/50 backdrop-blur-xs text-white text-[10px] font-semibold flex items-center gap-1 shadow-sm">
                          <span>No Photo</span>
                        </div>
                      )}

                      {/* Hover Overlay Prompt */}
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex flex-col items-center justify-center text-white gap-1 pointer-events-none">
                        <Camera className="w-5 h-5 text-white" />
                        <span className="text-[11px] font-bold">
                          {photoAsset ? "Change Dish Photo" : "Upload Custom Photo"}
                        </span>
                      </div>

                    {/* Availability Badge */}
                    <div className="absolute top-2.5 right-2.5 z-10" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => handleToggleAvailability(item)}
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold transition-all shadow-xs ${
                          item.is_available
                            ? "bg-[#D9EAD6] text-[#3D5A38] border border-[#c5e0c5]"
                            : "bg-white text-[#7E7465] border border-[#E3E0DE]"
                        }`}
                      >
                        {item.is_available ? "In Stock" : "Sold Out"}
                      </button>
                    </div>

                    {/* Video Floating Tags */}
                    <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5">
                      {activeVideo && (
                        <span className="px-2 py-0.5 rounded-md bg-[#8C6057]/90 backdrop-blur-md text-white font-semibold text-[10px] flex items-center gap-1">
                          {activeVideo.platform === "INSTAGRAM_REEL" ? (
                            <InstagramIcon className="w-3 h-3 text-white" />
                          ) : (
                            <YoutubeIcon className="w-3 h-3 text-white" />
                          )}
                          <span>Making Reel</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <h3 className="font-bold text-sm text-[#5C5346]">{item.name}</h3>
                        <span className="text-sm font-extrabold text-[#5C5346] shrink-0">
                          {formattedPrice}
                        </span>
                      </div>

                      {item.description && (
                        <p className="text-xs text-[#7E7465] line-clamp-2 mb-3 leading-relaxed">
                          {item.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 mb-4 text-[11px] text-[#7E7465]">
                        <span className="flex items-center gap-1 text-[#7E7465] font-semibold">
                          <Clock className="w-3 h-3 text-[#8C6057]" />
                          {item.prep_time_minutes} mins
                        </span>
                        {item.dietary_flags.map((flag) => (
                          <span
                            key={flag}
                            className="px-2 py-0.5 rounded-md bg-[#D9EAD6] border border-[#c5e0c5] text-[#3D5A38] font-bold text-[10px]"
                          >
                            {flag}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Bottom Action Bar */}
                    <div className="pt-3 border-t border-[#E3E0DE] flex items-center justify-between">
                      <button
                        onClick={() => {
                          setTargetItemForMedia(item);
                          setIsMediaModalOpen(true);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#F0F2EF] hover:bg-[#E3E0DE] text-xs font-semibold text-[#5C5346] flex items-center gap-1.5 transition-colors border border-[#E3E0DE]"
                      >
                        <Camera className="w-3.5 h-3.5 text-[#8C6057]" />
                        <span>Upload / Link Media</span>
                      </button>

                      <button
                        onClick={() => handleDeleteItem(item.id, item.name)}
                        className="p-1.5 rounded-xl bg-[#F0F2EF] hover:bg-rose-50 text-[#7E7465] hover:text-rose-600 transition-colors"
                        title="Delete Dish"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Automatic Infinite Scroll Sentinel (Zero blank screen, no manual button needed) */}
          {filteredItems.length > visibleCount && (
            <div
              ref={loadSentinelRef}
              className="w-full h-10 flex items-center justify-center my-4"
              aria-hidden="true"
            >
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#7E7465]/60 animate-pulse">
                <span className="w-1.5 h-1.5 rounded-full bg-[#8C6057]/40" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#8C6057]/60" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#8C6057]/40" />
              </div>
            </div>
          )}
          </>
        )}
        </>
        )}
      </main>

      {/* MODAL 1: Manage Categories & Groups */}
      {mounted && isCategoryModalOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#433C32]/60 backdrop-blur-sm overflow-y-auto animate-fadeIn">
          <div className="w-full max-w-lg bg-white border border-[#E3E0DE] rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] sm:max-h-[90vh] flex flex-col my-0 sm:my-8 overflow-hidden animate-slideUp sm:animate-none">
            {/* Mobile Drag Indicator */}
            <div className="pt-2.5 pb-1 sm:hidden flex justify-center shrink-0 bg-white">
              <div className="w-10 h-1 bg-[#D5D0C9] rounded-full" />
            </div>

            <div className="px-5 sm:px-6 py-3.5 sm:py-4 border-b border-[#E3E0DE] flex items-center justify-between shrink-0 bg-white">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-[#D9EAD6] flex items-center justify-center text-[#5C5346] shadow-xs shrink-0">
                  <Layers className="w-4 h-4 text-[#8C6057]" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-bold text-[#5C5346] truncate">
                    Menu Categories & Groups
                  </h2>
                  <p className="text-[10.5px] sm:text-[11px] text-[#7E7465] truncate">
                    Add, view, and organize categories on your menu
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsCategoryModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#F0F2EF] hover:bg-[#E3E0DE] flex items-center justify-center text-[#5C5346] transition-colors shrink-0 ml-2"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1 overscroll-contain">
              {/* Section 1: Add New Category Form */}
              <div className="p-4 rounded-2xl bg-[#F0F2EF]/70 border border-[#E3E0DE]">
                <h3 className="text-xs font-bold text-[#5C5346] mb-3 flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-[#8C6057]" />
                  <span>Add New Category</span>
                </h3>
                <form onSubmit={handleCreateCategory} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#5C5346] mb-1">
                      Category Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Wood-Fired Pizzas, Cold Brews, Desserts"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E3E0DE] text-xs text-[#5C5346] placeholder:text-[#A89F91] focus:outline-none focus:border-[#8C6057]"
                    />
                  </div>

                  {/* Category Featured Image Upload Field */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-[11px] font-bold text-[#5C5346]">
                        Category Featured Image (Optional)
                      </label>
                      <span className="text-[10px] text-[#3D6B35] font-semibold bg-[#D9EAD6] px-2 py-0.5 rounded-full">
                        📸 Camera / Gallery
                      </span>
                    </div>

                    {isUploadingPhoto ? (
                      <div className="border border-[#E3E0DE] bg-white rounded-xl p-3 flex items-center justify-center gap-2">
                        <Loader2 className="w-4 h-4 text-[#8C6057] animate-spin" />
                        <span className="text-xs font-semibold text-[#5C5346]">Uploading photo...</span>
                      </div>
                    ) : newCatImageUrl ? (
                      <div className="rounded-xl border border-[#E3E0DE] bg-white p-2 flex items-center justify-between gap-2.5 shadow-2xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={newCatImageUrl}
                            alt="Category Preview"
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-lg object-cover border border-[#E3E0DE]"
                          />
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-[#5C5346] flex items-center gap-1">
                              <Check className="w-3 h-3 text-emerald-600 stroke-[3]" />
                              <span>Featured Image Ready</span>
                            </span>
                            <span className="text-[10px] text-[#7E7465] block truncate">
                              {newCatImageUrl.includes("cloudinary.com") ? "Cloudinary CDN" : newCatImageUrl}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setNewCatImageUrl("")}
                          className="p-1.5 rounded-lg hover:bg-red-50 text-[#7E7465] hover:text-red-600 transition-colors"
                          title="Remove image"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div
                        onClick={() => catPhotoFileInputRef.current?.click()}
                        className="border-2 border-dashed border-[#8C6057]/40 hover:border-[#8C6057] bg-white rounded-xl p-3 text-center cursor-pointer transition-all active:scale-[0.99] group flex items-center justify-center gap-2 shadow-2xs"
                      >
                        <Camera className="w-4 h-4 text-[#8C6057]" />
                        <span className="text-xs font-bold text-[#5C5346]">
                          Upload Featured Image from Phone
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-end gap-2.5 pt-1">
                    <div className="flex-1">
                      <label className="block text-[11px] font-bold text-[#5C5346] mb-1">
                        Display Order Priority
                      </label>
                      <input
                        type="number"
                        value={newCatOrder}
                        onChange={(e) => setNewCatOrder(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#E3E0DE] text-xs text-[#5C5346] focus:outline-none focus:border-[#8C6057]"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold shadow-xs transition-all flex items-center justify-center gap-1.5 active:scale-95 whitespace-nowrap cute-shadow-glow"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Category</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Section 2: Existing Categories List with Featured Images & Delete Option */}
              <div>
                <h3 className="text-xs font-bold text-[#5C5346] mb-2.5 flex items-center justify-between">
                  <span>Existing Categories ({categories.length})</span>
                  <span className="text-[10px] font-normal text-[#7E7465]">Click photo to change</span>
                </h3>

                {categories.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-[#F0F2EF] text-center text-xs text-[#7E7465]">
                    No categories created yet. Use the form above to add your first category.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {categories.map((cat) => {
                      const count = menuItems.filter((i) => i.category_id === cat.id).length;
                      return (
                        <div
                          key={cat.id}
                          className="flex items-center justify-between p-3 rounded-2xl bg-white border border-[#E3E0DE] hover:border-[#8C6057]/40 transition-colors shadow-2xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {/* Category Thumbnail Image with Upload Trigger */}
                            <div
                              onClick={() => {
                                setTargetCatForPhoto(cat);
                                targetCatFileInputRef.current?.click();
                              }}
                              className="relative w-10 h-10 rounded-xl overflow-hidden bg-[#F0F2EF] border border-[#E3E0DE] shrink-0 cursor-pointer group/thumb shadow-2xs"
                              title="Click to change category featured image"
                            >
                              {cat.image_url ? (
                                <img
                                  src={cat.image_url}
                                  alt={cat.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover group-hover/thumb:scale-105 transition-transform"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[#7E7465]">
                                  <Layers className="w-4 h-4 text-[#8C6057]" />
                                </div>
                              )}
                              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover/thumb:opacity-100 flex items-center justify-center text-white transition-opacity">
                                <Camera className="w-3.5 h-3.5" />
                              </div>
                            </div>

                            <div className="min-w-0">
                              <h4 className="text-xs font-bold text-[#5C5346] truncate">
                                {cat.name}
                              </h4>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-[10px] text-[#7E7465]">
                                  {count} dish{count === 1 ? "" : "es"}
                                </span>
                                {cat.image_url ? (
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateCategoryPhoto(cat.id, null)}
                                    className="text-[10px] text-red-500 hover:underline"
                                  >
                                    Remove photo
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setTargetCatForPhoto(cat);
                                      targetCatFileInputRef.current?.click();
                                    }}
                                    className="text-[10px] text-[#8C6057] font-semibold hover:underline flex items-center gap-0.5"
                                  >
                                    <Camera className="w-2.5 h-2.5" />
                                    <span>+ Add photo</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleDeleteCategory(cat.id, cat.name, count)}
                              className="px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-semibold flex items-center gap-1 transition-colors active:scale-95"
                              title={`Delete category "${cat.name}"`}
                            >
                              <Trash2 className="w-3.5 h-3.5 text-red-600" />
                              <span className="text-[11px]">Delete</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Sticky Footer */}
            <div className="px-4 sm:px-6 py-3 border-t border-[#E3E0DE] flex justify-end bg-white shrink-0">
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(false)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#F0F2EF] hover:bg-[#E3E0DE] text-xs font-bold text-[#5C5346] transition-colors text-center"
              >
                Done
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 2: Create Dish */}
      {mounted && isItemModalOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#433C32]/60 backdrop-blur-sm overflow-y-auto animate-fadeIn">
          <div className="w-full max-w-xl bg-white border border-[#E3E0DE] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[92vh] sm:max-h-[90vh] my-0 sm:my-8 overflow-hidden animate-slideUp sm:animate-none">
            {/* Mobile Drag Indicator */}
            <div className="pt-2.5 pb-1 sm:hidden flex justify-center shrink-0 bg-white">
              <div className="w-10 h-1 bg-[#D5D0C9] rounded-full" />
            </div>

            {/* Sticky Header */}
            <div className="px-5 sm:px-6 py-3.5 sm:py-4 border-b border-[#E3E0DE] flex items-center justify-between shrink-0 bg-white">
              <h2 className="text-sm sm:text-base font-bold text-[#5C5346] flex items-center gap-2">
                <ChefHat className="w-4 h-4 text-[#8C6057]" />
                <span>Add New Dish</span>
              </h2>
              <button
                type="button"
                onClick={() => setIsItemModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#F0F2EF] hover:bg-[#E3E0DE] flex items-center justify-center text-[#5C5346] transition-colors"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <form
              id="createDishForm"
              onSubmit={handleCreateMenuItem}
              className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 overscroll-contain"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-[#5C5346]">
                      Category *
                    </label>
                    {categories.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsCreatingInlineCat(!isCreatingInlineCat);
                          if (!isCreatingInlineCat) {
                            setInlineCategoryName("");
                          } else {
                            setItemCatId(categories[0]?.id || "");
                          }
                        }}
                        className="text-[11px] text-[#8C6057] hover:underline font-bold"
                      >
                        {isCreatingInlineCat ? "← Choose existing" : "+ New Category"}
                      </button>
                    )}
                  </div>

                  {categories.length === 0 || isCreatingInlineCat ? (
                    <div>
                      <input
                        type="text"
                        required
                        placeholder="Pastas, Fresh Juices, Pizzas"
                        value={inlineCategoryName}
                        onChange={(e) => setInlineCategoryName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs text-[#5C5346] placeholder:text-[#A89F91] focus:outline-none focus:border-[#8C6057]"
                      />
                      <span className="text-[10px] text-[#7E7465] mt-1 block">
                        Category will be created automatically with this dish.
                      </span>
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 mt-1.5 scrollbar-none flex-nowrap">
                        {["Fresh Juices", "Shakes & Smoothies", "Pastas & Pizzas", "Quick Bites", "Hot Beverages", "Desserts"].map((sample) => (
                          <button
                            key={sample}
                            type="button"
                            onClick={() => setInlineCategoryName(sample)}
                            className="px-2.5 py-1 rounded-lg text-[10px] bg-[#F0F2EF] hover:bg-[#E3E0DE] text-[#5C5346] font-semibold border border-[#E3E0DE] transition-colors whitespace-nowrap shrink-0"
                          >
                            + {sample}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <select
                      value={itemCatId}
                      onChange={(e) => {
                        if (e.target.value === "__NEW__") {
                          setIsCreatingInlineCat(true);
                          setInlineCategoryName("");
                        } else {
                          setItemCatId(e.target.value);
                        }
                      }}
                      required
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs text-[#5C5346] font-semibold focus:outline-none focus:border-[#8C6057]"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                      <option value="__NEW__" className="text-[#8C6057] font-bold">
                        + Add New Category...
                      </option>
                    </select>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#5C5346] mb-1">
                    Dish Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Truffle Infused Tagliolini"
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs text-[#5C5346] placeholder:text-[#A89F91] focus:outline-none focus:border-[#8C6057]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5C5346] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Fresh hand-rolled pasta tossed in black truffle emulsion, 24-month aged parmigiano reggiano..."
                  value={itemDesc}
                  onChange={(e) => setItemDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs text-[#5C5346] placeholder:text-[#A89F91] focus:outline-none focus:border-[#8C6057] resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#5C5346] mb-1">
                    Price ({profile?.restaurant?.currency || "INR"}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="520.00"
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs text-[#5C5346] placeholder:text-[#A89F91] focus:outline-none focus:border-[#8C6057]"
                  />
                  <span className="text-[10px] text-[#7E7465] mt-1 block font-medium">
                    Saved in minor units to prevent rounding errors.
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#5C5346] mb-1">
                    Prep Time (Minutes)
                  </label>
                  <input
                    type="number"
                    value={itemPrepTime}
                    onChange={(e) => setItemPrepTime(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs text-[#5C5346] focus:outline-none focus:border-[#8C6057]"
                  />
                </div>
              </div>

              {/* Dietary Tags */}
              <div>
                <label className="block text-xs font-bold text-[#5C5346] mb-1.5">
                  Dietary Tags
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {["Vegetarian", "Non-Veg", "Vegan", "Gluten-Free", "Spicy", "Chef's Special"].map((tag) => {
                    const active = itemDietary.includes(tag);
                    return (
                      <button
                        type="button"
                        key={tag}
                        onClick={() => toggleDietaryTag(tag)}
                        className={`px-3 py-1 rounded-xl text-xs font-bold transition-all flex items-center gap-1 ${
                          active
                            ? "bg-[#8C6057] text-white shadow-xs"
                            : "bg-[#F0F2EF] text-[#7E7465] border border-[#E3E0DE] hover:text-[#5C5346]"
                        }`}
                      >
                        {active && <Check className="w-3 h-3 text-white" />}
                        <span>{tag}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dish Photo (Phone Upload via Cloudinary or Direct URL) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-[#5C5346] flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5 text-[#8C6057]" />
                    <span>Dish Photo (Stored in Cloudinary)</span>
                  </label>
                  <span className="text-[10px] text-[#3D6B35] font-semibold bg-[#D9EAD6] px-2 py-0.5 rounded-full">
                    📸 Phone Camera Ready
                  </span>
                </div>

                {/* Hidden File Input with accept="image/*" - on phones opens Camera or Photo Gallery */}
                <input
                  type="file"
                  ref={dishPhotoFileInputRef}
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleUploadDishPhoto(file, (url) => setItemPhotoUrl(url));
                    }
                    e.target.value = "";
                  }}
                  className="hidden"
                />

                {isUploadingPhoto ? (
                  <div className="border border-[#E3E0DE] bg-[#F0F2EF] rounded-2xl p-4 flex items-center justify-center gap-2.5">
                    <Loader2 className="w-4 h-4 text-[#8C6057] animate-spin" />
                    <span className="text-xs font-semibold text-[#5C5346]">
                      Uploading dish photo to Cloudinary...
                    </span>
                  </div>
                ) : itemPhotoUrl ? (
                  <div className="rounded-2xl overflow-hidden border border-[#E3E0DE] bg-[#F9F5F1] p-3 flex items-center justify-between gap-3 shadow-xs">
                    <div className="flex items-center gap-3 min-w-0">
                      {dishUrlLoadError ? (
                        <div className="w-14 h-14 rounded-xl shrink-0 border border-amber-300 bg-amber-50 flex flex-col items-center justify-center text-amber-700 shadow-2xs">
                          <AlertTriangle className="w-5 h-5 text-amber-600 mb-0.5" />
                          <span className="text-[9px] font-bold uppercase tracking-wider text-center">Web Link</span>
                        </div>
                      ) : (
                        <img
                          src={itemPhotoUrl}
                          alt="Dish Preview"
                          referrerPolicy="no-referrer"
                          onError={() => setDishUrlLoadError(true)}
                          onLoad={() => setDishUrlLoadError(false)}
                          className="w-14 h-14 rounded-xl object-cover shrink-0 border border-[#E3E0DE] bg-white shadow-2xs"
                        />
                      )}
                      <div className="min-w-0">
                        {dishUrlLoadError ? (
                          <span className="text-xs font-bold text-amber-800 flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 stroke-[2.5]" />
                            <span>Webpage Link (Import Needed)</span>
                          </span>
                        ) : (
                          <span className="text-xs font-bold text-[#5C5346] flex items-center gap-1">
                            <Check className="w-3 h-3 text-emerald-600 stroke-[3]" />
                            <span>Photo Ready</span>
                          </span>
                        )}
                        <span className="text-[10px] text-[#7E7465] block truncate mt-0.5">
                          {itemPhotoUrl.includes("cloudinary.com") ? "Cloudinary Cloud CDN" : itemPhotoUrl}
                        </span>
                        <button
                          type="button"
                          onClick={() => dishPhotoFileInputRef.current?.click()}
                          className="text-[11px] text-[#8C6057] hover:underline font-bold mt-1 block text-left"
                        >
                          Change photo
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setItemPhotoUrl("");
                        setDishUrlLoadError(false);
                      }}
                      className="w-7 h-7 rounded-full bg-white hover:bg-red-50 text-[#7E7465] hover:text-red-600 border border-[#E3E0DE] flex items-center justify-center transition-colors shadow-2xs shrink-0"
                      title="Remove photo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div
                    onClick={() => dishPhotoFileInputRef.current?.click()}
                    className="border-2 border-dashed border-[#8C6057]/40 hover:border-[#8C6057] bg-[#F9F5F1] rounded-2xl p-4 text-center cursor-pointer transition-all active:scale-[0.99] group shadow-2xs"
                  >
                    <div className="w-10 h-10 rounded-2xl bg-[#D9EAD6] flex items-center justify-center text-[#5C5346] mx-auto mb-2 group-hover:scale-105 transition-transform shadow-xs">
                      <Camera className="w-5 h-5 text-[#8C6057]" />
                    </div>
                    <div className="text-xs font-bold text-[#5C5346]">
                      Upload Dish Photo from Phone
                    </div>
                    <p className="text-[11px] text-[#7E7465] mt-0.5">
                      Tap to snap with phone camera or pick from photo library (JPG, PNG, WebP)
                    </p>
                  </div>
                )}

                {/* Optional Manual URL Accordion */}
                <details className="mt-2 text-[11px] text-[#7E7465] group">
                  <summary className="cursor-pointer font-semibold hover:text-[#5C5346] select-none">
                    Or paste direct image URL or webpage link
                  </summary>
                  <div className="pt-2 space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="url"
                        placeholder="Paste image or webpage link..."
                        value={itemPhotoUrl}
                        onChange={(e) => {
                          const cleaned = cleanImageUrl(e.target.value);
                          setItemPhotoUrl(cleaned);
                          setDishUrlLoadError(false);
                          if (isKnownWebpageUrl(cleaned) && !isImportingDishUrl) {
                            handleImportDishUrl(cleaned, (url) => setItemPhotoUrl(url));
                          }
                        }}
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border border-[#E3E0DE] text-xs text-[#5C5346] placeholder:text-[#A89F91] focus:outline-none focus:border-[#8C6057]"
                      />
                      <button
                        type="button"
                        onClick={() => handleImportDishUrl(itemPhotoUrl, (url) => setItemPhotoUrl(url))}
                        disabled={isImportingDishUrl || !itemPhotoUrl.trim()}
                        className="px-3 py-2 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs disabled:opacity-50 shrink-0 cursor-pointer"
                        title="Fetch, clean and import this photo link into Cloudinary"
                      >
                        {isImportingDishUrl ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Importing...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                            <span>Import & Fix</span>
                          </>
                        )}
                      </button>
                    </div>

                    {dishUrlLoadError && itemPhotoUrl && (
                      <div className="rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900 flex items-center justify-between gap-2 shadow-2xs animate-fadeIn">
                        <div className="flex items-center gap-2 min-w-0">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          <div className="min-w-0">
                            <span className="font-bold block text-amber-800">
                              Image could not be loaded directly
                            </span>
                            <span className="text-[10px] text-amber-700 block truncate">
                              The link may be a webpage or blocked by anti-hotlinking.
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleImportDishUrl(itemPhotoUrl, (url) => setItemPhotoUrl(url))}
                          disabled={isImportingDishUrl}
                          className="px-2.5 py-1.5 rounded-lg bg-[#8C6057] hover:bg-[#785149] text-white text-[11px] font-bold shrink-0 transition-colors shadow-2xs"
                        >
                          {isImportingDishUrl ? "Importing..." : "Fix & Import via Cloudinary"}
                        </button>
                      </div>
                    )}

                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none flex-nowrap">
                      <span className="text-[10px] text-[#7E7465] font-semibold mr-1 shrink-0">Presets:</span>
                      {SAMPLE_PHOTO_PRESETS.map((preset) => (
                        <button
                          key={preset.name}
                          type="button"
                          onClick={() => {
                            setItemPhotoUrl(preset.url);
                            setDishUrlLoadError(false);
                          }}
                          className="px-2 py-0.5 rounded-lg bg-white hover:bg-[#E3E0DE] border border-[#E3E0DE] text-[10px] font-semibold text-[#5C5346] transition-colors whitespace-nowrap shrink-0"
                        >
                          {preset.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </details>
              </div>

              {/* Instagram / YouTube Video URL Section */}
              <div className="p-3.5 sm:p-4 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE]">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-[#5C5346] flex items-center gap-1.5">
                    <Play className="w-4 h-4 text-[#8C6057]" />
                    <span>Chef Video URL (Instagram / YouTube)</span>
                  </label>
                  <span className="text-[10px] text-[#7E7465] font-semibold">Social Reels</span>
                </div>
                <input
                  type="url"
                  placeholder="https://www.instagram.com/reel/... or https://youtube.com/shorts/..."
                  value={itemVideoUrl}
                  onChange={(e) => setItemVideoUrl(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E3E0DE] text-xs text-[#5C5346] placeholder:text-[#A89F91] focus:outline-none focus:border-[#8C6057] mb-2"
                />

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none flex-nowrap">
                  <span className="text-[10px] text-[#7E7465] font-semibold mr-1 shrink-0">Samples:</span>
                  {SAMPLE_VIDEO_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => setItemVideoUrl(preset.url)}
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#E3E0DE] border border-[#E3E0DE] text-[10px] font-semibold text-[#5C5346] transition-colors whitespace-nowrap shrink-0"
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>
            </form>

            {/* Sticky Footer */}
            <div className="px-4 sm:px-6 py-3 sm:py-3.5 border-t border-[#E3E0DE] bg-white flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsItemModalOpen(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[#7E7465] hover:text-[#5C5346] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="createDishForm"
                className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold shadow-sm transition-all cute-shadow-glow flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Create Culinary Dish</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 3: Attach Photo or Video to Existing Item */}
      {mounted && isMediaModalOpen && targetItemForMedia && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#433C32]/60 backdrop-blur-sm overflow-y-auto animate-fadeIn">
          <div className="w-full max-w-md bg-white border border-[#E3E0DE] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[92vh] sm:max-h-[85vh] my-0 sm:my-8 overflow-hidden animate-slideUp sm:animate-none">
            {/* Mobile Drag Indicator */}
            <div className="pt-2.5 pb-1 sm:hidden flex justify-center shrink-0 bg-white">
              <div className="w-10 h-1 bg-[#D5D0C9] rounded-full" />
            </div>

            <div className="px-5 sm:px-6 py-3.5 sm:py-4 border-b border-[#E3E0DE] flex items-center justify-between shrink-0 bg-white">
              <div className="min-w-0 pr-2">
                <h2 className="text-sm sm:text-base font-bold text-[#5C5346] flex items-center gap-2 truncate">
                  <Sparkles className="w-4 h-4 text-[#8C6057] shrink-0" />
                  <span className="truncate">Media for {targetItemForMedia.name}</span>
                </h2>
                <p className="text-[10.5px] sm:text-xs text-[#7E7465] mt-0.5 font-medium truncate">
                  Attach dish photo or Instagram/YouTube video
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsMediaModalOpen(false);
                  setTargetItemForMedia(null);
                }}
                className="w-8 h-8 rounded-full bg-[#F0F2EF] hover:bg-[#E3E0DE] flex items-center justify-center text-[#5C5346] transition-colors shrink-0"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              id="attachMediaForm"
              onSubmit={handleAttachMedia}
              className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 overscroll-contain"
            >
              {/* Media Type Switcher */}
              <div className="flex rounded-2xl bg-[#F0F2EF] p-1 border border-[#E3E0DE]">
                <button
                  type="button"
                  onClick={() => setMediaType("PHOTO")}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    mediaType === "PHOTO"
                      ? "bg-white text-[#5C5346] shadow-xs"
                      : "text-[#7E7465] hover:text-[#5C5346]"
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5 text-[#8C6057]" />
                  <span>Dish Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMediaType("VIDEO")}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    mediaType === "VIDEO"
                      ? "bg-white text-[#5C5346] shadow-xs"
                      : "text-[#7E7465] hover:text-[#5C5346]"
                  }`}
                >
                  <Play className="w-3.5 h-3.5 text-[#8C6057]" />
                  <span>Making Video / Reel</span>
                </button>
              </div>

              {/* Photo Upload or Video URL Field */}
              {mediaType === "PHOTO" ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-[#5C5346] flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5 text-[#8C6057]" />
                      <span>Dish Photo (Stored in Cloudinary)</span>
                    </label>
                    <span className="text-[10px] text-[#3D6B35] font-semibold bg-[#D9EAD6] px-2 py-0.5 rounded-full">
                      📸 Camera / Gallery
                    </span>
                  </div>

                  {/* Hidden File Input */}
                  <input
                    type="file"
                    ref={mediaPhotoFileInputRef}
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        handleUploadDishPhoto(file, (url) => setMediaUrlInput(url));
                      }
                      e.target.value = "";
                    }}
                    className="hidden"
                  />

                  {isUploadingPhoto ? (
                    <div className="border border-[#E3E0DE] bg-[#F0F2EF] rounded-2xl p-4 flex items-center justify-center gap-2.5">
                      <Loader2 className="w-4 h-4 text-[#8C6057] animate-spin" />
                      <span className="text-xs font-semibold text-[#5C5346]">
                        Uploading dish photo to Cloudinary...
                      </span>
                    </div>
                  ) : mediaUrlInput ? (
                    <div className="rounded-2xl overflow-hidden border border-[#E3E0DE] bg-[#F9F5F1] p-3 flex items-center justify-between gap-3 shadow-xs">
                      <div className="flex items-center gap-3 min-w-0">
                        {dishUrlLoadError ? (
                          <div className="w-14 h-14 rounded-xl shrink-0 border border-amber-300 bg-amber-50 flex flex-col items-center justify-center text-amber-700 shadow-2xs">
                            <AlertTriangle className="w-5 h-5 text-amber-600 mb-0.5" />
                            <span className="text-[9px] font-bold uppercase tracking-wider text-center">Web Link</span>
                          </div>
                        ) : (
                          <img
                            src={mediaUrlInput}
                            alt="Dish Preview"
                            referrerPolicy="no-referrer"
                            onError={() => setDishUrlLoadError(true)}
                            onLoad={() => setDishUrlLoadError(false)}
                            className="w-14 h-14 rounded-xl object-cover shrink-0 border border-[#E3E0DE] bg-white shadow-2xs"
                          />
                        )}
                        <div className="min-w-0">
                          {dishUrlLoadError ? (
                            <span className="text-xs font-bold text-amber-800 flex items-center gap-1">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 stroke-[2.5]" />
                              <span>Webpage Link (Import Needed)</span>
                            </span>
                          ) : (
                            <span className="text-xs font-bold text-[#5C5346] flex items-center gap-1">
                              <Check className="w-3 h-3 text-emerald-600 stroke-[3]" />
                              <span>Photo Ready</span>
                            </span>
                          )}
                          <span className="text-[10px] text-[#7E7465] block truncate mt-0.5">
                            {mediaUrlInput.includes("cloudinary.com") ? "Cloudinary Cloud CDN" : mediaUrlInput}
                          </span>
                          <button
                            type="button"
                            onClick={() => mediaPhotoFileInputRef.current?.click()}
                            className="text-[11px] text-[#8C6057] hover:underline font-bold mt-1 block text-left"
                          >
                            Change photo
                          </button>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMediaUrlInput("");
                          setDishUrlLoadError(false);
                        }}
                        className="w-7 h-7 rounded-full bg-white hover:bg-red-50 text-[#7E7465] hover:text-red-600 border border-[#E3E0DE] flex items-center justify-center transition-colors shadow-2xs shrink-0"
                        title="Remove photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div
                      onClick={() => mediaPhotoFileInputRef.current?.click()}
                      className="border-2 border-dashed border-[#8C6057]/40 hover:border-[#8C6057] bg-[#F9F5F1] rounded-2xl p-4 text-center cursor-pointer transition-all active:scale-[0.99] group shadow-2xs"
                    >
                      <div className="w-10 h-10 rounded-2xl bg-[#D9EAD6] flex items-center justify-center text-[#5C5346] mx-auto mb-2 group-hover:scale-105 transition-transform shadow-xs">
                        <Camera className="w-5 h-5 text-[#8C6057]" />
                      </div>
                      <div className="text-xs font-bold text-[#5C5346]">
                        Upload Dish Photo from Phone
                      </div>
                      <p className="text-[11px] text-[#7E7465] mt-0.5">
                        Tap to snap with phone camera or pick from photo library (JPG, PNG, WebP)
                      </p>
                    </div>
                  )}

                  {/* Manual URL fallback */}
                  <details className="mt-2 text-[11px] text-[#7E7465] group">
                    <summary className="cursor-pointer font-semibold hover:text-[#5C5346] select-none">
                      Or paste direct image URL / use sample presets
                    </summary>
                    <div className="pt-2 space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="url"
                          placeholder="Paste image or webpage link..."
                          value={mediaUrlInput}
                          onChange={(e) => {
                            const cleaned = cleanImageUrl(e.target.value);
                            setMediaUrlInput(cleaned);
                            setDishUrlLoadError(false);
                            if (isKnownWebpageUrl(cleaned) && !isImportingDishUrl) {
                              handleImportDishUrl(cleaned, (url) => setMediaUrlInput(url));
                            }
                          }}
                          className="flex-1 px-3.5 py-2 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs text-[#5C5346] placeholder:text-[#A89F91] focus:outline-none focus:border-[#8C6057]"
                        />
                        <button
                          type="button"
                          onClick={() => handleImportDishUrl(mediaUrlInput, (url) => setMediaUrlInput(url))}
                          disabled={isImportingDishUrl || !mediaUrlInput.trim()}
                          className="px-3 py-2 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs disabled:opacity-50 shrink-0 cursor-pointer"
                          title="Fetch, clean and import this photo link into Cloudinary"
                        >
                          {isImportingDishUrl ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Importing...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                              <span>Import & Fix</span>
                            </>
                          )}
                        </button>
                      </div>

                      {dishUrlLoadError && mediaUrlInput && (
                        <div className="rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900 flex items-center justify-between gap-2 shadow-2xs animate-fadeIn">
                          <div className="flex items-center gap-2 min-w-0">
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                            <div className="min-w-0">
                              <span className="font-bold block text-amber-800">
                                Image could not be loaded directly
                              </span>
                              <span className="text-[10px] text-amber-700 block truncate">
                                The link may be a webpage or blocked by anti-hotlinking.
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleImportDishUrl(mediaUrlInput, (url) => setMediaUrlInput(url))}
                            disabled={isImportingDishUrl}
                            className="px-2.5 py-1.5 rounded-lg bg-[#8C6057] hover:bg-[#785149] text-white text-[11px] font-bold shrink-0 transition-colors shadow-2xs"
                          >
                            {isImportingDishUrl ? "Importing..." : "Fix & Import via Cloudinary"}
                          </button>
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] text-[#7E7465] font-semibold mr-1">Presets:</span>
                        {SAMPLE_PHOTO_PRESETS.map((preset) => (
                          <button
                            key={preset.name}
                            type="button"
                            onClick={() => setMediaUrlInput(preset.url)}
                            className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#E3E0DE] border border-[#E3E0DE] text-[10px] font-semibold text-[#5C5346] transition-colors"
                          >
                            {preset.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  </details>
                </div>
              ) : (
                /* Video Section: Streamed via Instagram / YouTube (No cloud video upload to preserve quota) */
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-[#5C5346] flex items-center gap-1.5">
                      <Play className="w-3.5 h-3.5 text-[#8C6057]" />
                      <span>Instagram Reel or YouTube Shorts URL</span>
                    </label>
                    <span className="text-[10px] text-[#7E7465] font-semibold">Social Video</span>
                  </div>

                  <input
                    type="url"
                    required
                    placeholder="https://www.instagram.com/reel/... or https://youtube.com/shorts/..."
                    value={mediaUrlInput}
                    onChange={(e) => setMediaUrlInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs text-[#5C5346] placeholder:text-[#A89F91] focus:outline-none focus:border-[#8C6057] mb-2"
                  />

                  <p className="text-[11px] text-[#7E7465] bg-[#F9F5F1] p-2.5 rounded-xl mb-2 border border-[#E3E0DE] leading-relaxed">
                    🎥 <strong>Note:</strong> Chef preparation reels &amp; shorts are streamed directly from Instagram / YouTube to deliver instant playback for customers without consuming your Cloudinary storage.
                  </p>

                  {/* Quick Video Presets */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] text-[#7E7465] font-semibold mr-1">Presets:</span>
                    {SAMPLE_VIDEO_PRESETS.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => setMediaUrlInput(preset.url)}
                        className="px-2.5 py-1 rounded-lg bg-[#F0F2EF] hover:bg-[#E3E0DE] border border-[#E3E0DE] text-[10px] font-semibold text-[#5C5346] transition-colors"
                      >
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

            </form>

            {/* Sticky Footer */}
            <div className="px-4 sm:px-6 py-3 sm:py-3.5 border-t border-[#E3E0DE] bg-white flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsMediaModalOpen(false);
                  setTargetItemForMedia(null);
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[#7E7465] hover:text-[#5C5346]"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="attachMediaForm"
                disabled={submittingMedia}
                className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold shadow-sm disabled:opacity-50 transition-all cute-shadow-glow flex items-center justify-center gap-1.5"
              >
                {submittingMedia ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Attaching...</span>
                  </>
                ) : (
                  <span>Attach Media</span>
                )}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Promo & Offer Banners Manager Modal for Cafe Owner - Loaded on Demand */}
      {isBannerModalOpen && (
        <PromoBannerManagerModal
          isOpen={isBannerModalOpen}
          onClose={() => setIsBannerModalOpen(false)}
          userId={profile?.user_id || "owner"}
          restaurantId={profile?.restaurant?.id}
          categories={categories}
        />
      )}
    </div>
  );
}
