/**
 * Food imagery catalog & image resolver.
 * Supports cafe owners uploading real featured images for categories and dishes.
 * Ensures NO dummy or fake placeholder photos are forced onto categories.
 */

export const DEFAULT_FOOD_FALLBACK = "";

export function getCategoryEmoji(name?: string): string {
  if (!name) return "🍽️";
  const lower = name.toLowerCase();
  if (lower.includes("drink") || lower.includes("beverage") || lower.includes("coffee") || lower.includes("tea") || lower.includes("shake") || lower.includes("brew")) return "☕";
  if (lower.includes("pizza")) return "🍕";
  if (lower.includes("burger") || lower.includes("sandwich") || lower.includes("slider") || lower.includes("wrap")) return "🍔";
  if (lower.includes("pasta") || lower.includes("noodle") || lower.includes("spaghetti") || lower.includes("maggie") || lower.includes("maggi")) return "🍝";
  if (lower.includes("dessert") || lower.includes("cake") || lower.includes("sweet") || lower.includes("bakery") || lower.includes("ice cream") || lower.includes("icecream") || lower.includes("pastry")) return "🍰";
  if (lower.includes("starter") || lower.includes("appetizer") || lower.includes("snack") || lower.includes("dimsum") || lower.includes("fry") || lower.includes("fries") || lower.includes("crispy")) return "🥟";
  if (lower.includes("salad") || lower.includes("healthy") || lower.includes("bowl")) return "🥗";
  if (lower.includes("cocktail") || lower.includes("mocktail") || lower.includes("bar") || lower.includes("beer")) return "🍹";
  if (lower.includes("sushi") || lower.includes("japanese") || lower.includes("asian")) return "🍣";
  if (lower.includes("taco") || lower.includes("mexican")) return "🌮";
  return "🍽️";
}

export const SAMPLE_PHOTO_PRESETS = [
  {
    name: "Iced Cold Coffee",
    url: "https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Classic Cappuccino",
    url: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Woodfired Truffle Pizza",
    url: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Smash Cheeseburger",
    url: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Chocolate Milkshake",
    url: "https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Creamy Alfredo Pasta",
    url: "https://images.unsplash.com/photo-1551183053-bf91a1d81141?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Golden Peri Peri Fries",
    url: "https://images.unsplash.com/photo-1576107232684-1279f3908594?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Steamy Masala Maggi",
    url: "https://images.unsplash.com/photo-1612927601601-6638404737ce?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Artisan Grilled Sandwich",
    url: "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Garlic Butter Bread",
    url: "https://images.unsplash.com/photo-1619895092538-128341789043?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Fresh Fruit Mojito",
    url: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=600&auto=format&fit=crop&q=80",
  },
];

/**
 * Optimizes an image URL for ultrafast mobile network delivery:
 * - Resizes to thumbnail width
 * - Auto-converts to modern compressed WebP/AVIF format
 * - Handles both Cloudinary and Unsplash CDNs smoothly
 */
export function optimizeImageUrl(
  url: string | null | undefined,
  width = 300
): string {
  if (!url || !url.trim()) return "";
  let cleanUrl = url.trim();

  // Upgrade http to https for secure CDN delivery
  if (cleanUrl.startsWith("http://res.cloudinary.com")) {
    cleanUrl = cleanUrl.replace("http://res.cloudinary.com", "https://res.cloudinary.com");
  } else if (cleanUrl.startsWith("http://images.unsplash.com")) {
    cleanUrl = cleanUrl.replace("http://images.unsplash.com", "https://images.unsplash.com");
  }

  // Cloudinary: inject f_auto,q_auto,w_...,c_fill for instant WebP/AVIF delivery
  if (cleanUrl.includes("res.cloudinary.com") && cleanUrl.includes("/image/upload/")) {
    if (!cleanUrl.includes("/f_auto") && !cleanUrl.includes("/w_")) {
      return cleanUrl.replace(
        "/image/upload/",
        `/image/upload/f_auto,q_auto,w_${width},c_fill/`
      );
    }
    return cleanUrl;
  }

  // Unsplash: enforce w=..., q=75, auto=format
  if (cleanUrl.includes("images.unsplash.com")) {
    try {
      const u = new URL(cleanUrl);
      u.searchParams.set("w", String(width));
      u.searchParams.set("auto", "format");
      u.searchParams.set("fit", "crop");
      u.searchParams.set("q", "75");
      return u.toString();
    } catch {
      return cleanUrl;
    }
  }

  return cleanUrl;
}

