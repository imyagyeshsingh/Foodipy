"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";
import {
  ChefHat,
  Utensils,
  AlertCircle,
  Clock,
  Search,
  Plus,
  ShoppingBag,
  Star,
  Bell,
  Droplets,
  Sparkles,
  X,
  TrendingUp,
  Play,
} from "lucide-react";
import { InstagramIcon, YoutubeIcon } from "@/components/icons/SocialIcons";
import dynamic from "next/dynamic";
import {
  api,
  getWsBaseUrl,
  PublicMenuItem,
  PublicMenuResponse,
  PublicCategoryWithItems,
  TablePublicContext,
  ItemAggregateFeedback,
} from "@/lib/api";

const DishDetailModal = dynamic(() => import("@/components/menu/DishDetailModal"), {
  ssr: false,
});
const CartDrawer = dynamic(() => import("@/components/cart/CartDrawer"), {
  ssr: false,
});
const FloatingKitchenPopup = dynamic(() => import("@/components/customer/FloatingKitchenPopup"), {
  ssr: false,
});
import AutoPromoBanner from "@/components/menu/AutoPromoBanner";
import { CartProvider, useCart } from "@/lib/cart";
import { useWebSocket } from "@/lib/useWebSocket";
import {
  getDishFoodImage,
  getCategoryFoodImage as resolveCategoryFoodImage,
  optimizeImageUrl,
} from "@/lib/dishImages";

function getCategoryShortName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes("shake") || lower.includes("smoothie")) return "Shakes";
  if (lower.includes("pizza")) return "Pizzas";
  if (lower.includes("burger") || lower.includes("sandwich")) return "Burgers";
  if (lower.includes("pasta") || lower.includes("noodle") || lower.includes("spaghetti")) return "Pastas";
  if (lower.includes("dessert") || lower.includes("cake") || lower.includes("sweet") || lower.includes("ice cream")) return "Desserts";
  if (lower.includes("starter") || lower.includes("appetizer") || lower.includes("snack") || lower.includes("dimsum")) return "Starters";
  if (lower.includes("salad") || lower.includes("healthy") || lower.includes("bowl")) return "Salads";
  if (lower.includes("beverage") || lower.includes("drink") || lower.includes("coffee") || lower.includes("tea")) return "Drinks";
  if (lower.includes("cocktail") || lower.includes("mocktail") || lower.includes("bar")) return "Cocktails";
  if (lower.includes("sushi") || lower.includes("asian")) return "Sushi";
  if (lower.includes("taco") || lower.includes("mexican")) return "Tacos";
  if (lower.includes("biryani") || lower.includes("rice")) return "Biryani";
  if (lower.includes("bread") || lower.includes("roti") || lower.includes("naan")) return "Breads";
  if (lower.includes("curry") || lower.includes("main")) return "Curries";

  const words = name.trim().split(/\s+/);
  if (words.length > 0 && words[0].length <= 12) return words[0];
  return name.length > 12 ? name.slice(0, 10) + "…" : name;
}

function getCategoryFoodImage(category: PublicCategoryWithItems): string {
  return resolveCategoryFoodImage(category);
}

function getCategoryEmoji(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes("drink") || lower.includes("beverage") || lower.includes("coffee") || lower.includes("tea") || lower.includes("shake")) return "☕";
  if (lower.includes("pizza")) return "🍕";
  if (lower.includes("burger") || lower.includes("sandwich") || lower.includes("slider")) return "🍔";
  if (lower.includes("pasta") || lower.includes("noodle") || lower.includes("spaghetti")) return "🍝";
  if (lower.includes("dessert") || lower.includes("cake") || lower.includes("sweet") || lower.includes("bakery") || lower.includes("ice cream")) return "🍰";
  if (lower.includes("starter") || lower.includes("appetizer") || lower.includes("snack") || lower.includes("dimsum") || lower.includes("fry")) return "🥟";
  if (lower.includes("salad") || lower.includes("healthy") || lower.includes("bowl")) return "🥗";
  if (lower.includes("cocktail") || lower.includes("mocktail") || lower.includes("bar") || lower.includes("beer")) return "🍹";
  if (lower.includes("sushi") || lower.includes("japanese") || lower.includes("asian")) return "🍣";
  if (lower.includes("taco") || lower.includes("mexican")) return "🌮";
  return "🍽️";
}

