import type { MealCategory, MealIngredient } from "@/lib/types";

export type FoodEmblemId =
  | "egg"
  | "milk"
  | "bread"
  | "chicken"
  | "fish"
  | "beef"
  | "rice"
  | "pasta"
  | "salad"
  | "avocado"
  | "yogurt"
  | "oats"
  | "fruit"
  | "burger"
  | "pizza"
  | "wrap"
  | "shake"
  | "honey"
  | "plate";

interface EmblemRule {
  id: FoodEmblemId;
  pattern: RegExp;
}

/**
 * Bilingual (English + French) ingredient-to-emblem matcher.
 * Ordered so signature dishes (burger, pizza, tacos, eggs, chicken, salmon) surface cleanly first.
 */
const EMBLEM_RULES: EmblemRule[] = [
  {
    id: "burger",
    pattern: /\b(burger|big mac|whopper|giant|hamburger|mcchicken|cheeseburger)\b/i,
  },
  {
    id: "pizza",
    pattern: /\b(pizza|margherita|pepperoni|calzone)\b/i,
  },
  {
    id: "wrap",
    pattern: /\b(tacos|o'tacos|wrap|burrito|kebab|boxmaster|fajita|quesadilla|sub)\b/i,
  },
  {
    id: "egg",
    pattern: /\b(egg|eggs|oeuf|oeufs|œuf|œufs|omelet|omelette|scrambled|brouill[eé]s?)\b/i,
  },
  {
    id: "bread",
    pattern: /\b(bread|pain|toast|baguette|croissant|sandwich|brioche|bagel|tartine)\b/i,
  },
  {
    id: "milk",
    pattern: /\b(milk|lait|latte|cappuccino|coffee|caf[eé])\b/i,
  },
  {
    id: "chicken",
    pattern: /\b(chicken|poulet|turkey|dinde|tenders|nuggets|pollo|poultry|volaille|peri-peri)\b/i,
  },
  {
    id: "fish",
    pattern: /\b(salmon|saumon|tuna|thon|fish|poisson|pok[eé]|sushi|shrimp|crevette|cod|cabillaud)\b/i,
  },
  {
    id: "beef",
    pattern: /\b(beef|steak|b[oœ]uf|boeuf|viande|meat|pork|porc|lamb|agneau)\b/i,
  },
  {
    id: "rice",
    pattern: /\b(rice|riz|risotto|quinoa|couscous|bulgur)\b/i,
  },
  {
    id: "pasta",
    pattern: /\b(pasta|p[aâ]tes|spaghetti|penne|noodles|nouilles|macaroni|lasagna|lasagne|ramen)\b/i,
  },
  {
    id: "avocado",
    pattern: /\b(avocado|avocat|guac|guacamole)\b/i,
  },
  {
    id: "salad",
    pattern: /\b(salad|salade|greens|lettuce|laitue|broccoli|brocoli|spinach|[eé]pinards?|veggie|vegetable|l[eé]gumes?|tomato|tomate|cucumber|concombre)\b/i,
  },
  {
    id: "yogurt",
    pattern: /\b(yogurt|yaourt|skyr|fromage blanc|cottage|parfait|cheese|fromage)\b/i,
  },
  {
    id: "oats",
    pattern: /\b(oat|oats|oatmeal|avoine|flocon|pancake|cereal|c[eé]r[eé]ales?|granola|muesli|porridge)\b/i,
  },
  {
    id: "shake",
    pattern: /\b(whey|shake|smoothie|protein shake|shaker)\b/i,
  },
  {
    id: "fruit",
    pattern: /\b(banana|banane|apple|pomme|berry|berries|fraise|strawberry|blueberry|myrtille|fruit|orange|mango|mangue|pear|poire)\b/i,
  },
  {
    id: "honey",
    pattern: /\b(honey|miel|peanut butter|beurre de cacahu[eè]te|jam|confiture|syrup|sirop|almond|amande|nuts|noix)\b/i,
  },
];

export interface MealVisualResolution {
  emblems: FoodEmblemId[];
  tintClass: string;
  label: string;
}

const CATEGORY_TINTS: Record<MealCategory, string> = {
  Breakfast:
    "bg-[#FFF7ED] dark:bg-[#F97316]/15 border-[#F97316]/20",
  Lunch:
    "bg-[#EFF6FF] dark:bg-[#2563EB]/15 border-[#2563EB]/20",
  Dinner:
    "bg-[#F3F4F6] dark:bg-white/10 border-[var(--app-border)]",
  Snack:
    "bg-[#F7FEE7] dark:bg-[#84CC16]/15 border-[#84CC16]/25",
};

const CATEGORY_FALLBACK_EMBLEM: Record<MealCategory, FoodEmblemId> = {
  Breakfast: "egg",
  Lunch: "salad",
  Dinner: "chicken",
  Snack: "yogurt",
};

/**
 * Resolves 1–3 ingredient-matched food emblems from the meal name and its ingredients list.
 * Example: "Milk, bread, eggs" -> ["egg", "bread", "milk"].
 */
export function resolveMealEmblems(
  mealName: string,
  category: MealCategory,
  ingredients?: Pick<MealIngredient, "name">[]
): MealVisualResolution {
  const combined = [
    mealName,
    ...(ingredients?.map((i) => i.name) ?? []),
  ]
    .filter(Boolean)
    .join(" ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/œ/gi, "oe");

  const matched: FoodEmblemId[] = [];
  for (const rule of EMBLEM_RULES) {
    if (rule.pattern.test(combined)) {
      matched.push(rule.id);
      if (matched.length === 3) break;
    }
  }

  const emblems =
    matched.length > 0
      ? matched
      : [CATEGORY_FALLBACK_EMBLEM[category] ?? "plate"];

  return {
    emblems,
    tintClass: CATEGORY_TINTS[category] ?? CATEGORY_TINTS.Dinner,
    label: mealName || `${category} meal`,
  };
}
