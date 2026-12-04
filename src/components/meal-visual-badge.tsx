"use client";

import {
  type FoodEmblemId,
  resolveMealEmblems,
} from "@/lib/meal-visuals";
import type { MealCategory, MealIngredient } from "@/lib/types";

interface MealVisualBadgeProps {
  mealName: string;
  category: MealCategory;
  ingredients?: Pick<MealIngredient, "name">[];
  size?: "sm" | "md" | "lg";
}

function FoodEmblemSvg({
  id,
  className,
}: {
  id: FoodEmblemId;
  className?: string;
}) {
  switch (id) {
    case "egg":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path
            d="M24 7C14 7 8 15 9 25c1 8 6 15 16 15 11 0 16-7 15-16C39 14 33 7 24 7z"
            fill="#FFFFFF"
            stroke="#E5E7EB"
            strokeWidth="2"
          />
          <circle cx="25" cy="24" r="8.5" fill="#F59E0B" />
          <circle cx="22.5" cy="21.5" r="2.3" fill="#FEF3C7" />
        </svg>
      );
    case "milk":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path
            d="M17 10h14l2 6v23a2 2 0 0 1-2 2H17a2 2 0 0 1-2-2V16l2-6z"
            fill="#FFFFFF"
            stroke="#93C5FD"
            strokeWidth="2"
          />
          <path d="M17 10h14v4H17z" fill="#3B82F6" />
          <rect x="17" y="21" width="14" height="10" rx="2" fill="#DBEAFE" />
          <circle cx="24" cy="26" r="3" fill="#2563EB" />
        </svg>
      );
    case "bread":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path
            d="M12 20c-3 0-4-4-2-7 3-4 8-5 14-5s11 1 14 5c2 3 1 7-2 7v16a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3V20z"
            fill="#D97706"
          />
          <path
            d="M15 21c-2 0-2.5-2.5-1-4.5 2-2.5 6-3.5 10-3.5s8 1 10 3.5c1.5 2 1 4.5-1 4.5v13a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 15 34V21z"
            fill="#FEF3C7"
          />
          <circle cx="21" cy="24" r="1.4" fill="#D97706" opacity="0.55" />
          <circle cx="28" cy="28" r="1.4" fill="#D97706" opacity="0.55" />
        </svg>
      );
    case "chicken":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path
            d="M32 10c6 2 8 9 5 15-3 6-10 9-16 8l-5 5c-1.5 1.5-4 1.5-5.5 0s-1.5-4 0-5.5l5-5c-1-6 2-13 8-16 3-1.5 6-2 8.5-1.5z"
            fill="#EA580C"
          />
          <path
            d="M16 32l-4 4a2.5 2.5 0 1 1-3.5-3.5l4-4"
            fill="#FEF3C7"
            stroke="#E5E7EB"
            strokeWidth="1.5"
          />
          <ellipse cx="29" cy="19" rx="4" ry="2.2" transform="rotate(-35 29 19)" fill="#FDBA74" />
        </svg>
      );
    case "fish":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path
            d="M10 24c4-8 14-12 22-8l7-5v26l-7-5c-8 4-18 0-22-8z"
            fill="#FB7185"
          />
          <path
            d="M17 20c3 2 3 6 0 8M23 18c3 3 3 9 0 12M29 19c2.5 2.5 2.5 7.5 0 10"
            stroke="#FFE4E6"
            strokeWidth="2"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="15" cy="22" r="1.6" fill="#111214" />
        </svg>
      );
    case "beef":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path
            d="M11 26c0-9 7-15 16-14 7 1 12 6 11 13-1 8-8 12-17 12-6 0-10-4-10-11z"
            fill="#B91C1C"
          />
          <path
            d="M15 26c0-6 5-10 11-9.5 5 .5 8 4 7.5 8.5-.5 5-5 8-11 8-4.5 0-7.5-2.5-7.5-7z"
            fill="#EF4444"
          />
          <circle cx="28" cy="23" r="3" fill="#FEE2E2" />
        </svg>
      );
    case "rice":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path
            d="M10 24c1-7 7-12 14-12s13 5 14 12H10z"
            fill="#FFFFFF"
            stroke="#E5E7EB"
            strokeWidth="2"
          />
          <path d="M8 24h32c0 9-6 15-16 15S8 33 8 24z" fill="#1F2937" />
          <rect x="18" y="38" width="12" height="3" rx="1.5" fill="#111214" />
          <circle cx="20" cy="18" r="1.3" fill="#D1D5DB" />
          <circle cx="27" cy="17" r="1.3" fill="#D1D5DB" />
          <circle cx="24" cy="21" r="1.3" fill="#D1D5DB" />
        </svg>
      );
    case "pasta":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <ellipse cx="24" cy="28" rx="15" ry="9" fill="#FDE047" />
          <path
            d="M13 27c4-5 18-5 22 0M15 31c5-4 13-4 18 0"
            stroke="#CA8A04"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
          <circle cx="24" cy="23" r="5" fill="#DC2626" />
          <path d="M22 18c2-3 5-3 6-1" stroke="#16A34A" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "salad":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <circle cx="18" cy="21" r="7" fill="#22C55E" />
          <circle cx="29" cy="20" r="7.5" fill="#16A34A" />
          <circle cx="24" cy="17" r="6" fill="#84CC16" />
          <circle cx="22" cy="21" r="2.6" fill="#EF4444" />
          <circle cx="30" cy="22" r="2.2" fill="#EF4444" />
          <path d="M9 24h30c0 9-6 15-15 15S9 33 9 24z" fill="#374151" />
        </svg>
      );
    case "avocado":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path
            d="M24 7c-7 0-13 11-13 21a13 13 0 0 0 26 0C37 18 31 7 24 7z"
            fill="#15803D"
          />
          <path
            d="M24 11c-5 0-9.5 9-9.5 17a9.5 9.5 0 0 0 19 0C33.5 20 29 11 24 11z"
            fill="#BEF264"
          />
          <circle cx="24" cy="28" r="5.5" fill="#92400E" />
        </svg>
      );
    case "yogurt":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M12 19h24l-3 18a3 3 0 0 1-3 2H18a3 3 0 0 1-3-2l-3-18z" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="2" />
          <rect x="10" y="15" width="28" height="5" rx="2.5" fill="#60A5FA" />
          <circle cx="20" cy="13" r="3" fill="#EC4899" />
          <circle cx="27" cy="13" r="2.8" fill="#6366F1" />
        </svg>
      );
    case "oats":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <ellipse cx="24" cy="31" rx="14" ry="5" fill="#D97706" />
          <ellipse cx="24" cy="26" rx="14" ry="5" fill="#F59E0B" />
          <ellipse cx="24" cy="21" rx="13" ry="4.5" fill="#FBBF24" />
          <rect x="20" y="15" width="8" height="4" rx="1.5" fill="#FEF3C7" />
        </svg>
      );
    case "fruit":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path
            d="M24 16c-7-3-14 3-14 11 0 8 6 13 11 13 2 0 3-.8 3-.8s1 .8 3 .8c5 0 11-5 11-13 0-8-7-14-14-11z"
            fill="#EF4444"
          />
          <path d="M24 15c0-4 2-6 5-7" stroke="#78350F" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <ellipse cx="29" cy="12" rx="4" ry="2.2" transform="rotate(-25 29 12)" fill="#22C55E" />
        </svg>
      );
    case "burger":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M10 22c0-8 6-12 14-12s14 4 14 12H10z" fill="#F59E0B" />
          <rect x="9" y="23" width="30" height="3.5" rx="1.5" fill="#22C55E" />
          <rect x="9" y="27" width="30" height="5" rx="2.5" fill="#78350F" />
          <path d="M11 33h26v3a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4v-3z" fill="#D97706" />
        </svg>
      );
    case "pizza":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M24 9L39 36c-9 4-21 4-30 0L24 9z" fill="#FACC15" />
          <path d="M9 36c9 4 21 4 30 0l-2-4c-8 3-18 3-26 0l-2 4z" fill="#D97706" />
          <circle cx="24" cy="21" r="2.6" fill="#DC2626" />
          <circle cx="19" cy="29" r="2.6" fill="#DC2626" />
          <circle cx="29" cy="28" r="2.6" fill="#DC2626" />
        </svg>
      );
    case "wrap":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path
            d="M11 31c0-10 7-17 16-17s11 6 11 14c0 6-4 9-10 9H15c-2.5 0-4-2.5-4-6z"
            fill="#FDE68A"
            stroke="#D97706"
            strokeWidth="2"
          />
          <circle cx="17" cy="22" r="3" fill="#22C55E" />
          <circle cx="23" cy="20" r="2.8" fill="#EF4444" />
          <circle cx="29" cy="22" r="2.8" fill="#EA580C" />
        </svg>
      );
    case "shake":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M15 16h18l-2 23a2 2 0 0 1-2 2H19a2 2 0 0 1-2-2l-2-23z" fill="#2563EB" />
          <rect x="13" y="12" width="22" height="5" rx="2.5" fill="#111214" />
          <rect x="20" y="8" width="8" height="4" rx="1.5" fill="#F97316" />
          <path d="M23 23l-3 6h4l-1 5 5-7h-4l1-4z" fill="#FFFFFF" />
        </svg>
      );
    case "honey":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <rect x="14" y="16" width="20" height="22" rx="6" fill="#F59E0B" />
          <rect x="16" y="11" width="16" height="5" rx="2" fill="#78350F" />
          <rect x="18" y="23" width="12" height="8" rx="2" fill="#FEF3C7" />
        </svg>
      );
    case "plate":
    default:
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="15" fill="#FFFFFF" stroke="#D1D5DB" strokeWidth="2.5" />
          <circle cx="24" cy="24" r="10" fill="#F97316" opacity="0.2" />
          <circle cx="24" cy="24" r="4" fill="#F97316" />
        </svg>
      );
  }
}

