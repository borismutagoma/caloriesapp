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
  Utensils,
  Wand2,
  X,
} from "lucide-react";
import {
  type AddedMealSummary,
  FoodAddedModal,
} from "@/components/food-added-modal";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTracker } from "@/context/tracker-context";
import { resolveMealImage } from "@/lib/media-catalog";
import {
  type FoodSearchItem,
  type OffProduct,
  parseOffProducts,
  type Per100gMacros,
  scaleMacrosFromPer100g,
  sumMealIngredients,
  toNonNegativeNumber,
} from "@/lib/nutrition-utils";
import type { MealCategory, MealIngredient, MealPreset } from "@/lib/types";

const CATEGORIES: MealCategory[] = ["Breakfast", "Lunch", "Dinner", "Snack"];
const QUICK_AMOUNTS = [50, 100, 150, 200] as const;

type PortionUnit = "g" | "ml";
type LogTab = "manual" | "ai-scan";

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

async function compressImageForUpload(file: File): Promise<File> {
  // Small images (< 600 KB) don't need compression
  if (file.size <= 600 * 1024 || typeof window === "undefined") return file;

  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Image decode failed"));
        el.src = objectUrl;
      });

      const maxEdge = 1280;
      const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;

      ctx.drawImage(img, 0, 0, width, height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.82)
      );
      if (!blob || blob.size >= file.size) return file;

      return new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), {
        type: "image/jpeg",
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return file;
  }
}

