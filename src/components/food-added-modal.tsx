"use client";

import Link from "next/link";
import { Check, Sparkles, X } from "lucide-react";
import {
  MEAL_IMAGE_CATALOG,
  resolveMealImage,
} from "@/lib/media-catalog";
import type { MealCategory } from "@/lib/types";

export interface AddedMealSummary {
  name: string;
  category: MealCategory;
  calories: number;
  protein: number;
  savedPreset?: boolean;
}

interface FoodAddedModalProps {
  meal: AddedMealSummary | null;
  onClose: () => void;
}

/**
 * Animated full-screen celebration modal replicating Figma 29:1331 ("Food Added!"):
 * Full-bleed food photography background + spring-pop card + bouncing lime check +
 * matching meal thumbnail + "Great, thanks!" CTA and floating rounded close button.
 */
export function FoodAddedModal({ meal, onClose }: FoodAddedModalProps) {
  if (!meal) return null;

  const mealVisual = resolveMealImage(meal.name, meal.category);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="food-added-title"
      className="animate-food-backdrop fixed inset-0 z-50 mx-auto flex max-w-md flex-col items-center justify-center overflow-hidden px-6"
    >
      {/* Full-bleed Food Photography Background matching Figma 29:1331 */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={MEAL_IMAGE_CATALOG.celebrationBg}
          alt=""
          className="h-full w-full scale-105 object-cover"
        />
        <div className="absolute inset-0 bg-[#111214]/45 backdrop-blur-[2px]" />
      </div>

      {/* Animated Floating Sparkles */}
      <div
        className="pointer-events-none absolute inset-x-0 top-1/4 flex justify-around"
        aria-hidden="true"
      >
        <Sparkles className="animate-confetti-sparkle size-6 text-[#FEF08A]" />
        <Sparkles
          className="animate-confetti-sparkle size-5 text-[#F97316]"
          style={{ animationDelay: "0.35s" }}
        />
        <Sparkles
          className="animate-confetti-sparkle size-6 text-[#84CC16]"
          style={{ animationDelay: "0.7s" }}
        />
      </div>

      {/* Spring-Pop Celebration Card matching Figma 29:1331 */}
      <div className="animate-food-card relative z-10 w-full rounded-[36px] bg-white p-6 text-center text-[#111214] shadow-[0_24px_64px_rgba(0,0,0,0.45)]">
        {/* Lime Green Check Square */}
        <div className="animate-food-check mx-auto flex size-14 items-center justify-center rounded-[16px] bg-[#ECFCCB] text-[#4D7C0F] shadow-sm">
          <Check className="size-7 stroke-[3]" />
        </div>

        <h2
          id="food-added-title"
          className="mt-4 text-[30px] leading-tight font-bold tracking-tight text-[#111214]"
        >
          Food Added!
        </h2>
        <p className="mx-auto mt-1.5 max-w-[250px] text-sm font-medium text-[#676C75]">
          You have successfully added a meal to your diet schedule
        </p>

        {/* Logged Meal Dish Preview Strip */}
        <div className="mt-4 flex items-center gap-3 rounded-[20px] bg-[#F3F3F4] p-2.5 text-left">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={mealVisual.src}
            alt={mealVisual.alt}
            className="size-13 shrink-0 rounded-[14px] bg-white object-cover shadow-xs"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-[#111214]">
              {meal.name}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-[#F97316] tabular-nums">
              +{meal.calories} kcal · +{meal.protein}g protein
            </p>
            {meal.savedPreset && (
              <p className="text-[10px] font-semibold text-[#15803D]">
                Saved to Frequent Meals
              </p>
            )}
          </div>
        </div>

        <div className="mt-5 space-y-2">
          <button
            type="button"
            onClick={onClose}
            className="flex h-13 w-full items-center justify-center gap-2 rounded-[16px] bg-[#111214] px-5 text-base font-semibold text-white transition-all hover:bg-[#27292E] active:scale-[0.98]"
          >
            <span>Great, thanks!</span>
            <Check className="size-5 stroke-[2.5]" />
          </button>

          <Link
            href="/"
            onClick={onClose}
            className="block py-1.5 text-xs font-semibold text-[#F97316] hover:underline"
          >
            View on Today Dashboard →
          </Link>
        </div>
      </div>

      {/* Floating White Rounded-Square Close Button matching Figma 29:1331 */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close food added celebration"
        className="relative z-10 mt-6 flex size-14 items-center justify-center rounded-[20px] bg-white text-[#111214] shadow-xl transition-transform hover:scale-105 active:scale-95"
      >
        <X className="size-6 stroke-[2.2]" />
      </button>
    </div>
  );
}
