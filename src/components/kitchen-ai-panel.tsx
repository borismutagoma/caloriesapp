"use client";

import { useRef, useState } from "react";
import {
  Bookmark,
  Camera,
  Check,
  ChefHat,
  Clock,
  Loader2,
  Plus,
  ShoppingBasket,
  Sparkles,
  Target,
} from "lucide-react";
import type {
  KitchenRecipeIdea,
  MarketShoppingItem,
} from "@/app/api/kitchen-plan/route";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { MealCategory, MealIngredient, PrimaryGoal } from "@/lib/types";

interface KitchenAiPanelProps {
  locale: "en" | "fr";
  dailyCalories: number;
  dailyProtein: number;
  dailyCarbs?: number;
  dailyFat?: number;
  mealFrequency?: string;
  remainingCalories: number;
  remainingProtein: number;
  primaryGoal: PrimaryGoal;
  onLogRecipe: (recipe: {
    name: string;
    category: MealCategory;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    ingredients?: MealIngredient[];
  }) => void;
  onSaveToPrep?: (recipe: {
    name: string;
    category: MealCategory;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    ingredients?: MealIngredient[];
  }) => void;
}

type KitchenSubMode = "groceries" | "market";

function toMealIngredients(recipe: KitchenRecipeIdea): MealIngredient[] | undefined {
  if (!recipe.ingredients || recipe.ingredients.length === 0) return undefined;
  return recipe.ingredients.map((ing, idx) => ({
    id: `kit-${Date.now()}-${idx}`,
    name: ing.name,
    amountLabel: ing.amount_label || `${ing.grams}g`,
    grams: ing.grams,
    calories: ing.calories,
    protein: ing.protein,
    carbs: ing.carbs,
    fat: ing.fat,
  }));
}

