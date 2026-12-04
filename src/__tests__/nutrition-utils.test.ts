import { describe, expect, it } from "vitest";
import { computeWeightSeries } from "@/lib/mock-data";
import {
  canAdvanceGuidedStep,
  clampHydrationMl,
  clampMetricValue,
  computeDailyNutritionScore,
  computeHydrationProgress,
  computeMacroBreakdown,
  computeMacroProgress,
  formatWeightByUnit,
  kgToLbs,
  lbsToKg,
  parseOffProducts,
  resolveLatestWeightKg,
  scaleMacrosFromPer100g,
  shouldShowMainApp,
  sumMealIngredients,
  upsertWeightEntry,
} from "@/lib/nutrition-utils";

describe("scaleMacrosFromPer100g", () => {
  it("scales per-100g macros accurately for arbitrary gram portions", () => {
    const base = { kcal: 268, protein: 8.1, carbs: 47, fat: 4.2 };
    expect(scaleMacrosFromPer100g(base, 100)).toEqual({
      calories: 268,
      protein: 8,
      carbs: 47,
      fat: 4,
    });
    expect(scaleMacrosFromPer100g(base, 85)).toEqual({
      calories: 228,
      protein: 7,
      carbs: 40,
      fat: 4,
    });
  });

  it("clamps negative or NaN gram inputs safely to zero", () => {
    const base = { kcal: 200, protein: 20, carbs: 10, fat: 5 };
    expect(scaleMacrosFromPer100g(base, -50)).toEqual({
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
    });
    expect(scaleMacrosFromPer100g(base, Number.NaN)).toEqual({
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
    });
  });
});

describe("parseOffProducts", () => {
  it("parses valid Open Food Facts items and converts kJ to kcal when needed", () => {
    const items = parseOffProducts([
      {
        code: "123",
        product_name: "Pain De Mie Bio",
        brands: "La Boulangère, Other",
        nutriments: {
          "energy-kcal_100g": 268,
          proteins_100g: 8.1,
          carbohydrates_100g: 47,
          fat_100g: 4.2,
        },
      },
      {
        code: "456",
        product_name_en: "Whole Milk",
        nutriments: {
          energy_100g: 268, // kJ -> ~64.1 kcal
          proteins: 3.3,
          carbohydrates: 4.8,
          fat: 3.6,
        },
      },
      {
        code: "789",
        product_name: "   ", // should be ignored
      },
    ]);

    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      id: "123",
      name: "Pain De Mie Bio",
      brand: "La Boulangère",
      per100g: { kcal: 268, protein: 8.1, carbs: 47, fat: 4.2 },
    });
    expect(items[1].per100g.kcal).toBeCloseTo(64.1, 1);
  });
});

describe("sumMealIngredients", () => {
  it("sums calories, protein, carbs, and fat across staged ingredients", () => {
    const totals = sumMealIngredients([
      {
        id: "1",
        name: "Lait entier",
        amountLabel: "250ml",
        calories: 160,
        protein: 9,
        carbs: 12,
        fat: 9,
      },
      {
        id: "2",
        name: "Bread",
        amountLabel: "2 slices",
        calories: 180,
        protein: 6,
        carbs: 33,
        fat: 2,
      },
      {
        id: "3",
        name: "Honey",
        amountLabel: "1 spoon",
        calories: 64,
        protein: 0,
        carbs: 17,
        fat: 0,
      },
    ]);

    expect(totals).toEqual({
      calories: 404,
      protein: 15,
      carbs: 62,
      fat: 11,
    });
  });
});

describe("computeMacroProgress", () => {
  it("calculates normal, over-target, and zero-target progress cleanly", () => {
    expect(computeMacroProgress(1000, 2000)).toEqual({
      remaining: 1000,
      isOver: false,
      pct: 50,
      clampedPct: 50,
    });

    expect(computeMacroProgress(2400, 2000)).toEqual({
      remaining: -400,
      isOver: true,
      pct: 120,
      clampedPct: 100,
    });

    expect(computeMacroProgress(0, 0)).toEqual({
      remaining: 0,
      isOver: false,
      pct: 0,
      clampedPct: 0,
    });
  });
});