function DietaryDot({ flags }: { flags: string[] }) {
  const upper = flags.map((f) => f.toUpperCase());
  const isVegan = upper.some((f) => f.includes("VEGAN"));
  const isVeg = upper.some((f) => f.includes("VEGETARIAN") || f === "VEG");
  const isNonVeg = upper.some((f) => f.includes("NON") || f.includes("MEAT") || f.includes("CHICKEN") || f.includes("BEEF") || f.includes("FISH"));

  if (isVegan) {
    return (
      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-[#D9EAD6] text-[10px] font-semibold text-[#375333]">
        🌿 Vegan
      </span>
    );
  }
  if (isVeg) {
    return (
      <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-[3px] border border-[#3D6B35] bg-[#D9EAD6]/40 shrink-0" title="Pure Vegetarian">
        <span className="w-1.5 h-1.5 rounded-full bg-[#3D6B35]" />
      </span>
    );
  }
  if (isNonVeg) {
    return (
      <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-[3px] border border-[#8C6057] bg-[#8C6057]/10 shrink-0" title="Non-Vegetarian">
        <span className="w-1.5 h-1.5 rounded-full bg-[#8C6057]" />
      </span>
    );
  }
  return null;
}

// Semantic and culinary similarity dictionary for dishes
const SIMILAR_KEYWORD_MAP: Record<string, string[]> = {
  mango: ["shake", "smoothie", "drink", "juice", "sweet", "fruit", "milkshake", "beverage", "dessert"],
  shake: ["smoothie", "milkshake", "juice", "drink", "mango", "sweet", "beverage", "dairy", "dessert"],
  juice: ["shake", "smoothie", "drink", "mango", "beverage", "fruit", "fresh", "cold"],
  drink: ["shake", "smoothie", "juice", "beverage", "water", "coffee", "tea", "mango", "cold"],
  beverage: ["shake", "smoothie", "juice", "drink", "coffee", "tea"],
  smoothie: ["shake", "juice", "mango", "fruit", "drink", "sweet"],
  sweet: ["shake", "dessert", "mango", "smoothie", "cake", "sweet"],
  dessert: ["shake", "sweet", "cake", "ice cream", "smoothie", "mango"],
  milk: ["shake", "smoothie", "mango", "latte", "cheese", "burrata"],
  coffee: ["shake", "beverage", "drink", "latte", "espresso"],
  tea: ["shake", "beverage", "drink", "chai"],
  cold: ["shake", "smoothie", "juice", "ice", "drink", "summer"],
  summer: ["shake", "mango", "juice", "smoothie", "cold"],
  pizza: ["burrata", "truffle", "italian", "cheese", "crust", "neapolitan", "pie", "slice", "savory", "bread"],
  burrata: ["pizza", "cheese", "truffle", "italian", "salad", "dairy", "savory"],
  truffle: ["pizza", "burrata", "italian", "mushrooms", "gourmet", "savory"],
  cheese: ["pizza", "burrata", "italian", "dairy", "mozzarella"],
  crust: ["pizza", "bread", "woodfired", "italian"],
  italian: ["pizza", "burrata", "truffle", "pasta"],
  pasta: ["pizza", "italian", "spaghetti", "noodles", "burrata"],
  burger: ["pizza", "sandwich", "snack", "savory", "fast food", "meal", "crust"],
  sandwich: ["burger", "pizza", "snack", "bread", "crust"],
  bread: ["pizza", "crust", "neapolitan", "bread"],
  snack: ["pizza", "shake", "fries", "bites", "appetizer"],
  savory: ["pizza", "burrata", "truffle", "italian"],
  spicy: ["pizza", "sauce", "chili", "hot"],
  tomato: ["pizza", "burrata", "sauce", "italian"],
  basil: ["pizza", "burrata", "italian", "fresh"],
};

interface CustomerMenuViewProps {
  qrToken: string;
  initialContext?: TablePublicContext | null;
}

interface DishCardProps {
  item: PublicMenuItem;
  feedback?: ItemAggregateFeedback;
  categoryName?: string;
  featuredImage?: string;
  priority?: boolean;
  onSelect: (item: PublicMenuItem, tab?: "PHOTO" | "VIDEO") => void;
  isSimilarSuggestion?: boolean;
}

function LazyDishImage({
  src,
  alt,
  fallbackSrc,
  priority = false,
  fallbackEmoji,
}: {
  src: string;
  alt: string;
  fallbackSrc?: string;
  priority?: boolean;
  fallbackEmoji?: React.ReactNode;
}) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const optimizedSrc = optimizeImageUrl(src, 300);
  const optimizedFallback = optimizeImageUrl(fallbackSrc, 300);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [optimizedSrc]);

  if (failed && fallbackEmoji) {
    return <>{fallbackEmoji}</>;
  }

  return (
    <div className="relative w-full h-full bg-[#EAE8E5] overflow-hidden">
      {!loaded && !failed && (
        <div className="absolute inset-0 bg-gradient-to-r from-[#EAE8E5] via-[#F4F2EF] to-[#EAE8E5] animate-pulse" />
      )}
      <img
        ref={imgRef}
        src={optimizedSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={priority ? "eager" : "lazy"}
        decoding={priority ? "sync" : "async"}
        fetchPriority={priority ? "high" : "auto"}
        onLoad={() => setLoaded(true)}
        onError={(e) => {
          if (optimizedFallback && e.currentTarget.src !== optimizedFallback) {
            e.currentTarget.src = optimizedFallback;
          } else {
            setFailed(true);
          }
          setLoaded(true);
        }}
        className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 ${
          loaded && !failed ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}

function DishCard({
  item,
  feedback,
  categoryName,
  featuredImage,
  priority = false,
  onSelect,
  isSimilarSuggestion,
}: DishCardProps) {
  const isAvailable = item.is_available !== false;
  // If item has uploaded custom image, use it; otherwise use the category's real featured image!
  const displayImage =
    item.image_url && item.image_url.trim().length > 0
      ? item.image_url.trim()
      : (featuredImage && featuredImage.trim().length > 0 ? featuredImage.trim() : "");
  const fallbackImage = displayImage;

  const emojiPlaceholder = (
    <div className="w-full h-full flex flex-col items-center justify-center text-[#7E7465] bg-gradient-to-br from-[#F5F2EF] to-[#EAE5DF]">
      <span className="text-2xl sm:text-3xl select-none mb-0.5">
        {getCategoryEmoji(categoryName || item.name)}
      </span>
      <span className="text-[9px] font-bold text-[#A89F91] tracking-wider uppercase">
        {item.prep_time_minutes ? `${item.prep_time_minutes}m` : "Fresh"}
      </span>
    </div>
  );

  return (
    <div
      id={`dish-card-${item.id}`}
      data-testid="dish-card"
      onClick={() => onSelect(item, "PHOTO")}
      className={`group relative rounded-3xl p-3 sm:p-3.5 bg-white transition-all flex gap-3 sm:gap-3.5 cursor-pointer active:scale-[0.99] cute-shadow-sm border ${
        isSimilarSuggestion
          ? "border-[#8C6057]/40 bg-gradient-to-br from-white to-[#F0F2EF]"
          : "border-[#E3E0DE] hover:border-[#8C6057]/50"
      }`}
    >
      {/* Left: Thumbnail with interactive media badges */}
      <div className="relative w-22 h-22 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-[#F0F2EF] border border-[#E3E0DE] shrink-0">
        {displayImage ? (
          <LazyDishImage
            src={displayImage}
            alt={item.name}
            fallbackSrc={fallbackImage}
            priority={priority}
            fallbackEmoji={emojiPlaceholder}
          />
        ) : (
          emojiPlaceholder
        )}

        {/* Compact Phone-Friendly Reel Badge */}
        {item.video && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(item, "VIDEO");
            }}
            className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-lg bg-black/75 backdrop-blur-md hover:bg-black/90 text-white font-semibold text-[9px] flex items-center gap-1 shadow-sm active:scale-95 transition-all"
            title="Watch Chef Making Video"
          >
            {item.video.platform === "INSTAGRAM_REEL" ? (
              <InstagramIcon className="w-2.5 h-2.5 text-pink-400" />
            ) : (
              <YoutubeIcon className="w-2.5 h-2.5 text-red-500" />
            )}
            <span>Reel</span>
          </button>
        )}
      </div>

      {/* Right: Dish Info & Add Button */}
      <div className="flex-1 flex flex-col justify-between min-w-0 py-0.5">
        <div>
          {categoryName && isSimilarSuggestion && (
            <span className="text-[10px] text-[#8C6057] font-bold tracking-wider uppercase block mb-0.5">
              Similar in {categoryName}
            </span>
          )}

          <div className="flex items-center gap-1.5">
            <DietaryDot flags={item.dietary_flags} />
            <h3 className="font-bold text-sm text-[#5C5346] group-hover:text-[#433C32] transition-colors truncate">
              {item.name}
            </h3>
          </div>

          {item.description && (
            <p className="text-xs text-[#7E7465] line-clamp-1 sm:line-clamp-2 mt-0.5 leading-relaxed">
              {item.description}
            </p>
          )}

          {/* Availability Status & Prep Indicator */}
          <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
            {isAvailable ? (
              <span className="inline-flex items-center gap-1 text-[10px] text-[#3D6B35] font-semibold bg-[#D9EAD6]/60 px-1.5 py-0.5 rounded-md border border-[#D9EAD6]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#3D6B35]" />
                <span>Available</span>
                <span className="text-[#9E9486]">&bull;</span>
                <span className="text-[#5C5346] flex items-center gap-0.5">
                  <Clock className="w-2.5 h-2.5 text-[#7E7465]" />
                  {item.prep_time_minutes}m
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] text-[#8C6057] font-semibold px-1.5 py-0.5 rounded-md bg-[#8C6057]/10 border border-[#8C6057]/20">
                <span className="w-1.5 h-1.5 rounded-full bg-[#8C6057]" />
                <span>Sold Out</span>
              </span>
            )}

            {feedback && feedback.review_count > 0 && (
              <span className="flex items-center gap-1 text-[#5C5346] font-semibold bg-[#F0F2EF] px-1.5 py-0.5 rounded-md border border-[#E3E0DE] text-[10px]">
                <Star className="w-2.5 h-2.5 fill-[#8C6057] text-[#8C6057]" />
                {feedback.average_rating.toFixed(1)}
              </span>
            )}
          </div>
        </div>

        {/* Footer: Price & Add Button */}
        <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-[#E3E0DE]">
          <span className="text-sm font-extrabold text-[#5C5346]">
            {item.formatted_price}
          </span>

          {isAvailable ? (
            <button
              type="button"
              id={`dish-add-btn-${item.id}`}
              onClick={(e) => {
                e.stopPropagation();
                onSelect(item);
              }}
              className="px-3.5 py-1.5 rounded-xl bg-[#8C6057] hover:bg-[#784F47] text-white font-bold text-xs flex items-center gap-1 transition-all active:scale-95 shadow-sm min-h-[30px]"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Add</span>
            </button>
          ) : (
            <button
              type="button"
              disabled
              className="px-3 py-1.5 rounded-xl bg-[#E3E0DE] text-[#9E9486] font-medium text-xs flex items-center gap-1 cursor-not-allowed opacity-80"
            >
              <span>Sold Out</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function OnDemandCategorySection({
  category,
  categoryIndex,
  isSearching,
  isActiveCategory,
  feedbackMap,
  hasBanners = false,
  onSelectDish,
}: {
  category: PublicCategoryWithItems;
  categoryIndex: number;
  isSearching: boolean;
  isActiveCategory: boolean;
  feedbackMap: Record<string, ItemAggregateFeedback>;
  hasBanners?: boolean;
  onSelectDish: (item: PublicMenuItem, tab?: "PHOTO" | "VIDEO") => void;
}) {
  // Amazon/Flipkart pattern: render first 2 categories immediately; others lazy-render on approach
  const isAboveFold = categoryIndex < 2 || isSearching;
  const [isVisible, setIsVisible] = useState(isAboveFold);
  const containerRef = useRef<HTMLDivElement>(null);

  // If user clicks category in navigation, mount immediately
  useEffect(() => {
    if (isActiveCategory) {
      setIsVisible(true);
    }
  }, [isActiveCategory]);

  useEffect(() => {
    if (isAboveFold || isVisible) return;

    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
            observer.disconnect();
          }
        });
      },
      { rootMargin: "450px 0px" } // Pre-render 450px before entering viewport for seamless scroll
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [isAboveFold, isVisible]);

  return (
    <section
      id={`category-${category.id}`}
      ref={containerRef}
      className={hasBanners ? "scroll-mt-56 sm:scroll-mt-60" : "scroll-mt-32 sm:scroll-mt-36"}
    >
      <h2 className="text-sm font-bold text-[#5C5346] tracking-tight mb-3 flex items-center gap-1.5">
        <span>{getCategoryEmoji(category.name)}</span>
        <span>{category.name}</span>
        <span className="text-[11px] text-[#7E7465] font-normal">
          ({category.items.length})
        </span>
      </h2>

      {isVisible ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {(() => {
            const featuredImg = category.image_url?.trim() || "";
            return category.items.map((item, itemIdx) => (
              <DishCard
                key={item.id}
                item={item}
                categoryName={category.name}
                featuredImage={featuredImg}
                priority={categoryIndex === 0 || isActiveCategory || itemIdx < 4}
                feedback={feedbackMap[item.id]}
                onSelect={onSelectDish}
              />
            ));
          })()}
        </div>
      ) : (
        /* Zero layout shift, zero network bandwidth placeholder */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 animate-pulse">
          {category.items.map((item) => (
            <div
              key={item.id}
              className="h-28 rounded-3xl bg-white/80 border border-[#E3E0DE]/70 p-3.5 flex gap-3.5"
            >
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-[#EAE8E5] shrink-0" />
              <div className="flex-1 space-y-2 py-1.5">
                <div className="h-4 bg-[#E3E0DE]/70 rounded w-3/4" />
                <div className="h-3 bg-[#E3E0DE]/40 rounded w-1/2" />
                <div className="h-3 bg-[#E3E0DE]/30 rounded w-5/6" />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function CustomerMenuInner({ qrToken, initialContext }: CustomerMenuViewProps) {
  const { addItem, totalCount, formattedSubtotal } = useCart();

  // Table Context & Menu State with instant SWR local session cache
  const [tableContext, setTableContext] = useState<TablePublicContext | null>(() => {
    if (initialContext) return initialContext;
    if (typeof window !== "undefined" && qrToken) {
      try {
        const cached = sessionStorage.getItem(`cached_menu_${qrToken}`);
        if (cached) return JSON.parse(cached);
      } catch {}
    }
    return null;
  });

  const [menuData, setMenuData] = useState<PublicMenuResponse | null>(() => {
    if (initialContext?.menu) return initialContext.menu;
    if (typeof window !== "undefined" && qrToken) {
      try {
        const cached = sessionStorage.getItem(`cached_menu_${qrToken}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed?.menu) return parsed.menu;
        }
      } catch {}
    }
    return null;
  });

  const [loading, setLoading] = useState(() => {
    if (initialContext) return false;
    if (typeof window !== "undefined" && qrToken) {
      try {
        if (sessionStorage.getItem(`cached_menu_${qrToken}`)) return false;
      } catch {}
    }
    return true;
  });
  const [error, setError] = useState<string | null>(null);
  const [feedbackMap, setFeedbackMap] = useState<Record<string, ItemAggregateFeedback>>({});

  // Service alert toast state
  const [serviceNotice, setServiceNotice] = useState<string | null>(null);

  const triggerServiceAlert = (msg: string) => {
    setServiceNotice(msg);
    setTimeout(() => {
      setServiceNotice((cur) => (cur === msg ? null : cur));
    }, 4000);
  };

  // Filters & Navigation
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(
    initialContext?.menu?.categories[0]?.id || null
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [dietaryFilter, setDietaryFilter] = useState<string>("ALL");
  const [activeOrderToken, setActiveOrderToken] = useState<string | null>(null);

  // Directional Scroll & Sticky Navigation for Phone
  const [scrollDirection, setScrollDirection] = useState<"up" | "down">("up");
  const [isScrolled, setIsScrolled] = useState(false);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const currentY = window.scrollY || window.pageYOffset || 0;
          const prevY = lastScrollYRef.current;
          const diff = currentY - prevY;

          // At top of page, full header in normal flow
          if (currentY <= 40) {
            setIsScrolled(false);
            setScrollDirection("up");
          } else {
            setIsScrolled(true);
            // Require 8px delta to prevent touch bounce / jitter
            if (Math.abs(diff) > 8) {
              setScrollDirection(diff > 0 ? "down" : "up");
            }
          }

          lastScrollYRef.current = currentY;
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const showSearchSticky = !isScrolled || scrollDirection === "up" || searchQuery.trim().length > 0;
  const hasActiveBanners = Boolean(
    menuData?.banners && menuData.banners.filter((b) => b.is_active).length > 0
  );

  useEffect(() => {
    if (typeof window !== "undefined" && qrToken) {
      const stored = localStorage.getItem(`active_order_${qrToken}`);
      if (stored) {
        setActiveOrderToken(stored);
      }
    }
  }, [qrToken]);

  // Modals
  const [selectedDish, setSelectedDish] = useState<PublicMenuItem | null>(null);
  const [selectedDishTab, setSelectedDishTab] = useState<"PHOTO" | "VIDEO">("PHOTO");

  const handleOpenDish = (item: PublicMenuItem, tab: "PHOTO" | "VIDEO" = "PHOTO") => {
    setSelectedDish(item);
    setSelectedDishTab(tab);
  };
  const [isCartOpen, setIsCartOpen] = useState(false);

  // WebSocket for Live Feedback & Menu Updates (Public Menu Channel - isolated from private kitchen orders)
  const wsUrl = tableContext?.restaurant_id
    ? `${getWsBaseUrl()}/ws/menu/${tableContext.restaurant_id}`
    : null;

  useWebSocket(wsUrl, {
    onMessage: (event, data) => {
      if (event === "ITEM_FEEDBACK_UPDATED" && data.menu_item_id && data.aggregate) {
        setFeedbackMap((prev) => ({
          ...prev,
          [data.menu_item_id]: data.aggregate,
        }));
      }
    },
  });

  useEffect(() => {
    if (qrToken) {
      async function loadTableAndMenu() {
        try {
          if (!tableContext && !initialContext) {
            setLoading(true);
          }
          const context = await api.getTablePublicContext(qrToken);
          setTableContext(context);
          const menu = context.menu || (await api.getPublicMenu(context.restaurant_slug));
          setMenuData(menu);
          if (typeof window !== "undefined") {
            try {
              sessionStorage.setItem(`cached_menu_${qrToken}`, JSON.stringify(context));
            } catch {}
          }
          if (menu.categories.length > 0) {
            setActiveCategoryId((cur) => cur || menu.categories[0].id);
          }
          // Fetch existing reviews/ratings for items
          const itemIds = menu.categories.flatMap((cat: any) => cat.items.map((it: any) => it.id));
          itemIds.forEach((id: string) => {
            api.getMenuItemFeedback(id)
              .then((agg) => {
                if (agg && agg.review_count > 0) {
                  setFeedbackMap((prev) => ({ ...prev, [id]: agg }));
                }
              })
              .catch(() => {});
          });
        } catch (err: any) {
          if (!tableContext) {
            setError(err?.message || "Invalid or inactive QR code");
          }
        } finally {
          setLoading(false);
        }
      }
      loadTableAndMenu();
    }
  }, [qrToken]);

  // Flatten all dishes with category context for search & similarity matching
  const allDishes = useMemo(() => {
    if (!menuData?.categories) return [];
    return menuData.categories.flatMap((cat) =>
      cat.items.map((item) => ({
        ...item,
        categoryName: cat.name,
        categoryId: cat.id,
      }))
    );
  }, [menuData]);

  // Dietary filter helper
  const matchesDietary = (item: PublicMenuItem) => {
    if (dietaryFilter === "ALL") return true;
    return item.dietary_flags.some((flag) => {
      const upper = flag.toUpperCase();
      if (dietaryFilter === "VEGETARIAN") return upper.includes("VEG") && !upper.includes("NON");
      if (dietaryFilter === "NON_VEG") return upper.includes("NON") || upper.includes("MEAT") || upper.includes("CHICKEN");
      return upper === dietaryFilter;
    });
  };

  // Search & Semantic Similarity Engine
  const { exactMatchesByCat, similarDishes, isSearching, exactCount } = useMemo(() => {
    const trimmed = searchQuery.trim().toLowerCase();
    if (!trimmed) {
      const byCat =
        menuData?.categories
          .map((cat) => ({
            ...cat,
            items: cat.items.filter(matchesDietary),
          }))
          .filter((cat) => cat.items.length > 0) || [];
      return { exactMatchesByCat: byCat, similarDishes: [], isSearching: false, exactCount: 0 };
    }

    const tokens = trimmed.split(/\s+/).filter(Boolean);

    // 1. Direct / Exact Matches
    const directMatchedDishes: Array<PublicMenuItem & { categoryName: string; categoryId: string }> = [];
    const directDishIds = new Set<string>();

    allDishes.forEach((item) => {
      if (!matchesDietary(item)) return;

      const nameLower = item.name.toLowerCase();
      const descLower = (item.description || "").toLowerCase();
      const catLower = item.categoryName.toLowerCase();
      const flagsLower = item.dietary_flags.map((f) => f.toLowerCase());

      const isDirect =
        nameLower.includes(trimmed) ||
        descLower.includes(trimmed) ||
        catLower.includes(trimmed) ||
        tokens.some(
          (t) =>
            nameLower.includes(t) ||
            descLower.includes(t) ||
            catLower.includes(t) ||
            flagsLower.some((f) => f.includes(t))
        );

      if (isDirect) {
        directMatchedDishes.push(item);
        directDishIds.add(item.id);
      }
    });

    // 2. Semantic Similarity Matching
    const candidateSimilar: Array<{ item: PublicMenuItem & { categoryName: string }; score: number }> = [];

    allDishes.forEach((item) => {
      if (directDishIds.has(item.id)) return;

      let score = 0;
      const nameLower = item.name.toLowerCase();
      const descLower = (item.description || "").toLowerCase();
      const catLower = item.categoryName.toLowerCase();

      tokens.forEach((token) => {
        const synonyms = SIMILAR_KEYWORD_MAP[token] || [];
        synonyms.forEach((syn) => {
          if (nameLower.includes(syn)) score += 30;
          if (descLower.includes(syn)) score += 15;
          if (catLower.includes(syn)) score += 20;
        });

        for (const [key, synList] of Object.entries(SIMILAR_KEYWORD_MAP)) {
          if (token.includes(key) || key.includes(token)) {
            synList.forEach((syn) => {
              if (nameLower.includes(syn)) score += 20;
              if (descLower.includes(syn)) score += 10;
              if (catLower.includes(syn)) score += 15;
            });
          }
        }
      });

      if (item.is_available !== false) score += 5;

      if (score > 0) {
        candidateSimilar.push({ item, score });
      }
    });

    candidateSimilar.sort((a, b) => b.score - a.score);

    let finalSimilar: Array<PublicMenuItem & { categoryName: string }> = candidateSimilar.map((c) => c.item);

    if (directMatchedDishes.length === 0 && finalSimilar.length === 0) {
      finalSimilar = allDishes.filter((d) => d.is_available !== false);
    }

    const byCat =
      menuData?.categories
        .map((cat) => ({
          ...cat,
          items: directMatchedDishes.filter((d) => d.categoryId === cat.id),
        }))
        .filter((cat) => cat.items.length > 0) || [];

    return {
      exactMatchesByCat: byCat,
      similarDishes: finalSimilar.slice(0, 4),
      isSearching: true,
      exactCount: directMatchedDishes.length,
    };
  }, [searchQuery, dietaryFilter, allDishes, menuData]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F0F2EF] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-3xl bg-[#D9EAD6] border border-[#E3E0DE] flex items-center justify-center text-[#5C5346] mb-4 animate-gentle-bounce cute-shadow-glow">
          <ChefHat className="w-8 h-8 text-[#5C5346]" />
        </div>
        <h2 className="text-xl font-bold text-[#5C5346] tracking-tight">Opening Menu...</h2>
        <p className="text-xs text-[#7E7465] mt-1.5">Fresh dishes from the kitchen ✨</p>
      </div>
    );
  }

  if (error || !tableContext) {
    return (
      <div className="min-h-screen bg-[#F0F2EF] flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
        <div className="w-14 h-14 rounded-3xl bg-[#8C6057]/15 border border-[#8C6057]/30 flex items-center justify-center text-[#8C6057] mb-4">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-[#5C5346] tracking-tight">Unable to Open Menu</h2>
        <p className="text-sm text-[#7E7465] mt-2 leading-relaxed">
          {error || "The table QR code you scanned is either invalid, inactive, or has expired."}
        </p>
        <div className="mt-6 p-4 rounded-2xl bg-white border border-[#E3E0DE] text-xs text-[#7E7465] text-left">
          <span className="font-semibold text-[#5C5346] block mb-1">Need assistance? 🌿</span>
          Please ask your server or cafe staff to check this table&apos;s QR code.
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F0F2EF] text-[#5C5346] pb-28">
      {/* Cute Service Alert Toast */}
      {serviceNotice && (
        <div className="fixed top-3 left-4 right-4 max-w-md md:max-w-2xl lg:max-w-3xl mx-auto z-50 animate-in fade-in slide-in-from-top duration-300">
          <div className="p-3.5 rounded-2xl bg-white border border-[#D9EAD6] text-xs font-semibold text-[#5C5346] flex items-center justify-between shadow-xl cute-shadow-glow">
            <span className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#8C6057] shrink-0" />
              {serviceNotice}
            </span>
            <button onClick={() => setServiceNotice(null)} className="text-[#7E7465] hover:text-[#5C5346] ml-2 text-sm">
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Top Cafe Header (in document flow - scrolls off naturally on phone so menu has full focus) */}
      <header className="w-full max-w-md md:max-w-2xl lg:max-w-3xl mx-auto px-4 pt-3 pb-2 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-[#D9EAD6] border border-[#D9EAD6] flex items-center justify-center text-[#5C5346] shadow-xs">
            <ChefHat className="w-5 h-5 text-[#5C5346]" />
          </div>
          <div>
            <h1 className="font-bold text-sm text-[#5C5346] tracking-tight line-clamp-1">
              {tableContext.restaurant_name}
            </h1>
            <span className="text-[11px] text-[#7E7465] flex items-center gap-1.5 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#3D6B35] animate-pulse" />
              {tableContext.table_number.toLowerCase().startsWith("table")
                ? tableContext.table_number
                : `Table ${tableContext.table_number}`}{" "}
              &bull; Dine In 🌿
            </span>
          </div>
        </div>

        {/* Header Action Badges */}
        <div className="flex items-center gap-1.5">
          {activeOrderToken && (
            <Link
              href={`/orders/${activeOrderToken}`}
              className="px-3 py-1 rounded-full bg-[#8C6057]/15 hover:bg-[#8C6057]/25 border border-[#8C6057]/30 text-[#8C6057] text-xs font-semibold flex items-center gap-1.5 transition-colors active:scale-95"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>My Order</span>
            </Link>
          )}

          {/* Quick Call Waiter Button */}
          <button
            id="call-waiter-btn"
            onClick={() =>
              triggerServiceAlert(
                `🛎️ Waiter called for ${
                  tableContext.table_number.toLowerCase().startsWith("table")
                    ? tableContext.table_number
                    : `Table ${tableContext.table_number}`
                }! Someone will be right over.`
              )
            }
            className="p-2 rounded-full bg-white hover:bg-[#E3E0DE]/50 border border-[#E3E0DE] text-[#5C5346] hover:text-[#8C6057] transition-colors active:scale-95 shadow-xs"
            title="Call Waiter"
          >
            <Bell className="w-4 h-4" />
          </button>

          {/* Quick Water Request Button */}
          <button
            id="request-water-btn"
            onClick={() =>
              triggerServiceAlert(
                `💧 Fresh water refill requested for ${
                  tableContext.table_number.toLowerCase().startsWith("table")
                    ? tableContext.table_number
                    : `Table ${tableContext.table_number}`
                }!`
              )
            }
            className="p-2 rounded-full bg-white hover:bg-[#E3E0DE]/50 border border-[#E3E0DE] text-[#5C5346] hover:text-[#3D6B35] transition-colors active:scale-95 shadow-xs"
            title="Request Water"
          >
            <Droplets className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Direction-Aware Sticky Menu Navigation & Search Header */}
      <section
        id="sticky-menu-nav-container"
        className="sticky top-0 z-30 w-full max-w-md md:max-w-2xl lg:max-w-3xl mx-auto backdrop-blur-md bg-[#F0F2EF]/96 border-b border-[#E3E0DE] px-4 transition-all duration-300"
      >
        {/* Search Bar - Hidden when scrolling down, reveals FIRST at top when scrolling up */}
        <div
          className={`transition-all duration-300 ease-in-out ${
            showSearchSticky
              ? "max-h-16 opacity-100 translate-y-0 pt-2 pb-1.5"
              : "max-h-0 opacity-0 -translate-y-2 pointer-events-none overflow-hidden m-0 p-0"
          }`}
        >
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7E7465]" />
            <input
              id="menu-search-input"
              type="text"
              placeholder="Search pizza, pasta, shakes, desserts... ☕🍕"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-9 py-2 sm:py-2.5 rounded-2xl bg-white border border-[#E3E0DE] text-sm sm:text-xs text-[#5C5346] placeholder-[#9E9486] focus:outline-none focus:border-[#8C6057] transition-colors shadow-xs"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="w-6 h-6 rounded-full bg-[#E3E0DE] hover:bg-[#CBC6C2] text-[#5C5346] absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center justify-center transition-colors text-xs"
                title="Clear search"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Auto-Sliding Promo & Offer Banners (Sticky at top when scrolling down) */}
        {!searchQuery && (
          <AutoPromoBanner
            banners={menuData?.banners}
            onSelectCategory={(catName) => {
              if (!menuData?.categories) return;
              const cat = menuData.categories.find((c) =>
                c.name.toLowerCase().includes(catName.toLowerCase())
              );
              if (cat) {
                setActiveCategoryId(cat.id);
                const el = document.getElementById(`category-${cat.id}`);
                if (el) {
                  el.scrollIntoView({ behavior: "smooth", block: "start" });
                }
              }
            }}
          />
        )}

        {/* Dietary Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
          {[
            { id: "ALL", label: "✨ All Menu" },
            { id: "VEGETARIAN", label: "🟢 Veg Only" },
            { id: "NON_VEG", label: "🔴 Non-Veg" },
            { id: "VEGAN", label: "🌿 Vegan" },
            { id: "GLUTEN_FREE", label: "🌾 Gluten Free" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setDietaryFilter(tab.id)}
              className={`px-3 py-1 rounded-full text-xs font-bold flex-shrink-0 transition-all active:scale-95 ${
                dietaryFilter === tab.id
                  ? "bg-[#5C5346] text-white shadow-xs"
                  : "bg-white text-[#7E7465] hover:text-[#5C5346] border border-[#E3E0DE] shadow-2xs"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Category Food Image Rail (Zomato/Swiggy-Style) */}
        {!isSearching && (
          <nav
            aria-label="Food Categories"
            className="pt-1.5 pb-2 border-t border-[#E3E0DE]/60 mt-1"
          >
            <div className="flex items-center gap-3.5 overflow-x-auto no-scrollbar py-0.5 scroll-smooth">
              {menuData?.categories.map((category) => {
                const isActive = activeCategoryId === category.id;
                const imageUrl = getCategoryFoodImage(category);
                const shortName = getCategoryShortName(category.name);

                return (
                  <a
                    key={category.id}
                    href={`#category-${category.id}`}
                    onClick={(e) => {
                      setActiveCategoryId(category.id);
                      const el = document.getElementById(`category-${category.id}`);
                      if (el) {
                        e.preventDefault();
                        el.scrollIntoView({ behavior: "smooth", block: "start" });
                      }
                    }}
                    className="flex flex-col items-center flex-shrink-0 group focus:outline-none transition-all active:scale-95 cursor-pointer"
                  >
                    {/* Circular Food Photo or Category Icon */}
                    <div
                      className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-full overflow-hidden transition-all duration-200 bg-white shadow-2xs ${
                        isActive
                          ? "ring-2 ring-[#8C6057] ring-offset-2 ring-offset-[#F0F2EF] scale-105 shadow-xs"
                          : "border border-[#E3E0DE] group-hover:border-[#8C6057]/60 group-hover:scale-102"
                      }`}
                    >
                      {imageUrl ? (
                        <img
                          src={optimizeImageUrl(imageUrl, 150)}
                          alt={category.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                          loading="eager"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#F5F2EF] to-[#EAE5DF] text-xl sm:text-2xl select-none">
                          <span>{getCategoryEmoji(category.name)}</span>
                        </div>
                      )}
                      {isActive && (
                        <div className="absolute inset-0 bg-[#8C6057]/10 pointer-events-none" />
                      )}
                    </div>

                    {/* Short Name Below */}
                    <span
                      className={`mt-1 text-[10.5px] sm:text-[11px] text-center max-w-[62px] truncate leading-tight transition-colors ${
                        isActive
                          ? "text-[#8C6057] font-extrabold"
                          : "text-[#5C5346] font-semibold group-hover:text-[#8C6057]"
                      }`}
                      title={category.name}
                    >
                      {shortName}
                    </span>
                  </a>
                );
              })}
            </div>
          </nav>
        )}
      </section>

      {/* Menu Categories & Items List */}
      <main className="max-w-md md:max-w-2xl lg:max-w-3xl mx-auto px-4 pt-4 space-y-7">
        {/* Active Search Summary Banner */}
        {isSearching && (
          <div className="flex items-center justify-between pb-1 border-b border-[#E3E0DE]">
            <span className="text-xs text-[#7E7465]">
              {exactCount > 0 ? (
                <>
                  Found <strong className="text-[#8C6057]">{exactCount}</strong> matching dish{exactCount > 1 ? "es" : ""} for &quot;{searchQuery}&quot;
                </>
              ) : (
                <>No direct match for &quot;{searchQuery}&quot;</>
              )}
            </span>
            <button
              onClick={() => setSearchQuery("")}
              className="text-xs text-[#8C6057] hover:text-[#6E463E] underline font-bold"
            >
              Clear search
            </button>
          </div>
        )}

        {/* 1. Direct Matching Dishes */}
        {/* 1. Direct Matching Dishes (On-Demand Progressive Rendering) */}
        {exactMatchesByCat.map((category, catIndex) => (
          <OnDemandCategorySection
            key={category.id}
            category={category}
            categoryIndex={catIndex}
            isSearching={isSearching}
            isActiveCategory={activeCategoryId === category.id}
            feedbackMap={feedbackMap}
            hasBanners={hasActiveBanners}
            onSelectDish={handleOpenDish}
          />
        ))}

        {/* 2. Zero Exact Matches: Show Similar Dishes / Alternatives */}
        {isSearching && exactCount === 0 && (
          <div className="space-y-4">
            <div className="p-5 rounded-3xl bg-white border border-[#E3E0DE] text-center space-y-2 cute-shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-[#D9EAD6] flex items-center justify-center text-[#5C5346] mx-auto">
                <Search className="w-5 h-5 text-[#5C5346]" />
              </div>
              <h3 className="text-sm font-bold text-[#5C5346] tracking-tight">
                No dish named &ldquo;{searchQuery}&rdquo; right now
              </h3>
              <p className="text-xs text-[#7E7465] max-w-sm mx-auto leading-relaxed">
                We don&apos;t have that exact item on the menu, but our kitchen prepares these delicious similar dishes available today:
              </p>
            </div>

            {/* Similar Dishes Section */}
            {similarDishes.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-4 h-4 text-[#8C6057]" />
                  <h3 className="text-sm font-bold text-[#8C6057]">
                    Recommended Similar Treats:
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {similarDishes.map((item) => {
                    const parentCat = menuData?.categories.find(
                      (c) => c.name.toLowerCase() === (item.categoryName || "").toLowerCase()
                    );
                    const catFeaturedImg = parentCat?.image_url?.trim() || "";
                    return (
                      <DishCard
                        key={item.id}
                        item={item}
                        categoryName={item.categoryName}
                        featuredImage={catFeaturedImg}
                        feedback={feedbackMap[item.id]}
                        onSelect={handleOpenDish}
                        isSimilarSuggestion
                      />
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3. When exact matches exist, but are few (<= 2), show "You might also like" recommendations */}
        {isSearching && exactCount > 0 && exactCount <= 2 && similarDishes.length > 0 && (
          <div className="pt-4 border-t border-[#E3E0DE] space-y-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#8C6057]" />
              <h3 className="text-xs font-bold text-[#5C5346] tracking-wide uppercase">
                You might also enjoy:
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {similarDishes.map((item) => {
                const parentCat = menuData?.categories.find(
                  (c) => c.name.toLowerCase() === (item.categoryName || "").toLowerCase()
                );
                const catFeaturedImg = parentCat?.image_url?.trim() || "";
                return (
                  <DishCard
                    key={item.id}
                    item={item}
                    categoryName={item.categoryName}
                    featuredImage={catFeaturedImg}
                    feedback={feedbackMap[item.id]}
                    onSelect={handleOpenDish}
                    isSimilarSuggestion
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* 4. Complete Menu Empty fallback */}
        {!isSearching && exactMatchesByCat.length === 0 && (
          <div className="py-20 text-center text-[#7E7465]">
            <Utensils className="w-10 h-10 mx-auto mb-2 text-[#9E9486] animate-gentle-bounce" />
            <h3 className="text-sm font-bold text-[#5C5346]">No dishes available</h3>
            <p className="text-xs mt-1 text-[#7E7465]">Try adjusting your dietary filter 🌿</p>
          </div>
        )}
      </main>

      {/* Floating Bottom Cart Bar */}
      {totalCount > 0 && (
        <aside className="fixed bottom-4 left-4 right-4 max-w-md md:max-w-2xl lg:max-w-3xl mx-auto z-40">
          <button
            id="floating-cart-btn"
            onClick={() => setIsCartOpen(true)}
            className="w-full rounded-2xl p-3.5 bg-[#5C5346] hover:bg-[#433C32] text-white shadow-2xl flex items-center justify-between font-bold text-sm transition-all active:scale-[0.98] cursor-pointer cute-shadow-glow"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#D9EAD6] text-[#5C5346] flex items-center justify-center animate-gentle-bounce shadow-sm font-bold">
                <ShoppingBag className="w-4 h-4 text-[#5C5346]" />
              </div>
              <div className="text-left">
                <span className="block text-xs font-bold text-white leading-tight">
                  {totalCount} yummy treat{totalCount > 1 ? "s" : ""} in cart
                </span>
                <span className="text-[10px] text-[#D9EAD6] font-medium">Ready for the kitchen ✨</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-base text-white">{formattedSubtotal}</span>
              <span className="text-xs bg-[#8C6057] text-white px-3.5 py-1.5 rounded-xl font-bold shadow-sm">
                View Feast &rarr;
              </span>
            </div>
          </button>
        </aside>
      )}

      {/* Interactive Dish Detail Modal */}
      {selectedDish && (
        <DishDetailModal
          item={selectedDish}
          initialTab={selectedDishTab}
          onClose={() => setSelectedDish(null)}
          onAddToCart={(item, qty, variant, addons) => {
            addItem(item, qty, variant, addons);
            setSelectedDish(null);
            // Do not redirect directly to place order; allow customer to continue adding items
            triggerServiceAlert(`Added ${qty}x ${item.name} to order 🍽️ Tap the bottom bar when ready to review & place order.`);
          }}
        />
      )}

      {/* Cart & Checkout Slide-Over Drawer - Loaded on Demand */}
      {isCartOpen && (
        <CartDrawer
          isOpen={isCartOpen}
          onClose={() => setIsCartOpen(false)}
          qrToken={qrToken}
          tableNumber={tableContext?.table_number}
          restaurantName={tableContext?.restaurant_name}
          allMenuItems={allDishes}
        />
      )}

      {/* Floating Movable Kitchen Tracker Popup - Mounted only when active order exists */}
      {activeOrderToken && (
        <FloatingKitchenPopup
          orderToken={activeOrderToken}
          tableNumber={tableContext?.table_number}
          restaurantName={tableContext?.restaurant_name}
        />
      )}
    </div>
  );
}

export default function CustomerMenuView({ qrToken, initialContext }: CustomerMenuViewProps) {
  return (
    <CartProvider>
      <CustomerMenuInner qrToken={qrToken} initialContext={initialContext} />
    </CartProvider>
  );
}