export function LogView() {
  const searchParams = useSearchParams();
  const { addMeal, addPreset, presets, totals, goals } = useTracker();

  const ingredientInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const suppressSearchRef = useRef(false);

  const [activeTab, setActiveTab] = useState<LogTab>("manual");

  // Zero auto-selected meal type or prefilled grams
  const [category, setCategory] = useState<MealCategory | "">("");
  const [mealName, setMealName] = useState("");
  const [saveToFrequent, setSaveToFrequent] = useState(false);
  const [stagedIngredients, setStagedIngredients] = useState<MealIngredient[]>(
    []
  );

  const [ingredientName, setIngredientName] = useState("");
  const [grams, setGrams] = useState("");
  const [unit, setUnit] = useState<PortionUnit>("g");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [basePer100g, setBasePer100g] = useState<Per100gMacros | null>(null);

  const [searchResults, setSearchResults] = useState<FoodSearchItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [describeText, setDescribeText] = useState("");
  const [isParsingMeal, setIsParsingMeal] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parseNote, setParseNote] = useState<string | null>(null);

  const [isScanning, setIsScanning] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [lastAdded, setLastAdded] = useState<AddedMealSummary | null>(null);
  const [recentlyAddedPresetId, setRecentlyAddedPresetId] = useState<
    string | null
  >(null);

  const stagedTotals = useMemo(
    () => sumMealIngredients(stagedIngredients),
    [stagedIngredients]
  );

  useEffect(() => {
    const q = searchParams.get("q");
    if (q && q.trim().length > 0) {
      setActiveTab("manual");
      setIngredientName(q.trim());
      ingredientInputRef.current?.focus();
    } else if (searchParams.get("quick") === "1") {
      ingredientInputRef.current?.focus();
    }
  }, [searchParams]);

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
        setSearchResults(parseOffProducts(data.products));
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setSearchResults([]);
        setSearchError(
          "Couldn't reach Open Food Facts. Enter macros manually."
        );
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
    const scaled = scaleMacrosFromPer100g(base, gramsValue);
    setCalories(String(scaled.calories));
    setProtein(String(scaled.protein));
    setCarbs(String(scaled.carbs));
    setFat(String(scaled.fat));
  };

  const resetCurrentIngredient = () => {
    suppressSearchRef.current = true;
    setIngredientName("");
    setGrams("");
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
    if (!basePer100g || nextValue.trim() === "") return;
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
      carbs: Math.round(
        Number.isFinite(carbsNum) && carbsNum >= 0 ? carbsNum : 0
      ),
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
    setActiveTab("manual");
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
        calories: Math.round(toNonNegativeNumber(item.kcal)),
        protein: Math.round(toNonNegativeNumber(item.protein)),
        carbs: Math.round(toNonNegativeNumber(item.carbs)),
        fat: Math.round(toNonNegativeNumber(item.fat)),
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
      const uploadFile = await compressImageForUpload(file);
      const formData = new FormData();
      formData.append("image", uploadFile);

      const res = await fetch("/api/analyze-food", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json().catch(() => ({}))) as Partial<AnalyzeFoodResponse>;
      if (!res.ok) {
        throw new Error(
          data.error ||
            (res.status === 413
              ? "Photo was too large to upload — please try another angle or smaller image."
              : "Failed to analyze food photo.")
        );
      }

      const per100g: Per100gMacros = {
        kcal: toNonNegativeNumber(data.kcal_per_100g),
        protein: toNonNegativeNumber(data.protein_per_100g),
        carbs: toNonNegativeNumber(data.carbs_per_100g),
        fat: toNonNegativeNumber(data.fat_per_100g),
      };
      const estimatedGrams =
        toNonNegativeNumber(data.estimated_grams) > 0
          ? Math.round(toNonNegativeNumber(data.estimated_grams))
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
      setActiveTab("manual");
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

    if (!category) {
      setError("Select a meal type (Breakfast, Lunch, Dinner, or Snack).");
      return;
    }

    if (stagedIngredients.length > 0) {
      let finalItems = [...stagedIngredients];

      if (ingredientName.trim() && calories.trim() !== "") {
        const extraKcal = Number(calories);
        if (!Number.isNaN(extraKcal) && extraKcal >= 0) {
          const extraGrams = Number(grams);
          const validGrams =
            grams.trim() !== "" &&
            Number.isFinite(extraGrams) &&
            extraGrams > 0
              ? Math.round(extraGrams)
              : 100;
          finalItems.push({
            id: `ing-final-${Date.now()}`,
            name: ingredientName.trim(),
            amountLabel: `${validGrams}${unit}`,
            grams: validGrams,
            calories: Math.round(extraKcal),
            protein: Math.round(toNonNegativeNumber(protein)),
            carbs: Math.round(toNonNegativeNumber(carbs)),
            fat: Math.round(toNonNegativeNumber(fat)),
          });
        }
      }

      const finalTotals = sumMealIngredients(finalItems);
      const finalName =
        mealName.trim() ||
        (finalItems.length === 1
          ? finalItems[0].name
          : `${category} (${finalItems.length} items)`);

      addMeal({
        name: finalName,
        category,
        calories: finalTotals.calories,
        protein: finalTotals.protein,
        carbs: finalTotals.carbs,
        fat: finalTotals.fat,
        ingredients: finalItems,
      });

      if (saveToFrequent) {
        addPreset({
          name: finalName,
          category,
          calories: finalTotals.calories,
          protein: finalTotals.protein,
          carbs: finalTotals.carbs,
          fat: finalTotals.fat,
          ingredients: finalItems,
        });
      }

      setLastAdded({
        name: finalName,
        category,
        calories: finalTotals.calories,
        protein: finalTotals.protein,
        savedPreset: saveToFrequent,
      });
      setStagedIngredients([]);
      setMealName("");
      setSaveToFrequent(false);
      setParseNote(null);
      setError(null);
      resetCurrentIngredient();
      return;
    }

    const trimmedName = (mealName.trim() || ingredientName.trim()).trim();
    const kcalNum = Number(calories);
    const proteinNum = Number(protein || 0);
    const carbsNum = Number(carbs || 0);
    const fatNum = Number(fat || 0);

    if (!trimmedName) {
      setError("Enter a meal or food name first.");
      return;
    }
    if (calories.trim() === "" || Number.isNaN(kcalNum) || kcalNum <= 0) {
      setError("Enter valid calories greater than 0.");
      return;
    }
    if (Number.isNaN(proteinNum) || proteinNum < 0) {
      setError("Enter a valid protein amount.");
      return;
    }

    const parsedGrams = Number(grams);
    const finalName =
      grams.trim() !== "" && Number.isFinite(parsedGrams) && parsedGrams > 0
        ? `${trimmedName} (${Math.round(parsedGrams)}${unit})`
        : trimmedName;

    addMeal({
      name: finalName,
      category,
      calories: Math.round(kcalNum),
      protein: Math.round(proteinNum),
      carbs: Math.round(toNonNegativeNumber(carbsNum)),
      fat: Math.round(toNonNegativeNumber(fatNum)),
    });

    if (saveToFrequent) {
      addPreset({
        name: finalName,
        category,
        calories: Math.round(kcalNum),
        protein: Math.round(proteinNum),
        carbs: Math.round(toNonNegativeNumber(carbsNum)),
        fat: Math.round(toNonNegativeNumber(fatNum)),
      });
    }

    setLastAdded({
      name: finalName,
      category,
      calories: Math.round(kcalNum),
      protein: Math.round(proteinNum),
      savedPreset: saveToFrequent,
    });
    setMealName("");
    setSaveToFrequent(false);
    setError(null);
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
    setRecentlyAddedPresetId(preset.id);
    setLastAdded({
      name: preset.name,
      category: preset.category,
      calories: preset.calories,
      protein: preset.protein,
    });
    window.setTimeout(() => setRecentlyAddedPresetId(null), 1200);
  };

  const proteinPctBar = Math.min(
    100,
    Math.round((toNonNegativeNumber(protein) / Math.max(1, goals.dailyProtein || 150)) * 100)
  );
  const carbsPctBar = Math.min(
    100,
    Math.round((toNonNegativeNumber(carbs) / Math.max(1, goals.dailyCarbs || 220)) * 100)
  );
  const fatPctBar = Math.min(
    100,
    Math.round((toNonNegativeNumber(fat) / Math.max(1, goals.dailyFat || 70)) * 100)
  );

  return (
    <div className="space-y-5">
      {/* Animated Celebration Modal with Full-Bleed Food Photography (Figma 29:1331) */}
      <FoodAddedModal meal={lastAdded} onClose={() => setLastAdded(null)} />

      {/* Curved Header with Manual | AI Scan Toggle matching Figma 33:1422 */}
      <header
        style={{ backgroundColor: "var(--app-header-bg)" }}
        className="rounded-b-[32px] px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-6 text-white"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Add New Meal
            </h1>
            <p className="mt-0.5 text-xs font-medium text-white/60 tabular-nums">
              {totals.calories.toLocaleString()} /{" "}
              {goals.dailyCalories > 0
                ? goals.dailyCalories.toLocaleString()
                : "—"}{" "}
              kcal · {totals.protein}g / {goals.dailyProtein || "—"}g P
            </p>
          </div>
          <Link
            href="/"
            className="rounded-[12px] bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
          >
            Today
          </Link>
        </div>

        {/* Manual | AI Scan Segmented Pill Switcher (exact match to Figma 33:1422) */}
        <div
          role="tablist"
          aria-label="Meal logging mode"
          className="mt-4 grid grid-cols-2 gap-1.5 rounded-[18px] bg-[#24262B] p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "manual"}
            onClick={() => setActiveTab("manual")}
            className={`h-10 rounded-[14px] text-sm font-semibold transition-all ${
              activeTab === "manual"
                ? "bg-[#52565F] text-white shadow-sm"
                : "text-white/65 hover:text-white"
            }`}
          >
            Manual
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "ai-scan"}
            onClick={() => setActiveTab("ai-scan")}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-[14px] text-sm font-semibold transition-all ${
              activeTab === "ai-scan"
                ? "bg-[#F97316] text-white shadow-sm"
                : "text-white/65 hover:text-white"
            }`}
          >
            <Sparkles className="size-3.5" />
            AI Scan
          </button>
        </div>
      </header>

      <div className="space-y-4 px-5">
        {/* ===================== TAB 2: AI SCAN & QUICK DESCRIBE ===================== */}
        {activeTab === "ai-scan" && (
          <div className="space-y-3.5">
            {/* AI Natural Language Describe */}
            <Card className="bg-[var(--app-surface-elevated)] py-4 shadow-[0_6px_24px_rgba(17,18,20,0.06)]">
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="flex size-8 items-center justify-center rounded-xl bg-[#F97316]/15 text-[#F97316]">
                      <Wand2 className="size-4" />
                    </span>
                    <div>
                      <h2 className="text-sm font-bold text-[var(--app-ink)]">
                        Quick Describe Meal
                      </h2>
                      <p className="text-[11px] text-[var(--app-ink-muted)]">
                        Type naturally — AI splits every ingredient &amp; macro
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Input
                    type="text"
                    aria-label="Describe your meal"
                    placeholder="e.g. 250ml milk, 2 slices bread, 1 spoon honey"
                    value={describeText}
                    onChange={(e) => setDescribeText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleParseNaturalMeal();
                      }
                    }}
                    className="h-12 flex-1 rounded-[16px] border-2 border-transparent bg-[var(--app-surface)] text-sm font-medium text-[var(--app-ink)] placeholder:text-[var(--app-ink-muted)] focus-visible:border-[#F97316] focus-visible:bg-[var(--app-surface-elevated)] focus-visible:ring-4 focus-visible:ring-[#F97316]/15"
                  />
                  <Button
                    type="button"
                    disabled={isParsingMeal || !describeText.trim()}
                    onClick={() => void handleParseNaturalMeal()}
                    className="h-12 shrink-0 rounded-[16px] bg-[#F97316] px-4 text-xs font-bold text-white hover:bg-[#EA580C]"
                  >
                    {isParsingMeal ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      "Parse"
                    )}
                  </Button>
                </div>

                {parseError && (
                  <p className="rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-500">
                    {parseError}
                  </p>
                )}
                {parseNote && (
                  <p className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {parseNote}
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Camera / Nutrition Label AI Scanner */}
            <Card className="bg-[var(--app-surface-elevated)] py-4 shadow-[0_6px_24px_rgba(17,18,20,0.06)]">
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-xl bg-[#2563EB]/15 text-[#2563EB] dark:text-[#60A5FA]">
                    <Camera className="size-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-[var(--app-ink)]">
                      Scan Label or Food Photo
                    </h2>
                    <p className="text-[11px] text-[var(--app-ink-muted)]">
                      Snap a nutrition label or plate for instant macro
                      estimates
                    </p>
                  </div>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleScanImage}
                  className="hidden"
                />

                <button
                  type="button"
                  disabled={isScanning}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-13 w-full items-center justify-center gap-2 rounded-[18px] bg-[#111214] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#27292E] disabled:opacity-50 dark:bg-[#F97316] dark:hover:bg-[#EA580C]"
                >
                  {isScanning ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Scanning with Gemini Vision...
                    </>
                  ) : (
                    <>
                      <Camera className="size-4 text-[#F97316] dark:text-white" />
                      Take Photo or Upload Label
                    </>
                  )}
                </button>

                {scanError && (
                  <p className="rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-500">
                    {scanError}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* ===================== MAIN MEAL FORM (FIGMA 33:1422) ===================== */}
        <form onSubmit={handleSubmitMeal} className="space-y-4">
          {/* Meal Type Selector — ZERO auto-selected; Active turns Tabata Blue #2563EB */}
          <div className="space-y-2">
            <Label className="text-sm font-bold text-[var(--app-ink)]">
              Meal Type
            </Label>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {CATEGORIES.map((cat) => {
                const selected = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setCategory(cat);
                      setError(null);
                    }}
                    className={`flex h-12 items-center justify-between gap-2 rounded-[16px] px-3.5 text-xs font-semibold transition-all ${
                      selected
                        ? "bg-[#2563EB] text-white ring-4 ring-[#2563EB]/20"
                        : "bg-[var(--app-surface)] text-[var(--app-ink)] hover:opacity-90"
                    }`}
                  >
                    <span>{cat}</span>
                    <span
                      className={`flex size-4 shrink-0 items-center justify-center rounded-[5px] border-2 ${
                        selected
                          ? "border-white bg-white/15"
                          : "border-[var(--app-ink-muted)]"
                      }`}
                    >
                      {selected && (
                        <span className="size-1.5 rounded-full bg-white" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Staged Ingredients List (Multi-Ingredient Builder) */}
          {stagedIngredients.length > 0 && (
            <Card className="bg-[var(--app-surface-elevated)] py-3.5 shadow-[0_6px_24px_rgba(17,18,20,0.06)]">
              <CardContent className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--app-ink)]">
                    <Layers className="size-3.5 text-[#F97316]" />
                    Meal Plate ({stagedIngredients.length} items)
                  </span>
                  <span className="text-xs font-bold text-[#F97316] tabular-nums">
                    {stagedTotals.calories} kcal · {stagedTotals.protein}g P
                  </span>
                </div>

                <div className="space-y-1.5">
                  {stagedIngredients.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3 py-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => handleEditStagedIngredient(item)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate font-semibold text-[var(--app-ink)]">
                          {item.name}{" "}
                          <span className="font-normal text-[var(--app-ink-muted)]">
                            ({item.amountLabel})
                          </span>
                        </p>
                        <p className="text-[11px] text-[var(--app-ink-muted)] tabular-nums">
                          {item.calories} kcal · {item.protein}g P ·{" "}
                          {item.carbs}g C · {item.fat}g F
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveIngredient(item.id)}
                        aria-label={`Remove ${item.name}`}
                        className="flex size-7 items-center justify-center rounded-lg bg-[var(--app-surface-elevated)] text-[var(--app-ink-muted)] transition-colors hover:bg-red-500/15 hover:text-red-500"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Meal Name Input matching Figma 33:1422 */}
          <div className="space-y-1.5">
            <Label
              htmlFor="meal-name-input"
              className="text-sm font-bold text-[var(--app-ink)]"
            >
              Meal Name{" "}
              <span className="text-xs font-normal text-[var(--app-ink-muted)]">
                (optional if single item)
              </span>
            </Label>
            <div className="flex items-center gap-2.5 rounded-[18px] border-2 border-transparent bg-[var(--app-surface)] px-4 transition-all focus-within:border-[#F97316] focus-within:bg-[var(--app-surface-elevated)] focus-within:ring-4 focus-within:ring-[#F97316]/15">
              <Utensils className="size-4 shrink-0 text-[var(--app-ink)]" />
              <Input
                id="meal-name-input"
                type="text"
                placeholder="Enter your meal name..."
                value={mealName}
                onChange={(e) => setMealName(e.target.value)}
                className="h-12 border-0 bg-transparent px-0 text-sm font-medium text-[var(--app-ink)] shadow-none placeholder:text-[var(--app-ink-muted)] focus-visible:ring-0"
              />
            </div>
          </div>

          {/* Search Open Food Facts + Portion Weight + Macros */}
          {activeTab === "manual" && (
            <div className="space-y-3.5">
              <div ref={searchContainerRef} className="relative space-y-1.5">
                <Label
                  htmlFor="ingredient-search"
                  className="text-sm font-bold text-[var(--app-ink)]"
                >
                  Food / Ingredient Search
                </Label>
                <div className="flex items-center gap-2.5 rounded-[18px] border-2 border-transparent bg-[var(--app-surface)] px-4 transition-all focus-within:border-[#F97316] focus-within:bg-[var(--app-surface-elevated)] focus-within:ring-4 focus-within:ring-[#F97316]/15">
                  <Search className="size-4 shrink-0 text-[var(--app-ink-muted)]" />
                  <Input
                    ref={ingredientInputRef}
                    id="ingredient-search"
                    type="text"
                    placeholder="Search Open Food Facts or type item..."
                    value={ingredientName}
                    onChange={(e) => setIngredientName(e.target.value)}
                    onFocus={() => {
                      if (searchResults.length > 0) setSearchOpen(true);
                    }}
                    className="h-12 border-0 bg-transparent px-0 text-sm font-medium text-[var(--app-ink)] shadow-none placeholder:text-[var(--app-ink-muted)] focus-visible:ring-0"
                  />
                  {isSearching && (
                    <Loader2 className="size-4 shrink-0 animate-spin text-[#F97316]" />
                  )}
                </div>

                {searchError && (
                  <p className="text-[11px] font-medium text-[var(--app-ink-muted)]">
                    {searchError}
                  </p>
                )}

                {searchOpen && (searchResults.length > 0 || isSearching) && (
                  <div className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-60 overflow-y-auto rounded-[20px] border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-1.5 shadow-xl">
                    {searchResults.length === 0 && isSearching ? (
                      <p className="px-3 py-3 text-center text-xs text-[var(--app-ink-muted)]">
                        Searching database...
                      </p>
                    ) : (
                      searchResults.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectFood(item)}
                          className="flex w-full items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-[var(--app-surface)]"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[var(--app-ink)]">
                              {item.name}
                            </p>
                            {item.brand && (
                              <p className="truncate text-[11px] text-[var(--app-ink-muted)]">
                                {item.brand}
                              </p>
                            )}
                          </div>
                          <span className="shrink-0 rounded-xl bg-[#F97316]/15 px-2 py-1 text-[11px] font-bold text-[#F97316] tabular-nums">
                            {Math.round(item.per100g.kcal)} kcal/100g
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              {aiNote && (
                <div className="flex items-start gap-2 rounded-2xl border border-[#F97316]/30 bg-[#F97316]/10 px-3.5 py-2.5 text-xs text-[var(--app-ink)]">
                  <Sparkles className="mt-0.5 size-3.5 shrink-0 text-[#F97316]" />
                  <span>{aiNote}</span>
                </div>
              )}

              {/* Weight / Portion (starts blank "") */}
              <div className="space-y-2 rounded-[20px] border border-[var(--app-border)] bg-[var(--app-surface)] p-3.5">
                <div className="flex items-center justify-between">
                  <Label
                    htmlFor="portion-grams"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--app-ink)]"
                  >
                    <Scale className="size-3.5 text-[#F97316]" />
                    Weight / Portion
                  </Label>

                  <div className="inline-flex rounded-[10px] bg-[var(--app-surface-elevated)] p-0.5">
                    {(["g", "ml"] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setUnit(u)}
                        className={`rounded-[8px] px-2.5 py-0.5 text-[11px] font-bold ${
                          unit === u
                            ? "bg-[#F97316] text-white"
                            : "text-[var(--app-ink-muted)]"
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Input
                    id="portion-grams"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    placeholder="100"
                    value={grams}
                    onChange={(e) => handleGramsChange(e.target.value)}
                    className="h-11 w-28 rounded-[14px] border-2 border-transparent bg-[var(--app-surface-elevated)] text-center text-sm font-bold text-[var(--app-ink)] tabular-nums focus-visible:border-[#F97316]"
                  />
                  <div className="flex flex-1 flex-wrap gap-1.5">
                    {QUICK_AMOUNTS.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => handleGramsChange(String(amt))}
                        className="rounded-xl bg-[var(--app-surface-elevated)] px-2.5 py-2 text-[11px] font-bold text-[var(--app-ink)] transition-colors hover:bg-[#F97316] hover:text-white tabular-nums"
                      >
                        {amt}
                        {unit}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Macro Inputs with Pulse Orange Fill Bars (inspired by Figma 33:1422) */}
              <div className="space-y-3 rounded-[22px] border border-[var(--app-border)] bg-[var(--app-surface)] p-4">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <Label
                      htmlFor="kcal-input"
                      className="text-xs font-bold text-[var(--app-ink)]"
                    >
                      Calories (kcal)
                    </Label>
                    <Input
                      id="kcal-input"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      placeholder="0"
                      value={calories}
                      onChange={(e) => setCalories(e.target.value)}
                      className="h-11 rounded-[14px] border-2 border-transparent bg-[var(--app-surface-elevated)] text-sm font-bold text-[#F97316] tabular-nums focus-visible:border-[#F97316]"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label
                      htmlFor="protein-input"
                      className="text-xs font-bold text-[var(--app-ink)]"
                    >
                      Total Protein (g)
                    </Label>
                    <Input
                      id="protein-input"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      placeholder="0"
                      value={protein}
                      onChange={(e) => setProtein(e.target.value)}
                      className="h-11 rounded-[14px] border-2 border-transparent bg-[var(--app-surface-elevated)] text-sm font-bold text-[#2563EB] tabular-nums focus-visible:border-[#2563EB]"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label
                      htmlFor="carbs-input"
                      className="text-xs font-bold text-[var(--app-ink)]"
                    >
                      Total Carbs (g)
                    </Label>
                    <Input
                      id="carbs-input"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      placeholder="0"
                      value={carbs}
                      onChange={(e) => setCarbs(e.target.value)}
                      className="h-11 rounded-[14px] border-2 border-transparent bg-[var(--app-surface-elevated)] text-sm font-bold text-[var(--app-ink)] tabular-nums focus-visible:border-[#F97316]"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label
                      htmlFor="fat-input"
                      className="text-xs font-bold text-[var(--app-ink)]"
                    >
                      Total Fat (g)
                    </Label>
                    <Input
                      id="fat-input"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      placeholder="0"
                      value={fat}
                      onChange={(e) => setFat(e.target.value)}
                      className="h-11 rounded-[14px] border-2 border-transparent bg-[var(--app-surface-elevated)] text-sm font-bold text-[var(--app-ink)] tabular-nums focus-visible:border-[#F97316]"
                    />
                  </div>
                </div>

                {/* Live Pulse Orange Share Bars matching Figma 33:1422 */}
                <div className="space-y-2 pt-1">
                  {[
                    { label: "Protein", pct: proteinPctBar },
                    { label: "Carbs", pct: carbsPctBar },
                    { label: "Fat", pct: fatPctBar },
                  ].map((bar) => (
                    <div key={bar.label} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--app-ink-muted)] tabular-nums">
                        <span>{bar.label} share of daily target</span>
                        <span>{bar.pct}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--app-surface-elevated)]">
                        <div
                          className="h-full rounded-full bg-[#F97316] transition-all duration-300"
                          style={{ width: `${bar.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  onClick={handleAddIngredientToMeal}
                  className="h-10 w-full rounded-[14px] border-[var(--app-border)] bg-[var(--app-surface-elevated)] text-xs font-bold text-[var(--app-ink)] hover:bg-[#F97316] hover:text-white"
                >
                  <Plus className="size-3.5" />
                  Stage Ingredient to Multi-Item Plate
                </Button>
              </div>
            </div>
          )}

          {/* Save to Frequent Presets Checkbox */}
          <label className="flex cursor-pointer items-center gap-2.5 rounded-[16px] border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--app-ink)]">
            <input
              type="checkbox"
              checked={saveToFrequent}
              onChange={(e) => setSaveToFrequent(e.target.checked)}
              className="size-4 rounded accent-[#F97316]"
            />
            <Bookmark className="size-3.5 text-[#F97316]" />
            Save as a frequent meal preset
          </label>

          {error && (
            <p className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs font-semibold text-red-500">
              {error}
            </p>
          )}

          {/* Primary CTA matching Figma 33:1422 */}
          <button
            type="submit"
            className="flex h-14 w-full items-center justify-center gap-2.5 rounded-[20px] bg-[#111214] px-6 text-base font-semibold text-white transition-all hover:bg-[#1F2126] active:scale-[0.99] dark:bg-[#F97316] dark:hover:bg-[#EA580C]"
          >
            <span>Log Meal</span>
            <ArrowRight className="size-5" />
          </button>
        </form>

        {/* Saved Frequent Meals with Distinct Food Photos */}
        {presets.length > 0 && (
          <section className="space-y-2.5 pt-2">
            <h2 className="text-sm font-bold text-[var(--app-ink)]">
              Frequent Meals
            </h2>
            <div className="space-y-2">
              {presets.map((preset) => {
                const justAdded = recentlyAddedPresetId === preset.id;
                const visual = resolveMealImage(preset.name, preset.category);
                return (
                  <div
                    key={preset.id}
                    className="flex items-center justify-between gap-3 rounded-[20px] border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={visual.src}
                        alt={visual.alt}
                        className="size-11 shrink-0 rounded-[14px] bg-white object-cover shadow-xs"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[var(--app-ink)]">
                          {preset.name}
                        </p>
                        <p className="text-xs font-medium text-[var(--app-ink-muted)] tabular-nums">
                          {preset.category} · {preset.calories} kcal ·{" "}
                          {preset.protein}g P
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleQuickPreset(preset)}
                      className={`flex h-9 shrink-0 items-center gap-1 rounded-[12px] px-3 text-xs font-bold transition-colors ${
                        justAdded
                          ? "bg-[#22C55E] text-white"
                          : "bg-[#111214] text-white hover:bg-[#F97316] dark:bg-white dark:text-[#111214]"
                      }`}
                    >
                      {justAdded ? (
                        <>
                          <Check className="size-3.5" />
                          Added
                        </>
                      ) : (
                        <>
                          <Plus className="size-3.5" />
                          Add
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
