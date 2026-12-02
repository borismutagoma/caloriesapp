import type {
  MealEntry,
  MealPreset,
  UserGoals,
  WeightChartPoint,
  WeightEntry,
} from "./types";

export const INITIAL_GOALS: UserGoals = {
  dailyCalories: 2150,
  dailyProtein: 165,
  goalWeightKg: 77.5,
};

export const INITIAL_MEALS: MealEntry[] = [
  {
    id: "meal-1",
    name: "Greek Yogurt & Berry Bowl",
    category: "Breakfast",
    time: "08:15",
    calories: 385,
    protein: 34,
    carbs: 42,
    fat: 8,
  },
  {
    id: "meal-2",
    name: "Double Espresso + Oat Milk",
    category: "Breakfast",
    time: "09:05",
    calories: 85,
    protein: 3,
    carbs: 12,
    fat: 3,
  },
  {
    id: "meal-3",
    name: "Grilled Chicken Burrito Bowl",
    category: "Lunch",
    time: "13:10",
    calories: 640,
    protein: 52,
    carbs: 64,
    fat: 18,
  },
  {
    id: "meal-4",
    name: "Whey Protein Shake & Banana",
    category: "Snack",
    time: "16:30",
    calories: 265,
    protein: 29,
    carbs: 30,
    fat: 3,
  },
];

export const MEAL_PRESETS: MealPreset[] = [
  {
    id: "preset-1",
    name: "Seared Salmon & Quinoa Bowl",
    category: "Dinner",
    calories: 590,
    protein: 46,
    carbs: 44,
    fat: 22,
  },
  {
    id: "preset-2",
    name: "Steak Stir-Fry & Jasmine Rice",
    category: "Dinner",
    calories: 680,
    protein: 51,
    carbs: 62,
    fat: 21,
  },
  {
    id: "preset-3",
    name: "Cottage Cheese & Pineapple",
    category: "Snack",
    calories: 210,
    protein: 24,
    carbs: 20,
    fat: 4,
  },
  {
    id: "preset-4",
    name: "Turkey & Avocado Wrap",
    category: "Lunch",
    calories: 490,
    protein: 38,
    carbs: 39,
    fat: 19,
  },
  {
    id: "preset-5",
    name: "3-Egg Veggie Omelette & Sourdough",
    category: "Breakfast",
    calories: 420,
    protein: 29,
    carbs: 28,
    fat: 21,
  },
  {
    id: "preset-6",
    name: "Dark Chocolate Protein Bar",
    category: "Snack",
    calories: 200,
    protein: 20,
    carbs: 19,
    fat: 7,
  },
];

// 21 days of realistic daily weigh-ins trending from 81.2 kg down to 79.2 kg
export const INITIAL_WEIGHTS: WeightEntry[] = [
  { id: "w-01", date: "2026-11-12", label: "Nov 12", weightKg: 81.2 },
  { id: "w-02", date: "2026-11-13", label: "Nov 13", weightKg: 81.4 },
  { id: "w-03", date: "2026-11-14", label: "Nov 14", weightKg: 81.0 },
  { id: "w-04", date: "2026-11-15", label: "Nov 15", weightKg: 80.8 },
  { id: "w-05", date: "2026-11-16", label: "Nov 16", weightKg: 81.1 },
  { id: "w-06", date: "2026-11-17", label: "Nov 17", weightKg: 80.7 },
  { id: "w-07", date: "2026-11-18", label: "Nov 18", weightKg: 80.5 },
  { id: "w-08", date: "2026-11-19", label: "Nov 19", weightKg: 80.6 },
  { id: "w-09", date: "2026-11-20", label: "Nov 20", weightKg: 80.3 },
  { id: "w-10", date: "2026-11-21", label: "Nov 21", weightKg: 80.1 },
  { id: "w-11", date: "2026-11-22", label: "Nov 22", weightKg: 80.4 },
  { id: "w-12", date: "2026-11-23", label: "Nov 23", weightKg: 80.0 },
  { id: "w-13", date: "2026-11-24", label: "Nov 24", weightKg: 79.8 },
  { id: "w-14", date: "2026-11-25", label: "Nov 25", weightKg: 79.9 },
  { id: "w-15", date: "2026-11-26", label: "Nov 26", weightKg: 79.6 },
  { id: "w-16", date: "2026-11-27", label: "Nov 27", weightKg: 79.5 },
  { id: "w-17", date: "2026-11-28", label: "Nov 28", weightKg: 79.8 },
  { id: "w-18", date: "2026-11-29", label: "Nov 29", weightKg: 79.5 },
  { id: "w-19", date: "2026-11-30", label: "Nov 30", weightKg: 79.3 },
  { id: "w-20", date: "2026-12-01", label: "Dec 1", weightKg: 79.4 },
  { id: "w-21", date: "2026-12-02", label: "Dec 2", weightKg: 79.2 },
];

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
