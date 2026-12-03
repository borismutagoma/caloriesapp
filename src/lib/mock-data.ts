import type {
  MealEntry,
  MealPreset,
  UserGoals,
  UserProfile,
  WeightChartPoint,
  WeightEntry,
} from "./types";

export const EMPTY_GOALS: UserGoals = {
  dailyCalories: 0,
  dailyProtein: 0,
  goalWeightKg: 0,
  dailyCarbs: 0,
  dailyFat: 0,
};

export const EMPTY_USER_PROFILE: UserProfile = {
  age: 0,
  heightCm: 0,
  currentWeightKg: 0,
  targetWeightKg: 0,
  activityLevel: "",
  primaryGoal: "cut",
  mealFrequency: "",
  sleepHours: "",
  dietaryNotes: "",
  onboardingCompleted: false,
};

export const INITIAL_MEALS: MealEntry[] = [];
export const MEAL_PRESETS: MealPreset[] = [];
export const INITIAL_WEIGHTS: WeightEntry[] = [];

export function computeWeightSeries(entries: WeightEntry[]): WeightChartPoint[] {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((entry, idx) => {
    const start = Math.max(0, idx - 6);
    const windowSlice = sorted.slice(start, idx + 1);
    const avg =
      windowSlice.reduce((sum, item) => sum + item.weightKg, 0) /
      windowSlice.length;
    return {
      ...entry,
      movingAvg7d: Number(avg.toFixed(2)),
    };
  });
}
