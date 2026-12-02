"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronUp,
  Flame,
  Plus,
  Trash2,
  Utensils,
} from "lucide-react";
import { CalorieRing } from "@/components/calorie-ring";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useTracker } from "@/context/tracker-context";

const CATEGORY_ORDER = ["Breakfast", "Lunch", "Dinner", "Snack"] as const;

export default function TodayPage() {
  const { meals, goals, totals, deleteMeal } = useTracker();
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const proteinPct =
    goals.dailyProtein > 0
      ? Math.round((totals.protein / goals.dailyProtein) * 100)
      : 0;
  const proteinBarWidth = Math.min(100, Math.max(0, proteinPct));
  const proteinRemaining = Math.max(0, goals.dailyProtein - totals.protein);
  const caloriesRemaining = goals.dailyCalories - totals.calories;

  const sortedMeals = [...meals].sort((a, b) => {
    const catDiff =
      CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category);
    if (catDiff !== 0) return catDiff;
    return a.time.localeCompare(b.time);
  });

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-4">
      {/* Compact mobile header — no hamburger menu */}
      <header className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-[#A1A1AA]">Wed, Dec 2</p>
          <h1 className="text-2xl font-bold tracking-tight text-[#FAFAFA]">
            Today
          </h1>
        </div>
        <Badge
          variant="outline"
          className="h-7 gap-1.5 rounded-full border-[#27272A] bg-[#18181B] px-3 text-xs font-semibold text-[#FAFAFA] tabular-nums"
        >
          <Flame className="size-3.5 text-[#10B981]" />
          <span>12d streak</span>
        </Badge>
      </header>

      {/* Calorie Ring Hero Card */}
      <Card className="py-5">
        <CardContent className="space-y-5">
          <CalorieRing
            consumed={totals.calories}
            target={goals.dailyCalories}
          />

          <div className="grid grid-cols-3 divide-x divide-[#27272A] rounded-xl border border-[#27272A] bg-[#09090B]/60 py-3 text-center">
            <div>
              <p className="text-[11px] font-medium text-[#A1A1AA]">Eaten</p>
              <p className="mt-0.5 text-base font-semibold text-[#10B981] tabular-nums">
                {totals.calories.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#A1A1AA]">Target</p>
              <p className="mt-0.5 text-base font-semibold text-[#FAFAFA] tabular-nums">
                {goals.dailyCalories.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#A1A1AA]">
                {caloriesRemaining >= 0 ? "Left" : "Over"}
              </p>
              <p
                className={`mt-0.5 text-base font-semibold tabular-nums ${
                  caloriesRemaining >= 0 ? "text-[#FAFAFA]" : "text-red-400"
                }`}
              >
                {Math.abs(caloriesRemaining).toLocaleString()}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Protein Progress Card */}
      <Card className="py-4">
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-[#8B5CF6]" />
              <span className="text-sm font-semibold text-[#FAFAFA]">
                Protein
              </span>
            </div>
            <div className="flex items-baseline gap-1.5 tabular-nums">
              <span className="text-lg font-bold text-[#FAFAFA]">
                {totals.protein}g
              </span>
              <span className="text-xs text-[#A1A1AA]">
                / {goals.dailyProtein}g
              </span>
              <span className="ml-1 rounded-full bg-[#8B5CF6]/15 px-2 py-0.5 text-[11px] font-semibold text-[#8B5CF6]">
                {proteinPct}%
              </span>
            </div>
          </div>

          {/* Crisp violet progress bar */}
          <div
            role="progressbar"
            aria-valuenow={totals.protein}
            aria-valuemin={0}
            aria-valuemax={goals.dailyProtein}
            aria-label="Daily protein progress"
            className="h-3 w-full overflow-hidden rounded-full bg-[#27272A]"
          >
            <div
              className="h-full rounded-full bg-[#8B5CF6] transition-[width] duration-500 ease-out"
              style={{ width: `${proteinBarWidth}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-[#A1A1AA] tabular-nums">
            <span>
              {proteinRemaining > 0
                ? `${proteinRemaining}g remaining today`
                : "Daily protein target hit"}
            </span>
            <span>
              {totals.carbs}g C · {totals.fat}g F
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Today's Meals Section */}
      <section className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight text-[#FAFAFA]">
              Today&apos;s Meals
            </h2>
            <span className="rounded-full border border-[#27272A] bg-[#18181B] px-2 py-0.5 text-[11px] font-medium text-[#A1A1AA] tabular-nums">
              {meals.length}
            </span>
          </div>
          <Link
            href="/log?quick=1"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#10B981] hover:text-[#10B981]/80"
          >
            <Plus className="size-3.5" />
            <span>Log meal</span>
          </Link>
        </div>

        {sortedMeals.length === 0 ? (
          <Card className="py-8">
            <CardContent className="flex flex-col items-center gap-3 text-center">
              <div className="flex size-11 items-center justify-center rounded-full bg-[#27272A] text-[#A1A1AA]">
                <Utensils className="size-5" />
              </div>
              <div>
                <p className="text-sm font-medium text-[#FAFAFA]">
                  No meals logged yet
                </p>
                <p className="mt-0.5 text-xs text-[#A1A1AA]">
                  Tap the + button below to log your first meal.
                </p>
              </div>
              <Link href="/log?quick=1">
                <Button className="mt-1 bg-[#10B981] font-semibold text-[#09090B] hover:bg-[#10B981]/90">
                  <Plus className="size-4" />
                  Add a Meal
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {sortedMeals.map((meal) => {
              const hasIngredients =
                Array.isArray(meal.ingredients) && meal.ingredients.length > 0;
              const isExpanded = Boolean(expandedIds[meal.id]);

              return (
                <Card key={meal.id} className="py-3">
                  <CardContent className="space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      {hasIngredients ? (
                        <button
                          type="button"
                          onClick={() => toggleExpand(meal.id)}
                          aria-expanded={isExpanded}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate text-sm font-medium text-[#FAFAFA]">
                            {meal.name}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA]">
                            <span className="rounded-md bg-[#27272A] px-1.5 py-0.5 text-[10px] font-medium text-[#FAFAFA]">
                              {meal.category}
                            </span>
                            <span className="tabular-nums">{meal.time}</span>
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#10B981]">
                              {meal.ingredients!.length} items
                              {isExpanded ? (
                                <ChevronUp className="size-3" />
                              ) : (
                                <ChevronDown className="size-3" />
                              )}
                            </span>
                          </div>
                        </button>
                      ) : (
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-[#FAFAFA]">
                            {meal.name}
                          </p>
                          <div className="mt-1 flex items-center gap-2 text-xs text-[#A1A1AA]">
                            <span className="rounded-md bg-[#27272A] px-1.5 py-0.5 text-[10px] font-medium text-[#FAFAFA]">
                              {meal.category}
                            </span>
                            <span className="tabular-nums">{meal.time}</span>
                          </div>
                        </div>
                      )}

                      <div className="flex items-center gap-2.5">
                        <div className="text-right tabular-nums">
                          <p className="text-sm font-semibold text-[#10B981]">
                            {meal.calories} kcal
                          </p>
                          <p className="text-xs font-medium text-[#8B5CF6]">
                            {meal.protein}g P
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteMeal(meal.id)}
                          aria-label={`Delete ${meal.name}`}
                          className="flex size-8 items-center justify-center rounded-lg text-[#A1A1AA] transition-colors hover:bg-[#27272A] hover:text-red-400"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>

                    {/* Expandable Ingredient Breakdown */}
                    {hasIngredients && isExpanded && (
                      <div className="divide-y divide-[#27272A]/80 rounded-xl border border-[#27272A] bg-[#121215]">
                        {meal.ingredients!.map((ing) => (
                          <div
                            key={ing.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-xs tabular-nums"
                          >
                            <p className="min-w-0 truncate text-[#FAFAFA]">
                              <span className="font-semibold text-[#A1A1AA]">
                                {ing.amountLabel}
                              </span>{" "}
                              {ing.name}
                            </p>
                            <div className="flex shrink-0 items-center gap-2">
                              <span className="font-semibold text-[#10B981]">
                                {ing.calories} kcal
                              </span>
                              <span className="text-[#27272A]">·</span>
                              <span className="font-medium text-[#8B5CF6]">
                                {ing.protein}g P
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
