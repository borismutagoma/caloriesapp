"use client";

import { useEffect, useState } from "react";
import { Check, Minus, Plus, RotateCcw, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { useTracker } from "@/context/tracker-context";

const GOAL_PRESETS = [
  {
    id: "cut",
    label: "Cut",
    subtitle: "Moderate deficit",
    calories: 2150,
    protein: 165,
  },
  {
    id: "maintain",
    label: "Maintain",
    subtitle: "Body recomp",
    calories: 2550,
    protein: 160,
  },
  {
    id: "bulk",
    label: "Lean Bulk",
    subtitle: "Slow surplus",
    calories: 2850,
    protein: 180,
  },
] as const;

export default function GoalsPage() {
  const { goals, updateGoals, weightSeries } = useTracker();
  const latestWeight = weightSeries[weightSeries.length - 1]?.weightKg ?? 79.2;

  const [calories, setCalories] = useState(goals.dailyCalories);
  const [protein, setProtein] = useState(goals.dailyProtein);
  const [goalWeight, setGoalWeight] = useState(goals.goalWeightKg);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setCalories(goals.dailyCalories);
    setProtein(goals.dailyProtein);
    setGoalWeight(goals.goalWeightKg);
  }, [goals.dailyCalories, goals.dailyProtein, goals.goalWeightKg]);

  const hasChanges =
    calories !== goals.dailyCalories ||
    protein !== goals.dailyProtein ||
    Number(goalWeight.toFixed(1)) !== Number(goals.goalWeightKg.toFixed(1));

  const proteinKcal = protein * 4;
  const proteinSharePct =
    calories > 0 ? Math.round((proteinKcal / calories) * 100) : 0;
  const remainingKcalForCarbsFat = Math.max(0, calories - proteinKcal);
  const proteinPerKg = latestWeight > 0 ? protein / latestWeight : 0;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateGoals({
      dailyCalories: calories,
      dailyProtein: protein,
      goalWeightKg: goalWeight,
    });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  const handleReset = () => {
    setCalories(goals.dailyCalories);
    setProtein(goals.dailyProtein);
    setGoalWeight(goals.goalWeightKg);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <header className="flex items-end justify-between">
        <div>
          <p className="text-xs font-medium text-[#A1A1AA]">Daily Targets</p>
          <h1 className="text-2xl font-bold tracking-tight text-[#FAFAFA]">
            Goals
          </h1>
        </div>
        {saved ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#10B981]/15 px-3 py-1 text-xs font-semibold text-[#10B981]">
            <Check className="size-3.5 stroke-[3]" />
            Targets saved
          </span>
        ) : hasChanges ? (
          <span className="rounded-full border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-3 py-1 text-xs font-semibold text-[#8B5CF6]">
            Unsaved changes
          </span>
        ) : null}
      </header>

      {/* Quick Strategy Presets */}
      <div className="grid grid-cols-3 gap-2">
        {GOAL_PRESETS.map((preset) => {
          const isSelected =
            calories === preset.calories && protein === preset.protein;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setCalories(preset.calories);
                setProtein(preset.protein);
                setSaved(false);
              }}
              className={`rounded-2xl border p-2.5 text-left transition-colors ${
                isSelected
                  ? "border-[#10B981] bg-[#10B981]/10"
                  : "border-[#27272A] bg-[#18181B] hover:border-[#3F3F46]"
              }`}
            >
              <p
                className={`text-xs font-semibold ${
                  isSelected ? "text-[#10B981]" : "text-[#FAFAFA]"
                }`}
              >
                {preset.label}
              </p>
              <p className="mt-0.5 text-[10px] text-[#A1A1AA]">
                {preset.subtitle}
              </p>
              <p className="mt-1.5 text-[11px] font-semibold text-[#FAFAFA] tabular-nums">
                {preset.calories} kcal
              </p>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        {/* Daily Calorie Target Editor */}
        <Card className="py-4">
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-[#10B981]" />
                <Label
                  htmlFor="goal-calories"
                  className="text-sm font-semibold text-[#FAFAFA]"
                >
                  Daily Calorie Target
                </Label>
              </div>
              <span className="text-xl font-bold text-[#10B981] tabular-nums">
                {calories.toLocaleString()}{" "}
                <span className="text-xs font-medium text-[#A1A1AA]">kcal</span>
              </span>
            </div>

            <Slider
              value={[calories]}
              min={1200}
              max={3800}
              step={25}
              onValueChange={(val) => {
                const next = Array.isArray(val) ? val[0] : val;
                setCalories(next);
                setSaved(false);
              }}
              className="[&_[data-slot=slider-range]]:bg-[#10B981] [&_[data-slot=slider-thumb]]:size-4 [&_[data-slot=slider-thumb]]:border-[#10B981] [&_[data-slot=slider-track]]:h-2 [&_[data-slot=slider-track]]:bg-[#27272A]"
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCalories((c) => Math.max(1200, c - 50))}
                aria-label="Decrease daily calorie target by 50"
                className="flex h-9 items-center gap-1 rounded-xl border border-[#27272A] bg-[#09090B] px-3 text-xs font-semibold text-[#FAFAFA] tabular-nums hover:bg-[#27272A]"
              >
                <Minus className="size-3.5" />
                50
              </button>
              <Input
                id="goal-calories"
                type="number"
                inputMode="numeric"
                min={1000}
                max={5000}
                step={25}
                value={calories}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  if (!Number.isNaN(next)) setCalories(next);
                }}
                className="h-9 flex-1 rounded-xl border-[#27272A] bg-[#09090B] text-center text-sm font-semibold text-[#FAFAFA] tabular-nums focus-visible:border-[#10B981]"
              />
              <button
                type="button"
                onClick={() => setCalories((c) => Math.min(3800, c + 50))}
                aria-label="Increase daily calorie target by 50"
                className="flex h-9 items-center gap-1 rounded-xl border border-[#27272A] bg-[#09090B] px-3 text-xs font-semibold text-[#FAFAFA] tabular-nums hover:bg-[#27272A]"
              >
                <Plus className="size-3.5" />
                50
              </button>
            </div>
          </CardContent>
        </Card>

        {/* Daily Protein Target Editor */}
        <Card className="py-4">
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-[#8B5CF6]" />
                <Label
                  htmlFor="goal-protein"
                  className="text-sm font-semibold text-[#FAFAFA]"
                >
                  Daily Protein Target
                </Label>
              </div>
              <span className="text-xl font-bold text-[#8B5CF6] tabular-nums">
                {protein}{" "}
                <span className="text-xs font-medium text-[#A1A1AA]">g</span>
              </span>
            </div>

            <Slider
              value={[protein]}
              min={60}
              max={260}
              step={5}
              onValueChange={(val) => {
                const next = Array.isArray(val) ? val[0] : val;
                setProtein(next);
                setSaved(false);
              }}
              className="[&_[data-slot=slider-range]]:bg-[#8B5CF6] [&_[data-slot=slider-thumb]]:size-4 [&_[data-slot=slider-thumb]]:border-[#8B5CF6] [&_[data-slot=slider-track]]:h-2 [&_[data-slot=slider-track]]:bg-[#27272A]"
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setProtein((p) => Math.max(60, p - 5))}
                aria-label="Decrease daily protein target by 5 grams"
                className="flex h-9 items-center gap-1 rounded-xl border border-[#27272A] bg-[#09090B] px-3 text-xs font-semibold text-[#FAFAFA] tabular-nums hover:bg-[#27272A]"
              >
                <Minus className="size-3.5" />
                5g
              </button>
              <Input
                id="goal-protein"
                type="number"
                inputMode="numeric"
                min={40}
                max={350}
                step={5}
                value={protein}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  if (!Number.isNaN(next)) setProtein(next);
                }}
                className="h-9 flex-1 rounded-xl border-[#27272A] bg-[#09090B] text-center text-sm font-semibold text-[#FAFAFA] tabular-nums focus-visible:border-[#8B5CF6]"
              />
              <button
                type="button"
                onClick={() => setProtein((p) => Math.min(260, p + 5))}
                aria-label="Increase daily protein target by 5 grams"
                className="flex h-9 items-center gap-1 rounded-xl border border-[#27272A] bg-[#09090B] px-3 text-xs font-semibold text-[#FAFAFA] tabular-nums hover:bg-[#27272A]"
              >
                <Plus className="size-3.5" />
                5g
              </button>
            </div>

            {/* Calculated breakdown */}
            <div className="flex items-center justify-between rounded-xl border border-[#27272A] bg-[#09090B]/70 px-3 py-2 text-xs text-[#A1A1AA] tabular-nums">
              <span>
                <strong className="text-[#8B5CF6]">{proteinSharePct}%</strong>{" "}
                of kcal ({proteinKcal} kcal)
              </span>
              <span>
                <strong className="text-[#FAFAFA]">
                  {proteinPerKg.toFixed(1)} g/kg
                </strong>{" "}
                body weight
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Goal Weight Editor */}
        <Card className="py-4">
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="size-4 text-[#10B981]" />
                <Label
                  htmlFor="goal-weight"
                  className="text-sm font-semibold text-[#FAFAFA]"
                >
                  Goal Weight
                </Label>
              </div>
              <span className="text-xs text-[#A1A1AA] tabular-nums">
                Shown on Weight chart
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setGoalWeight((w) =>
                    Math.max(40, Number((w - 0.5).toFixed(1)))
                  )
                }
                aria-label="Decrease goal weight by 0.5 kg"
                className="flex h-10 items-center gap-1 rounded-xl border border-[#27272A] bg-[#09090B] px-3 text-xs font-semibold text-[#FAFAFA] tabular-nums hover:bg-[#27272A]"
              >
                <Minus className="size-3.5" />
                0.5
              </button>

              <div className="relative flex-1">
                <Input
                  id="goal-weight"
                  type="number"
                  step="0.1"
                  inputMode="decimal"
                  value={goalWeight}
                  onChange={(e) => {
                    const next = parseFloat(e.target.value);
                    if (!Number.isNaN(next)) setGoalWeight(next);
                  }}
                  className="h-10 rounded-xl border-[#27272A] bg-[#09090B] pr-9 text-center text-base font-bold text-[#FAFAFA] tabular-nums focus-visible:border-[#10B981]"
                />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-[#A1A1AA]">
                  kg
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  setGoalWeight((w) =>
                    Math.min(200, Number((w + 0.5).toFixed(1)))
                  )
                }
                aria-label="Increase goal weight by 0.5 kg"
                className="flex h-10 items-center gap-1 rounded-xl border border-[#27272A] bg-[#09090B] px-3 text-xs font-semibold text-[#FAFAFA] tabular-nums hover:bg-[#27272A]"
              >
                <Plus className="size-3.5" />
                0.5
              </button>
            </div>

            <p className="text-xs text-[#A1A1AA] tabular-nums">
              Remaining carbs &amp; fat budget:{" "}
              <span className="font-semibold text-[#FAFAFA]">
                {remainingKcalForCarbsFat.toLocaleString()} kcal
              </span>
            </p>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex items-center gap-2.5">
          {hasChanges && (
            <Button
              type="button"
              variant="outline"
              onClick={handleReset}
              className="h-11 rounded-xl border-[#27272A] bg-[#18181B] px-4 text-sm font-medium text-[#A1A1AA] hover:bg-[#27272A] hover:text-[#FAFAFA]"
            >
              <RotateCcw className="size-4" />
              Reset
            </Button>
          )}
          <Button
            type="submit"
            className="h-11 flex-1 rounded-xl bg-[#10B981] text-sm font-semibold text-[#09090B] hover:bg-[#10B981]/90"
          >
            <Check className="size-4 stroke-[2.5]" />
            Save Daily Targets
          </Button>
        </div>
      </form>
    </div>
  );
}
