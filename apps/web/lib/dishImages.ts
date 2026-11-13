/**
 * High-quality, appetizing food imagery catalog & smart image resolver.
 * Ensures diners always see delicious, mouth-watering food visuals
 * on customer menus and modals, even before a cafe owner uploads a custom dish photo.
 */

export const DEFAULT_FOOD_FALLBACK =
  "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=350&auto=format&fit=crop&q=75";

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
    name: "Steamed Momos / Dim Sum",
    url: "https://images.unsplash.com/photo-1541696432-82c6da8ce7bf?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Loaded Cheesy Nachos",
    url: "https://images.unsplash.com/photo-1513456852971-30c0b8199d4d?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Fresh Fruit Mojito",
    url: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Rich Belgian Chocolate Sundae",
    url: "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=600&auto=format&fit=crop&q=80",
  },
];

interface FoodKeywordMapping {
  keywords: string[];
  imageUrl: string;
}

const FOOD_KEYWORD_CATALOG: FoodKeywordMapping[] = [
  // Cold coffee & iced specialty beverages
  {
    keywords: [
      "cold coffee",
      "iced coffee",
      "iced latte",
      "frappe",
      "frappuccino",
      "cold brew",
      "iced americano",
      "coled coffee",
    ],
    imageUrl:
      "https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?w=350&auto=format&fit=crop&q=75",
  },
  // Hot coffee drinks
  {
    keywords: [
      "coffee",
      "latte",
      "cappuccino",
      "espresso",
      "mocha",
      "americano",
      "macchiato",
      "flat white",
    ],
    imageUrl:
      "https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=350&auto=format&fit=crop&q=75",
  },
  // Shakes & Thickshakes
  {
    keywords: [
      "shake",
      "milkshake",
      "thickshake",
      "oreo shake",
      "chocolate shake",
      "kitkat shake",
      "vanilla shake",
      "strawberry shake",
    ],
    imageUrl:
      "https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=350&auto=format&fit=crop&q=75",
  },
  // Smoothies
  {
    keywords: ["smoothie", "fruit smoothie", "berry smoothie", "mango smoothie", "acai"],
    imageUrl:
      "https://images.unsplash.com/photo-1553530666-ba11a7da3888?w=350&auto=format&fit=crop&q=75",
  },
  // Ice cream & sundaes
  {
    keywords: [
      "ice cream",
      "icecream",
      "sundae",
      "gelato",
      "scoop",
      "falooda",
      "kulfi",
      "cornetto",
    ],
    imageUrl:
      "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=350&auto=format&fit=crop&q=75",
  },
  // Pizza
  {
    keywords: [
      "pizza",
      "margherita",
      "pepperoni",
      "farmhouse",
      "paneer pizza",
      "calzone",
      "cheese burst",
    ],
    imageUrl:
      "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=350&auto=format&fit=crop&q=75",
  },
  // Burgers
  {
    keywords: [
      "burger",
      "cheeseburger",
      "veg burger",
      "chicken burger",
      "slider",
      "whopper",
      "crispy burger",
    ],
    imageUrl:
      "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=350&auto=format&fit=crop&q=75",
  },
  // Sandwiches & Paninis
  {
    keywords: [
      "sandwich",
      "toast",
      "panini",
      "grilled cheese",
      "club sandwich",
      "subway",
      "bombay sandwich",
    ],
    imageUrl:
      "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=350&auto=format&fit=crop&q=75",
  },
  // Maggi & Noodles
  {
    keywords: [
      "maggi",
      "maggie",
      "noodle",
      "noodles",
      "ramen",
      "chowmein",
      "hakka",
      "schezwan noodle",
    ],
    imageUrl:
      "https://images.unsplash.com/photo-1612927601601-6638404737ce?w=350&auto=format&fit=crop&q=75",
  },
  // Pastas
  {
    keywords: [
      "pasta",
      "spaghetti",
      "penne",
      "alfredo",
      "arrabbiata",
      "macaroni",
      "mac and cheese",
      "lasagna",
      "fusilli",
    ],
    imageUrl:
      "https://images.unsplash.com/photo-1551183053-bf91a1d81141?w=350&auto=format&fit=crop&q=75",
  },
  // Fries & Finger snacks
  {
    keywords: [
      "fries",
      "french fries",
      "peri peri fries",
      "cheese fries",
      "wedges",
      "finger chips",
      "nuggets",
    ],
    imageUrl:
      "https://images.unsplash.com/photo-1576107232684-1279f3908594?w=350&auto=format&fit=crop&q=75",
  },
  // Garlic Bread & Breads
  {
    keywords: ["garlic bread", "bruschetta", "cheesy garlic bread", "toast", "croissant"],
    imageUrl:
      "https://images.unsplash.com/photo-1619895092538-128341789043?w=350&auto=format&fit=crop&q=75",
  },
  // Momos & Dim Sum
  {
    keywords: [
      "momo",
      "momos",
      "dimsum",
      "dumpling",
      "fried momo",
      "steamed momo",
      "tandoori momo",
    ],
    imageUrl:
      "https://images.unsplash.com/photo-1541696432-82c6da8ce7bf?w=350&auto=format&fit=crop&q=75",
  },
  // Nachos & Mexican
  {
    keywords: ["nacho", "nachos", "taco", "tacos", "quesadilla", "burrito", "mexican"],
    imageUrl:
      "https://images.unsplash.com/photo-1513456852971-30c0b8199d4d?w=350&auto=format&fit=crop&q=75",
  },
  // Biryani & Rice
  {
    keywords: ["biryani", "rice", "pulao", "fried rice", "khichdi"],
    imageUrl:
      "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=350&auto=format&fit=crop&q=75",
  },
  // Cold Drinks, Mojitos, Sodas, Mocktails & Juices
  {
    keywords: [
      "cold drink",
      "mojito",
      "mocktail",
      "cocktail",
      "soda",
      "lemonade",
      "juice",
      "drink",
      "beverage",
      "cooler",
      "ice tea",
      "iced tea",
    ],
    imageUrl:
      "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=350&auto=format&fit=crop&q=75",
  },
  // Hot Tea / Chai
  {
    keywords: ["tea", "chai", "masala chai", "green tea", "ginger tea"],
    imageUrl:
      "https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=350&auto=format&fit=crop&q=75",
  },
  // Desserts, Cakes & Pastries
  {
    keywords: [
      "dessert",
      "cake",
      "pastry",
      "brownie",
      "waffle",
      "pancake",
      "donut",
      "cheesecake",
      "sweet",
      "lava cake",
    ],
    imageUrl:
      "https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=350&auto=format&fit=crop&q=75",
  },
  // Salads & Bowls
  {
    keywords: ["salad", "healthy", "bowl", "greens", "caesar"],
    imageUrl:
      "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=350&auto=format&fit=crop&q=75",
  },
  // Starters & Appetizers
  {
    keywords: ["starter", "appetizer", "snack", "roll", "wrap", "paneer tikka", "spring roll"],
    imageUrl:
      "https://images.unsplash.com/photo-1541529086526-db283c563270?w=350&auto=format&fit=crop&q=75",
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
  if (!url || !url.trim()) return DEFAULT_FOOD_FALLBACK;
  const cleanUrl = url.trim();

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

  // Unsplash: enforce w=300, q=75, auto=format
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
 * Resolves the primary food image for a dish:
 * 1. Returns uploaded custom dish photo if available.
 * 2. Uses category's featured image if provided.
 * 3. Matches dish name against curated food catalog.
 * 4. Matches category name against curated food catalog.
 * 5. Falls back to universal appetizing cafe dish.
 */
export function getDishFoodImage(
  item: { name?: string; image_url?: string | null },
  categoryName?: string,
  categoryFeaturedImage?: string
): string {
  if (item?.image_url && item.image_url.trim().length > 0) {
    return item.image_url.trim();
  }

  // If a category featured image exists, use it so all dishes under the category have the matching photo!
  if (categoryFeaturedImage && categoryFeaturedImage.trim().length > 0) {
    return categoryFeaturedImage.trim();
  }

  const dishName = (item?.name || "").toLowerCase();
  const catName = (categoryName || "").toLowerCase();

  // 1. Try matching dish name first for specific accuracy (e.g. "Cold Coffee with Icecream")
  for (const entry of FOOD_KEYWORD_CATALOG) {
    for (const kw of entry.keywords) {
      if (dishName.includes(kw)) {
        return entry.imageUrl;
      }
    }
  }

  // 2. Try matching category name (e.g. category "Cold coffee" containing a dish named "Hehe" or "fd")
  if (catName) {
    for (const entry of FOOD_KEYWORD_CATALOG) {
      for (const kw of entry.keywords) {
        if (catName.includes(kw)) {
          return entry.imageUrl;
        }
      }
    }
  }

  return DEFAULT_FOOD_FALLBACK;
}

/**
 * Resolves the category circular thumbnail image and featured image.
 */
export function getCategoryFoodImage(category: {
  name: string;
  items?: Array<{ image_url?: string | null }>;
}): string {
  const itemWithImage = category.items?.find((i) => i.image_url && i.image_url.trim().length > 0);
  if (itemWithImage?.image_url) {
    return itemWithImage.image_url.trim();
  }

  return getDishFoodImage({ name: "" }, category.name);
}
