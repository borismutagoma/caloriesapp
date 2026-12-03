import type { AppTheme, MealCategory } from "@/lib/types";

export interface PresetAvatar {
  id: string;
  name: string;
  src: string;
  gradient: string;
}

export const PRESET_AVATARS: PresetAvatar[] = [
  {
    id: "bunny",
    name: "Orange Bunny",
    src: "/avatars/avatar-bunny.png",
    gradient: "from-[#F97316] to-[#FCC199]",
  },
  {
    id: "wolf",
    name: "Beanie Wolf",
    src: "/avatars/avatar-wolf.png",
    gradient: "from-[#393C43] to-[#9EA0A5]",
  },
  {
    id: "cat",
    name: "Studio Cat",
    src: "/avatars/avatar-cat.png",
    gradient: "from-[#2563EB] to-[#93C5FD]",
  },
  {
    id: "bear",
    name: "Runner Bear",
    src: "/avatars/avatar-bear.jpg",
    gradient: "from-[#EA580C] to-[#FDBA74]",
  },
  {
    id: "athlete",
    name: "Track Pro",
    src: "/avatars/avatar-athlete.svg",
    gradient: "from-[#2563EB] to-[#60A5FA]",
  },
  {
    id: "zen",
    name: "Beats Panda",
    src: "/avatars/avatar-zen.svg",
    gradient: "from-[#16A34A] to-[#86EFAC]",
  },
];

export const MEAL_IMAGE_CATALOG = {
  breakfast: "/meals/avocado-dish.png",
  lunch: "/meals/lunch-salad.png",
  dinner: "/meals/dinner-chicken.jpg",
  snack: "/meals/snack-yogurt.jpg",
  avocado: "/meals/avocado-dish.png",
  celebrationBg: "/figma/food-added-bg.png",
} as const;

export function resolveMealImage(
  mealName: string,
  category: MealCategory
): { src: string; alt: string } {
  const lower = mealName.toLowerCase();

  if (/\b(avocado|guac|toast)\b/.test(lower)) {
    return { src: MEAL_IMAGE_CATALOG.avocado, alt: mealName || "Avocado dish" };
  }
  if (/\b(salad|greens|lettuce|veggie|vegetable|egg|eggs|omelet)\b/.test(lower)) {
    return { src: MEAL_IMAGE_CATALOG.lunch, alt: mealName || "Fresh salad" };
  }
  if (
    /\b(chicken|turkey|beef|steak|salmon|fish|tuna|rice|pasta|quinoa|protein bowl)\b/.test(
      lower
    )
  ) {
    return { src: MEAL_IMAGE_CATALOG.dinner, alt: mealName || "Protein plate" };
  }
  if (
    /\b(oat|oats|oatmeal|pancake|cereal|granola|banana|milk|bread|honey|breakfast)\b/.test(
      lower
    )
  ) {
    return {
      src: MEAL_IMAGE_CATALOG.breakfast,
      alt: mealName || "Breakfast bowl",
    };
  }
  if (
    /\b(yogurt|parfait|berry|berries|strawberry|smoothie|shake|bar|snack|fruit|nuts|almond)\b/.test(
      lower
    )
  ) {
    return { src: MEAL_IMAGE_CATALOG.snack, alt: mealName || "Healthy snack" };
  }

  switch (category) {
    case "Breakfast":
      return {
        src: MEAL_IMAGE_CATALOG.breakfast,
        alt: mealName || "Breakfast meal",
      };
    case "Lunch":
      return { src: MEAL_IMAGE_CATALOG.lunch, alt: mealName || "Lunch meal" };
    case "Dinner":
      return { src: MEAL_IMAGE_CATALOG.dinner, alt: mealName || "Dinner meal" };
    case "Snack":
    default:
      return { src: MEAL_IMAGE_CATALOG.snack, alt: mealName || "Snack" };
  }
}

export interface ThemeOption {
  id: AppTheme;
  name: string;
  subtitle: string;
  swatches: [string, string, string];
}

export const APP_THEMES: ThemeOption[] = [
  {
    id: "light",
    name: "Sandow Light",
    subtitle: "Crisp white + Pulse Orange",
    swatches: ["#FFFFFF", "#111214", "#F97316"],
  },
  {
    id: "dark",
    name: "Sandow Dark",
    subtitle: "Charcoal + Pulse Orange",
    swatches: ["#111214", "#1D1F25", "#F97316"],
  },
  {
    id: "midnight",
    name: "Midnight Pro",
    subtitle: "Deep Navy + Electric Blue",
    swatches: ["#18192A", "#242538", "#2563EB"],
  },
];

export const THEME_CSS_VARS: Record<AppTheme, Record<string, string>> = {
  light: {
    "--app-outer-bg": "#ECEEF2",
    "--app-bg": "#FFFFFF",
    "--app-surface": "#F3F3F4",
    "--app-surface-elevated": "#FFFFFF",
    "--app-ink": "#111214",
    "--app-ink-muted": "#676C75",
    "--app-border": "#E6E7EA",
    "--app-header-bg": "#111214",
    "--app-dock-bg": "rgba(255, 255, 255, 0.96)",
  },
  dark: {
    "--app-outer-bg": "#090A0C",
    "--app-bg": "#111214",
    "--app-surface": "#1D1F25",
    "--app-surface-elevated": "#252830",
    "--app-ink": "#FFFFFF",
    "--app-ink-muted": "#9EA0A5",
    "--app-border": "rgba(255, 255, 255, 0.1)",
    "--app-header-bg": "#1B1D23",
    "--app-dock-bg": "rgba(27, 29, 35, 0.96)",
  },
  midnight: {
    "--app-outer-bg": "#111221",
    "--app-bg": "#18192A",
    "--app-surface": "#242538",
    "--app-surface-elevated": "#2B2D45",
    "--app-ink": "#FFFFFF",
    "--app-ink-muted": "#A5A8C2",
    "--app-border": "rgba(255, 255, 255, 0.1)",
    "--app-header-bg": "#20223A",
    "--app-dock-bg": "rgba(35, 36, 55, 0.96)",
  },
};

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

export function validateAvatarUpload(file: {
  size: number;
  type: string;
}): { valid: true } | { valid: false; error: string } {
  if (!ALLOWED_AVATAR_TYPES.has(file.type.toLowerCase())) {
    return {
      valid: false,
      error: "Please upload a JPG, PNG, or WebP image.",
    };
  }
  if (file.size > MAX_AVATAR_BYTES) {
    return {
      valid: false,
      error: "Image must be 5 MB or smaller.",
    };
  }
  return { valid: true };
}