describe("computeWeightSeries", () => {
  it("sorts entries chronologically and computes a rolling 7-day moving average", () => {
    const series = computeWeightSeries([
      { id: "3", date: "2026-12-03", label: "Dec 3", weightKg: 79.0 },
      { id: "1", date: "2026-12-01", label: "Dec 1", weightKg: 80.0 },
      { id: "2", date: "2026-12-02", label: "Dec 2", weightKg: 79.5 },
    ]);

    expect(series.map((s) => s.date)).toEqual([
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
    ]);
    expect(series[0].movingAvg7d).toBe(80);
    expect(series[1].movingAvg7d).toBe(79.75);
    expect(series[2].movingAvg7d).toBe(79.5);
  });
});

describe("canAdvanceGuidedStep (no prefilled or auto-selected defaults)", () => {
  const blankState = {
    primaryGoal: null,
    gender: null,
    age: "",
    heightCm: "",
    currentWeight: "",
    targetWeight: "",
    activityLevel: "",
    mealFrequency: "",
    sleepHours: "",
  };

  it("blocks advancing on steps 1..6 while blank/unselected and allows optional step 7 avatar", () => {
    expect(canAdvanceGuidedStep(1, blankState)).toBe(false);
    expect(canAdvanceGuidedStep(2, blankState)).toBe(false);
    expect(canAdvanceGuidedStep(3, blankState)).toBe(false);
    expect(canAdvanceGuidedStep(4, blankState)).toBe(false);
    expect(canAdvanceGuidedStep(5, blankState)).toBe(false);
    expect(canAdvanceGuidedStep(6, blankState)).toBe(false);
    expect(canAdvanceGuidedStep(7, blankState)).toBe(true);
  });

  it("allows advancing across all 7 steps once valid choices (including gender) and metrics are entered", () => {
    const filled = {
      primaryGoal: "cut" as const,
      gender: "female" as const,
      age: "25",
      heightCm: "180",
      currentWeight: "80",
      targetWeight: "75",
      activityLevel: "Active Athlete / Gym (3–4x/wk)",
      mealFrequency: "3 Classic Meals",
      sleepHours: "7–8 hrs (Optimal)",
    };

    expect(canAdvanceGuidedStep(1, filled)).toBe(true);
    expect(canAdvanceGuidedStep(2, filled)).toBe(true);
    expect(canAdvanceGuidedStep(3, filled)).toBe(true);
    expect(canAdvanceGuidedStep(4, filled)).toBe(true);
    expect(canAdvanceGuidedStep(5, filled)).toBe(true);
    expect(canAdvanceGuidedStep(6, filled)).toBe(true);
    expect(canAdvanceGuidedStep(7, filled)).toBe(true);
  });
});

describe("shouldShowMainApp & clampMetricValue", () => {
  it("routes logged-in users directly to app unless redoing onboarding", () => {
    expect(
      shouldShowMainApp({
        isLoaded: false,
        supabaseReady: true,
        hasAuthUser: true,
        onboardingCompleted: true,
        isRedoingOnboarding: false,
      })
    ).toBe(false);

    expect(
      shouldShowMainApp({
        isLoaded: true,
        supabaseReady: true,
        hasAuthUser: true,
        onboardingCompleted: true,
        isRedoingOnboarding: false,
      })
    ).toBe(true);

    expect(
      shouldShowMainApp({
        isLoaded: true,
        supabaseReady: true,
        hasAuthUser: true,
        onboardingCompleted: true,
        isRedoingOnboarding: true,
      })
    ).toBe(false);
  });

  it("clamps stepped metric values cleanly within bounds", () => {
    expect(clampMetricValue("", 0.5, 30, 250, 1, 74.5)).toBe("75.0");
    expect(clampMetricValue("250", 1, 30, 250, 1, 75)).toBe("250.0");
    expect(clampMetricValue("30", -1, 30, 250, 1, 75)).toBe("30.0");
  });
});

