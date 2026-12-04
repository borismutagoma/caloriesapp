import type {
  Gender,
  MealIngredient,
  PrimaryGoal,
  WeightEntry,
  WeightUnit,
} from "@/lib/types";

export interface Per100gMacros {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface FoodSearchItem {
  id: string;
  name: string;
  brand: string | null;
  per100g: Per100gMacros;
}

export interface OffProduct {
  code?: string;
  _id?: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  nutriments?: Record<string, number | string | undefined>;
}

export function toNonNegativeNumber(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function scaleMacrosFromPer100g(base: Per100gMacros, grams: number) {
  const safeGrams = Number.isFinite(grams) && grams >= 0 ? grams : 0;
  return {
    calories: Math.round((base.kcal * safeGrams) / 100),
    protein: Math.round((base.protein * safeGrams) / 100),
    carbs: Math.round((base.carbs * safeGrams) / 100),
    fat: Math.round((base.fat * safeGrams) / 100),
  };
}

export function parseOffProducts(
  products: OffProduct[] | undefined
): FoodSearchItem[] {
  if (!Array.isArray(products)) return [];
  const items: FoodSearchItem[] = [];

  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    const productName = (p.product_name || p.product_name_en || "").trim();
    if (!productName) continue;

    const n = p.nutriments ?? {};
    const kcal =
      toNonNegativeNumber(n["energy-kcal_100g"]) ||
      toNonNegativeNumber(n["energy-kcal"]) ||
      (toNonNegativeNumber(n["energy_100g"]) > 0
        ? toNonNegativeNumber(n["energy_100g"]) / 4.184
        : 0);
    const protein =
      toNonNegativeNumber(n["proteins_100g"]) ||
      toNonNegativeNumber(n["proteins"]);
    const carbs =
      toNonNegativeNumber(n["carbohydrates_100g"]) ||
      toNonNegativeNumber(n["carbohydrates"]);
    const fat =
      toNonNegativeNumber(n["fat_100g"]) || toNonNegativeNumber(n["fat"]);

    const brand = p.brands?.split(",")[0]?.trim() || null;

    items.push({
      id: p.code || p._id || `off-${i}-${productName}`,
      name: productName,
      brand,
      per100g: {
        kcal: Number(kcal.toFixed(1)),
        protein: Number(protein.toFixed(1)),
        carbs: Number(carbs.toFixed(1)),
        fat: Number(fat.toFixed(1)),
      },
    });
  }

  return items;
}

export function sumMealIngredients(ingredients: MealIngredient[]) {
  return ingredients.reduce(
    (acc, item) => ({
      calories: acc.calories + item.calories,
      protein: acc.protein + item.protein,
      carbs: acc.carbs + item.carbs,
      fat: acc.fat + item.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

export function computeMacroProgress(consumed: number, target: number) {
  const safeConsumed = Math.max(0, consumed);
  const safeTarget = Math.max(0, target);
  const remaining = safeTarget - safeConsumed;
  const isOver = safeTarget > 0 && remaining < 0;
  const rawPct = safeTarget > 0 ? Math.round((safeConsumed / safeTarget) * 100) : 0;
  const clampedPct = Math.min(100, Math.max(0, rawPct));

  return {
    remaining,
    isOver,
    pct: rawPct,
    clampedPct,
  };
}

export interface GuidedStepValidationInput {
  primaryGoal: PrimaryGoal | null;
  gender: Gender | null;
  age: string;
  heightCm: string;
  currentWeight: string;
  targetWeight: string;
  activityLevel: string;
  mealFrequency: string;
  sleepHours: string;
}

export function canAdvanceGuidedStep(
  step: 1 | 2 | 3 | 4 | 5 | 6 | 7,
  state: GuidedStepValidationInput
): boolean {
  if (step === 1) return state.primaryGoal !== null;
  if (step === 2) return state.gender !== null;
  if (step === 3) {
    const a = Number(state.age);
    return state.age.trim() !== "" && a >= 14 && a <= 100;
  }
  if (step === 4) {
    const h = Number(state.heightCm);
    const cw = Number(state.currentWeight);
    const tw = Number(state.targetWeight);
    return (
      state.heightCm.trim() !== "" &&
      state.currentWeight.trim() !== "" &&
      state.targetWeight.trim() !== "" &&
      h >= 120 &&
      h <= 230 &&
      cw >= 30 &&
      cw <= 250 &&
      tw >= 30 &&
      tw <= 250
    );
  }
  if (step === 5) return state.activityLevel.trim() !== "";
  if (step === 6) {
    return (
      state.mealFrequency.trim() !== "" && state.sleepHours.trim() !== ""
    );
  }
  if (step === 7) return true; // Avatar choice is optional or user-selected
  return false;
}

export function shouldShowMainApp(params: {
  isLoaded: boolean;
  supabaseReady: boolean;
  hasAuthUser: boolean;
  onboardingCompleted: boolean;
  isRedoingOnboarding: boolean;
}): boolean {
  if (!params.isLoaded) return false;
  if (params.isRedoingOnboarding) return false;
  return params.supabaseReady
    ? params.hasAuthUser
    : params.onboardingCompleted;
}

export function clampMetricValue(
  currentStr: string,
  delta: number,
  min: number,
  max: number,
  decimals = 0,
  emptySeed = min
): string {
  const parsed = parseFloat(currentStr);
  const base = Number.isNaN(parsed) ? emptySeed : parsed;
  const clamped = Math.min(max, Math.max(min, base + delta));
  return decimals > 0
    ? clamped.toFixed(decimals)
    : String(Math.round(clamped));
}

export function upsertWeightEntry(
  weights: WeightEntry[],
  entry: WeightEntry
): WeightEntry[] {
  const existingIdx = weights.findIndex((item) => item.date === entry.date);
  let next: WeightEntry[];
  if (existingIdx !== -1) {
    next = [...weights];
    next[existingIdx] = {
      ...next[existingIdx],
      weightKg: entry.weightKg,
      label: entry.label || next[existingIdx].label,
    };
  } else {
    next = [...weights, entry];
  }
  return next.sort((a, b) => a.date.localeCompare(b.date));
}

export function resolveLatestWeightKg(
  weights: Pick<WeightEntry, "date" | "weightKg">[],
  fallbackWeightKg: number
): number {
  if (weights.length === 0) {
    return fallbackWeightKg > 0 ? fallbackWeightKg : 0;
  }
  let latest = weights[0];
  for (let i = 1; i < weights.length; i++) {
    if (weights[i].date >= latest.date) {
      latest = weights[i];
    }
  }
  return latest.weightKg > 0
    ? latest.weightKg
    : fallbackWeightKg > 0
      ? fallbackWeightKg
      : 0;
}

const KG_TO_LBS = 2.2046226218;

export function kgToLbs(kg: number): number {
  if (!Number.isFinite(kg) || kg <= 0) return 0;
  return Number((kg * KG_TO_LBS).toFixed(1));
}

export function lbsToKg(lbs: number): number {
  if (!Number.isFinite(lbs) || lbs <= 0) return 0;
  return Number((lbs / KG_TO_LBS).toFixed(1));
}

export function formatWeightByUnit(kg: number, unit: WeightUnit): string {
  if (!Number.isFinite(kg) || kg <= 0) return "—";
  const value = unit === "lbs" ? kgToLbs(kg) : Number(kg.toFixed(1));
  return `${value.toFixed(1)} ${unit}`;
}

export function clampHydrationMl(currentMl: number, deltaMl: number): number {
  const safeCurrent = Number.isFinite(currentMl) ? currentMl : 0;
  const safeDelta = Number.isFinite(deltaMl) ? deltaMl : 0;
  return Math.min(10000, Math.max(0, Math.round(safeCurrent + safeDelta)));
}

export function computeHydrationProgress(currentMl: number, goalMl: number) {
  const safeCurrent = Math.max(0, Math.round(currentMl || 0));
  const safeGoal = Math.max(250, Math.round(goalMl || 2000));
  const remainingMl = Math.max(0, safeGoal - safeCurrent);
  const pct = Math.min(100, Math.round((safeCurrent / safeGoal) * 100));
  return {
    currentMl: safeCurrent,
    goalMl: safeGoal,
    remainingMl,
    pct,
    isGoalMet: safeCurrent >= safeGoal,
  };
}

export function computeMacroBreakdown(params: {
  fat: number;
  carbs: number;
  protein: number;
  fatTarget?: number;
  carbsTarget?: number;
  proteinTarget?: number;
  hydrationMl: number;
  hydrationGoalMl: number;
}) {
  const fatTarget = Math.max(1, params.fatTarget || 70);
  const carbsTarget = Math.max(1, params.carbsTarget || 220);
  const proteinTarget = Math.max(1, params.proteinTarget || 150);
  const hydration = computeHydrationProgress(
    params.hydrationMl,
    params.hydrationGoalMl
  );

  return {
    fatPct: Math.min(100, Math.round((Math.max(0, params.fat) / fatTarget) * 100)),
    carbsPct: Math.min(
      100,
      Math.round((Math.max(0, params.carbs) / carbsTarget) * 100)
    ),
    proteinPct: Math.min(
      100,
      Math.round((Math.max(0, params.protein) / proteinTarget) * 100)
    ),
    hydrationPct: hydration.pct,
  };
}

export function computeDailyNutritionScore(params: {
  calories: number;
  calorieTarget: number;
  protein: number;
  proteinTarget: number;
  hydrationMl: number;
  hydrationGoalMl: number;
  mealsLogged: number;
}): number {
  if (params.mealsLogged === 0 && params.hydrationMl === 0) return 0;

  let calorieScore = 0;
  if (params.calorieTarget > 0 && params.calories > 0) {
    const ratio = params.calories / params.calorieTarget;
    const diff = Math.abs(1 - ratio);
    calorieScore = Math.max(0, Math.round((1 - Math.min(1, diff)) * 45));
  }

  let proteinScore = 0;
  if (params.proteinTarget > 0 && params.protein > 0) {
    proteinScore = Math.min(
      35,
      Math.round((params.protein / params.proteinTarget) * 35)
    );
  }

  const hydration = computeHydrationProgress(
    params.hydrationMl,
    params.hydrationGoalMl
  );
  const hydrationScore = Math.round((hydration.pct / 100) * 20);

  return Math.min(100, Math.max(0, calorieScore + proteinScore + hydrationScore));
}
