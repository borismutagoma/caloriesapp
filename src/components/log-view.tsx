"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Barcode,
  Bookmark,
  Camera,
  Check,
  ChefHat,
  FileText,
  Layers,
  Loader2,
  Minus,
  Plus,
  ScanLine,
  Search,
  Sparkles,
  Store,
  Utensils,
  Wand2,
  X,
} from "lucide-react";
import {
  type AddedMealSummary,
  FoodAddedModal,
} from "@/components/food-added-modal";
import {
  FoodScannerModal,
  type ScannerMode,
  type SpatialScanResult,
} from "@/components/food-scanner-modal";
import { KitchenAiPanel } from "@/components/kitchen-ai-panel";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTracker } from "@/context/tracker-context";
import {
  type EuRestaurantItem,
  searchEuRestaurants,
} from "@/lib/eu-restaurants";
import { getMessages } from "@/lib/i18n";
import { resolveMealImage } from "@/lib/media-catalog";
import {
  type FoodSearchItem,
  type OffProduct,
  parseOffProducts,
  scaleMacrosFromPer100g,
  sumMealIngredients,
  toNonNegativeNumber,
} from "@/lib/nutrition-utils";
import type { MealCategory, MealIngredient, MealPreset } from "@/lib/types";

const CATEGORIES: MealCategory[] = ["Breakfast", "Lunch", "Dinner", "Snack"];

type TopLogMode = "log-ai" | "kitchen";
type SmartInputMode = "describe" | "restaurants" | "products";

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