export function KitchenAiPanel({
  locale,
  dailyCalories,
  dailyProtein,
  dailyCarbs,
  dailyFat,
  mealFrequency,
  remainingCalories,
  remainingProtein,
  primaryGoal,
  onLogRecipe,
  onSaveToPrep,
}: KitchenAiPanelProps) {
  const isFr = locale === "fr";
  const fileRef = useRef<HTMLInputElement>(null);

  const [subMode, setSubMode] = useState<KitchenSubMode>("groceries");
  const [groceriesText, setGroceriesText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loadingGroceries, setLoadingGroceries] = useState(false);
  const [groceriesError, setGroceriesError] = useState<string | null>(null);
  const [detectedGroceries, setDetectedGroceries] = useState<string[]>([]);
  const [groceryRecipes, setGroceryRecipes] = useState<KitchenRecipeIdea[]>([]);

  const [days, setDays] = useState<3 | 5 | 7>(3);
  const [budgetTier, setBudgetTier] = useState<
    "budget" | "balanced" | "high-protein"
  >("balanced");
  const [loadingMarket, setLoadingMarket] = useState(false);
  const [marketError, setMarketError] = useState<string | null>(null);
  const [currency, setCurrency] = useState("€");
  const [estimatedTotal, setEstimatedTotal] = useState<number | null>(null);
  const [priceNote, setPriceNote] = useState<string | null>(null);
  const [shoppingList, setShoppingList] = useState<MarketShoppingItem[]>([]);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [marketRecipes, setMarketRecipes] = useState<KitchenRecipeIdea[]>([]);
  const [loggedRecipeName, setLoggedRecipeName] = useState<string | null>(null);
  const [savedPrepName, setSavedPrepName] = useState<string | null>(null);

  const safeDailyKcal = dailyCalories || 2000;
  const safeDailyProtein = dailyProtein || 150;
  const safeDailyCarbs = dailyCarbs || 210;
  const safeDailyFat = dailyFat || 65;

  const handleGenerateFromGroceries = async (overrideFile?: File) => {
    const activeFile = overrideFile ?? selectedFile;
    if (!activeFile && !groceriesText.trim()) return;

    setLoadingGroceries(true);
    setGroceriesError(null);

    try {
      const formData = new FormData();
      formData.append("mode", "groceries");
      formData.append("groceriesText", groceriesText.trim());
      formData.append("locale", locale);
      formData.append("primaryGoal", primaryGoal);
      formData.append("mealFrequency", mealFrequency || "3 Classic Meals");
      formData.append("dailyCalories", String(safeDailyKcal));
      formData.append("dailyProtein", String(safeDailyProtein));
      formData.append("dailyCarbs", String(safeDailyCarbs));
      formData.append("dailyFat", String(safeDailyFat));
      formData.append(
        "remainingCalories",
        String(Math.max(300, remainingCalories || 1200))
      );
      formData.append(
        "remainingProtein",
        String(Math.max(25, remainingProtein || 90))
      );
      if (activeFile) {
        formData.append("image", activeFile);
      }

      const res = await fetch("/api/kitchen-plan", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json().catch(() => ({}))) as {
        detected_groceries?: string[];
        meals?: KitchenRecipeIdea[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Could not build recipes from groceries.");
      }

      setDetectedGroceries(data.detected_groceries ?? []);
      setGroceryRecipes(data.meals ?? []);
      setSelectedFile(null);
    } catch (err) {
      setGroceriesError(
        err instanceof Error ? err.message : "Failed to analyze groceries."
      );
    } finally {
      setLoadingGroceries(false);
    }
  };

  const handleGenerateMarketPlan = async () => {
    setLoadingMarket(true);
    setMarketError(null);
    try {
      const res = await fetch("/api/kitchen-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "market",
          days,
          budgetTier,
          primaryGoal,
          mealFrequency: mealFrequency || "3 Classic Meals",
          dailyCalories: safeDailyKcal,
          dailyProtein: safeDailyProtein,
          dailyCarbs: safeDailyCarbs,
          dailyFat: safeDailyFat,
          region: "EU",
          locale,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        currency?: string;
        estimated_total_price?: number;
        price_note?: string;
        shopping_list?: MarketShoppingItem[];
        recipes?: KitchenRecipeIdea[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(
          data.error || "Could not generate market shopping plan."
        );
      }

      setCurrency(data.currency ?? "€");
      setEstimatedTotal(data.estimated_total_price ?? null);
      setPriceNote(data.price_note ?? null);
      setShoppingList(data.shopping_list ?? []);
      setCheckedItems({});
      setMarketRecipes(data.recipes ?? []);
    } catch (err) {
      setMarketError(
        err instanceof Error ? err.message : "Failed to generate shopping plan."
      );
    } finally {
      setLoadingMarket(false);
    }
  };

  const buildPayload = (recipe: KitchenRecipeIdea) => ({
    name: recipe.name,
    category: recipe.category,
    calories: recipe.calories,
    protein: recipe.protein,
    carbs: recipe.carbs,
    fat: recipe.fat,
    ingredients: toMealIngredients(recipe),
  });

  const triggerLog = (recipe: KitchenRecipeIdea) => {
    onLogRecipe(buildPayload(recipe));
    setLoggedRecipeName(recipe.name);
    window.setTimeout(() => setLoggedRecipeName(null), 1600);
  };

  const triggerSavePrep = (recipe: KitchenRecipeIdea) => {
    if (!onSaveToPrep) return;
    onSaveToPrep(buildPayload(recipe));
    setSavedPrepName(recipe.name);
    window.setTimeout(() => setSavedPrepName(null), 1600);
  };

  return (
    <div className="space-y-4">
      {/* Clean 2-pill sub-mode switcher */}
      <div className="grid grid-cols-2 gap-1.5 rounded-[18px] bg-[var(--app-surface)] p-1">
        <button
          type="button"
          aria-pressed={subMode === "groceries"}
          onClick={() => setSubMode("groceries")}
          className={`flex h-10 items-center justify-center gap-1.5 rounded-[14px] text-xs font-bold transition-all ${
            subMode === "groceries"
              ? "bg-[var(--app-surface-elevated)] text-[var(--app-ink)] shadow-xs"
              : "text-[var(--app-ink-muted)]"
          }`}
        >
          <ChefHat className="size-3.5 text-[#F97316]" />
          {isFr ? "Mes Courses" : "From Groceries"}
        </button>
        <button
          type="button"
          aria-pressed={subMode === "market"}
          onClick={() => setSubMode("market")}
          className={`flex h-10 items-center justify-center gap-1.5 rounded-[14px] text-xs font-bold transition-all ${
            subMode === "market"
              ? "bg-[var(--app-surface-elevated)] text-[var(--app-ink)] shadow-xs"
              : "text-[var(--app-ink-muted)]"
          }`}
        >
          <ShoppingBasket className="size-3.5 text-[#2563EB]" />
          {isFr ? "Marché & Prix" : "Market & Prices"}
        </button>
      </div>

      {/* SUB-MODE 1: READ GROCERIES -> CUSTOM GOAL-MATCHED MEALS */}
      {subMode === "groceries" && (
        <div className="space-y-3.5">
          <Card className="bg-[var(--app-surface-elevated)] py-4">
            <CardContent className="space-y-3">
              <div>
                <h2 className="text-sm font-bold text-[var(--app-ink)]">
                  {isFr
                    ? "Cuisinez selon vos objectifs"
                    : "Turn Groceries into Goal-Matched Meals"}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--app-ink-muted)] tabular-nums">
                  {isFr
                    ? `Calibré sur vos objectifs (${safeDailyKcal} kcal · ${safeDailyProtein}g P · reste ~${remainingCalories} kcal).`
                    : `Calibrated to your goals (${safeDailyKcal} kcal · ${safeDailyProtein}g P · ~${remainingCalories} kcal left).`}
                </p>
              </div>

              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                aria-label="Scan groceries photo"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setSelectedFile(file);
                    void handleGenerateFromGroceries(file);
                  }
                  e.target.value = "";
                }}
                className="hidden"
              />

              <div className="flex items-center gap-2">
                <Input
                  type="text"
                  aria-label="List your groceries"
                  placeholder={
                    isFr
                      ? "ex. poulet, œufs, riz, avocat, yaourt..."
                      : "e.g. chicken, eggs, rice, spinach, yogurt..."
                  }
                  value={groceriesText}
                  onChange={(e) => setGroceriesText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleGenerateFromGroceries();
                    }
                  }}
                  className="h-11 flex-1 rounded-[14px] bg-[var(--app-surface)] text-sm text-[var(--app-ink)]"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  aria-label="Photo of fridge or receipt"
                  className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-[var(--app-surface)] text-[#F97316] hover:bg-[#F97316] hover:text-white"
                >
                  <Camera className="size-4" />
                </button>
              </div>

              <Button
                type="button"
                disabled={
                  loadingGroceries || (!groceriesText.trim() && !selectedFile)
                }
                onClick={() => void handleGenerateFromGroceries()}
                className="h-11 w-full rounded-[14px] bg-[#F97316] text-xs font-bold text-white hover:bg-[#EA580C]"
              >
                {loadingGroceries ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    {isFr
                      ? "Création de vos recettes..."
                      : "Crafting custom meals..."}
                  </>
                ) : (
                  <>
                    <Sparkles className="size-4" />
                    {isFr
                      ? "Générer 3 Repas Sur-Mesure"
                      : "Build 3 Custom Meals"}
                  </>
                )}
              </Button>

              {groceriesError && (
                <p className="rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-500">
                  {groceriesError}
                </p>
              )}
            </CardContent>
          </Card>

          {detectedGroceries.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {detectedGroceries.map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-[var(--app-border)] bg-[var(--app-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--app-ink)]"
                >
                  {item}
                </span>
              ))}
            </div>
          )}

          {groceryRecipes.map((recipe) => (
            <RecipeCard
              key={recipe.name}
              recipe={recipe}
              dailyCalories={safeDailyKcal}
              dailyProtein={safeDailyProtein}
              isFr={isFr}
              justLogged={loggedRecipeName === recipe.name}
              justSavedPrep={savedPrepName === recipe.name}
              onLog={() => triggerLog(recipe)}
              onSavePrep={
                onSaveToPrep ? () => triggerSavePrep(recipe) : undefined
              }
            />
          ))}
        </div>
      )}

      {/* SUB-MODE 2: MARKET SHOPPING LIST WITH ESTIMATED PRICES + EXACT-GRAM GOAL RECIPES */}
      {subMode === "market" && (
        <div className="space-y-3.5">
          <Card className="bg-[var(--app-surface-elevated)] py-4">
            <CardContent className="space-y-3">
              <div>
                <h2 className="text-sm font-bold text-[var(--app-ink)]">
                  {isFr
                    ? "Liste de courses & Repas calibrés IA"
                    : "AI Market List, Estimated Prices & Goal Meals"}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--app-ink-muted)] tabular-nums">
                  {isFr
                    ? `Repas pesés au gramme près pour vos objectifs (${safeDailyKcal} kcal · ${safeDailyProtein}g P · ${primaryGoal}).`
                    : `Exact gram portions calibrated to your goals (${safeDailyKcal} kcal · ${safeDailyProtein}g P · ${primaryGoal}).`}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {([3, 5, 7] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={days === d}
                    onClick={() => setDays(d)}
                    className={`h-9 rounded-[12px] text-xs font-bold transition-colors ${
                      days === d
                        ? "bg-[#2563EB] text-white"
                        : "bg-[var(--app-surface)] text-[var(--app-ink-muted)]"
                    }`}
                  >
                    {d} {isFr ? "jours" : "days"}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "budget", label: isFr ? "Éco" : "Budget" },
                    { id: "balanced", label: isFr ? "Équilibré" : "Balanced" },
                    {
                      id: "high-protein",
                      label: isFr ? "Protéiné" : "High-Protein",
                    },
                  ] as const
                ).map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    aria-pressed={budgetTier === tier.id}
                    onClick={() => setBudgetTier(tier.id)}
                    className={`h-9 rounded-[12px] text-xs font-bold transition-colors ${
                      budgetTier === tier.id
                        ? "bg-[#F97316] text-white"
                        : "bg-[var(--app-surface)] text-[var(--app-ink-muted)]"
                    }`}
                  >
                    {tier.label}
                  </button>
                ))}
              </div>

              <Button
                type="button"
                disabled={loadingMarket}
                onClick={() => void handleGenerateMarketPlan()}
                className="h-11 w-full rounded-[14px] bg-[#111214] text-xs font-bold text-white hover:bg-[#27292E] dark:bg-[#F97316] dark:hover:bg-[#EA580C]"
              >
                {loadingMarket ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    {isFr
                      ? "Calcul de votre panier..."
                      : "Estimating basket & recipes..."}
                  </>
                ) : (
                  <>
                    <ShoppingBasket className="size-4" />
                    {isFr
                      ? "Générer ma liste & recettes"
                      : "Generate Shopping List & Recipes"}
                  </>
                )}
              </Button>

              {marketError && (
                <p className="rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-500">
                  {marketError}
                </p>
              )}
            </CardContent>
          </Card>

          {shoppingList.length > 0 && (
            <Card className="bg-[var(--app-surface-elevated)] py-4">
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[var(--app-ink)]">
                    {isFr ? "Panier estimé" : "Market Basket"} (
                    {shoppingList.length})
                  </h3>
                  {estimatedTotal !== null && (
                    <span className="rounded-full bg-[#F97316]/15 px-3 py-1 text-xs font-bold text-[#F97316] tabular-nums">
                      ~{currency}
                      {estimatedTotal.toFixed(2)}
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  {shoppingList.map((item) => {
                    const key = `${item.aisle}-${item.name}`;
                    const checked = Boolean(checkedItems[key]);
                    return (
                      <label
                        key={key}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3 py-2 text-xs transition-opacity ${
                          checked ? "opacity-55 line-through" : ""
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setCheckedItems((prev) => ({
                                ...prev,
                                [key]: !prev[key],
                              }))
                            }
                            className="size-4 rounded accent-[#F97316]"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[var(--app-ink)]">
                              {item.name}
                            </p>
                            <p className="text-[10px] text-[var(--app-ink-muted)]">
                              {item.aisle} · {item.quantity}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-bold text-[var(--app-ink)] tabular-nums">
                          {currency}
                          {item.estimated_price.toFixed(2)}
                        </span>
                      </label>
                    );
                  })}
                </div>

                {priceNote && (
                  <p className="text-[11px] text-[var(--app-ink-muted)]">
                    {priceNote}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {marketRecipes.map((recipe) => (
            <RecipeCard
              key={recipe.name}
              recipe={recipe}
              dailyCalories={safeDailyKcal}
              dailyProtein={safeDailyProtein}
              isFr={isFr}
              justLogged={loggedRecipeName === recipe.name}
              justSavedPrep={savedPrepName === recipe.name}
              onLog={() => triggerLog(recipe)}
              onSavePrep={
                onSaveToPrep ? () => triggerSavePrep(recipe) : undefined
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function RecipeCard({
  recipe,
  dailyCalories,
  dailyProtein,
  isFr,
  justLogged,
  justSavedPrep,
  onLog,
  onSavePrep,
}: {
  recipe: KitchenRecipeIdea;
  dailyCalories: number;
  dailyProtein: number;
  isFr: boolean;
  justLogged: boolean;
  justSavedPrep: boolean;
  onLog: () => void;
  onSavePrep?: () => void;
}) {
  const kcalPct = Math.round(
    (recipe.calories / Math.max(1, dailyCalories)) * 100
  );
  const protPct = Math.round(
    (recipe.protein / Math.max(1, dailyProtein)) * 100
  );

  return (
    <Card className="bg-[var(--app-surface-elevated)] py-4">
      <CardContent className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-bold text-[var(--app-ink)]">
              {recipe.name}
            </p>
            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[var(--app-ink-muted)] tabular-nums">
              <span className="text-[#F97316]">{recipe.calories} kcal</span>
              <span>· {recipe.protein}g P</span>
              <span>· {recipe.carbs}g C</span>
              <span>· {recipe.fat}g F</span>
              <span className="inline-flex items-center gap-0.5">
                <Clock className="size-3" />
                {recipe.prep_minutes}m
              </span>
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {onSavePrep && (
              <button
                type="button"
                onClick={onSavePrep}
                aria-label={
                  isFr
                    ? `Enregistrer ${recipe.name} en meal prep`
                    : `Save ${recipe.name} to Meal Prep`
                }
                className={`flex size-9 items-center justify-center rounded-xl transition-colors ${
                  justSavedPrep
                    ? "bg-[#22C55E] text-white"
                    : "bg-[var(--app-surface)] text-[var(--app-ink-muted)] hover:text-[#F97316]"
                }`}
              >
                {justSavedPrep ? (
                  <Check className="size-3.5" />
                ) : (
                  <Bookmark className="size-3.5" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onLog}
              className={`flex h-9 items-center gap-1 rounded-xl px-3 text-xs font-bold transition-colors ${
                justLogged
                  ? "bg-[#22C55E] text-white"
                  : "bg-[#F97316] text-white hover:bg-[#EA580C]"
              }`}
            >
              {justLogged ? (
                <>
                  <Check className="size-3.5" />
                  {isFr ? "Ajouté" : "Logged"}
                </>
              ) : (
                <>
                  <Plus className="size-3.5" />
                  {isFr ? "Logger" : "Log"}
                </>
              )}
            </button>
          </div>
        </div>

        {/* Goal Correlation Indicator */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-[var(--app-surface)] px-3 py-1.5 text-[11px] font-semibold text-[var(--app-ink-muted)] tabular-nums">
          <Target className="size-3.5 shrink-0 text-[#2563EB]" />
          <span className="text-[var(--app-ink)]">
            {kcalPct}% {isFr ? "kcal/jour" : "daily kcal"} · {protPct}%{" "}
            {isFr ? "protéines" : "protein"}
          </span>
          {recipe.goal_fit_summary && (
            <span className="text-[var(--app-ink-muted)]">
              — {recipe.goal_fit_summary}
            </span>
          )}
        </div>

        {/* Exact Ingredient Grams Breakdown */}
        {recipe.ingredients && recipe.ingredients.length > 0 ? (
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-ink-muted)]">
              {isFr ? "Ingrédients & Grammes" : "Ingredients & Portions"}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {recipe.ingredients.map((ing, idx) => (
                <span
                  key={`${ing.name}-${idx}`}
                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--app-ink)] tabular-nums"
                >
                  <span>{ing.name}</span>
                  <span className="font-bold text-[#F97316]">
                    {ing.amount_label || `${ing.grams}g`}
                  </span>
                </span>
              ))}
            </div>
          </div>
        ) : recipe.ingredients_used && recipe.ingredients_used.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {recipe.ingredients_used.map((label, idx) => (
              <span
                key={`${label}-${idx}`}
                className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--app-ink)]"
              >
                {label}
              </span>
            ))}
          </div>
        ) : null}

        {recipe.steps.length > 0 && (
          <ol className="list-decimal space-y-1 pl-4 text-xs leading-relaxed text-[var(--app-ink-muted)]">
            {recipe.steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
