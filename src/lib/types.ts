export type MealCategory = "Breakfast" | "Lunch" | "Dinner" | "Snack";

export type PrimaryGoal = "cut" | "maintain" | "bulk";

export type Gender = "male" | "female";

export type WeightUnit = "kg" | "lbs";

export type AppTheme = "light" | "dark" | "midnight";

export type AppLocale = "en" | "fr";

export interface MealReminderSlot {
  category: MealCategory;
  enabled: boolean;
  /** 24h HH:MM format e.g. "08:00" */
  time: string;
}

export interface MealRemindersConfig {
  enabled: boolean;
  slots: MealReminderSlot[];
}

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
  dailyCarbs?: number;
  dailyFat?: number;
}

export interface UserProfile {
  gender?: Gender;
  age: number;
  heightCm: number;
  currentWeightKg: number;
  targetWeightKg: number;
  activityLevel: string;
  primaryGoal: PrimaryGoal;
  mealFrequency: string;
  sleepHours: string;
  dietaryNotes: string;
  onboardingCompleted: boolean;
}

export interface AiGoalRecommendation {
  extracted_profile: Omit<UserProfile, "onboardingCompleted">;
  daily_calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  estimated_weekly_change_kg: number;
  meal_split_advice: string;
  ai_rationale: string;
}

export interface AuthUserInfo {
  id: string;
  email: string;
  fullName: string | null;
  avatarUrl: string | null;
  provider: string | null;
}