export function LogView() {
  const searchParams = useSearchParams();
  const {
    addMeal,
    addPreset,
    presets,
    totals,
    goals,
    userProfile,
    locale,
  } = useTracker();

  const t = getMessages(locale);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Streamlined 2-mode header: AI-first "Log In" (manual tab removed) | "Kitchen AI"
  const [topMode, setTopMode] = useState<TopLogMode>("log-ai");
  const [smartMode, setSmartMode] = useState<SmartInputMode>("describe");

  // Full-screen Cal-AI Spatial Scanner state
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerInitialMode, setScannerInitialMode] =
    useState<ScannerMode>("food");

  // Meal plate state (zero auto-selected category)
  const [category, setCategory] = useState<MealCategory | "">("");
  const [mealName, setMealName] = useState("");
  const [saveToFrequent, setSaveToFrequent] = useState(false);
  const [stagedIngredients, setStagedIngredients] = useState<MealIngredient[]>(
    []
  );

  // Unified Smart Bar state
  const [describeText, setDescribeText] = useState("");
  const [isParsingMeal, setIsParsingMeal] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parseNote, setParseNote] = useState<string | null>(null);

  const [restaurantQuery, setRestaurantQuery] = useState("");
  const [productQuery, setProductQuery] = useState("");
  const [searchResults, setSearchResults] = useState<FoodSearchItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [lastAdded, setLastAdded] = useState<AddedMealSummary | null>(null);
  const [recentlyAddedPresetId, setRecentlyAddedPresetId] = useState<
    string | null
  >(null);

  const stagedTotals = useMemo(
    () => sumMealIngredients(stagedIngredients),
    [stagedIngredients]
  );

  const restaurantMatches = useMemo(
    () => searchEuRestaurants(restaurantQuery),
    [restaurantQuery]
  );

  // Deep-link from Today header search bar (?q=...)
  useEffect(() => {
    const q = searchParams.get("q");
    if (q && q.trim().length > 0) {
      setTopMode("log-ai");
      const trimmed = q.trim();
      if (searchEuRestaurants(trimmed).length > 0) {
        setSmartMode("restaurants");
        setRestaurantQuery(trimmed);
      } else {
        setSmartMode("products");
        setProductQuery(trimmed);
      }
    }
  }, [searchParams]);

  // Open Food Facts debounced search when in "Products" sub-mode
  useEffect(() => {
    if (smartMode !== "products") return;
    const trimmed = productQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      setSearchError(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);
      try {
        const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
          trimmed
        )}&search_simple=1&action=process&json=1&page_size=6`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error(`Search failed (${res.status})`);
        const data = (await res.json()) as { products?: OffProduct[] };
        setSearchResults(parseOffProducts(data.products));
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setSearchResults([]);
        setSearchError(
          locale === "fr"
            ? "Impossible de joindre Open Food Facts. Utilisez Décrire IA."
            : "Couldn't reach Open Food Facts. Try AI Describe instead."
        );
      } finally {
        if (!controller.signal.aborted) setIsSearching(false);
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [productQuery, smartMode, locale]);

  const openScanner = (mode: ScannerMode) => {
    setScannerInitialMode(mode);
    setScannerOpen(true);
  };

  const handleScannerComplete = (result: SpatialScanResult) => {
    setStagedIngredients((prev) => [...prev, ...result.ingredients]);
    if (result.dishName && !mealName.trim()) {
      setMealName(result.dishName);
    }
    setParseNote(
      result.aiNote ||
        (locale === "fr"
          ? `${result.ingredients.length} ingrédient(s) détecté(s) — ajustez les portions si besoin.`
          : `Detected ${result.ingredients.length} item(s) — adjust portions or log below.`)
    );
    setError(null);
  };

  const handleParseNaturalMeal = async (
    overrideText?: string,
    context?: "restaurant"
  ) => {
    const trimmed = (overrideText ?? describeText).trim();
    if (!trimmed || isParsingMeal) return;

    setIsParsingMeal(true);
    setParseError(null);
    setParseNote(null);
    setError(null);

    try {
      const res = await fetch("/api/parse-meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: trimmed,
          locale,
          ...(context ? { context } : {}),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as Partial<ParseMealResponse>;
      if (!res.ok) {
        throw new Error(data.error || "Failed to parse meal description.");
      }

      const parsedItems: MealIngredient[] = (data.items ?? []).map((item, idx) => ({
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
      if (!overrideText) setDescribeText("");
      setParseNote(
        locale === "fr"
          ? `${parsedItems.length} ingrédient(s) ajouté(s) à votre assiette.`
          : `Added ${parsedItems.length} item${parsedItems.length === 1 ? "" : "s"} to your plate.`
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

  const handleAddRestaurantItem = (item: EuRestaurantItem) => {
    const ing: MealIngredient = {
      id: `eu-${item.id}-${Date.now()}`,
      name: `${item.chain} · ${item.name}`,
      amountLabel: item.servingLabel,
      grams: item.grams,
      calories: item.calories,
      protein: item.protein,
      carbs: item.carbs,
      fat: item.fat,
    };
    setStagedIngredients((prev) => [...prev, ing]);
    if (!mealName.trim()) {
      setMealName(`${item.chain} ${item.name}`);
    }
    if (!category) {
      setCategory(item.suggestedCategory);
    }
    setParseNote(
      locale === "fr"
        ? `Menu officiel UE ajouté (${item.chain}).`
        : `Official EU menu item added (${item.chain}).`
    );
    setError(null);
  };

  const handleAddOffProduct = (item: FoodSearchItem) => {
    const scaled = scaleMacrosFromPer100g(item.per100g, 100);
    const label = item.brand ? `${item.name} (${item.brand})` : item.name;
    setStagedIngredients((prev) => [
      ...prev,
      {
        id: `off-${item.id}-${Date.now()}`,
        name: label,
        amountLabel: "100g",
        grams: 100,
        calories: scaled.calories,
        protein: scaled.protein,
        carbs: scaled.carbs,
        fat: scaled.fat,
      },
    ]);
    if (!mealName.trim()) setMealName(label);
    setProductQuery("");
    setSearchResults([]);
    setError(null);
  };

  const handleAdjustStagedGrams = (id: string, deltaGrams: number) => {
    setStagedIngredients((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const baseGrams = Math.max(1, item.grams ?? 100);
        const nextGrams = Math.max(10, baseGrams + deltaGrams);
        const ratio = nextGrams / baseGrams;
        return {
          ...item,
          grams: nextGrams,
          amountLabel: `${nextGrams}g`,
          calories: Math.round(item.calories * ratio),
          protein: Math.round(item.protein * ratio),
          carbs: Math.round(item.carbs * ratio),
          fat: Math.round(item.fat * ratio),
        };
      })
    );
  };

  const handleRemoveIngredient = (id: string) => {
    setStagedIngredients((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSubmitMeal = (e: React.FormEvent) => {
    e.preventDefault();

    if (!category) {
      setError(
        locale === "fr"
          ? "Sélectionnez un type de repas (Petit-déj, Déjeuner, Dîner ou Collation)."
          : "Select a meal type (Breakfast, Lunch, Dinner, or Snack)."
      );
      return;
    }

    if (stagedIngredients.length === 0) {
      setError(
        locale === "fr"
          ? "Scannez, décrivez ou sélectionnez au moins un aliment ci-dessus."
          : "Scan a plate, describe your meal, or pick an item above first."
      );
      return;
    }

    const finalTotals = sumMealIngredients(stagedIngredients);
    const finalName =
      mealName.trim() ||
      (stagedIngredients.length === 1
        ? stagedIngredients[0].name
        : `${category} (${stagedIngredients.length} items)`);

    addMeal({
      name: finalName,
      category,
      calories: finalTotals.calories,
      protein: finalTotals.protein,
      carbs: finalTotals.carbs,
      fat: finalTotals.fat,
      ingredients: stagedIngredients,
    });

    if (saveToFrequent) {
      addPreset({
        name: finalName,
        category,
        calories: finalTotals.calories,
        protein: finalTotals.protein,
        carbs: finalTotals.carbs,
        fat: finalTotals.fat,
        ingredients: stagedIngredients,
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

  const remainingKcal = Math.max(
    0,
    (goals.dailyCalories || 2000) - totals.calories
  );
  const remainingProtein = Math.max(
    0,
    (goals.dailyProtein || 150) - totals.protein
  );

  return (
    <div className="space-y-5">
      {/* Animated Celebration Modal with Full-Bleed Food Photography */}
      <FoodAddedModal meal={lastAdded} onClose={() => setLastAdded(null)} />

      {/* Full-Screen Cal-AI-Style 3D Spatial Scanner */}
      <FoodScannerModal
        open={scannerOpen}
        initialMode={scannerInitialMode}
        locale={locale}
        onClose={() => setScannerOpen(false)}
        onComplete={handleScannerComplete}
      />

      {/* Curved Charcoal Header — Streamlined AI-First "Log In" | "Kitchen AI" */}
      <header
        style={{ backgroundColor: "var(--app-header-bg)" }}
        className="rounded-b-[32px] px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-6 text-white"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              {t.log.title}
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
            {t.log.todayLink}
          </Link>
        </div>

        {/* Clean 2-Mode Switcher (Manual mode removed -> AI-first "Log In" + "Kitchen AI") */}
        <div
          role="tablist"
          aria-label="Log workspace mode"
          className="mt-4 grid grid-cols-2 gap-1.5 rounded-[18px] bg-[#24262B] p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={topMode === "log-ai"}
            onClick={() => setTopMode("log-ai")}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-[14px] text-sm font-semibold transition-all ${
              topMode === "log-ai"
                ? "bg-[#F97316] text-white shadow-sm"
                : "text-white/65 hover:text-white"
            }`}
          >
            <Sparkles className="size-3.5" />
            {t.log.tabLog}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={topMode === "kitchen"}
            onClick={() => setTopMode("kitchen")}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-[14px] text-sm font-semibold transition-all ${
              topMode === "kitchen"
                ? "bg-[#52565F] text-white shadow-sm"
                : "text-white/65 hover:text-white"
            }`}
          >
            <ChefHat className="size-3.5" />
            {t.log.tabKitchen}
          </button>
        </div>
      </header>

      <div className="space-y-4 px-5">
        {topMode === "kitchen" ? (
          <KitchenAiPanel
            locale={locale}
            dailyCalories={goals.dailyCalories}
            dailyProtein={goals.dailyProtein}
            remainingCalories={remainingKcal}
            remainingProtein={remainingProtein}
            primaryGoal={userProfile.primaryGoal}
            onLogRecipe={(recipe) => {
              addMeal(recipe);
              setLastAdded({
                name: recipe.name,
                category: recipe.category,
                calories: recipe.calories,
                protein: recipe.protein,
              });
            }}
          />
        ) : (
          <>
            {/* 1. Hero 3D Spatial Scanner Card (launches full-screen Cal-AI camera modal) */}
            <Card className="bg-[var(--app-surface-elevated)] py-4 shadow-[0_6px_24px_rgba(17,18,20,0.06)]">
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-[#F97316]/15 text-[#F97316]">
                    <Camera className="size-4.5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-[var(--app-ink)]">
                      {t.log.scanHeroTitle}
                    </h2>
                    <p className="text-[11px] text-[var(--app-ink-muted)]">
                      {t.log.scanHeroSubtitle}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openScanner("food")}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-[16px] bg-[#111214] px-4 text-sm font-bold text-white transition-all hover:bg-[#27292E] active:scale-[0.98] dark:bg-[#F97316] dark:hover:bg-[#EA580C]"
                >
                  <ScanLine className="size-4 text-[#F97316] dark:text-white" />
                  {t.log.openScanner}
                </button>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => openScanner("food")}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--app-surface)] py-2 text-[11px] font-bold text-[var(--app-ink)] hover:text-[#F97316]"
                  >
                    <ScanLine className="size-3.5 text-[#F97316]" />
                    {locale === "fr" ? "Assiette 3D" : "Scan Plate"}
                  </button>
                  <button
                    type="button"
                    onClick={() => openScanner("barcode")}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--app-surface)] py-2 text-[11px] font-bold text-[var(--app-ink)] hover:text-[#2563EB]"
                  >
                    <Barcode className="size-3.5 text-[#2563EB]" />
                    {locale === "fr" ? "Code-barres" : "Barcode"}
                  </button>
                  <button
                    type="button"
                    onClick={() => openScanner("label")}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--app-surface)] py-2 text-[11px] font-bold text-[var(--app-ink)] hover:text-[#22C55E]"
                  >
                    <FileText className="size-3.5 text-[#22C55E]" />
                    {locale === "fr" ? "Étiquette" : "Label"}
                  </button>
                </div>
              </CardContent>
            </Card>

            {/* 2. Unified Smart Input Card: AI Describe | EU Restaurants | Products */}
            <Card className="bg-[var(--app-surface-elevated)] py-4 shadow-[0_6px_24px_rgba(17,18,20,0.06)]">
              <CardContent className="space-y-3">
                <div className="grid grid-cols-3 gap-1.5 rounded-[14px] bg-[var(--app-surface)] p-1">
                  {(
                    [
                      { id: "describe", label: t.log.aiDescribe, icon: Wand2 },
                      {
                        id: "restaurants",
                        label: t.log.euRestaurants,
                        icon: Store,
                      },
                      { id: "products", label: t.log.products, icon: Search },
                    ] as const
                  ).map(({ id, label, icon: Icon }) => {
                    const active = smartMode === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setSmartMode(id);
                          setParseError(null);
                        }}
                        className={`flex h-9 items-center justify-center gap-1 rounded-[10px] px-2 text-[11px] font-bold transition-all ${
                          active
                            ? "bg-[var(--app-surface-elevated)] text-[var(--app-ink)] shadow-xs"
                            : "text-[var(--app-ink-muted)] hover:text-[var(--app-ink)]"
                        }`}
                      >
                        <Icon className="size-3 shrink-0 text-[#F97316]" />
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Mode A: Natural AI Describe */}
                {smartMode === "describe" && (
                  <div className="flex items-center gap-2">
                    <Input
                      type="text"
                      aria-label="Describe your meal"
                      placeholder={t.log.describePlaceholder}
                      value={describeText}
                      onChange={(e) => setDescribeText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleParseNaturalMeal();
                        }
                      }}
                      className="h-11 flex-1 rounded-[14px] border-2 border-transparent bg-[var(--app-surface)] text-sm font-medium text-[var(--app-ink)] placeholder:text-[var(--app-ink-muted)] focus-visible:border-[#F97316]"
                    />
                    <Button
                      type="button"
                      disabled={isParsingMeal || !describeText.trim()}
                      onClick={() => void handleParseNaturalMeal()}
                      className="h-11 shrink-0 rounded-[14px] bg-[#F97316] px-4 text-xs font-bold text-white hover:bg-[#EA580C]"
                    >
                      {isParsingMeal ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        t.log.parseBtn
                      )}
                    </Button>
                  </div>
                )}

                {/* Mode B: EU Restaurants Database + Local AI Fallback */}
                {smartMode === "restaurants" && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 rounded-[14px] bg-[var(--app-surface)] px-3">
                      <Store className="size-4 shrink-0 text-[#F97316]" />
                      <Input
                        type="text"
                        aria-label="Search EU restaurants"
                        placeholder={t.log.restaurantPlaceholder}
                        value={restaurantQuery}
                        onChange={(e) => setRestaurantQuery(e.target.value)}
                        className="h-11 border-0 bg-transparent px-0 text-sm text-[var(--app-ink)] shadow-none focus-visible:ring-0"
                      />
                    </div>

                    <div className="max-h-56 space-y-1.5 overflow-y-auto">
                      {restaurantMatches.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleAddRestaurantItem(item)}
                          className="flex w-full items-center justify-between gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3 py-2 text-left transition-colors hover:border-[#F97316]/60"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="rounded-md bg-[#2563EB]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#2563EB] dark:text-[#93C5FD]">
                                {item.chain}
                              </span>
                              <span className="truncate text-xs font-bold text-[var(--app-ink)]">
                                {item.name}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-[var(--app-ink-muted)] tabular-nums">
                              {item.servingLabel} · {item.protein}g P ·{" "}
                              {item.carbs}g C · {item.fat}g F
                            </p>
                          </div>
                          <span className="shrink-0 rounded-xl bg-[#F97316]/15 px-2.5 py-1 text-[11px] font-bold text-[#F97316] tabular-nums">
                            {item.calories} kcal
                          </span>
                        </button>
                      ))}

                      {restaurantQuery.trim().length > 2 && (
                        <button
                          type="button"
                          disabled={isParsingMeal}
                          onClick={() =>
                            void handleParseNaturalMeal(
                              restaurantQuery,
                              "restaurant"
                            )
                          }
                          className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[#F97316]/50 bg-[#F97316]/10 px-3 py-2.5 text-xs font-bold text-[#F97316] hover:bg-[#F97316]/15"
                        >
                          {isParsingMeal ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="size-3.5" />
                          )}
                          {locale === "fr"
                            ? `Estimer « ${restaurantQuery.trim()} » avec l'IA`
                            : `Estimate "${restaurantQuery.trim()}" with EU Restaurant AI`}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Mode C: Open Food Facts Product Search */}
                {smartMode === "products" && (
                  <div ref={searchContainerRef} className="space-y-2">
                    <div className="flex items-center gap-2 rounded-[14px] bg-[var(--app-surface)] px-3">
                      <Search className="size-4 shrink-0 text-[var(--app-ink-muted)]" />
                      <Input
                        type="text"
                        aria-label="Search food products"
                        placeholder={t.log.productPlaceholder}
                        value={productQuery}
                        onChange={(e) => setProductQuery(e.target.value)}
                        className="h-11 border-0 bg-transparent px-0 text-sm text-[var(--app-ink)] shadow-none focus-visible:ring-0"
                      />
                      {isSearching && (
                        <Loader2 className="size-4 animate-spin text-[#F97316]" />
                      )}
                    </div>

                    {searchError && (
                      <p className="text-[11px] text-[var(--app-ink-muted)]">
                        {searchError}
                      </p>
                    )}

                    {searchResults.length > 0 && (
                      <div className="max-h-52 space-y-1.5 overflow-y-auto">
                        {searchResults.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleAddOffProduct(item)}
                            className="flex w-full items-center justify-between gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3 py-2 text-left hover:border-[#F97316]/60"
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
                        ))}
                      </div>
                    )}
                  </div>
                )}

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

            {/* 3. Meal Plate + Meal Type + Submit Form */}
            <form onSubmit={handleSubmitMeal} className="space-y-4">
              {stagedIngredients.length > 0 && (
                <Card className="bg-[var(--app-surface-elevated)] py-3.5 shadow-[0_6px_24px_rgba(17,18,20,0.06)]">
                  <CardContent className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--app-ink)]">
                        <Layers className="size-3.5 text-[#F97316]" />
                        {t.log.mealPlate} ({stagedIngredients.length})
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
                          <div className="min-w-0 flex-1">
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
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleAdjustStagedGrams(item.id, -25)}
                              aria-label={`Decrease ${item.name}`}
                              className="flex size-7 items-center justify-center rounded-lg bg-[var(--app-surface-elevated)] text-[var(--app-ink-muted)] hover:text-[#F97316]"
                            >
                              <Minus className="size-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdjustStagedGrams(item.id, 25)}
                              aria-label={`Increase ${item.name}`}
                              className="flex size-7 items-center justify-center rounded-lg bg-[var(--app-surface-elevated)] text-[var(--app-ink-muted)] hover:text-[#F97316]"
                            >
                              <Plus className="size-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveIngredient(item.id)}
                              aria-label={`Remove ${item.name}`}
                              className="flex size-7 items-center justify-center rounded-lg bg-[var(--app-surface-elevated)] text-[var(--app-ink-muted)] hover:bg-red-500/15 hover:text-red-500"
                            >
                              <X className="size-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Meal Type Selector — ZERO auto-selected */}
              <div className="space-y-2">
                <Label className="text-sm font-bold text-[var(--app-ink)]">
                  {t.log.mealType}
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
                        className={`flex h-11 items-center justify-between gap-2 rounded-[16px] px-3.5 text-xs font-semibold transition-all ${
                          selected
                            ? "bg-[#2563EB] text-white ring-4 ring-[#2563EB]/20"
                            : "bg-[var(--app-surface)] text-[var(--app-ink)] hover:opacity-90"
                        }`}
                      >
                        <span>{t.categories[cat]}</span>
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

              {/* Optional Meal Name */}
              <div className="space-y-1.5">
                <Label
                  htmlFor="meal-name-input"
                  className="text-sm font-bold text-[var(--app-ink)]"
                >
                  {t.log.mealName}{" "}
                  <span className="text-xs font-normal text-[var(--app-ink-muted)]">
                    {t.log.optional}
                  </span>
                </Label>
                <div className="flex items-center gap-2.5 rounded-[16px] border-2 border-transparent bg-[var(--app-surface)] px-4 transition-all focus-within:border-[#F97316] focus-within:bg-[var(--app-surface-elevated)]">
                  <Utensils className="size-4 shrink-0 text-[var(--app-ink)]" />
                  <Input
                    id="meal-name-input"
                    type="text"
                    placeholder={
                      locale === "fr"
                        ? "Nom du repas (auto-rempli par l'IA)..."
                        : "Enter your meal name (auto-filled by AI)..."
                    }
                    value={mealName}
                    onChange={(e) => setMealName(e.target.value)}
                    className="h-11 border-0 bg-transparent px-0 text-sm font-medium text-[var(--app-ink)] shadow-none placeholder:text-[var(--app-ink-muted)] focus-visible:ring-0"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-[16px] border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--app-ink)]">
                <input
                  type="checkbox"
                  checked={saveToFrequent}
                  onChange={(e) => setSaveToFrequent(e.target.checked)}
                  className="size-4 rounded accent-[#F97316]"
                />
                <Bookmark className="size-3.5 text-[#F97316]" />
                {t.log.saveFrequent}
              </label>

              {error && (
                <p className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs font-semibold text-red-500">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="flex h-14 w-full items-center justify-center gap-2.5 rounded-[20px] bg-[#111214] px-6 text-base font-semibold text-white transition-all hover:bg-[#1F2126] active:scale-[0.99] dark:bg-[#F97316] dark:hover:bg-[#EA580C]"
              >
                <span>{t.log.logMealCta}</span>
                <ArrowRight className="size-5" />
              </button>
            </form>

            {/* Saved Frequent Meals */}
            {presets.length > 0 && (
              <section className="space-y-2.5 pt-2">
                <h2 className="text-sm font-bold text-[var(--app-ink)]">
                  {t.log.frequentMeals}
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
                              {t.categories[preset.category]} · {preset.calories}{" "}
                              kcal · {preset.protein}g P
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
                              {t.log.added}
                            </>
                          ) : (
                            <>
                              <Plus className="size-3.5" />
                              {t.log.add}
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
