"use client";

import { useState } from "react";
import {
  Activity,
  Check,
  Flame,
  Minus,
  Moon,
  Pencil,
  Plus,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Utensils,
} from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTracker } from "@/context/tracker-context";
import {
  computeDailyNutritionScore,
  kgToLbs,
  lbsToKg,
  resolveLatestWeightKg,
} from "@/lib/nutrition-utils";
import type { PrimaryGoal } from "@/lib/types";

const GOAL_MODE_LABELS: Record<PrimaryGoal, string> = {
  cut: "Lose Fat / Lean Out",
  maintain: "Body Recomposition",
  bulk: "Build Muscle / Bulk",
};

export default function GoalsPage() {
  const {
    authUser,
    effectiveAvatarUrl,
    goals,
    totals,
    meals,
    hydrationMl,
    hydrationGoalMl,
    userProfile,
    aiRecommendation,
    weightUnit,
    updateGoals,
    resetOnboarding,
    weights,
  } = useTracker();

  const [justTweaked, setJustTweaked] = useState(false);
  const [editTargetsOpen, setEditTargetsOpen] = useState(false);
  const [manualCalories, setManualCalories] = useState("");
  const [manualProtein, setManualProtein] = useState("");
  const [manualCarbs, setManualCarbs] = useState("");
  const [manualFat, setManualFat] = useState("");
  const [manualGoalWeight, setManualGoalWeight] = useState("");

  const latestWeightKg = resolveLatestWeightKg(
    weights,
    userProfile.currentWeightKg
  );

  const toUnit = (kg: number) =>
    weightUnit === "lbs" ? kgToLbs(kg) : Number(kg.toFixed(1));

  const hasWeights = latestWeightKg > 0 && goals.goalWeightKg > 0;
  const weightDeltaDisplay = hasWeights
    ? toUnit(goals.goalWeightKg) - toUnit(latestWeightKg)
    : null;

  const proteinKcal = goals.dailyProtein * 4;
  const proteinSharePct =
    goals.dailyCalories > 0
      ? Math.round((proteinKcal / goals.dailyCalories) * 100)
      : 0;
  const proteinPerKg =
    latestWeightKg > 0 ? goals.dailyProtein / latestWeightKg : 0;

  const activeCarbs = goals.dailyCarbs ?? 0;
  const activeFat = goals.dailyFat ?? 0;

  const dailyScore = computeDailyNutritionScore({
    calories: totals.calories,
    calorieTarget: goals.dailyCalories,
    protein: totals.protein,
    proteinTarget: goals.dailyProtein,
    hydrationMl,
    hydrationGoalMl,
    mealsLogged: meals.length,
  });

  const displayName =
    authUser?.fullName || authUser?.email?.split("@")[0] || "Athlete";
  const initial = displayName.charAt(0).toUpperCase();

  const flashSaved = () => {
    setJustTweaked(true);
    window.setTimeout(() => setJustTweaked(false), 1200);
  };

  const openEditTargets = () => {
    setManualCalories(String(goals.dailyCalories || 2000));
    setManualProtein(String(goals.dailyProtein || 150));
    setManualCarbs(String(goals.dailyCarbs ?? 200));
    setManualFat(String(goals.dailyFat ?? 65));
    setManualGoalWeight(
      goals.goalWeightKg > 0 ? toUnit(goals.goalWeightKg).toFixed(1) : ""
    );
    setEditTargetsOpen(true);
  };

  const macroEstimatedKcal =
    Math.max(0, Number(manualProtein) || 0) * 4 +
    Math.max(0, Number(manualCarbs) || 0) * 4 +
    Math.max(0, Number(manualFat) || 0) * 9;

  const handleSaveManualTargets = (e: React.FormEvent) => {
    e.preventDefault();
    const nextCalories = Math.max(1000, Math.round(Number(manualCalories) || 2000));
    const nextProtein = Math.max(40, Math.round(Number(manualProtein) || 150));
    const nextCarbs = Math.max(0, Math.round(Number(manualCarbs) || 0));
    const nextFat = Math.max(0, Math.round(Number(manualFat) || 0));
    const parsedGoalWt = parseFloat(manualGoalWeight);
    const nextGoalWeightKg =
      !Number.isNaN(parsedGoalWt) && parsedGoalWt > 0
        ? weightUnit === "lbs"
          ? lbsToKg(parsedGoalWt)
          : parsedGoalWt
        : goals.goalWeightKg;

    updateGoals({
      dailyCalories: nextCalories,
      dailyProtein: nextProtein,
      dailyCarbs: nextCarbs,
      dailyFat: nextFat,
      goalWeightKg: nextGoalWeightKg,
    });
    setEditTargetsOpen(false);
    flashSaved();
  };

  const tweakCalories = (delta: number) => {
    const base = goals.dailyCalories > 0 ? goals.dailyCalories : 2000;
    const next = Math.min(4500, Math.max(1200, base + delta));
    updateGoals({ ...goals, dailyCalories: next });
    flashSaved();
  };

  const tweakProtein = (delta: number) => {
    const base = goals.dailyProtein > 0 ? goals.dailyProtein : 150;
    const next = Math.min(320, Math.max(50, base + delta));
    updateGoals({ ...goals, dailyProtein: next });
    flashSaved();
  };

  const weekly = aiRecommendation?.estimated_weekly_change_kg;
  const weeklyLabel =
    weekly === undefined
      ? null
      : weekly === 0
        ? `0.0 ${weightUnit} / wk`
        : `${weekly > 0 ? "+" : ""}${(weightUnit === "lbs" ? weekly * 2.2046 : weekly).toFixed(2)} ${weightUnit} / wk`;

  return (
    <div className="space-y-5">
      {/* Pulse Orange Profile Banner matching Figma 12:541 ("Makise Kurisu") */}
      <div className="relative">
        <div className="min-h-28 rounded-b-[32px] bg-[#F97316] px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-10 text-white">
          <div className="flex items-center justify-between">
            <h1 className="text-lg font-bold tracking-tight text-white">
              Goals &amp; Profile
            </h1>
            {justTweaked ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#111214]">
                <Check className="size-3.5 stroke-[3] text-[#22C55E]" />
                Updated
              </span>
            ) : userProfile.onboardingCompleted ? (
              <span className="rounded-full bg-[#111214]/25 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
                {GOAL_MODE_LABELS[userProfile.primaryGoal]}
              </span>
            ) : null}
          </div>
        </div>

        {/* Overlapping Rounded-Square Avatar */}
        <div className="-mt-10 flex flex-col items-center px-5 text-center">
          <div className="flex size-20 items-center justify-center overflow-hidden rounded-[24px] border-4 border-[var(--app-bg)] bg-[#111214] text-2xl font-bold text-white shadow-lg">
            {effectiveAvatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={effectiveAvatarUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="size-full object-cover"
              />
            ) : (
              initial
            )}
          </div>
          <h2 className="mt-2.5 text-xl font-bold tracking-tight text-[var(--app-ink)]">
            {displayName}
          </h2>
          <p className="mt-0.5 text-xs font-semibold text-[var(--app-ink-muted)] tabular-nums">
            {weightDeltaDisplay !== null
              ? weightDeltaDisplay === 0
                ? "At target weight"
                : `${weightDeltaDisplay > 0 ? "+" : ""}${weightDeltaDisplay.toFixed(1)} ${weightUnit} goal`
              : "Complete onboarding to set weight target"}
          </p>
        </div>
      </div>

      <div className="space-y-4 px-5">
        {/* 3 Signature Bottom Stat Tiles from Figma 12:541 (Age · Weight · Daily Intake) */}
        <div className="grid grid-cols-3 gap-2.5 tabular-nums">
          <div className="rounded-[22px] border border-[var(--app-border)] bg-[var(--app-surface)] p-3.5">
            <span className="flex size-7 items-center justify-center rounded-xl bg-[var(--app-surface-elevated)] text-[#F97316] shadow-xs">
              <Activity className="size-3.5" />
            </span>
            <p className="mt-2.5 text-lg font-bold text-[var(--app-ink)]">
              {userProfile.age > 0 ? userProfile.age : "—"}
              {userProfile.age > 0 && (
                <span className="ml-0.5 text-xs font-semibold text-[var(--app-ink-muted)]">
                  yr
                </span>
              )}
            </p>
            <p className="text-[11px] font-medium text-[var(--app-ink-muted)]">
              Current Age
            </p>
          </div>

          <div className="rounded-[22px] border border-[var(--app-border)] bg-[var(--app-surface)] p-3.5">
            <span className="flex size-7 items-center justify-center rounded-xl bg-[var(--app-surface-elevated)] text-[#2563EB] shadow-xs">
              <TrendingDown className="size-3.5" />
            </span>
            <p className="mt-2.5 text-lg font-bold text-[var(--app-ink)]">
              {latestWeightKg > 0 ? toUnit(latestWeightKg).toFixed(1) : "—"}
              {latestWeightKg > 0 && (
                <span className="ml-0.5 text-xs font-semibold text-[var(--app-ink-muted)]">
                  {weightUnit}
                </span>
              )}
            </p>
            <p className="text-[11px] font-medium text-[var(--app-ink-muted)]">
              Current Weight
            </p>
          </div>

          <div className="rounded-[22px] border border-[var(--app-border)] bg-[var(--app-surface)] p-3.5">
            <span className="flex size-7 items-center justify-center rounded-xl bg-[var(--app-surface-elevated)] text-[#EF4444] shadow-xs">
              <Flame className="size-3.5" />
            </span>
            <p className="mt-2.5 text-lg font-bold text-[var(--app-ink)]">
              {goals.dailyCalories > 0
                ? goals.dailyCalories.toLocaleString()
                : "—"}
            </p>
            <p className="text-[11px] font-medium text-[var(--app-ink-muted)]">
              Daily Target
            </p>
          </div>
        </div>

        {/* CaloriePulse Score + Target Weight Strip */}
        <Card className="py-4">
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-full bg-[#F97316] text-white">
                  <Flame className="size-3.5" />
                </span>
                <span className="text-sm font-bold text-[var(--app-ink)]">
                  CaloriePulse Score
                </span>
              </div>
              <span className="rounded-full bg-[var(--app-surface-elevated)] px-3 py-1 text-xs font-bold text-[var(--app-ink)] tabular-nums shadow-xs">
                {dailyScore} / 100 Today
              </span>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--app-surface-elevated)]">
              <div
                className="h-full rounded-full bg-[#F97316] transition-all duration-500"
                style={{ width: `${dailyScore}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1 tabular-nums">
              <div className="rounded-2xl bg-[var(--app-surface-elevated)] px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-[var(--app-ink-muted)]">
                  Target Weight
                </p>
                <p className="mt-0.5 text-base font-bold text-[#2563EB]">
                  {goals.goalWeightKg > 0
                    ? `${toUnit(goals.goalWeightKg).toFixed(1)} ${weightUnit}`
                    : "—"}
                </p>
              </div>
              <div className="rounded-2xl bg-[var(--app-surface-elevated)] px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-[var(--app-ink-muted)]">
                  Height
                </p>
                <p className="mt-0.5 text-base font-bold text-[var(--app-ink)]">
                  {userProfile.heightCm > 0 ? `${userProfile.heightCm} cm` : "—"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Lifestyle Recap */}
        <Card className="py-3">
          <CardContent className="divide-y divide-[var(--app-border)]">
            <div className="flex items-start gap-2.5 py-2.5">
              <Activity className="mt-0.5 size-4 shrink-0 text-[#2563EB]" />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--app-ink-muted)]">
                  Activity Level
                </p>
                <p className="mt-0.5 text-xs font-semibold text-[var(--app-ink)]">
                  {userProfile.activityLevel || "Not set yet"}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 py-2.5">
              <Utensils className="mt-0.5 size-4 shrink-0 text-[#F97316]" />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--app-ink-muted)]">
                  Meal Rhythm
                </p>
                <p className="mt-0.5 text-xs font-semibold text-[var(--app-ink)]">
                  {userProfile.mealFrequency || "Not set yet"}
                </p>
                {aiRecommendation?.meal_split_advice && (
                  <p className="mt-0.5 text-[11px] text-[var(--app-ink-muted)]">
                    {aiRecommendation.meal_split_advice}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-start gap-2.5 py-2.5">
              <Moon className="mt-0.5 size-4 shrink-0 text-[var(--app-ink)]" />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--app-ink-muted)]">
                  Sleep &amp; Recovery
                </p>
                <p className="mt-0.5 text-xs font-semibold text-[var(--app-ink)]">
                  {userProfile.sleepHours || "Not set yet"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Active Daily Targets with Quick Fine-Tuning */}
        <Card className="bg-[var(--app-surface-elevated)] py-4 shadow-[0_6px_24px_rgba(17,18,20,0.06)]">
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-[var(--app-ink)]">
                  Active Daily Targets
                </h2>
                {weeklyLabel && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F97316]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#F97316] tabular-nums">
                    {weekly !== undefined && weekly <= 0 ? (
                      <TrendingDown className="size-3" />
                    ) : (
                      <TrendingUp className="size-3" />
                    )}
                    {weeklyLabel}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={openEditTargets}
                aria-label="Edit daily targets manually"
                className="inline-flex items-center gap-1 rounded-full bg-[var(--app-surface)] px-3 py-1 text-xs font-bold text-[var(--app-ink)] transition-colors hover:bg-[#F97316] hover:text-white"
              >
                <Pencil className="size-3" />
                Edit Targets
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-[18px] bg-[var(--app-surface)] px-3.5 py-3">
              <div>
                <p className="text-[11px] font-semibold text-[var(--app-ink-muted)]">
                  Daily Calories
                </p>
                <p className="mt-0.5 text-xl font-bold text-[#F97316] tabular-nums">
                  {goals.dailyCalories > 0
                    ? goals.dailyCalories.toLocaleString()
                    : "—"}
                  {goals.dailyCalories > 0 && (
                    <span className="ml-1 text-xs font-semibold text-[var(--app-ink-muted)]">
                      kcal
                    </span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-1.5 tabular-nums">
                <button
                  type="button"
                  onClick={() => tweakCalories(-50)}
                  aria-label="Decrease daily calories by 50"
                  className="flex h-9 items-center gap-0.5 rounded-[12px] bg-[var(--app-surface-elevated)] px-2.5 text-xs font-bold text-[var(--app-ink)] shadow-xs hover:bg-[#F97316] hover:text-white"
                >
                  <Minus className="size-3" />
                  50
                </button>
                <button
                  type="button"
                  onClick={() => tweakCalories(50)}
                  aria-label="Increase daily calories by 50"
                  className="flex h-9 items-center gap-0.5 rounded-[12px] bg-[var(--app-surface-elevated)] px-2.5 text-xs font-bold text-[var(--app-ink)] shadow-xs hover:bg-[#F97316] hover:text-white"
                >
                  <Plus className="size-3" />
                  50
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-[18px] bg-[var(--app-surface)] px-3.5 py-3">
              <div>
                <p className="text-[11px] font-semibold text-[var(--app-ink-muted)]">
                  Protein
                </p>
                <div className="mt-0.5 flex items-baseline gap-2 tabular-nums">
                  <p className="text-xl font-bold text-[#2563EB]">
                    {goals.dailyProtein > 0 ? goals.dailyProtein : "—"}
                    {goals.dailyProtein > 0 && (
                      <span className="ml-0.5 text-xs font-semibold text-[var(--app-ink-muted)]">
                        g
                      </span>
                    )}
                  </p>
                  {goals.dailyCalories > 0 && goals.dailyProtein > 0 && (
                    <span className="text-[11px] font-medium text-[var(--app-ink-muted)]">
                      {proteinSharePct}%
                      {proteinPerKg > 0
                        ? ` · ${proteinPerKg.toFixed(1)} g/kg`
                        : ""}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 tabular-nums">
                <button
                  type="button"
                  onClick={() => tweakProtein(-5)}
                  aria-label="Decrease daily protein by 5 grams"
                  className="flex h-9 items-center gap-0.5 rounded-[12px] bg-[var(--app-surface-elevated)] px-2.5 text-xs font-bold text-[var(--app-ink)] shadow-xs hover:bg-[#F97316] hover:text-white"
                >
                  <Minus className="size-3" />
                  5g
                </button>
                <button
                  type="button"
                  onClick={() => tweakProtein(5)}
                  aria-label="Increase daily protein by 5 grams"
                  className="flex h-9 items-center gap-0.5 rounded-[12px] bg-[var(--app-surface-elevated)] px-2.5 text-xs font-bold text-[var(--app-ink)] shadow-xs hover:bg-[#F97316] hover:text-white"
                >
                  <Plus className="size-3" />
                  5g
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 tabular-nums">
              <div className="rounded-[18px] bg-[var(--app-surface)] px-3.5 py-2.5">
                <p className="text-[11px] font-semibold text-[var(--app-ink-muted)]">
                  Carbs
                </p>
                <p className="mt-0.5 text-base font-bold text-[var(--app-ink)]">
                  {activeCarbs > 0 ? `${activeCarbs}g` : "—"}
                </p>
              </div>
              <div className="rounded-[18px] bg-[var(--app-surface)] px-3.5 py-2.5">
                <p className="text-[11px] font-semibold text-[var(--app-ink-muted)]">
                  Fat
                </p>
                <p className="mt-0.5 text-base font-bold text-[var(--app-ink)]">
                  {activeFat > 0 ? `${activeFat}g` : "—"}
                </p>
              </div>
            </div>

            {aiRecommendation?.ai_rationale && (
              <div className="flex items-start gap-2.5 rounded-[18px] border border-[#F97316]/30 bg-[#F97316]/10 px-3.5 py-3">
                <Sparkles className="mt-0.5 size-4 shrink-0 text-[#F97316]" />
                <p className="text-xs leading-relaxed text-[var(--app-ink)]">
                  {aiRecommendation.ai_rationale}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Button
          type="button"
          onClick={resetOnboarding}
          className="h-13 w-full rounded-[20px] bg-[#111214] text-sm font-bold text-white hover:bg-[#27292E] dark:bg-[#F97316] dark:hover:bg-[#EA580C]"
        >
          <Sparkles className="size-4 text-[#F97316] dark:text-white" />
          Redo AI Onboarding
        </Button>
      </div>

      {/* Contextual Manual Daily Targets Bottom Sheet */}
      <BottomSheet
        open={editTargetsOpen}
        onClose={() => setEditTargetsOpen(false)}
        title="Manual Daily Targets"
        subtitle="Customize calories, protein, carbs, fat & target weight"
      >
        <form onSubmit={handleSaveManualTargets} className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <Label htmlFor="manual-target-kcal" className="text-xs font-bold">
                Daily Calories (kcal)
              </Label>
              <Input
                id="manual-target-kcal"
                type="number"
                min={1000}
                max={6000}
                value={manualCalories}
                onChange={(e) => setManualCalories(e.target.value)}
                className="h-11 rounded-[14px] bg-[var(--app-surface)] text-sm font-bold text-[#F97316] tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="manual-target-protein" className="text-xs font-bold">
                Protein (g)
              </Label>
              <Input
                id="manual-target-protein"
                type="number"
                min={40}
                max={400}
                value={manualProtein}
                onChange={(e) => setManualProtein(e.target.value)}
                className="h-11 rounded-[14px] bg-[var(--app-surface)] text-sm font-bold text-[#2563EB] tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="manual-target-carbs" className="text-xs font-bold">
                Carbs (g)
              </Label>
              <Input
                id="manual-target-carbs"
                type="number"
                min={0}
                max={800}
                value={manualCarbs}
                onChange={(e) => setManualCarbs(e.target.value)}
                className="h-11 rounded-[14px] bg-[var(--app-surface)] text-sm font-bold text-[var(--app-ink)] tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="manual-target-fat" className="text-xs font-bold">
                Fat (g)
              </Label>
              <Input
                id="manual-target-fat"
                type="number"
                min={0}
                max={250}
                value={manualFat}
                onChange={(e) => setManualFat(e.target.value)}
                className="h-11 rounded-[14px] bg-[var(--app-surface)] text-sm font-bold text-[var(--app-ink)] tabular-nums"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-[14px] bg-[var(--app-surface)] px-3.5 py-2.5 text-xs tabular-nums">
            <span className="text-[var(--app-ink-muted)]">
              Macros sum:{" "}
              <strong className="text-[var(--app-ink)]">
                {macroEstimatedKcal.toLocaleString()} kcal
              </strong>
            </span>
            <button
              type="button"
              onClick={() =>
                setManualCalories(String(Math.max(1000, macroEstimatedKcal)))
              }
              className="rounded-lg bg-[#F97316]/15 px-2.5 py-1 text-[11px] font-bold text-[#F97316] hover:bg-[#F97316] hover:text-white"
            >
              Sync kcal
            </button>
          </div>

          <div className="space-y-1">
            <Label htmlFor="manual-target-weight" className="text-xs font-bold">
              Target Weight ({weightUnit})
            </Label>
            <Input
              id="manual-target-weight"
              type="number"
              step="0.1"
              inputMode="decimal"
              value={manualGoalWeight}
              onChange={(e) => setManualGoalWeight(e.target.value)}
              className="h-11 rounded-[14px] bg-[var(--app-surface)] text-sm font-bold text-[var(--app-ink)] tabular-nums"
            />
          </div>

          <button
            type="submit"
            className="flex h-12 w-full items-center justify-center rounded-[16px] bg-[#F97316] text-sm font-bold text-white hover:bg-[#EA580C]"
          >
            Save Targets
          </button>
        </form>
      </BottomSheet>
    </div>
  );
}
