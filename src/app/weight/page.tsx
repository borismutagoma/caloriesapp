"use client";

import { useEffect, useState } from "react";
import { Check, Minus, Plus, TrendingDown } from "lucide-react";
import { WeightChart } from "@/components/weight-chart";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useTracker } from "@/context/tracker-context";

type RangeOption = 14 | 21;

export default function WeightPage() {
  const { weightSeries, goals, logWeight } = useTracker();
  const [range, setRange] = useState<RangeOption>(14);

  const latest = weightSeries[weightSeries.length - 1];
  const previous = weightSeries[weightSeries.length - 2];
  const weekAgo = weightSeries[Math.max(0, weightSeries.length - 8)];

  const [weightInput, setWeightInput] = useState<string>(
    latest ? latest.weightKg.toFixed(1) : "79.2"
  );
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    if (latest) {
      setWeightInput(latest.weightKg.toFixed(1));
    }
  }, [latest]);

  const visibleData = weightSeries.slice(-range);
  const dailyDelta =
    latest && previous ? latest.weightKg - previous.weightKg : 0;
  const weeklyTrendDelta =
    latest && weekAgo ? latest.movingAvg7d - weekAgo.movingAvg7d : 0;
  const toGoal = latest ? latest.weightKg - goals.goalWeightKg : 0;

  const adjustInput = (delta: number) => {
    const current = parseFloat(weightInput);
    const base = Number.isNaN(current) ? (latest?.weightKg ?? 79.2) : current;
    const next = Math.max(30, Math.min(250, Number((base + delta).toFixed(1))));
    setWeightInput(next.toFixed(1));
  };

  const handleLogWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(weightInput);
    if (Number.isNaN(parsed) || parsed < 30 || parsed > 250) return;
    logWeight(parsed);
    setWeightInput(parsed.toFixed(1));
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 1600);
  };

  const recentEntries = [...weightSeries].reverse().slice(0, 7);

  return (
    <div className="space-y-4">
      {/* Header + Range Toggle */}
      <header className="flex items-end justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-[#A1A1AA]">Body Trend</p>
          <h1 className="text-2xl font-bold tracking-tight text-[#FAFAFA]">
            Weight
          </h1>
        </div>

        <div className="inline-flex rounded-xl border border-[#27272A] bg-[#18181B] p-1">
          {([14, 21] as const).map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => setRange(days)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors ${
                range === days
                  ? "bg-[#27272A] text-[#FAFAFA]"
                  : "text-[#A1A1AA] hover:text-[#FAFAFA]"
              }`}
            >
              {days}D
            </button>
          ))}
        </div>
      </header>

      {/* Summary Metric Tiles */}
      <div className="grid grid-cols-3 gap-2.5 tabular-nums">
        <Card className="py-3">
          <CardContent className="px-3">
            <p className="text-[11px] font-medium text-[#A1A1AA]">Current</p>
            <p className="mt-1 text-lg font-bold text-[#FAFAFA]">
              {latest?.weightKg.toFixed(1)}
              <span className="ml-0.5 text-xs font-normal text-[#A1A1AA]">
                kg
              </span>
            </p>
            <p
              className={`mt-0.5 text-[11px] font-medium ${
                dailyDelta <= 0 ? "text-[#10B981]" : "text-[#A1A1AA]"
              }`}
            >
              {dailyDelta > 0 ? "+" : ""}
              {dailyDelta.toFixed(1)} kg
            </p>
          </CardContent>
        </Card>

        <Card className="py-3">
          <CardContent className="px-3">
            <p className="text-[11px] font-medium text-[#A1A1AA]">7d Avg</p>
            <p className="mt-1 text-lg font-bold text-[#8B5CF6]">
              {latest?.movingAvg7d.toFixed(1)}
              <span className="ml-0.5 text-xs font-normal text-[#A1A1AA]">
                kg
              </span>
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-[#A1A1AA]">
              {weeklyTrendDelta > 0 ? "+" : ""}
              {weeklyTrendDelta.toFixed(1)} / 7d
            </p>
          </CardContent>
        </Card>

        <Card className="py-3">
          <CardContent className="px-3">
            <p className="text-[11px] font-medium text-[#A1A1AA]">To Goal</p>
            <p className="mt-1 text-lg font-bold text-[#10B981]">
              {toGoal > 0 ? toGoal.toFixed(1) : "0.0"}
              <span className="ml-0.5 text-xs font-normal text-[#A1A1AA]">
                kg
              </span>
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-[#A1A1AA]">
              Goal {goals.goalWeightKg.toFixed(1)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Recharts Line Chart Card */}
      <Card className="py-4">
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <TrendingDown className="size-4 text-[#10B981]" />
              <span className="text-sm font-semibold text-[#FAFAFA]">
                Weight Trend
              </span>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#A1A1AA]">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-[#FAFAFA]" />
                Daily
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-3 rounded-full bg-[#8B5CF6]" />
                7d Avg
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 border-t border-dashed border-[#10B981]" />
                Goal
              </span>
            </div>
          </div>

          <WeightChart data={visibleData} goalWeightKg={goals.goalWeightKg} />
        </CardContent>
      </Card>

      {/* Log Today's Weigh-In Card */}
      <Card className="py-4">
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#FAFAFA]">
                Today&apos;s Weigh-In
              </h2>
              <p className="text-xs text-[#A1A1AA]">
                Updates Dec 2 entry &amp; 7-day average live
              </p>
            </div>
            {savedFeedback && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#10B981]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#10B981]">
                <Check className="size-3 stroke-[3]" />
                Saved
              </span>
            )}
          </div>

          <form onSubmit={handleLogWeight} className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => adjustInput(-0.1)}
              aria-label="Decrease weight by 0.1 kg"
              className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[#27272A] bg-[#09090B] text-[#FAFAFA] transition-colors hover:bg-[#27272A]"
            >
              <Minus className="size-4" />
            </button>

            <div className="relative flex-1">
              <Input
                type="number"
                step="0.1"
                inputMode="decimal"
                aria-label="Today's weight in kilograms"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                className="h-10 rounded-xl border-[#27272A] bg-[#09090B] pr-9 text-center text-base font-bold text-[#FAFAFA] tabular-nums focus-visible:border-[#10B981]"
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs font-medium text-[#A1A1AA]">
                kg
              </span>
            </div>

            <button
              type="button"
              onClick={() => adjustInput(0.1)}
              aria-label="Increase weight by 0.1 kg"
              className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[#27272A] bg-[#09090B] text-[#FAFAFA] transition-colors hover:bg-[#27272A]"
            >
              <Plus className="size-4" />
            </button>

            <Button
              type="submit"
              className="h-10 rounded-xl bg-[#10B981] px-4 text-sm font-semibold text-[#09090B] hover:bg-[#10B981]/90"
            >
              Save
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Recent Weigh-Ins History */}
      <section className="space-y-2.5 pt-1">
        <h2 className="text-base font-semibold tracking-tight text-[#FAFAFA]">
          Recent Weigh-Ins
        </h2>

        <Card className="py-1">
          <CardContent className="divide-y divide-[#27272A] px-0">
            {recentEntries.map((entry, idx) => {
              const prevEntry = recentEntries[idx + 1];
              const diff = prevEntry
                ? entry.weightKg - prevEntry.weightKg
                : 0;
              return (
                <div
                  key={entry.id}
                  className="flex items-center justify-between px-4 py-2.5 text-sm tabular-nums"
                >
                  <div>
                    <p className="font-medium text-[#FAFAFA]">{entry.label}</p>
                    <p className="text-[11px] text-[#8B5CF6]">
                      7d avg {entry.movingAvg7d.toFixed(1)} kg
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-[#FAFAFA]">
                      {entry.weightKg.toFixed(1)} kg
                    </p>
                    {prevEntry && (
                      <p
                        className={`text-[11px] font-medium ${
                          diff < 0
                            ? "text-[#10B981]"
                            : diff > 0
                              ? "text-[#A1A1AA]"
                              : "text-[#A1A1AA]/70"
                        }`}
                      >
                        {diff > 0 ? "+" : ""}
                        {diff.toFixed(1)} kg
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
