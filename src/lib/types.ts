export type MealCategory = "Breakfast" | "Lunch" | "Dinner" | "Snack";

export interface MealIngredient {
  id: string;
  name: string;
  /** Human-readable portion e.g. "250ml", "80g", "2 slices", "1 medium" */
  amountLabel: string;
  grams?: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface MealEntry {
  id: string;
  name: string;
  category: MealCategory;
  time: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  ingredients?: MealIngredient[];
}

export interface MealPreset {
  id: string;
  name: string;
  category: MealCategory;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  ingredients?: MealIngredient[];
  isCustom?: boolean;
}

export interface WeightEntry {
  id: string;
  /** ISO date string YYYY-MM-DD */
  date: string;
  /** Short display label e.g. "Nov 19" */
  label: string;
  weightKg: number;
}

export interface WeightChartPoint extends WeightEntry {
  movingAvg7d: number;
}

export interface UserGoals {
  dailyCalories: number;
  dailyProtein: number;
  goalWeightKg: number;
}
