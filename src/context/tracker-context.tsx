"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  computeWeightSeries,
  INITIAL_GOALS,
  INITIAL_MEALS,
  INITIAL_WEIGHTS,
  MEAL_PRESETS,
} from "@/lib/mock-data";
import type {
  MealEntry,
  MealIngredient,
  MealPreset,
  UserGoals,
  WeightChartPoint,
  WeightEntry,
} from "@/lib/types";

const STORAGE_KEY = "caloriepulse_state_v1";

interface PersistedState {
  meals: MealEntry[];
  weights: WeightEntry[];
  goals: UserGoals;
  presets?: MealPreset[];
}

interface AddMealInput {
  name: string;
  category: MealEntry["category"];
  calories: number;
  protein: number;
  carbs?: number;
  fat?: number;
  ingredients?: MealIngredient[];
}

interface AddPresetInput {
  name: string;
  category: MealPreset["category"];
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  ingredients?: MealIngredient[];
}

interface TrackerContextValue {
  meals: MealEntry[];
  presets: MealPreset[];
  weights: WeightEntry[];
  weightSeries: WeightChartPoint[];
  goals: UserGoals;
  totals: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  addMeal: (meal: AddMealInput) => void;
  deleteMeal: (id: string) => void;
  addPreset: (preset: AddPresetInput) => void;
  logWeight: (weightKg: number, date?: string) => void;
  updateGoals: (nextGoals: UserGoals) => void;
}

const TrackerContext = createContext<TrackerContextValue | null>(null);

function formatCurrentTime(): string {
  const now = new Date();
  return now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function formatDateLabel(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(year, (month ?? 1) - 1, day ?? 1);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function readStoredState(): PersistedState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (
      Array.isArray(parsed.meals) &&
      Array.isArray(parsed.weights) &&
      parsed.goals &&
      typeof parsed.goals.dailyCalories === "number" &&
      typeof parsed.goals.dailyProtein === "number" &&
      typeof parsed.goals.goalWeightKg === "number"
    ) {
      return {
        meals: parsed.meals,
        weights: parsed.weights,
        goals: parsed.goals,
        presets: Array.isArray(parsed.presets) ? parsed.presets : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function TrackerProvider({ children }: { children: React.ReactNode }) {
  const [meals, setMeals] = useState<MealEntry[]>(INITIAL_MEALS);
  const [presets, setPresets] = useState<MealPreset[]>(MEAL_PRESETS);
  const [weights, setWeights] = useState<WeightEntry[]>(INITIAL_WEIGHTS);
  const [goals, setGoals] = useState<UserGoals>(INITIAL_GOALS);
  const hasHydratedRef = useRef(false);

  // Hydrate persisted state on client mount and keep synced across tabs
  useEffect(() => {
    const saved = readStoredState();
    if (saved) {
      setMeals(saved.meals);
      setWeights(saved.weights);
      setGoals(saved.goals);
      if (saved.presets) {
        setPresets(saved.presets);
      }
    }
    hasHydratedRef.current = true;

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      const updated = readStoredState();
      if (updated) {
        setMeals(updated.meals);
        setWeights(updated.weights);
        setGoals(updated.goals);
        if (updated.presets) {
          setPresets(updated.presets);
        }
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  // Persist changes to localStorage after initial hydration
  useEffect(() => {
    if (!hasHydratedRef.current) return;
    try {
      const payload: PersistedState = { meals, presets, weights, goals };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }, [meals, presets, weights, goals]);

  const totals = useMemo(() => {
    return meals.reduce(
      (acc, meal) => ({
        calories: acc.calories + meal.calories,
        protein: acc.protein + meal.protein,
        carbs: acc.carbs + meal.carbs,
        fat: acc.fat + meal.fat,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [meals]);

  const weightSeries = useMemo(() => computeWeightSeries(weights), [weights]);

  const addMeal = (input: AddMealInput) => {
    const entry: MealEntry = {
      id: `meal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: input.name.trim(),
      category: input.category,
      time: formatCurrentTime(),
      calories: Math.max(0, Math.round(input.calories)),
      protein: Math.max(0, Math.round(input.protein)),
      carbs: Math.max(0, Math.round(input.carbs ?? 0)),
      fat: Math.max(0, Math.round(input.fat ?? 0)),
      ingredients:
        input.ingredients && input.ingredients.length > 0
          ? input.ingredients
          : undefined,
    };
    setMeals((prev) => [entry, ...prev]);
  };

  const deleteMeal = (id: string) => {
    setMeals((prev) => prev.filter((meal) => meal.id !== id));
  };

  const addPreset = (input: AddPresetInput) => {
    const trimmedName = input.name.trim();
    if (!trimmedName) return;

    const newPreset: MealPreset = {
      id: `preset-custom-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: trimmedName,
      category: input.category,
      calories: Math.max(0, Math.round(input.calories)),
      protein: Math.max(0, Math.round(input.protein)),
      carbs: Math.max(0, Math.round(input.carbs)),
      fat: Math.max(0, Math.round(input.fat)),
      ingredients:
        input.ingredients && input.ingredients.length > 0
          ? input.ingredients
          : undefined,
      isCustom: true,
    };

    setPresets((prev) => {
      // Replace existing custom preset with the same name (case-insensitive) to avoid duplicates
      const filtered = prev.filter(
        (p) => p.name.toLowerCase() !== trimmedName.toLowerCase()
      );
      return [newPreset, ...filtered];
    });
  };

  const logWeight = (weightKg: number, date = "2026-12-02") => {
    const rounded = Number(weightKg.toFixed(1));
    setWeights((prev) => {
      const existingIdx = prev.findIndex((item) => item.date === date);
      if (existingIdx !== -1) {
        const updated = [...prev];
        updated[existingIdx] = {
          ...updated[existingIdx],
          weightKg: rounded,
        };
        return updated;
      }
      return [
        ...prev,
        {
          id: `w-${Date.now()}`,
          date,
          label: formatDateLabel(date),
          weightKg: rounded,
        },
      ];
    });
  };

  const updateGoals = (nextGoals: UserGoals) => {
    setGoals({
      dailyCalories: Math.max(1000, Math.round(nextGoals.dailyCalories)),
      dailyProtein: Math.max(40, Math.round(nextGoals.dailyProtein)),
      goalWeightKg: Number(nextGoals.goalWeightKg.toFixed(1)),
    });
  };

  return (
    <TrackerContext.Provider
      value={{
        meals,
        presets,
        weights,
        weightSeries,
        goals,
        totals,
        addMeal,
        deleteMeal,
        addPreset,
        logWeight,
        updateGoals,
      }}
    >
      {children}
    </TrackerContext.Provider>
  );
}

export function useTracker() {
  const ctx = useContext(TrackerContext);
  if (!ctx) {
    throw new Error("useTracker must be used within TrackerProvider");
  }
  return ctx;
}
