"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Droplets,
  Flame,
  Minus,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Utensils,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useTracker } from "@/context/tracker-context";
import { resolveMealImage } from "@/lib/media-catalog";
import {
  computeDailyNutritionScore,
  computeHydrationProgress,
  computeMacroBreakdown,
  computeMacroProgress,
} from "@/lib/nutrition-utils";
import type { MealCategory } from "@/lib/types";

type CategoryFilter = "all" | "hydration" | "macros" | "meals";

const CATEGORY_BADGE_STYLES: Record<MealCategory, string> = {
  Breakfast: "bg-[#FFF7ED] text-[#C2410C] dark:bg-[#F97316]/20 dark:text-[#FB923C]",
  Lunch: "bg-[#DBEAFE] text-[#2563EB] dark:bg-[#2563EB]/25 dark:text-[#93C5FD]",
  Dinner: "bg-[#111214] text-white dark:bg-white/15 dark:text-white",
  Snack: "bg-[#ECFCCB] text-[#3F6212] dark:bg-[#84CC16]/20 dark:text-[#BEF264]",
};

export default function TodayPage() {
  const router = useRouter();
  const {
    meals,
    totals,
    goals,
    authUser,
    effectiveAvatarUrl,
    hydrationMl,
    hydrationGoalMl,
    addHydration,
    deleteMeal,
  } = useTracker();

  const [todayLabel, setTodayLabel] = useState("Today");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");

  useEffect(() => {
    setTodayLabel(
      new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    );
  }, []);

  const firstName =
    authUser?.fullName?.trim().split(/\s+/)[0] ||
    authUser?.email?.split("@")[0] ||
    "there";
  const initial = firstName.charAt(0).toUpperCase();

  const calorieProgress = computeMacroProgress(
    totals.calories,
    goals.dailyCalories
  );
  const hydration = computeHydrationProgress(hydrationMl, hydrationGoalMl);
  const breakdown = computeMacroBreakdown({
    fat: totals.fat,
    carbs: totals.carbs,
    protein: totals.protein,
    fatTarget: goals.dailyFat,
    carbsTarget: goals.dailyCarbs,
    proteinTarget: goals.dailyProtein,
    hydrationMl,
    hydrationGoalMl,
  });
  const dailyScore = computeDailyNutritionScore({
    calories: totals.calories,
    calorieTarget: goals.dailyCalories,
    protein: totals.protein,
    proteinTarget: goals.dailyProtein,
    hydrationMl,
    hydrationGoalMl,
    mealsLogged: meals.length,
  });

  const handleHeaderSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      router.push("/log");
      return;
    }
    router.push(`/log?q=${encodeURIComponent(trimmed)}`);
  };

  const showMacros = activeCategory === "all" || activeCategory === "macros";
  const showHydration =
    activeCategory === "all" || activeCategory === "hydration";
  const showMeals = activeCategory === "all" || activeCategory === "meals";

  return (
    <div className="space-y-5">
      {/* Curved Hero Header matching Figma 46:1935 */}
      <header
        style={{ backgroundColor: "var(--app-header-bg)" }}
        className="rounded-b-[32px] px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-6 text-white"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/account"
              aria-label="Open account"
              className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[16px] bg-[#F97316] text-lg font-bold text-white ring-2 ring-white/15"
            >
              {effectiveAvatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={effectiveAvatarUrl}
                  alt={firstName}
                  referrerPolicy="no-referrer"
                  className="size-full object-cover"
                />
              ) : (
                initial
              )}
            </Link>

            <div className="min-w-0">
              <p className="text-[11px] font-medium text-white/60">
                {todayLabel}
              </p>
              <h1 className="truncate text-xl font-bold tracking-tight text-white">
                Hello, {firstName}
              </h1>
              <div className="mt-0.5 flex items-center gap-2.5 text-[11px] font-semibold tabular-nums">
                <span className="inline-flex items-center gap-1 text-[#F97316]">
                  <Flame className="size-3" />
                  {totals.calories.toLocaleString()} kcal
                </span>
                <span className="text-white/35">•</span>
                <span className="text-white/75">
                  {goals.dailyCalories > 0
                    ? calorieProgress.isOver
                      ? `${Math.abs(calorieProgress.remaining)} over`
                      : `${calorieProgress.remaining.toLocaleString()} left`
                    : "Set target"}
                </span>
              </div>
            </div>
          </div>

          <Link
            href="/goals"
            aria-label="Daily nutrition score"
            className="flex shrink-0 flex-col items-center justify-center rounded-[16px] border border-white/15 bg-white/[0.07] px-3 py-2 text-center transition-colors hover:bg-white/[0.12]"
          >
            <span className="text-[10px] font-semibold text-white/60">
              Score
            </span>
            <span className="text-base leading-tight font-bold text-[#F97316] tabular-nums">
              {dailyScore}
            </span>
          </Link>
        </div>

        {/* Integrated Food Database Search Bar matching Figma 46:1935 */}
        <form onSubmit={handleHeaderSearch} className="mt-4">
          <div className="flex items-center gap-2 rounded-[18px] bg-white/12 px-4 py-2.5 transition-all focus-within:ring-2 focus-within:ring-[#F97316]">
            <input
              type="text"
              aria-label="Search food database"
              placeholder="Search our food database..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="min-w-0 flex-1 bg-transparent text-sm font-medium text-white placeholder:text-white/55 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Search food"
              className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-[#F97316]"
            >
              <Search className="size-4" />
            </button>
          </div>
        </form>
      </header>

      <div className="space-y-5 px-5">
        {/* Browse Category Pills matching Figma 46:1935 */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold tracking-tight text-[var(--app-ink)]">
              Browse Category
            </h2>
            <button
              type="button"
              onClick={() => setActiveCategory("all")}
              className="text-xs font-semibold text-[#F97316] hover:underline"
            >
              See All
            </button>
          </div>

          <div className="flex items-center justify-between gap-1.5">
            {(
              [
                { id: "all", label: "All", icon: Sparkles },
                { id: "hydration", label: "Hydration", icon: Droplets },
                { id: "macros", label: "Calorie", icon: Flame },
                { id: "meals", label: "Meals", icon: Utensils },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = activeCategory === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveCategory(id)}
                  className={`inline-flex shrink-0 items-center justify-center gap-1 rounded-[14px] px-2.5 py-2 text-[11px] font-semibold transition-all ${
                    active
                      ? "bg-[#2563EB] text-white shadow-[0_6px_16px_rgba(37,99,235,0.28)]"
                      : "bg-[var(--app-surface)] text-[var(--app-ink-muted)] hover:text-[var(--app-ink)]"
                  }`}
                >
                  <Icon className="size-3 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Calorie Intake & Calorie Stats Vertical Bar Card */}
        {showMacros && (
          <Card className="bg-[var(--app-surface-elevated)] py-4 shadow-[0_6px_24px_rgba(17,18,20,0.06)]">
            <CardContent className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[var(--app-ink-muted)]">
                    Calorie Intake
                  </p>
                  <div className="mt-1 flex items-baseline gap-1.5 tabular-nums">
                    <Flame className="size-5 shrink-0 self-center text-[#F97316]" />
                    <span className="text-3xl font-bold tracking-tight text-[var(--app-ink)]">
                      {totals.calories.toLocaleString()}
                    </span>
                    <span className="text-base font-semibold text-[var(--app-ink-muted)]">
                      Kcal
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs font-medium text-[var(--app-ink-muted)] tabular-nums">
                    {goals.dailyCalories > 0
                      ? calorieProgress.isOver
                        ? `${Math.abs(calorieProgress.remaining).toLocaleString()} kcal over daily target.`
                        : `Eat ${calorieProgress.remaining.toLocaleString()} kcal left.`
                      : "Set your daily calorie target in Goals."}
                  </p>
                </div>

                <span className="rounded-full bg-[#F97316]/15 px-3 py-1 text-xs font-bold text-[#F97316] tabular-nums">
                  {calorieProgress.pct}% of goal
                </span>
              </div>

              {/* 4 Vertical Pill Bars matching Figma 46:1710 */}
              <div className="grid grid-cols-4 gap-2.5 pt-1">
                {[
                  {
                    label: "Fat",
                    pct: breakdown.fatPct,
                    value: `${totals.fat}g`,
                    barColor: "bg-[#111214] dark:bg-white/85",
                    textOnBar: "text-white dark:text-[#111214]",
                  },
                  {
                    label: "Carbs",
                    pct: breakdown.carbsPct,
                    value: `${totals.carbs}g`,
                    barColor: "bg-[#F97316]",
                    textOnBar: "text-white",
                  },
                  {
                    label: "Protein",
                    pct: breakdown.proteinPct,
                    value: `${totals.protein}g`,
                    barColor: "bg-[#2563EB]",
                    textOnBar: "text-white",
                  },
                  {
                    label: "Water",
                    pct: breakdown.hydrationPct,
                    value: `${hydration.currentMl}ml`,
                    barColor: "bg-[#84CC16]",
                    textOnBar: "text-[#111214]",
                  },
                ].map((col) => (
                  <div key={col.label} className="flex flex-col items-center">
                    <div className="relative flex h-28 w-full items-end overflow-hidden rounded-[18px] bg-[var(--app-surface)]">
                      <div
                        className={`flex w-full items-end justify-center rounded-[18px] transition-all duration-500 ${col.barColor}`}
                        style={{
                          height: `${Math.max(col.pct > 0 ? 24 : 0, col.pct)}%`,
                        }}
                      >
                        {col.pct > 0 && (
                          <span
                            className={`pb-2 text-[11px] font-bold tabular-nums ${col.textOnBar}`}
                          >
                            {col.pct}%
                          </span>
                        )}
                      </div>
                      {col.pct === 0 && (
                        <span className="absolute inset-x-0 bottom-2 text-center text-[11px] font-bold text-[var(--app-ink-muted)] tabular-nums">
                          0%
                        </span>
                      )}
                    </div>
                    <span className="mt-1.5 text-[11px] font-bold text-[var(--app-ink)]">
                      {col.label}
                    </span>
                    <span className="text-[10px] font-medium text-[var(--app-ink-muted)] tabular-nums">
                      {col.value}
                    </span>
                  </div>
                ))}
              </div>

              {/* 3-Column Macro Summary Strip matching Figma 29:1569 */}
              <div className="grid grid-cols-3 divide-x divide-[var(--app-border)] rounded-[20px] bg-[var(--app-surface)] py-3 text-center tabular-nums">
                <div>
                  <p className="text-[11px] font-semibold text-[#F97316]">
                    Carbs
                  </p>
                  <p className="mt-0.5 text-base font-bold text-[var(--app-ink)]">
                    {totals.carbs}g
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#2563EB]">
                    Protein
                  </p>
                  <p className="mt-0.5 text-base font-bold text-[var(--app-ink)]">
                    {totals.protein}g
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#22C55E]">
                    Fats
                  </p>
                  <p className="mt-0.5 text-base font-bold text-[var(--app-ink)]">
                    {totals.fat}g
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Interactive Hydration Widget matching Figma 46:1633 */}
        {showHydration && (
          <Card className="bg-[var(--app-surface-elevated)] py-4 shadow-[0_6px_24px_rgba(17,18,20,0.06)]">
            <CardContent className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-9 items-center justify-center rounded-[14px] bg-[#DBEAFE] text-[#2563EB] dark:bg-[#2563EB]/25 dark:text-[#93C5FD]">
                    <Droplets className="size-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-[var(--app-ink)]">
                      Hydration
                    </h2>
                    <p className="text-xs font-medium text-[var(--app-ink-muted)] tabular-nums">
                      {hydration.isGoalMet
                        ? "Daily hydration goal reached!"
                        : `You need ${hydration.remainingMl}ml for today.`}
                    </p>
                  </div>
                </div>

                <span className="text-right tabular-nums">
                  <span className="text-lg font-bold text-[var(--app-ink)]">
                    {hydration.currentMl}
                  </span>
                  <span className="text-xs font-semibold text-[var(--app-ink-muted)]">
                    /{hydration.goalMl}ml
                  </span>
                </span>
              </div>

              <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--app-surface)]">
                <div
                  className="h-full rounded-full bg-[#2563EB] transition-all duration-500"
                  style={{ width: `${hydration.pct}%` }}
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => addHydration(-250)}
                  disabled={hydrationMl === 0}
                  aria-label="Remove 250ml water"
                  className="flex h-9 items-center justify-center gap-1 rounded-[14px] bg-[var(--app-surface)] px-3 text-xs font-semibold text-[var(--app-ink)] transition-colors hover:opacity-85 disabled:opacity-40"
                >
                  <Minus className="size-3.5" />
                  250ml
                </button>
                <button
                  type="button"
                  onClick={() => addHydration(250)}
                  aria-label="Add 250ml water"
                  className="flex h-9 flex-1 items-center justify-center gap-1 rounded-[14px] bg-[#2563EB] px-3 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#1D4ED8] active:scale-[0.98]"
                >
                  <Plus className="size-3.5" />
                  250ml
                </button>
                <button
                  type="button"
                  onClick={() => addHydration(500)}
                  aria-label="Add 500ml water"
                  className="flex h-9 flex-1 items-center justify-center gap-1 rounded-[14px] bg-[#111214] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#27292E] active:scale-[0.98] dark:bg-white dark:text-[#111214]"
                >
                  <Plus className="size-3.5" />
                  500ml
                </button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Diet & Nutrition — Today's Meals with Distinct Food Photos (Figma 46:1935) */}
        {showMeals && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold tracking-tight text-[var(--app-ink)]">
                  Diet &amp; Nutrition
                </h2>
                <span className="rounded-full bg-[var(--app-surface)] px-2.5 py-0.5 text-xs font-bold text-[var(--app-ink-muted)] tabular-nums">
                  {meals.length}
                </span>
              </div>

              <Link
                href="/log"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#F97316] hover:underline"
              >
                Add Meal
                <ChevronRight className="size-3.5" />
              </Link>
            </div>

            {meals.length === 0 ? (
              <Card className="py-7">
                <CardContent className="flex flex-col items-center text-center">
                  <span className="flex size-12 items-center justify-center rounded-2xl bg-[var(--app-surface-elevated)] text-[#F97316] shadow-sm">
                    <Utensils className="size-5" />
                  </span>
                  <p className="mt-3 text-sm font-bold text-[var(--app-ink)]">
                    No meals logged yet
                  </p>
                  <p className="mt-1 max-w-[240px] text-xs text-[var(--app-ink-muted)]">
                    Use Manual entry, Food Search, or AI Scan on the Log tab to
                    record your first meal.
                  </p>
                  <Link
                    href="/log"
                    className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-[14px] bg-[#F97316] px-4 text-xs font-semibold text-white hover:bg-[#EA580C]"
                  >
                    Log Your First Meal
                    <ChevronRight className="size-3.5" />
                  </Link>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {meals.map((meal) => {
                  const visual = resolveMealImage(meal.name, meal.category);
                  return (
                    <Card key={meal.id} className="overflow-hidden py-0">
                      <CardContent className="flex items-stretch gap-3 p-3.5">
                        {/* Left Details + Floating Macro Badges */}
                        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${CATEGORY_BADGE_STYLES[meal.category]}`}
                              >
                                {meal.category}
                              </span>
                              <span className="text-[11px] font-medium text-[var(--app-ink-muted)] tabular-nums">
                                {meal.time}
                              </span>
                            </div>
                            <p className="mt-1.5 truncate text-base font-bold text-[var(--app-ink)]">
                              {meal.name}
                            </p>
                            <p className="mt-0.5 text-xs font-bold text-[#F97316] tabular-nums">
                              {meal.calories} kcal
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
                            <span className="rounded-xl bg-[var(--app-surface-elevated)] px-2 py-1 text-[10px] font-semibold text-[var(--app-ink)]">
                              <strong className="text-[#2563EB]">
                                {meal.protein}g
                              </strong>{" "}
                              P
                            </span>
                            <span className="rounded-xl bg-[var(--app-surface-elevated)] px-2 py-1 text-[10px] font-semibold text-[var(--app-ink)]">
                              <strong className="text-[#F97316]">
                                {meal.carbs}g
                              </strong>{" "}
                              C
                            </span>
                            <span className="rounded-xl bg-[var(--app-surface-elevated)] px-2 py-1 text-[10px] font-semibold text-[var(--app-ink)]">
                              <strong className="text-[#22C55E]">
                                {meal.fat}g
                              </strong>{" "}
                              F
                            </span>
                          </div>
                        </div>

                        {/* Right Distinct Dish Photo + Delete Action */}
                        <div className="relative flex w-24 shrink-0 flex-col items-end justify-between">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={visual.src}
                            alt={visual.alt}
                            className="size-24 rounded-[18px] bg-white object-cover shadow-sm"
                          />
                          <button
                            type="button"
                            onClick={() => deleteMeal(meal.id)}
                            aria-label={`Delete ${meal.name}`}
                            className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-xl bg-[#111214]/75 text-white backdrop-blur-sm transition-colors hover:bg-red-600"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