describe("upsertWeightEntry & resolveLatestWeightKg", () => {
  it("updates an existing date in place and keeps entries sorted chronologically", () => {
    const initial = [
      { id: "w2", date: "2026-12-03", label: "Dec 3", weightKg: 79.2 },
      { id: "w1", date: "2026-12-01", label: "Dec 1", weightKg: 80.0 },
    ];

    const updated = upsertWeightEntry(initial, {
      id: "w-new",
      date: "2026-12-03",
      label: "Dec 3",
      weightKg: 78.4,
    });

    expect(updated).toHaveLength(2);
    expect(updated[0].date).toBe("2026-12-01");
    expect(updated[1]).toMatchObject({ date: "2026-12-03", weightKg: 78.4 });
  });

  it("resolves the latest weight by date and falls back to profile weight when empty", () => {
    expect(resolveLatestWeightKg([], 79.2)).toBe(79.2);
    expect(
      resolveLatestWeightKg(
        [
          { date: "2026-12-03", weightKg: 78.1 },
          { date: "2026-12-01", weightKg: 80.0 },
        ],
        79.2
      )
    ).toBe(78.1);
  });
});

describe("weight unit conversion utilities", () => {
  it("converts kg <-> lbs accurately and formats by unit", () => {
    expect(kgToLbs(70)).toBeCloseTo(154.3, 1);
    expect(lbsToKg(154.3)).toBeCloseTo(70.0, 1);
    expect(kgToLbs(0)).toBe(0);
    expect(lbsToKg(-10)).toBe(0);

    expect(formatWeightByUnit(70, "kg")).toBe("70.0 kg");
    expect(formatWeightByUnit(70, "lbs")).toBe("154.3 lbs");
    expect(formatWeightByUnit(0, "kg")).toBe("—");
  });
});

describe("hydration, macro breakdown, and daily nutrition score", () => {
  it("clamps hydration cleanly and computes hydration progress", () => {
    expect(clampHydrationMl(0, -250)).toBe(0);
    expect(clampHydrationMl(500, 250)).toBe(750);
    expect(clampHydrationMl(9900, 500)).toBe(10000);

    expect(computeHydrationProgress(500, 2000)).toEqual({
      currentMl: 500,
      goalMl: 2000,
      remainingMl: 1500,
      pct: 25,
      isGoalMet: false,
    });
    expect(computeHydrationProgress(2250, 2000)).toEqual({
      currentMl: 2250,
      goalMl: 2000,
      remainingMl: 0,
      pct: 100,
      isGoalMet: true,
    });
  });

  it("computes Calorie Stats vertical bar percentages accurately", () => {
    expect(
      computeMacroBreakdown({
        fat: 35,
        carbs: 110,
        protein: 150,
        fatTarget: 70,
        carbsTarget: 220,
        proteinTarget: 150,
        hydrationMl: 1000,
        hydrationGoalMl: 2000,
      })
    ).toEqual({
      fatPct: 50,
      carbsPct: 50,
      proteinPct: 100,
      hydrationPct: 50,
    });
  });

  it("returns 0 nutrition score when empty and 100 when all daily targets are met", () => {
    expect(
      computeDailyNutritionScore({
        calories: 0,
        calorieTarget: 2000,
        protein: 0,
        proteinTarget: 150,
        hydrationMl: 0,
        hydrationGoalMl: 2000,
        mealsLogged: 0,
      })
    ).toBe(0);

    expect(
      computeDailyNutritionScore({
        calories: 2000,
        calorieTarget: 2000,
        protein: 150,
        proteinTarget: 150,
        hydrationMl: 2000,
        hydrationGoalMl: 2000,
        mealsLogged: 3,
      })
    ).toBe(100);
  });
});