/**
 * Smart ingredient-matched visual tile for any meal.
 * Renders a centered emblem for 1 food match, or a neat 2–3 emblem collage for multi-item meals
 * (e.g. "Milk, bread, eggs" displays Egg + Bread + Milk emblems together).
 */
export function MealVisualBadge({
  mealName,
  category,
  ingredients,
  size = "lg",
}: MealVisualBadgeProps) {
  const { emblems, tintClass, label } = resolveMealEmblems(
    mealName,
    category,
    ingredients
  );

  const boxSize =
    size === "sm"
      ? "size-11 rounded-[14px]"
      : size === "md"
        ? "size-13 rounded-[14px]"
        : "size-24 rounded-[18px]";

  const singleIconSize =
    size === "sm" ? "size-7" : size === "md" ? "size-9" : "size-15";

  const multiIconSize =
    size === "sm" ? "size-5" : size === "md" ? "size-6" : "size-10";

  return (
    <div
      role="img"
      aria-label={label}
      data-emblems={emblems.join(",")}
      className={`relative flex shrink-0 items-center justify-center overflow-hidden border shadow-xs ${boxSize} ${tintClass}`}
    >
      {emblems.length === 1 && (
        <FoodEmblemSvg id={emblems[0]} className={singleIconSize} />
      )}

      {emblems.length === 2 && (
        <div className="flex items-center justify-center -space-x-2">
          <FoodEmblemSvg
            id={emblems[0]}
            className={`${multiIconSize} -rotate-6 drop-shadow-xs`}
          />
          <FoodEmblemSvg
            id={emblems[1]}
            className={`${multiIconSize} rotate-6 drop-shadow-xs`}
          />
        </div>
      )}

      {emblems.length >= 3 && (
        <div className="flex flex-col items-center justify-center -space-y-2">
          <FoodEmblemSvg
            id={emblems[0]}
            className={`${multiIconSize} z-10 drop-shadow-xs`}
          />
          <div className="flex items-center justify-center -space-x-1.5">
            <FoodEmblemSvg
              id={emblems[1]}
              className={`${multiIconSize} -rotate-6 drop-shadow-xs`}
            />
            <FoodEmblemSvg
              id={emblems[2]}
              className={`${multiIconSize} rotate-6 drop-shadow-xs`}
            />
          </div>
        </div>
      )}
    </div>
  );
}
