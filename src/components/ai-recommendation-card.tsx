"use client";

import { Check, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { AiGoalRecommendation, UserGoals } from "@/lib/types";

interface AiRecommendationCardProps {
  recommendation: AiGoalRecommendation;
  currentGoals: UserGoals;
  onApply: () => void;
  onRecalculate?: () => void;
  applyLabel?: string;
}

export function AiRecommendationCard({
  recommendation,
  currentGoals,
  onApply,
  onRecalculate,
  applyLabel,
}: AiRecommendationCardProps) {
  const isAlreadyApplied =
    currentGoals.dailyCalories === recommendation.daily_calories &&
    currentGoals.dailyProtein === recommendation.protein_g &&
    Number(currentGoals.goalWeightKg.toFixed(1)) ===
      Number(recommendation.extracted_profile.targetWeightKg.toFixed(1));

  const weekly = recommendation.estimated_weekly_change_kg;
  const weeklyLabel =
    weekly === 0
      ? "0.0 kg / wk"
      : `${weekly > 0 ? "+" : ""}${weekly.toFixed(2)} kg / wk`;

  const ep = recommendation.extracted_profile;

  return (
    <Card className="border-[#8B5CF6]/40 bg-[#18181B] py-4">
      <CardContent className="space-y-3.5">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-[#8B5CF6]/15 text-[#8B5CF6]">
              <Sparkles className="size-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-[#FAFAFA]">
                AI Recommended Plan
              </h3>
              <p className="text-[11px] text-[#A1A1AA] tabular-nums">
                {ep.age}y · {ep.heightCm}cm · {ep.currentWeightKg}→
                {ep.targetWeightKg}kg
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#10B981] tabular-nums">
            {weekly <= 0 ? (
              <TrendingDown className="size-3" />
            ) : (
              <TrendingUp className="size-3" />
            )}
            {weeklyLabel}
          </span>
        </div>

        {/* 4 Macro Targets Grid */}
        <div className="grid grid-cols-4 gap-2 rounded-xl border border-[#27272A] bg-[#09090B]/80 p-2.5 text-center tabular-nums">
          <div>
            <p className="text-[10px] font-medium text-[#A1A1AA]">Calories</p>
            <p className="mt-0.5 text-sm font-bold text-[#10B981]">
              {recommendation.daily_calories.toLocaleString()}
            </p>
            <p className="text-[9px] text-[#A1A1AA]">kcal</p>
          </div>
          <div>
            <p className="text-[10px] font-medium text-[#A1A1AA]">Protein</p>
            <p className="mt-0.5 text-sm font-bold text-[#8B5CF6]">
              {recommendation.protein_g}g
            </p>
            <p className="text-[9px] text-[#A1A1AA]">daily</p>
          </div>
          <div>
            <p className="text-[10px] font-medium text-[#A1A1AA]">Carbs</p>
            <p className="mt-0.5 text-sm font-bold text-[#FAFAFA]">
              {recommendation.carbs_g}g
            </p>
            <p className="text-[9px] text-[#A1A1AA]">daily</p>
          </div>
          <div>
            <p className="text-[10px] font-medium text-[#A1A1AA]">Fat</p>
            <p className="mt-0.5 text-sm font-bold text-[#FAFAFA]">
              {recommendation.fat_g}g
            </p>
            <p className="text-[9px] text-[#A1A1AA]">daily</p>
          </div>
        </div>

        {/* AI Coaching Rationale */}
        <p className="rounded-xl border border-[#27272A]/80 bg-[#09090B]/50 px-3 py-2.5 text-xs leading-relaxed text-[#FAFAFA]/90">
          {recommendation.ai_rationale}
        </p>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <Button
            type="button"
            onClick={onApply}
            className="h-10 flex-1 rounded-xl bg-[#10B981] text-xs font-semibold text-[#09090B] hover:bg-[#10B981]/90"
          >
            <Check className="size-4 stroke-[2.5]" />
            {applyLabel ??
              (isAlreadyApplied ? "Targets Applied" : "Apply These Targets")}
          </Button>
          {onRecalculate && (
            <Button
              type="button"
              variant="outline"
              onClick={onRecalculate}
              className="h-10 rounded-xl border-[#27272A] bg-[#09090B] px-3 text-xs font-medium text-[#A1A1AA] hover:bg-[#27272A] hover:text-[#FAFAFA]"
            >
              Adjust
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