/**
 * Resolves the category circular thumbnail image and featured image.
 * ONLY returns real featured images:
 * 1. Explicitly uploaded category image_url.
 * 2. Uploaded dish image within that category.
 * NO DUMMY IMAGES: returns empty string if no real image was added.
 */
export function getCategoryFoodImage(category?: {
  name?: string;
  image_url?: string | null;
  items?: Array<{ image_url?: string | null }>;
} | null): string {
  if (!category) return "";

  // 1. Explicitly uploaded category featured image
  if (category.image_url && category.image_url.trim().length > 0) {
    return category.image_url.trim();
  }

  // 2. Real uploaded dish photo in this category
  const itemWithImage = category.items?.find((i) => i.image_url && i.image_url.trim().length > 0);
  if (itemWithImage?.image_url) {
    return itemWithImage.image_url.trim();
  }

  // 3. NO DUMMY IMAGES: returns empty string so no fake/dummy Unsplash image is used
  return "";
}

/**
 * Resolves the primary food image for a dish:
 * 1. Returns uploaded custom dish photo if available.
 * 2. Uses category's real featured image if provided.
 * 3. NO DUMMY IMAGES: returns empty string if neither is uploaded.
 */
export function getDishFoodImage(
  item: { name?: string; image_url?: string | null },
  categoryName?: string,
  categoryFeaturedImage?: string
): string {
  if (item?.image_url && item.image_url.trim().length > 0) {
    return item.image_url.trim();
  }

  // If a category has a real featured image uploaded, display it on dishes under that category
  if (categoryFeaturedImage && categoryFeaturedImage.trim().length > 0) {
    return categoryFeaturedImage.trim();
  }

  return "";
}

/**
 * Cleans and sanitizes user-pasted image URLs:
 * 1. Strips accidental leading characters (e.g. "es.unhttps://..." -> "https://...")
 * 2. Unwraps Google Image search links (extracts real image from "google.com/imgres?imgurl=...")
 * 3. Converts Unsplash webpage links ("unsplash.com/photos/...") to direct image URLs
 */
export function cleanImageUrl(input: string | null | undefined): string {
  if (!input) return "";
  let url = input.trim();

  // 1. Strip accidental leading text before http:// or https:// (e.g. "es.unhttps://...")
  const httpsIdx = url.indexOf("https://");
  const httpIdx = url.indexOf("http://");
  if (httpsIdx > 0) {
    url = url.substring(httpsIdx);
  } else if (httpIdx > 0) {
    url = url.substring(httpIdx);
  }

  // 2. Unwrap Google Images redirect links
  if (url.includes("google.") && url.includes("/imgres")) {
    try {
      const parsed = new URL(url);
      const directImg = parsed.searchParams.get("imgurl");
      if (directImg) {
        return decodeURIComponent(directImg);
      }
    } catch {
      // ignore
    }
  }

  // 3. Convert Unsplash photo page links to direct image CDN links
  if (url.includes("unsplash.com/photos/")) {
    try {
      const parsed = new URL(url);
      const segments = parsed.pathname.split("/").filter(Boolean);
      const lastSegment = segments[segments.length - 1];
      if (lastSegment) {
        const parts = lastSegment.split("-");
        const photoId = parts[parts.length - 1] || lastSegment;
        return `https://images.unsplash.com/photo-${photoId}?auto=format&fit=crop&w=1200&q=80`;
      }
    } catch {
      // ignore
    }
  }

  return url;
}

/**
 * Returns true if the URL points to a webpage rather than a direct image asset.
 */
export function isKnownWebpageUrl(url: string | null | undefined): boolean {
  if (!url || !url.startsWith("http")) return false;
  if (url.includes("res.cloudinary.com")) return false;
  const lower = url.toLowerCase();
  return (
    lower.includes("istockphoto.com") ||
    lower.includes("shutterstock.com") ||
    lower.includes("gettyimages.com") ||
    lower.includes("unsplash.com/photos") ||
    lower.includes("pinterest.com") ||
    lower.includes("freepik.com") ||
    lower.includes("pexels.com/photo")
  );
}
