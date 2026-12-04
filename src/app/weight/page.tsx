"use client";

import { useEffect, useState } from "react";
import { Check, Minus, Pencil, Plus, Trash2, TrendingDown } from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { WeightChart } from "@/components/weight-chart";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTracker } from "@/context/tracker-context";
import {
  clampMetricValue,
  kgToLbs,
  lbsToKg,
} from "@/lib/nutrition-utils";
import type { WeightChartPoint } from "@/lib/types";

type RangeOption = 14 | 21;

export default function WeightPage() {
  const {
    weightSeries,
    goals,
    userProfile,
    weightUnit,
    setWeightUnit,
    logWeight,
    updateWeight,
    deleteWeight,
  } = useTracker();
  const [range, setRange] = useState<RangeOption>(14);
  const [editingEntry, setEditingEntry] = useState<WeightChartPoint | null>(null);
  const [editWeightVal, setEditWeightVal] = useState("");
  const [editDateVal, setEditDateVal] = useState("");

  const latest = weightSeries[weightSeries.length - 1];
  const previous = weightSeries[weightSeries.length - 2];
  const weekAgo = weightSeries[Math.max(0, weightSeries.length - 8)];

  const [weightInput, setWeightInput] = useState<string>("");
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [todayShort, setTodayShort] = useState("today's");

  useEffect(() => {
    setTodayShort(
      new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      })
    );
  }, []);

  const toUnit = (kg: number) =>
    weightUnit === "lbs" ? kgToLbs(kg) : Number(kg.toFixed(1));

  const visibleData = weightSeries.slice(-range);
  const dailyDelta =
    latest && previous
      ? toUnit(latest.weightKg) - toUnit(previous.weightKg)
      : null;
  const weeklyTrendDelta =
    latest && weekAgo && weightSeries.length > 1
      ? toUnit(latest.movingAvg7d) - toUnit(weekAgo.movingAvg7d)
      : null;
  const toGoal =
    latest && goals.goalWeightKg > 0
      ? toUnit(latest.weightKg) - toUnit(goals.goalWeightKg)
      : null;

  const minVal = weightUnit === "lbs" ? 66 : 30;
  const maxVal = weightUnit === "lbs" ? 550 : 250;
  const stepVal = weightUnit === "lbs" ? 0.2 : 0.1;

  const adjustInput = (direction: -1 | 1) => {
    const seedKg =
      latest?.weightKg ??
      (userProfile.currentWeightKg > 0 ? userProfile.currentWeightKg : 70);
    const seed = toUnit(seedKg);
    setWeightInput(
      clampMetricValue(
        weightInput,
        direction * stepVal,
        minVal,
        maxVal,
        1,
        seed
      )
    );
  };

  const handleLogWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(weightInput);
    if (Number.isNaN(parsed) || parsed < minVal || parsed > maxVal) return;
    const asKg = weightUnit === "lbs" ? lbsToKg(parsed) : parsed;
    logWeight(asKg);
    setWeightInput("");
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 1600);
  };

  const openEditWeight = (entry: WeightChartPoint) => {
    setEditingEntry(entry);
    setEditWeightVal(toUnit(entry.weightKg).toFixed(1));
    setEditDateVal(entry.date);
  };

  const handleSaveWeightEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    const parsed = parseFloat(editWeightVal);
    if (Number.isNaN(parsed) || parsed < minVal || parsed > maxVal) return;
    const asKg = weightUnit === "lbs" ? lbsToKg(parsed) : parsed;
    updateWeight(editingEntry.date, asKg, editDateVal || editingEntry.date);
    setEditingEntry(null);
  };

  const recentEntries = [...weightSeries].reverse().slice(0, 7);

  return (
    <div className="space-y-5">
      {/* Curved Charcoal Header with 14D/21D + Kg/Lbs Controls */}
      <header
        style={{ backgroundColor: "var(--app-header-bg)" }}
        className="rounded-b-[32px] px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-6 text-white"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-white/60">
              Body Composition Trend
            </p>
            <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-white">
              Weight
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {/* Kg / Lbs Unit Switcher (from Figma 4:2544) */}
            <div className="inline-flex rounded-[14px] bg-white/10 p-1">
              {(["kg", "lbs"] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => {
                    setWeightInput("");
                    setWeightUnit(u);
                  }}
                  aria-pressed={weightUnit === u}
                  className={`rounded-[10px] px-2.5 py-1 text-[11px] font-bold uppercase transition-colors ${
                    weightUnit === u
                      ? "bg-[#F97316] text-white"
                      : "text-white/65 hover:text-white"
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-[14px] bg-white/10 p-1">
              {([14, 21] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setRange(days)}
                  className={`rounded-[10px] px-2.5 py-1 text-[11px] font-bold tabular-nums transition-colors ${
                    range === days
                      ? "bg-white text-[#111214]"
                      : "text-white/65 hover:text-white"
                  }`}
                >
                  {days}D
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 3 Summary Stat Tiles */}
        <div className="mt-5 grid grid-cols-3 gap-2.5 tabular-nums">
          <div className="rounded-[20px] bg-[#F97316] p-3 text-white shadow-[0_8px_20px_rgba(249,115,22,0.35)]">
            <p className="text-[11px] font-semibold text-white/85">Current</p>
            <p className="mt-1 text-lg font-bold text-white">
              {latest ? toUnit(latest.weightKg).toFixed(1) : "—"}
              {latest && (
                <span className="ml-0.5 text-[11px] font-normal text-white/85">
                  {weightUnit}
                </span>
              )}
            </p>
            <p className="mt-0.5 text-[10px] font-semibold text-white/90">
              {dailyDelta === null
                ? "No change"
                : `${dailyDelta > 0 ? "+" : ""}${dailyDelta.toFixed(1)} ${weightUnit}`}
            </p>
          </div>

          <div className="rounded-[20px] bg-white/10 p-3">
            <p className="text-[11px] font-medium text-white/65">7d Avg</p>
            <p className="mt-1 text-lg font-bold text-white">
              {latest ? toUnit(latest.movingAvg7d).toFixed(1) : "—"}
            </p>
            <p className="mt-0.5 text-[10px] font-medium text-white/60">
              {weeklyTrendDelta === null
                ? "2+ logs"
                : `${weeklyTrendDelta > 0 ? "+" : ""}${weeklyTrendDelta.toFixed(1)}/wk`}
            </p>
          </div>

          <div className="rounded-[20px] bg-white/10 p-3">
            <p className="text-[11px] font-medium text-white/65">To Goal</p>
            <p className="mt-1 text-lg font-bold text-[#60A5FA]">
              {toGoal === null
                ? "—"
                : toGoal <= 0
                  ? "Reached"
                  : `${toGoal.toFixed(1)}`}
            </p>
            <p className="mt-0.5 text-[10px] font-medium text-white/60">
              {goals.goalWeightKg > 0
                ? `Goal ${toUnit(goals.goalWeightKg).toFixed(1)}`
                : "No target"}
            </p>
          </div>
        </div>
      </header>

      <div className="space-y-4 px-5">
        {/* Smooth Pulse Orange Trend Chart Card */}
        <Card className="bg-[var(--app-surface-elevated)] py-4 shadow-[0_6px_24px_rgba(17,18,20,0.06)]">
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <TrendingDown className="size-4 text-[#F97316]" />
                <span className="text-sm font-bold text-[var(--app-ink)]">
                  Weight Trend
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-medium text-[var(--app-ink-muted)]">
                <span className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-[#F97316]" />
                  Daily
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-0.5 w-3 rounded-full bg-[var(--app-ink)]" />
                  7d Avg
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 border-t border-dashed border-[#2563EB]" />
                  Goal
                </span>
              </div>
            </div>

            <WeightChart
              data={visibleData}
              goalWeightKg={goals.goalWeightKg}
              unit={weightUnit}
            />
          </CardContent>
        </Card>

        {/* Log Today's Weigh-In Card */}
        <Card className="py-4">
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[var(--app-ink)]">
                  Today&apos;s Weigh-In
                </h2>
                <p className="text-xs text-[var(--app-ink-muted)]">
                  Auto-syncs {todayShort} entry with Goals &amp; Account
                </p>
              </div>
              {savedFeedback && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#22C55E] px-2.5 py-0.5 text-[11px] font-bold text-white">
                  <Check className="size-3 stroke-[3]" />
                  Saved
                </span>
              )}
            </div>

            <form onSubmit={handleLogWeight} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => adjustInput(-1)}
                aria-label={`Decrease weight by ${stepVal} ${weightUnit}`}
                className="flex size-11 shrink-0 items-center justify-center rounded-[16px] bg-[var(--app-surface-elevated)] text-[var(--app-ink)] shadow-xs transition-colors hover:bg-[#F97316] hover:text-white"
              >
                <Minus className="size-4" />
              </button>

              <div className="relative flex-1">
                <Input
                  type="number"
                  step={stepVal}
                  inputMode="decimal"
                  placeholder={weightUnit === "lbs" ? "165.0" : "75.0"}
                  aria-label="Today's weight in kilograms"
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  className="h-11 rounded-[16px] border-2 border-transparent bg-[var(--app-surface-elevated)] pr-10 text-center text-base font-bold text-[var(--app-ink)] tabular-nums shadow-xs placeholder:font-normal placeholder:text-[var(--app-ink-muted)] focus-visible:border-[#F97316] focus-visible:ring-4 focus-visible:ring-[#F97316]/15"
                />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs font-semibold text-[var(--app-ink-muted)]">
                  {weightUnit}
                </span>
              </div>

              <button
                type="button"
                onClick={() => adjustInput(1)}
                aria-label={`Increase weight by ${stepVal} ${weightUnit}`}
                className="flex size-11 shrink-0 items-center justify-center rounded-[16px] bg-[var(--app-surface-elevated)] text-[var(--app-ink)] shadow-xs transition-colors hover:bg-[#F97316] hover:text-white"
              >
                <Plus className="size-4" />
              </button>

              <Button
                type="submit"
                className="h-11 rounded-[16px] bg-[#F97316] px-5 text-sm font-bold text-white hover:bg-[#EA580C]"
              >
                Save
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Recent Weigh-Ins History */}
        <section className="space-y-2.5">
          <h2 className="text-base font-bold tracking-tight text-[var(--app-ink)]">
            Recent Weigh-Ins
          </h2>

          {recentEntries.length === 0 ? (
            <Card className="py-6">
              <CardContent className="text-center text-xs text-[var(--app-ink-muted)]">
                Your weigh-in history will appear here once you save your first
                entry above.
              </CardContent>
            </Card>
          ) : (
            <Card className="py-1">
              <CardContent className="divide-y divide-[var(--app-border)] px-0 tabular-nums">
                {recentEntries.map((entry, idx) => {
                  const prev = recentEntries[idx + 1];
                  const delta = prev
                    ? toUnit(entry.weightKg) - toUnit(prev.weightKg)
                    : null;
                  return (
                    <button
                      key={entry.date}
                      type="button"
                      onClick={() => openEditWeight(entry)}
                      aria-label={`Edit weigh-in for ${entry.label}`}
                      className="flex w-full items-center justify-between px-4 py-3 text-left text-sm transition-colors hover:bg-[var(--app-surface-elevated)]"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[var(--app-ink)]">
                          {entry.label}
                        </span>
                        {idx === 0 && (
                          <span className="rounded-full bg-[#F97316]/15 px-2 py-0.5 text-[10px] font-bold text-[#F97316]">
                            Latest
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-medium text-[var(--app-ink-muted)]">
                          Avg {toUnit(entry.movingAvg7d).toFixed(1)}
                        </span>
                        {delta !== null && (
                          <span
                            className={`text-xs font-bold ${
                              delta <= 0 ? "text-[#22C55E]" : "text-[#F97316]"
                            }`}
                          >
                            {delta > 0 ? "+" : ""}
                            {delta.toFixed(1)}
                          </span>
                        )}
                        <span className="font-bold text-[var(--app-ink)]">
                          {toUnit(entry.weightKg).toFixed(1)} {weightUnit}
                        </span>
                        <Pencil className="size-3.5 text-[var(--app-ink-muted)]" />
                      </div>
                    </button>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </section>
      </div>

      {/* Contextual Edit Weigh-In Bottom Sheet */}
      <BottomSheet
        open={editingEntry !== null}
        onClose={() => setEditingEntry(null)}
        title="Edit Weigh-In"
        subtitle="Update weight or date — recalculates your 7d trend & Goals"
      >
        <form onSubmit={handleSaveWeightEdit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-weight-value" className="text-xs font-bold">
                Weight ({weightUnit})
              </Label>
              <Input
                id="edit-weight-value"
                type="number"
                step={stepVal}
                inputMode="decimal"
                min={minVal}
                max={maxVal}
                value={editWeightVal}
                onChange={(e) => setEditWeightVal(e.target.value)}
                className="h-11 rounded-[14px] bg-[var(--app-surface)] text-base font-bold text-[var(--app-ink)] tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-weight-date" className="text-xs font-bold">
                Date
              </Label>
              <Input
                id="edit-weight-date"
                type="date"
                value={editDateVal}
                onChange={(e) => setEditDateVal(e.target.value)}
                className="h-11 rounded-[14px] bg-[var(--app-surface)] text-sm font-semibold text-[var(--app-ink)]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            {editingEntry && (
              <button
                type="button"
                onClick={() => {
                  deleteWeight(editingEntry.date);
                  setEditingEntry(null);
                }}
                className="flex h-12 items-center justify-center gap-1.5 rounded-[16px] bg-red-500/10 px-4 text-xs font-bold text-red-500 hover:bg-red-500/20"
              >
                <Trash2 className="size-4" />
                Delete
              </button>
            )}
            <button
              type="submit"
              className="flex h-12 flex-1 items-center justify-center rounded-[16px] bg-[#F97316] text-sm font-bold text-white hover:bg-[#EA580C]"
            >
              Save Weigh-In
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
}
