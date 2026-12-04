"use client";

import { useState } from "react";
import { Check, CheckCheck, ChevronDown, ChevronRight, Trash2 } from "lucide-react";
import { MealVisualBadge } from "@/components/meal-visual-badge";
import { Card, CardContent } from "@/components/ui/card";
import { useTracker } from "@/context/tracker-context";
import { getMessages } from "@/lib/i18n";
import type { MealEntry, MealPreset } from "@/lib/types";

interface MealPrepChecklistProps {
  /** Compact collapsible mode for Today dashboard; always expanded on Log */
  collapsible?: boolean;
  /** Allow deleting presets from the checklist (enabled on Log) */
  allowDelete?: boolean;
  onMealLogged?: (preset: MealPreset) => void;
}

export function isPresetLoggedToday(
  preset: MealPreset,
  todayMeals: MealEntry[]
): boolean {
  const targetName = preset.name.trim().toLowerCase();
  return todayMeals.some(
    (m) =>
      m.category === preset.category &&
      m.name.trim().toLowerCase() === targetName
  );
}

/**
 * Minimalist Daily Meal Prep Checklist:
 * Check off recurring/prepped meals with 1 tap each day (zero relogging),
 * uncheck to remove if tapped by mistake, or tap "Log All" to check off the whole day.
 */
export function MealPrepChecklist({
  collapsible = false,
  allowDelete = false,
  onMealLogged,
}: MealPrepChecklistProps) {
  const {
    presets,
    meals,
    locale,
    togglePrepMealForToday,
    deletePreset,
  } = useTracker();
  const [expanded, setExpanded] = useState(true);

  if (presets.length === 0) return null;

  const t = getMessages(locale);
  const isFr = locale === "fr";
  const completedCount = presets.filter((p) =>
    isPresetLoggedToday(p, meals)
  ).length;
  const remainingPresets = presets.filter((p) => !isPresetLoggedToday(p, meals));

  const handleToggle = (preset: MealPreset) => {
    const result = togglePrepMealForToday(preset);
    if (result === "added") {
      onMealLogged?.(preset);
    }
  };

  const handleLogAllRemaining = () => {
    for (const preset of remainingPresets) {
      togglePrepMealForToday(preset);
    }
  };

  return (
    <Card className="bg-[var(--app-surface-elevated)] py-3.5 shadow-[0_6px_24px_rgba(17,18,20,0.06)]">
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          {collapsible ? (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className="flex min-w-0 items-center gap-2 text-left"
            >
              {expanded ? (
                <ChevronDown className="size-4 shrink-0 text-[var(--app-ink-muted)]" />
              ) : (
                <ChevronRight className="size-4 shrink-0 text-[var(--app-ink-muted)]" />
              )}
              <h2 className="truncate text-sm font-bold text-[var(--app-ink)]">
                {isFr ? "Meal Prep du Jour" : "Daily Meal Prep"}
              </h2>
              <span className="rounded-full bg-[var(--app-surface)] px-2 py-0.5 text-[11px] font-bold text-[var(--app-ink-muted)] tabular-nums">
                {completedCount}/{presets.length}
              </span>
            </button>
          ) : (
            <div className="flex min-w-0 items-center gap-2">
              <h2 className="truncate text-sm font-bold text-[var(--app-ink)]">
                {isFr ? "Checklist Meal Prep" : "Daily Meal Prep Checklist"}
              </h2>
              <span className="rounded-full bg-[var(--app-surface)] px-2 py-0.5 text-[11px] font-bold text-[var(--app-ink-muted)] tabular-nums">
                {completedCount}/{presets.length}
              </span>
            </div>
          )}

          {remainingPresets.length > 0 && (
            <button
              type="button"
              onClick={handleLogAllRemaining}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F97316]/15 px-2.5 py-1 text-[11px] font-bold text-[#F97316] transition-colors hover:bg-[#F97316] hover:text-white"
            >
              <CheckCheck className="size-3.5" />
              {isFr ? "Tout cocher" : "Log All"}
            </button>
          )}
        </div>

        {expanded && (
          <div className="space-y-2">
            {presets.map((preset) => {
              const checked = isPresetLoggedToday(preset, meals);
              return (
                <div
                  key={preset.id}
                  className={`flex items-center justify-between gap-2.5 rounded-[18px] border px-3 py-2 transition-all ${
                    checked
                      ? "border-[#22C55E]/35 bg-[#22C55E]/8"
                      : "border-[var(--app-border)] bg-[var(--app-surface)]"
                  }`}
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    aria-label={`${
                      checked
                        ? isFr
                          ? "Retirer"
                          : "Uncheck"
                        : isFr
                          ? "Logger"
                          : "Check off"
                    } ${preset.name}`}
                    onClick={() => handleToggle(preset)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <span
                      className={`flex size-6 shrink-0 items-center justify-center rounded-lg border-2 transition-colors ${
                        checked
                          ? "border-[#22C55E] bg-[#22C55E] text-white"
                          : "border-[var(--app-ink-muted)]/50 bg-[var(--app-surface-elevated)]"
                      }`}
                    >
                      {checked && <Check className="size-3.5 stroke-[3]" />}
                    </span>

                    <MealVisualBadge
                      mealName={preset.name}
                      category={preset.category}
                      ingredients={preset.ingredients}
                      size="sm"
                    />

                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-xs font-bold ${
                          checked
                            ? "text-[var(--app-ink-muted)] line-through"
                            : "text-[var(--app-ink)]"
                        }`}
                      >
                        {preset.name}
                      </p>
                      <p className="text-[11px] font-medium text-[var(--app-ink-muted)] tabular-nums">
                        {t.categories[preset.category]} · {preset.calories} kcal
                        · {preset.protein}g P
                      </p>
                    </div>
                  </button>

                  {allowDelete && (
                    <button
                      type="button"
                      onClick={() => deletePreset(preset.id)}
                      aria-label={`Delete preset ${preset.name}`}
                      className="flex size-8 shrink-0 items-center justify-center rounded-xl text-[var(--app-ink-muted)] transition-colors hover:bg-red-500/15 hover:text-red-500"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
