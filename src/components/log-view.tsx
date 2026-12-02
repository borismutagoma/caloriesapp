"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Bookmark,
  Camera,
  Check,
  Layers,
  Loader2,
  Plus,
  Scale,
  Search,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTracker } from "@/context/tracker-context";
import type { MealCategory, MealIngredient, MealPreset } from "@/lib/types";

const CATEGORIES: MealCategory[] = ["Breakfast", "Lunch", "Dinner", "Snack"];
const QUICK_AMOUNTS = [50, 100, 150, 200] as const;

type PortionUnit = "g" | "ml";

interface Per100gMacros {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

interface FoodSearchItem {
  id: string;
  name: string;
  brand: string | null;
  per100g: Per100gMacros;
}

interface OffProduct {
  code?: string;
  _id?: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  nutriments?: Record<string, number | string | undefined>;
}

interface AnalyzeFoodResponse {
  name: string;
  estimated_grams: number;
  kcal_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
  ai_note: string;
  error?: string;
}

interface ParseMealResponse {
  suggested_meal_name: string;
  items: Array<{
    name: string;
    portion_label: string;
    grams: number;
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
  }>;
  error?: string;
}

function toNumber(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function scaleFromBase(base: Per100gMacros, amount: number) {
  return {
    calories: String(Math.round((base.kcal * amount) / 100)),
    protein: String(Math.round((base.protein * amount) / 100)),
    carbs: String(Math.round((base.carbs * amount) / 100)),
    fat: String(Math.round((base.fat * amount) / 100)),
  };
}

function parseOffProducts(products: OffProduct[] | undefined): FoodSearchItem[] {
  if (!Array.isArray(products)) return [];
  const items: FoodSearchItem[] = [];

  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    const productName = (p.product_name || p.product_name_en || "").trim();
    if (!productName) continue;

    const n = p.nutriments ?? {};
    const kcal =
      toNumber(n["energy-kcal_100g"]) ||
      toNumber(n["energy-kcal"]) ||
      (toNumber(n["energy_100g"]) > 0
        ? toNumber(n["energy_100g"]) / 4.184
        : 0);
    const protein = toNumber(n["proteins_100g"]) || toNumber(n["proteins"]);
    const carbs =
      toNumber(n["carbohydrates_100g"]) || toNumber(n["carbohydrates"]);
    const fat = toNumber(n["fat_100g"]) || toNumber(n["fat"]);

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

export function LogView() {
  const searchParams = useSearchParams();
  const { addMeal, addPreset, presets, totals, goals } = useTracker();

  const ingredientInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const suppressSearchRef = useRef(false);

  // Meal-level state
  const [category, setCategory] = useState<MealCategory>("Breakfast");
  const [mealName, setMealName] = useState("");
  const [saveToFrequent, setSaveToFrequent] = useState(false);
  const [stagedIngredients, setStagedIngredients] = useState<MealIngredient[]>(
    []
  );

  // Current ingredient staging fields
  const [ingredientName, setIngredientName] = useState("");
  const [grams, setGrams] = useState("100");
  const [unit, setUnit] = useState<PortionUnit>("g");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [basePer100g, setBasePer100g] = useState<Per100gMacros | null>(null);

  // Open Food Facts search state
  const [searchResults, setSearchResults] = useState<FoodSearchItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Natural-language meal parser state (Gemini /api/parse-meal)
  const [describeText, setDescribeText] = useState("");
  const [isParsingMeal, setIsParsingMeal] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parseNote, setParseNote] = useState<string | null>(null);

  // Gemini AI photo scanner state (/api/analyze-food)
  const [isScanning, setIsScanning] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  // Submission & feedback
  const [error, setError] = useState<string | null>(null);
  const [lastAdded, setLastAdded] = useState<{
    name: string;
    calories: number;
    protein: number;
    savedPreset?: boolean;
  } | null>(null);
  const [recentlyAddedPresetId, setRecentlyAddedPresetId] = useState<
    string | null
  >(null);

  // Combined totals for the staged Meal Ingredients list
  const stagedTotals = useMemo(() => {
    return stagedIngredients.reduce(
      (acc, item) => ({
        calories: acc.calories + item.calories,
        protein: acc.protein + item.protein,
        carbs: acc.carbs + item.carbs,
        fat: acc.fat + item.fat,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [stagedIngredients]);

  useEffect(() => {
    if (searchParams.get("quick") === "1") {
      ingredientInputRef.current?.focus();
    }
  }, [searchParams]);

  // Close search dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Debounced (400ms) Open Food Facts product search
  useEffect(() => {
    const trimmed = ingredientName.trim();
    if (suppressSearchRef.current) {
      suppressSearchRef.current = false;
      return;
    }

    if (trimmed.length < 2) {
      setSearchResults([]);
      setSearchOpen(false);
      setIsSearching(false);
      setSearchError(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);
      setSearchOpen(true);

      try {
        const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
          trimmed
        )}&search_simple=1&action=process&json=1&page_size=6`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) {
          throw new Error(`Search failed (${res.status})`);
        }
        const data = (await res.json()) as { products?: OffProduct[] };
        const parsed = parseOffProducts(data.products);
        setSearchResults(parsed);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setSearchResults([]);
        setSearchError("Couldn't reach Open Food Facts. Enter macros manually.");
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 400);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [ingredientName]);

  const applyGramsToMacros = (base: Per100gMacros, gramsValue: number) => {
    const scaled = scaleFromBase(base, gramsValue);
    setCalories(scaled.calories);
    setProtein(scaled.protein);
    setCarbs(scaled.carbs);
    setFat(scaled.fat);
  };

  const resetCurrentIngredient = () => {
    suppressSearchRef.current = true;
    setIngredientName("");
    setGrams("100");
    setUnit("g");
    setCalories("");
    setProtein("");
    setCarbs("");
    setFat("");
    setBasePer100g(null);
    setAiNote(null);
    setScanError(null);
    setSearchResults([]);
    setSearchOpen(false);
  };

  const handleSelectFood = (item: FoodSearchItem) => {
    suppressSearchRef.current = true;
    const displayName = item.brand ? `${item.name} (${item.brand})` : item.name;
    setIngredientName(displayName);
    setBasePer100g(item.per100g);
    setAiNote(null);
    setScanError(null);
    setError(null);
    setSearchOpen(false);

    const parsedGrams = Number(grams);
    const activeGrams =
      grams.trim() !== "" && Number.isFinite(parsedGrams) && parsedGrams >= 0
        ? parsedGrams
        : 100;
    if (grams.trim() === "") {
      setGrams("100");
    }
    applyGramsToMacros(item.per100g, activeGrams);
  };

  const handleGramsChange = (nextValue: string) => {
    setGrams(nextValue);
    if (!basePer100g) return;
    if (nextValue.trim() === "") return;
    const numericGrams = Number(nextValue);
    if (Number.isFinite(numericGrams) && numericGrams >= 0) {
      applyGramsToMacros(basePer100g, numericGrams);
    }
  };

  const handleAddIngredientToMeal = () => {
    const trimmed = ingredientName.trim();
    const kcalNum = Number(calories);
    const proteinNum = Number(protein || 0);
    const carbsNum = Number(carbs || 0);
    const fatNum = Number(fat || 0);

    if (!trimmed) {
      setError("Search or enter an ingredient name first.");
      return;
    }
    if (calories.trim() === "" || Number.isNaN(kcalNum) || kcalNum < 0) {
      setError("Enter valid calories for this ingredient.");
      return;
    }
    if (Number.isNaN(proteinNum) || proteinNum < 0) {
      setError("Enter a valid protein amount.");
      return;
    }

    const parsedGrams = Number(grams);
    const validGrams =
      grams.trim() !== "" && Number.isFinite(parsedGrams) && parsedGrams > 0
        ? Math.round(parsedGrams)
        : 100;

    const newItem: MealIngredient = {
      id: `ing-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      amountLabel: `${validGrams}${unit}`,
      grams: validGrams,
      calories: Math.round(kcalNum),
      protein: Math.round(proteinNum),
      carbs: Math.round(Number.isFinite(carbsNum) && carbsNum >= 0 ? carbsNum : 0),
      fat: Math.round(Number.isFinite(fatNum) && fatNum >= 0 ? fatNum : 0),
    };

    setError(null);
    setStagedIngredients((prev) => [...prev, newItem]);
    resetCurrentIngredient();
    ingredientInputRef.current?.focus();
  };

  const handleRemoveIngredient = (id: string) => {
    setStagedIngredients((prev) => prev.filter((item) => item.id !== id));
  };

  const handleEditStagedIngredient = (item: MealIngredient) => {
    suppressSearchRef.current = true;
    setIngredientName(item.name);
    const isMl = item.amountLabel.toLowerCase().endsWith("ml");
    setUnit(isMl ? "ml" : "g");
    const gramsVal = item.grams && item.grams > 0 ? item.grams : 100;
    setGrams(String(gramsVal));
    setCalories(String(item.calories));
    setProtein(String(item.protein));
    setCarbs(String(item.carbs));
    setFat(String(item.fat));
    setBasePer100g({
      kcal: Number(((item.calories * 100) / gramsVal).toFixed(1)),
      protein: Number(((item.protein * 100) / gramsVal).toFixed(1)),
      carbs: Number(((item.carbs * 100) / gramsVal).toFixed(1)),
      fat: Number(((item.fat * 100) / gramsVal).toFixed(1)),
    });
    setStagedIngredients((prev) => prev.filter((i) => i.id !== item.id));
    setSearchOpen(false);
    ingredientInputRef.current?.focus();
  };

  const handleParseNaturalMeal = async () => {
    const trimmed = describeText.trim();
    if (!trimmed || isParsingMeal) return;

    setIsParsingMeal(true);
    setParseError(null);
    setParseNote(null);
    setError(null);

    try {
      const res = await fetch("/api/parse-meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
      });

      const data = (await res.json()) as ParseMealResponse;
      if (!res.ok) {
        throw new Error(data.error || "Failed to parse meal description.");
      }

      const parsedItems: MealIngredient[] = data.items.map((item, idx) => ({
        id: `parsed-${Date.now()}-${idx}`,
        name: item.name,
        amountLabel: item.portion_label || `${item.grams}g`,
        grams: item.grams,
        calories: Math.round(toNumber(item.kcal)),
        protein: Math.round(toNumber(item.protein)),
        carbs: Math.round(toNumber(item.carbs)),
        fat: Math.round(toNumber(item.fat)),
      }));

      setStagedIngredients((prev) => [...prev, ...parsedItems]);
      if (data.suggested_meal_name && !mealName.trim()) {
        setMealName(data.suggested_meal_name);
      }
      setDescribeText("");
      setParseNote(
        `Parsed ${parsedItems.length} ingredient${
          parsedItems.length === 1 ? "" : "s"
        } — tap any row to edit or remove.`
      );
    } catch (err) {
      setParseError(
        err instanceof Error
          ? err.message
          : "Unable to parse meal description."
      );
    } finally {
      setIsParsingMeal(false);
    }
  };

  const handleScanImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsScanning(true);
    setScanError(null);
    setError(null);
    setSearchOpen(false);

    try {
      const formData = new FormData();
      formData.append("image", file);

      const res = await fetch("/api/analyze-food", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as AnalyzeFoodResponse;
      if (!res.ok) {
        throw new Error(data.error || "Failed to analyze food photo.");
      }

      const per100g: Per100gMacros = {
        kcal: toNumber(data.kcal_per_100g),
        protein: toNumber(data.protein_per_100g),
        carbs: toNumber(data.carbs_per_100g),
        fat: toNumber(data.fat_per_100g),
      };
      const estimatedGrams =
        toNumber(data.estimated_grams) > 0
          ? Math.round(toNumber(data.estimated_grams))
          : 100;

      suppressSearchRef.current = true;
      setIngredientName(data.name || "Scanned Food");
      setUnit("g");
      setGrams(String(estimatedGrams));
      setBasePer100g(per100g);
      applyGramsToMacros(per100g, estimatedGrams);
      setAiNote(
        data.ai_note || "Estimated by AI — verify grams or add to meal."
      );
    } catch (err) {
      setScanError(
        err instanceof Error
          ? err.message
          : "Unable to scan image. Please try again."
      );
    } finally {
      setIsScanning(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleSubmitMeal = (e: React.FormEvent) => {
    e.preventDefault();

    // Case 1: Multi-ingredient meal staged in the Meal Ingredients tray
    if (stagedIngredients.length > 0) {
      const fallbackName =
        stagedIngredients.length === 1
          ? stagedIngredients[0].name
          : `${category} (${stagedIngredients[0].name} + ${
              stagedIngredients.length - 1
            })`;
      const finalName = mealName.trim() || fallbackName;

      setError(null);
      addMeal({
        name: finalName,
        category,
        calories: stagedTotals.calories,
        protein: stagedTotals.protein,
        carbs: stagedTotals.carbs,
        fat: stagedTotals.fat,
        ingredients: stagedIngredients,
      });

      if (saveToFrequent) {
        addPreset({
          name: finalName,
          category,
          calories: stagedTotals.calories,
          protein: stagedTotals.protein,
          carbs: stagedTotals.carbs,
          fat: stagedTotals.fat,
          ingredients: stagedIngredients,
        });
      }

      setLastAdded({
        name: finalName,
        calories: stagedTotals.calories,
        protein: stagedTotals.protein,
        savedPreset: saveToFrequent,
      });

      setStagedIngredients([]);
      setMealName("");
      setSaveToFrequent(false);
      setParseNote(null);
      setParseError(null);
      resetCurrentIngredient();
      return;
    }

    // Case 2: Seamless single-item fallback when Meal Ingredients list is empty
    const trimmedName = mealName.trim() || ingredientName.trim();
    const kcalNum = Number(calories);
    const proteinNum = Number(protein || 0);
    const carbsNum = Number(carbs || 0);
    const fatNum = Number(fat || 0);

    if (!trimmedName) {
      setError("Enter an ingredient or meal name.");
      return;
    }
    if (!calories || Number.isNaN(kcalNum) || kcalNum <= 0) {
      setError("Enter a valid calorie amount.");
      return;
    }
    if (Number.isNaN(proteinNum) || proteinNum < 0) {
      setError("Enter a valid protein amount.");
      return;
    }

    setError(null);
    addMeal({
      name: trimmedName,
      category,
      calories: kcalNum,
      protein: proteinNum,
      carbs: carbsNum,
      fat: fatNum,
    });

    if (saveToFrequent) {
      addPreset({
        name: trimmedName,
        category,
        calories: Math.round(kcalNum),
        protein: Math.round(proteinNum),
        carbs: Math.round(Number.isFinite(carbsNum) && carbsNum >= 0 ? carbsNum : 0),
        fat: Math.round(Number.isFinite(fatNum) && fatNum >= 0 ? fatNum : 0),
      });
    }

    setLastAdded({
      name: trimmedName,
      calories: Math.round(kcalNum),
      protein: Math.round(proteinNum),
      savedPreset: saveToFrequent,
    });

    setMealName("");
    setSaveToFrequent(false);
    resetCurrentIngredient();
  };

  const handleQuickPreset = (preset: MealPreset) => {
    addMeal({
      name: preset.name,
      category: preset.category,
      calories: preset.calories,
      protein: preset.protein,
      carbs: preset.carbs,
      fat: preset.fat,
      ingredients: preset.ingredients,
    });
    setLastAdded({
      name: preset.name,
      calories: preset.calories,
      protein: preset.protein,
    });
    setRecentlyAddedPresetId(preset.id);
    window.setTimeout(() => {
      setRecentlyAddedPresetId((current) =>
        current === preset.id ? null : current
      );
    }, 1400);
  };

  const handleFillFromPreset = (preset: MealPreset) => {
    setCategory(preset.category);
    setError(null);
    setParseError(null);
    setScanError(null);

    if (preset.ingredients && preset.ingredients.length > 0) {
      // Load full multi-ingredient preset directly into the builder tray
      setStagedIngredients(
        preset.ingredients.map((item, idx) => ({
          ...item,
          id: `preset-load-${Date.now()}-${idx}`,
        }))
      );
      setMealName(preset.name);
      resetCurrentIngredient();
      return;
    }

    // Single-item preset fills the current ingredient editor
    suppressSearchRef.current = true;
    setIngredientName(preset.name);
    setGrams("100");
    setUnit("g");
    setBasePer100g({
      kcal: preset.calories,
      protein: preset.protein,
      carbs: preset.carbs,
      fat: preset.fat,
    });
    setCalories(String(preset.calories));
    setProtein(String(preset.protein));
    setCarbs(String(preset.carbs));
    setFat(String(preset.fat));
    setAiNote(null);
    setSearchOpen(false);
    ingredientInputRef.current?.focus();
  };

  const hasStaged = stagedIngredients.length > 0;

  return (
    <div className="space-y-4">
      {/* Header with live daily counter synced to Today */}
      <header className="flex items-end justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-[#A1A1AA]">Meal Builder</p>
          <h1 className="text-2xl font-bold tracking-tight text-[#FAFAFA]">
            Log Meal
          </h1>
        </div>
        <div
          aria-live="polite"
          className="rounded-xl border border-[#27272A] bg-[#18181B] px-3 py-1.5 text-right tabular-nums"
        >
          <p className="text-xs font-semibold text-[#10B981]">
            {totals.calories.toLocaleString()}{" "}
            <span className="font-normal text-[#A1A1AA]">
              / {goals.dailyCalories.toLocaleString()} kcal
            </span>
          </p>
          <p className="text-[11px] font-medium text-[#8B5CF6]">
            {totals.protein}g / {goals.dailyProtein}g P
          </p>
        </div>
      </header>

      {/* Inline confirmation banner */}
      {lastAdded && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 px-3.5 py-2.5 text-xs">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#10B981] text-[#09090B]">
              <Check className="size-3.5 stroke-[3]" />
            </span>
            <p className="truncate text-[#FAFAFA] tabular-nums">
              Logged <span className="font-semibold">{lastAdded.name}</span>{" "}
              (+{lastAdded.calories} kcal, +{lastAdded.protein}g P)
              {lastAdded.savedPreset ? " · Saved to Frequent" : ""}
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-[#10B981] hover:underline"
          >
            Today
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      )}

      {/* Multi-Ingredient Meal Builder Card */}
      <Card className="overflow-visible py-4">
        <CardContent className="space-y-4">
          {/* AI Quick Input Strip: Quick Describe Meal + Scan Label / Food */}
          <div className="space-y-2.5">
            {/* Quick Describe Meal (Natural-Language Gemini Parser) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label
                  htmlFor="quick-describe-meal"
                  className="flex items-center gap-1.5 text-xs font-medium text-[#FAFAFA]"
                >
                  <Wand2 className="size-3.5 text-[#8B5CF6]" />
                  Quick Describe Meal
                </Label>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 px-2 py-0.5 text-[10px] font-semibold text-[#8B5CF6]">
                  <Sparkles className="size-2.5" />
                  AI Parse
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Input
                  id="quick-describe-meal"
                  placeholder="250ml lait entier, 2 slices bread, 1 spoon honey..."
                  value={describeText}
                  disabled={isParsingMeal}
                  onChange={(e) => setDescribeText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleParseNaturalMeal();
                    }
                  }}
                  className="h-10 flex-1 rounded-xl border-[#27272A] bg-[#09090B] text-xs text-[#FAFAFA] placeholder:text-[#A1A1AA]/60 focus-visible:border-[#8B5CF6]"
                />
                <Button
                  type="button"
                  disabled={isParsingMeal || !describeText.trim()}
                  onClick={handleParseNaturalMeal}
                  className="h-10 shrink-0 rounded-xl bg-[#8B5CF6] px-3.5 text-xs font-semibold text-[#FAFAFA] hover:bg-[#8B5CF6]/90 disabled:opacity-50"
                >
                  {isParsingMeal ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <>
                      <Sparkles className="size-3.5" />
                      Parse
                    </>
                  )}
                </Button>
              </div>

              {parseNote && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 px-3 py-1.5 text-[11px] text-[#FAFAFA]">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="size-3 shrink-0 text-[#8B5CF6]" />
                    {parseNote}
                  </span>
                  <button
                    type="button"
                    onClick={() => setParseNote(null)}
                    aria-label="Dismiss parse note"
                    className="text-[#A1A1AA] hover:text-[#FAFAFA]"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              )}

              {parseError && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs text-red-400"
                >
                  {parseError}
                </p>
              )}
            </div>

            {/* AI Food Label & Meal Scanner */}
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleScanImage}
                className="hidden"
                aria-label="Scan food label or plated meal"
              />
              <button
                type="button"
                disabled={isScanning}
                onClick={() => fileInputRef.current?.click()}
                className="group flex w-full items-center justify-between rounded-xl border border-[#27272A] bg-[#09090B] px-3 py-2 text-left transition-all hover:border-[#8B5CF6]/60 active:scale-[0.99] disabled:cursor-wait disabled:opacity-75"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#8B5CF6]/15 text-[#8B5CF6] transition-colors group-hover:bg-[#8B5CF6]/25">
                    {isScanning ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Camera className="size-4" />
                    )}
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-[#FAFAFA]">
                      {isScanning ? "Analyzing photo..." : "Scan Label / Food"}
                    </p>
                    <p className="text-[11px] text-[#A1A1AA]">
                      {isScanning
                        ? "Estimating grams & per-100g macros"
                        : "Snap a nutrition label or plated dish"}
                    </p>
                  </div>
                </div>
                <span className="rounded-full border border-[#27272A] bg-[#18181B] px-2 py-0.5 text-[10px] font-medium text-[#A1A1AA]">
                  Camera
                </span>
              </button>

              {aiNote && (
                <div className="mt-2 flex items-start justify-between gap-2 rounded-xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 px-3 py-2 text-xs">
                  <div className="flex items-start gap-2 text-[#FAFAFA]">
                    <Sparkles className="mt-0.5 size-3.5 shrink-0 text-[#8B5CF6]" />
                    <span className="leading-snug">{aiNote}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAiNote(null)}
                    aria-label="Dismiss AI note"
                    className="shrink-0 text-[#A1A1AA] hover:text-[#FAFAFA]"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              )}

              {scanError && (
                <p
                  role="alert"
                  className="mt-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400"
                >
                  {scanError}
                </p>
              )}
            </div>
          </div>

          <form onSubmit={handleSubmitMeal} className="space-y-4">
            {/* Meal category pills */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-[#A1A1AA]">
                Meal Type
              </Label>
              <div className="grid grid-cols-4 gap-1.5">
                {CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`h-9 rounded-xl border text-xs font-semibold transition-colors ${
                        active
                          ? "border-[#10B981] bg-[#10B981]/15 text-[#10B981]"
                          : "border-[#27272A] bg-[#09090B] text-[#A1A1AA] hover:text-[#FAFAFA]"
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Current Ingredient Staging Area */}
            <div className="space-y-3.5 rounded-xl border border-[#27272A]/80 bg-[#09090B]/40 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Current Ingredient
                </span>
                <span className="text-[10px] text-[#A1A1AA]">
                  Open Food Facts Search
                </span>
              </div>

              {/* Food search input with debounced dropdown */}
              <div ref={searchContainerRef} className="relative">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#A1A1AA]" />
                  <Input
                    ref={ingredientInputRef}
                    id="ingredient-name"
                    autoComplete="off"
                    placeholder="Search food (e.g. lait entier, bread, honey)..."
                    value={ingredientName}
                    onFocus={() => {
                      if (searchResults.length > 0) setSearchOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setSearchOpen(false);
                    }}
                    onChange={(e) => setIngredientName(e.target.value)}
                    className="h-10 rounded-xl border-[#27272A] bg-[#09090B] pr-9 pl-9 text-sm text-[#FAFAFA] placeholder:text-[#A1A1AA]/60 focus-visible:border-[#10B981]"
                  />
                  {isSearching ? (
                    <Loader2 className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-[#10B981]" />
                  ) : ingredientName ? (
                    <button
                      type="button"
                      aria-label="Clear ingredient search"
                      onClick={() => {
                        suppressSearchRef.current = true;
                        setIngredientName("");
                        setSearchResults([]);
                        setSearchOpen(false);
                        setBasePer100g(null);
                        ingredientInputRef.current?.focus();
                      }}
                      className="absolute top-1/2 right-2.5 flex size-5 -translate-y-1/2 items-center justify-center rounded-md text-[#A1A1AA] hover:text-[#FAFAFA]"
                    >
                      <X className="size-3.5" />
                    </button>
                  ) : null}
                </div>

                {/* Open Food Facts Dropdown */}
                {searchOpen && ingredientName.trim().length >= 2 && (
                  <div
                    role="listbox"
                    aria-label="Food search results"
                    className="absolute right-0 left-0 z-30 mt-1 overflow-hidden rounded-xl border border-[#27272A] bg-[#09090B] shadow-2xl"
                  >
                    {isSearching ? (
                      <div className="flex items-center gap-2 px-3.5 py-3 text-xs text-[#A1A1AA]">
                        <Loader2 className="size-3.5 animate-spin text-[#10B981]" />
                        Searching Open Food Facts...
                      </div>
                    ) : searchError ? (
                      <div className="px-3.5 py-3 text-xs text-[#A1A1AA]">
                        {searchError}
                      </div>
                    ) : searchResults.length === 0 ? (
                      <div className="px-3.5 py-3 text-xs text-[#A1A1AA]">
                        No products found for &ldquo;{ingredientName.trim()}&rdquo;
                      </div>
                    ) : (
                      <div className="max-h-60 divide-y divide-[#27272A] overflow-y-auto">
                        {searchResults.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            role="option"
                            aria-selected={false}
                            onClick={() => handleSelectFood(item)}
                            className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[#18181B]"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold text-[#FAFAFA]">
                                {item.name}
                              </p>
                              {item.brand && (
                                <p className="truncate text-[11px] text-[#A1A1AA]">
                                  {item.brand}
                                </p>
                              )}
                            </div>
                            <div className="shrink-0 text-right tabular-nums">
                              <p className="text-xs font-semibold text-[#10B981]">
                                {Math.round(item.per100g.kcal)} kcal
                              </p>
                              <p className="text-[11px] font-medium text-[#8B5CF6]">
                                {item.per100g.protein}g P{" "}
                                <span className="text-[10px] font-normal text-[#A1A1AA]">
                                  / 100g
                                </span>
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Weight / Portion input + g/ml toggle + quick chips */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label
                    htmlFor="meal-grams"
                    className="flex items-center gap-1.5 text-xs font-medium text-[#A1A1AA]"
                  >
                    <Scale className="size-3.5 text-[#10B981]" />
                    Weight / Portion
                  </Label>
                  {basePer100g && (
                    <button
                      type="button"
                      onClick={() => setBasePer100g(null)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#10B981]/10 px-2 py-0.5 text-[10px] font-medium text-[#10B981] tabular-nums hover:bg-[#10B981]/20"
                    >
                      <span>
                        Auto-scaling ({Math.round(basePer100g.kcal)} / 100{unit})
                      </span>
                      <X className="size-2.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="relative w-24 shrink-0">
                    <Input
                      id="meal-grams"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={5000}
                      value={grams}
                      onChange={(e) => handleGramsChange(e.target.value)}
                      className="h-9 rounded-xl border-[#27272A] bg-[#09090B] pr-9 text-sm font-semibold text-[#FAFAFA] tabular-nums focus-visible:border-[#10B981]"
                    />
                    <button
                      type="button"
                      onClick={() => setUnit((u) => (u === "g" ? "ml" : "g"))}
                      aria-label="Toggle unit between grams and milliliters"
                      className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-md border border-[#27272A] bg-[#18181B] px-1.5 py-0.5 text-[10px] font-semibold text-[#FAFAFA] hover:border-[#10B981]"
                    >
                      {unit}
                    </button>
                  </div>

                  <div className="grid flex-1 grid-cols-4 gap-1">
                    {QUICK_AMOUNTS.map((presetAmt) => {
                      const active = Number(grams) === presetAmt;
                      return (
                        <button
                          key={presetAmt}
                          type="button"
                          onClick={() => handleGramsChange(String(presetAmt))}
                          className={`h-9 rounded-xl border text-[11px] font-semibold tabular-nums transition-colors ${
                            active
                              ? "border-[#10B981] bg-[#10B981]/15 text-[#10B981]"
                              : "border-[#27272A] bg-[#09090B] text-[#A1A1AA] hover:text-[#FAFAFA]"
                          }`}
                        >
                          {presetAmt}
                          {unit}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Calculated Macro Preview Inputs */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label
                    htmlFor="meal-calories"
                    className="flex items-center gap-1.5 text-xs font-medium text-[#A1A1AA]"
                  >
                    <span className="size-2 rounded-full bg-[#10B981]" />
                    Calories (kcal)
                  </Label>
                  <Input
                    id="meal-calories"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={5000}
                    placeholder="250"
                    value={calories}
                    onChange={(e) => setCalories(e.target.value)}
                    className="h-9 rounded-xl border-[#27272A] bg-[#09090B] text-sm font-semibold text-[#FAFAFA] tabular-nums placeholder:font-normal placeholder:text-[#A1A1AA]/50 focus-visible:border-[#10B981]"
                  />
                </div>

                <div className="space-y-1">
                  <Label
                    htmlFor="meal-protein"
                    className="flex items-center gap-1.5 text-xs font-medium text-[#A1A1AA]"
                  >
                    <span className="size-2 rounded-full bg-[#8B5CF6]" />
                    Protein (g)
                  </Label>
                  <Input
                    id="meal-protein"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={300}
                    placeholder="18"
                    value={protein}
                    onChange={(e) => setProtein(e.target.value)}
                    className="h-9 rounded-xl border-[#27272A] bg-[#09090B] text-sm font-semibold text-[#FAFAFA] tabular-nums placeholder:font-normal placeholder:text-[#A1A1AA]/50 focus-visible:border-[#8B5CF6]"
                  />
                </div>

                <div className="space-y-1">
                  <Label
                    htmlFor="meal-carbs"
                    className="text-xs font-medium text-[#A1A1AA]"
                  >
                    Carbs (g) <span className="opacity-60">· opt</span>
                  </Label>
                  <Input
                    id="meal-carbs"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={500}
                    placeholder="30"
                    value={carbs}
                    onChange={(e) => setCarbs(e.target.value)}
                    className="h-9 rounded-xl border-[#27272A] bg-[#09090B] text-sm text-[#FAFAFA] tabular-nums placeholder:text-[#A1A1AA]/50"
                  />
                </div>

                <div className="space-y-1">
                  <Label
                    htmlFor="meal-fat"
                    className="text-xs font-medium text-[#A1A1AA]"
                  >
                    Fat (g) <span className="opacity-60">· opt</span>
                  </Label>
                  <Input
                    id="meal-fat"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={300}
                    placeholder="8"
                    value={fat}
                    onChange={(e) => setFat(e.target.value)}
                    className="h-9 rounded-xl border-[#27272A] bg-[#09090B] text-sm text-[#FAFAFA] tabular-nums placeholder:text-[#A1A1AA]/50"
                  />
                </div>
              </div>

              {/* Secondary Outline Button: + Add Ingredient to Meal */}
              <Button
                type="button"
                variant="outline"
                onClick={handleAddIngredientToMeal}
                className="h-9 w-full rounded-xl border-[#27272A] bg-[#18181B] text-xs font-semibold text-[#FAFAFA] hover:border-[#10B981]/60 hover:bg-[#10B981]/10 hover:text-[#10B981]"
              >
                <Plus className="size-3.5 stroke-[2.5]" />
                Add Ingredient to Meal
              </Button>
            </div>

            {/* Staged Meal Ingredients Tray (#121215 card) */}
            {hasStaged && (
              <div className="overflow-hidden rounded-xl border border-[#27272A] bg-[#121215]">
                <div className="flex items-center justify-between border-b border-[#27272A] px-3 py-2">
                  <div className="flex items-center gap-1.5">
                    <Layers className="size-3.5 text-[#10B981]" />
                    <span className="text-xs font-semibold text-[#FAFAFA]">
                      Meal Ingredients
                    </span>
                    <span className="rounded-full bg-[#27272A] px-1.5 py-0.5 text-[10px] font-semibold text-[#FAFAFA] tabular-nums">
                      {stagedIngredients.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStagedIngredients([])}
                    className="text-[11px] font-medium text-[#A1A1AA] hover:text-red-400"
                  >
                    Clear
                  </button>
                </div>

                <div className="divide-y divide-[#27272A]/80">
                  {stagedIngredients.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => handleEditStagedIngredient(item)}
                        title="Tap to edit ingredient"
                        className="min-w-0 flex-1 text-left transition-colors hover:text-[#10B981]"
                      >
                        <span className="font-semibold text-[#A1A1AA] tabular-nums">
                          {item.amountLabel}
                        </span>{" "}
                        <span className="font-medium text-[#FAFAFA]">
                          {item.name}
                        </span>
                      </button>

                      <div className="flex shrink-0 items-center gap-2 tabular-nums">
                        <span className="text-[11px] font-semibold text-[#10B981]">
                          {item.calories} kcal
                        </span>
                        <span className="text-[#27272A]">·</span>
                        <span className="text-[11px] font-medium text-[#8B5CF6]">
                          {item.protein}g P
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveIngredient(item.id)}
                          aria-label={`Remove ${item.name}`}
                          className="ml-0.5 flex size-5 items-center justify-center rounded-md text-[#A1A1AA] transition-colors hover:bg-[#27272A] hover:text-red-400"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Combined Meal Totals Bar */}
                <div className="flex items-center justify-between border-t border-[#27272A] bg-[#09090B]/70 px-3 py-2.5 text-xs tabular-nums">
                  <span className="font-semibold text-[#A1A1AA]">
                    Combined Totals
                  </span>
                  <div className="flex items-center gap-2.5 font-semibold">
                    <span className="text-[#10B981]">
                      {stagedTotals.calories} kcal
                    </span>
                    <span className="text-[#8B5CF6]">
                      {stagedTotals.protein}g P
                    </span>
                    <span className="text-[11px] font-medium text-[#A1A1AA]">
                      {stagedTotals.carbs}g C · {stagedTotals.fat}g F
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Meal Naming + Save to Frequent Meals */}
            <div className="space-y-2.5 pt-0.5">
              <div className="space-y-1.5">
                <Label
                  htmlFor="final-meal-name"
                  className="text-xs font-medium text-[#A1A1AA]"
                >
                  Meal Name{" "}
                  <span className="opacity-60">
                    {hasStaged
                      ? "· name for combined meal"
                      : "· optional override"}
                  </span>
                </Label>
                <Input
                  id="final-meal-name"
                  placeholder={
                    hasStaged
                      ? "e.g. Morning Breakfast"
                      : "e.g. Morning Breakfast (optional)"
                  }
                  value={mealName}
                  onChange={(e) => setMealName(e.target.value)}
                  className="h-10 rounded-xl border-[#27272A] bg-[#09090B] text-sm text-[#FAFAFA] placeholder:text-[#A1A1AA]/60 focus-visible:border-[#10B981]"
                />
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#27272A] bg-[#09090B]/70 px-3 py-2 transition-colors hover:border-[#3F3F46]">
                <span className="flex items-center gap-2 text-xs font-medium text-[#FAFAFA]">
                  <Bookmark
                    className={`size-3.5 transition-colors ${
                      saveToFrequent ? "text-[#10B981]" : "text-[#A1A1AA]"
                    }`}
                  />
                  Save to Frequent Meals
                </span>
                <input
                  type="checkbox"
                  checked={saveToFrequent}
                  onChange={(e) => setSaveToFrequent(e.target.checked)}
                  className="size-4 cursor-pointer rounded border-[#27272A] bg-[#18181B] accent-[#10B981]"
                />
              </label>
            </div>

            {error && (
              <p className="text-xs font-medium text-red-400" role="alert">
                {error}
              </p>
            )}

            {/* Primary Emerald Submit CTA */}
            <Button
              type="submit"
              className="h-11 w-full rounded-xl bg-[#10B981] text-sm font-semibold text-[#09090B] hover:bg-[#10B981]/90 tabular-nums"
            >
              <Plus className="size-4 stroke-[2.5]" />
              {hasStaged
                ? `Log Meal to Today · ${stagedTotals.calories} kcal`
                : "Log Meal to Today"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Frequent / 1-Tap Presets */}
      <section className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Sparkles className="size-4 text-[#8B5CF6]" />
            <h2 className="text-base font-semibold tracking-tight text-[#FAFAFA]">
              Frequent Meals
            </h2>
          </div>
          <span className="text-[11px] text-[#A1A1AA]">
            Tap + to log instantly
          </span>
        </div>

        <div className="space-y-2">
          {presets.map((preset) => {
            const justAdded = recentlyAddedPresetId === preset.id;
            const itemCount = preset.ingredients?.length ?? 0;
            return (
              <Card key={preset.id} className="py-3">
                <CardContent className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => handleFillFromPreset(preset)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-medium text-[#FAFAFA]">
                        {preset.name}
                      </p>
                      {preset.isCustom && (
                        <span className="shrink-0 rounded-full bg-[#10B981]/15 px-1.5 py-0.5 text-[9px] font-semibold text-[#10B981]">
                          Saved
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs tabular-nums">
                      <span className="rounded-md bg-[#27272A] px-1.5 py-0.5 text-[10px] font-medium text-[#A1A1AA]">
                        {preset.category}
                      </span>
                      {itemCount > 0 && (
                        <span className="text-[11px] text-[#A1A1AA]">
                          {itemCount} items
                        </span>
                      )}
                      <span className="font-semibold text-[#10B981]">
                        {preset.calories} kcal
                      </span>
                      <span className="font-medium text-[#8B5CF6]">
                        {preset.protein}g P
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickPreset(preset)}
                    aria-label={`Quick add ${preset.name}`}
                    className={`flex size-9 shrink-0 items-center justify-center rounded-xl border transition-all active:scale-95 ${
                      justAdded
                        ? "border-[#10B981] bg-[#10B981] text-[#09090B]"
                        : "border-[#27272A] bg-[#09090B] text-[#10B981] hover:border-[#10B981]/60 hover:bg-[#10B981]/10"
                    }`}
                  >
                    {justAdded ? (
                      <Check className="size-4 stroke-[2.75]" />
                    ) : (
                      <Plus className="size-4 stroke-[2.5]" />
                    )}
                  </button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
