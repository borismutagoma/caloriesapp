import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import {
  classifyGeminiError,
  generateGeminiJson,
  type ClassifiedGeminiError,
} from "@/lib/gemini-client";
import type { MealCategory } from "@/lib/types";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export interface KitchenRecipeIngredient {
  name: string;
  grams: number;
  amount_label: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface KitchenRecipeIdea {
  name: string;
  category: MealCategory;
  prep_minutes: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  goal_fit_summary: string;
  ingredients: KitchenRecipeIngredient[];
  ingredients_used: string[];
  steps: string[];
}

export interface MarketShoppingItem {
  name: string;
  aisle: "Protein" | "Produce" | "Carbs" | "Dairy" | "Pantry";
  quantity: string;
  estimated_price: number;
}

function normalizeCategory(val: unknown): MealCategory {
  if (
    val === "Breakfast" ||
    val === "Lunch" ||
    val === "Dinner" ||
    val === "Snack"
  ) {
    return val;
  }
  return "Lunch";
}

function parseMealsPerDay(mealFrequency: string): number {
  const match = mealFrequency.match(/\d+/);
  if (!match) return 3;
  const n = Number(match[0]);
  return Number.isFinite(n) && n >= 2 && n <= 6 ? n : 3;
}

function normalizeRecipe(
  raw: Partial<KitchenRecipeIdea>,
  dailyCalories: number,
  dailyProtein: number,
  locale: "en" | "fr"
): KitchenRecipeIdea {
  const calories = Math.max(50, Math.round(Number(raw.calories) || 480));
  const protein = Math.max(0, Math.round(Number(raw.protein) || 38));
  const carbs = Math.max(0, Math.round(Number(raw.carbs) || 45));
  const fat = Math.max(0, Math.round(Number(raw.fat) || 14));

  const rawIngs = Array.isArray(raw.ingredients) ? raw.ingredients : [];
  const structuredIngredients: KitchenRecipeIngredient[] = rawIngs
    .slice(0, 10)
    .map((ing) => {
      const g = Math.max(5, Math.round(Number(ing?.grams) || 100));
      const name =
        typeof ing?.name === "string" && ing.name.trim()
          ? ing.name.trim()
          : "Ingredient";
      const amountLabel =
        typeof ing?.amount_label === "string" && ing.amount_label.trim()
          ? ing.amount_label.trim()
          : `${g}g`;
      return {
        name,
        grams: g,
        amount_label: amountLabel,
        calories: Math.max(0, Math.round(Number(ing?.calories) || 0)),
        protein: Math.max(0, Math.round(Number(ing?.protein) || 0)),
        carbs: Math.max(0, Math.round(Number(ing?.carbs) || 0)),
        fat: Math.max(0, Math.round(Number(ing?.fat) || 0)),
      };
    });

  const ingredientsUsed =
    structuredIngredients.length > 0
      ? structuredIngredients.map((i) => `${i.amount_label} ${i.name}`)
      : Array.isArray(raw.ingredients_used)
        ? raw.ingredients_used
            .filter((s): s is string => typeof s === "string")
            .slice(0, 10)
        : [];

  const kcalPct = Math.round((calories / Math.max(1, dailyCalories)) * 100);
  const protPct = Math.round((protein / Math.max(1, dailyProtein)) * 100);
  const defaultFit =
    locale === "fr"
      ? `${kcalPct}% des kcal/jour · ${protPct}% des protéines`
      : `${kcalPct}% of daily kcal · ${protPct}% of daily protein`;

  return {
    name:
      typeof raw.name === "string" && raw.name.trim()
        ? raw.name.trim()
        : "Goal-Matched Meal",
    category: normalizeCategory(raw.category),
    prep_minutes: Math.max(
      5,
      Math.min(60, Math.round(Number(raw.prep_minutes) || 15))
    ),
    calories,
    protein,
    carbs,
    fat,
    goal_fit_summary:
      typeof raw.goal_fit_summary === "string" && raw.goal_fit_summary.trim()
        ? raw.goal_fit_summary.trim()
        : defaultFit,
    ingredients: structuredIngredients,
    ingredients_used: ingredientsUsed,
    steps: Array.isArray(raw.steps)
      ? raw.steps.filter((s): s is string => typeof s === "string").slice(0, 4)
      : [],
  };
}

const RECIPE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING },
    category: {
      type: Type.STRING,
      enum: ["Breakfast", "Lunch", "Dinner", "Snack"],
    },
    prep_minutes: { type: Type.NUMBER },
    calories: { type: Type.NUMBER },
    protein: { type: Type.NUMBER },
    carbs: { type: Type.NUMBER },
    fat: { type: Type.NUMBER },
    goal_fit_summary: { type: Type.STRING },
    ingredients: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          grams: { type: Type.NUMBER },
          amount_label: { type: Type.STRING },
          calories: { type: Type.NUMBER },
          protein: { type: Type.NUMBER },
          carbs: { type: Type.NUMBER },
          fat: { type: Type.NUMBER },
        },
        required: [
          "name",
          "grams",
          "amount_label",
          "calories",
          "protein",
          "carbs",
          "fat",
        ],
      },
    },
    steps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    "name",
    "category",
    "prep_minutes",
    "calories",
    "protein",
    "carbs",
    "fat",
    "goal_fit_summary",
    "ingredients",
    "steps",
  ],
};

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "your_key_here") {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is not configured." },
        { status: 500 }
      );
    }

    const contentType = request.headers.get("content-type") ?? "";
    let mode: "groceries" | "market" = "groceries";
    let groceriesText = "";
    let locale: "en" | "fr" = "en";
    let region: "EU" | "US" = "EU";
    let primaryGoal = "cut";
    let mealFrequency = "3 Classic Meals";
    let dailyCalories = 2000;
    let dailyProtein = 150;
    let dailyCarbs = 210;
    let dailyFat = 65;
    let remainingCalories = 1200;
    let remainingProtein = 90;
    let days = 3;
    let budgetTier = "balanced";
    let imageFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      mode = formData.get("mode") === "market" ? "market" : "groceries";
      groceriesText = String(formData.get("groceriesText") ?? "").trim();
      locale = formData.get("locale") === "fr" ? "fr" : "en";
      region = formData.get("region") === "US" ? "US" : "EU";
      primaryGoal = String(formData.get("primaryGoal") ?? "cut");
      mealFrequency = String(formData.get("mealFrequency") ?? "3 Classic Meals");
      dailyCalories = Math.max(
        1200,
        Number(formData.get("dailyCalories")) || 2000
      );
      dailyProtein = Math.max(50, Number(formData.get("dailyProtein")) || 150);
      dailyCarbs = Math.max(20, Number(formData.get("dailyCarbs")) || 210);
      dailyFat = Math.max(25, Number(formData.get("dailyFat")) || 65);
      remainingCalories = Math.max(
        250,
        Number(formData.get("remainingCalories")) || dailyCalories
      );
      remainingProtein = Math.max(
        20,
        Number(formData.get("remainingProtein")) || dailyProtein
      );
      const rawFile = formData.get("image");
      if (rawFile instanceof File && rawFile.size > 0) {
        if (!rawFile.type.startsWith("image/") || rawFile.size > MAX_IMAGE_BYTES) {
          return NextResponse.json(
            { error: "Upload a valid image under 10 MB." },
            { status: 400 }
          );
        }
        imageFile = rawFile;
      }
    } else {
      const body = (await request.json().catch(() => null)) as Record<
        string,
        unknown
      > | null;
      if (!body) {
        return NextResponse.json(
          { error: "Invalid request payload." },
          { status: 400 }
        );
      }
      mode = body.mode === "market" ? "market" : "groceries";
      groceriesText =
        typeof body.groceriesText === "string" ? body.groceriesText.trim() : "";
      locale = body.locale === "fr" ? "fr" : "en";
      region = body.region === "US" ? "US" : "EU";
      primaryGoal =
        typeof body.primaryGoal === "string" ? body.primaryGoal : "cut";
      mealFrequency =
        typeof body.mealFrequency === "string" && body.mealFrequency.trim()
          ? body.mealFrequency
          : "3 Classic Meals";
      dailyCalories = Math.max(1200, Number(body.dailyCalories) || 2000);
      dailyProtein = Math.max(50, Number(body.dailyProtein) || 150);
      dailyCarbs = Math.max(20, Number(body.dailyCarbs) || 210);
      dailyFat = Math.max(25, Number(body.dailyFat) || 65);
      remainingCalories = Math.max(
        250,
        Number(body.remainingCalories) || dailyCalories
      );
      remainingProtein = Math.max(
        20,
        Number(body.remainingProtein) || dailyProtein
      );
      days = Math.min(7, Math.max(1, Math.round(Number(body.days) || 3)));
      budgetTier =
        typeof body.budgetTier === "string" ? body.budgetTier : "balanced";
    }

    const mealsPerDay = parseMealsPerDay(mealFrequency);
    const perMealKcal = Math.round(dailyCalories / mealsPerDay);
    const perMealProtein = Math.round(dailyProtein / mealsPerDay);
    const perMealCarbs = Math.round(dailyCarbs / mealsPerDay);
    const perMealFat = Math.round(dailyFat / mealsPerDay);

    const goalStrategy =
      primaryGoal === "bulk"
        ? "Muscle gain / lean bulk: generous complex carb & lean protein portions to comfortably hit surplus targets."
        : primaryGoal === "maintain"
          ? "Body recomposition / maintenance: balanced macros with steady protein per meal."
          : "Fat loss / cut: high-satiety, high-protein, lower-fat lean portions that maximize volume for fewer calories.";

    const langRule =
      locale === "fr"
        ? "Write ALL recipe names, ingredient names, amount_label, goal_fit_summary, cooking steps, and notes in natural French (keep category strictly one of Breakfast, Lunch, Dinner, Snack)."
        : "Write ALL recipe names, ingredient names, amount_label, goal_fit_summary, cooking steps, and notes in crisp, practical English.";

    if (mode === "groceries") {
      if (!imageFile && !groceriesText) {
        return NextResponse.json(
          {
            error:
              locale === "fr"
                ? "Prenez une photo de vos courses ou listez vos ingrédients."
                : "Upload a photo of your groceries/fridge or type what you have.",
          },
          { status: 400 }
        );
      }

      const parts: Array<
        | { text: string }
        | { inlineData: { mimeType: string; data: string } }
      > = [];

      if (imageFile) {
        const buf = Buffer.from(await imageFile.arrayBuffer()).toString(
          "base64"
        );
        parts.push({
          inlineData: { mimeType: imageFile.type, data: buf },
        });
      }

      parts.push({
        text: `You are CaloriePulse's precision AI nutrition chef.
Read the user's groceries from the image and/or text below, then craft 3 custom meals strictly scaled to their exact goals.
${langRule}

User exact goals & context:
- Primary goal: ${primaryGoal} (${goalStrategy})
- Daily targets: ${Math.round(dailyCalories)} kcal · ${Math.round(dailyProtein)}g P · ${Math.round(dailyCarbs)}g C · ${Math.round(dailyFat)}g F (${mealFrequency})
- Target per meal (~1/${mealsPerDay} of day): ~${perMealKcal} kcal · ~${perMealProtein}g P · ~${perMealCarbs}g C · ~${perMealFat}g F
- Remaining today: ~${Math.round(remainingCalories)} kcal · ~${Math.round(remainingProtein)}g protein
- Groceries note: ${groceriesText || "Read directly from the uploaded grocery/fridge/receipt photo."}

Rules:
- Detect every visible/mentioned grocery item in "detected_groceries".
- For EACH of the 3 meals, list EVERY ingredient with exact gram quantities (e.g. grams: 180, amount_label: "180g", name: "Chicken Breast", plus each ingredient's kcal/protein/carbs/fat) so the sum of ingredients equals the meal's total calories & macros.
- Include a short "goal_fit_summary" (max 10 words) stating how this meal matches their ${primaryGoal} goal.`,
      });

      const { data: parsed } = await generateGeminiJson<{
        detected_groceries?: string[];
        meals?: Array<Partial<KitchenRecipeIdea>>;
      }>({
        apiKey,
        contents: [{ role: "user", parts }],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detected_groceries: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              meals: {
                type: Type.ARRAY,
                items: RECIPE_SCHEMA,
              },
            },
            required: ["detected_groceries", "meals"],
          },
        },
      });

      const meals = (parsed.meals ?? [])
        .slice(0, 3)
        .map((m) => normalizeRecipe(m, dailyCalories, dailyProtein, locale));

      return NextResponse.json({
        mode: "groceries",
        detected_groceries: Array.isArray(parsed.detected_groceries)
          ? parsed.detected_groceries
              .filter((s): s is string => typeof s === "string")
              .slice(0, 20)
          : [],
        meals,
      });
    }

    // Mode 2: Market Shopping List + Estimated Supermarket Prices + Exact-Gram Goal-Matched Meals
    const currency = region === "US" ? "$" : "€";
    const marketContext =
      region === "US"
        ? "typical US supermarket prices in USD ($)"
        : "typical European supermarket prices (Carrefour, Lidl, Aldi, Delhaize, Colruyt) in EUR (€)";

    const { data: marketParsed } = await generateGeminiJson<{
      shopping_list?: Array<Partial<MarketShoppingItem>>;
      recipes?: Array<Partial<KitchenRecipeIdea>>;
      price_note?: string;
    }>({
      apiKey,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `You are CaloriePulse's smart grocery & meal-prep nutritionist.
Create a realistic ${days}-day market shopping list with estimated prices AND 3 exact-gram meal-prep recipes strictly correlated to the user's daily goals.
${langRule}

User exact goals:
- Primary goal: ${primaryGoal} (${goalStrategy})
- Daily target: ${Math.round(dailyCalories)} kcal · ${Math.round(dailyProtein)}g protein · ${Math.round(dailyCarbs)}g carbs · ${Math.round(dailyFat)}g fat
- Meal rhythm: ${mealFrequency} (~${perMealKcal} kcal, ~${perMealProtein}g P, ~${perMealCarbs}g C, ~${perMealFat}g F per main meal)
- Plan length: ${days} days
- Budget style: ${budgetTier}
- Pricing basis: ${marketContext}

Rules:
- Return 8 to 14 practical grocery items grouped by aisle ("Protein", "Produce", "Carbs", "Dairy", "Pantry"), with total ${days}-day pack quantities (e.g. "900g", "1kg", "12 eggs") and realistic "estimated_price" in ${currency}.
- Return 3 recipes (e.g. Breakfast, Lunch, Dinner) calibrated so eating them matches the user's ${Math.round(dailyCalories)} kcal & ${Math.round(dailyProtein)}g protein daily target!
- CRITICAL: Each recipe MUST include exact gram amounts for EVERY single ingredient in "ingredients" (e.g. "180g" chicken breast, "150g" cooked rice, "100g" broccoli, "10g" olive oil) with per-ingredient macros summing accurately to the meal totals.
- Include a crisp "goal_fit_summary" on every recipe explaining how it serves their ${primaryGoal} goal.
- Include a short "price_note" clarifying these are estimated average supermarket prices.`,
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            price_note: { type: Type.STRING },
            shopping_list: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  aisle: {
                    type: Type.STRING,
                    enum: ["Protein", "Produce", "Carbs", "Dairy", "Pantry"],
                  },
                  quantity: { type: Type.STRING },
                  estimated_price: { type: Type.NUMBER },
                },
                required: ["name", "aisle", "quantity", "estimated_price"],
              },
            },
            recipes: {
              type: Type.ARRAY,
              items: RECIPE_SCHEMA,
            },
          },
          required: ["shopping_list", "recipes"],
        },
      },
    });

    const validAisles = new Set([
      "Protein",
      "Produce",
      "Carbs",
      "Dairy",
      "Pantry",
    ]);
    const shoppingList: MarketShoppingItem[] = (
      marketParsed.shopping_list ?? []
    )
      .slice(0, 16)
      .map((item) => ({
        name:
          typeof item.name === "string" && item.name.trim()
            ? item.name.trim()
            : "Grocery Item",
        aisle: validAisles.has(String(item.aisle))
          ? (item.aisle as MarketShoppingItem["aisle"])
          : "Pantry",
        quantity:
          typeof item.quantity === "string" && item.quantity.trim()
            ? item.quantity.trim()
            : "1 pack",
        estimated_price: Number(
          Math.max(0.5, Number(item.estimated_price) || 2.5).toFixed(2)
        ),
      }));

    const estimatedTotal = Number(
      shoppingList
        .reduce((sum, item) => sum + item.estimated_price, 0)
        .toFixed(2)
    );

    const recipes = (marketParsed.recipes ?? [])
      .slice(0, 4)
      .map((r) => normalizeRecipe(r, dailyCalories, dailyProtein, locale));

    return NextResponse.json({
      mode: "market",
      currency,
      estimated_total_price: estimatedTotal,
      price_note:
        typeof marketParsed.price_note === "string" &&
        marketParsed.price_note.trim()
          ? marketParsed.price_note.trim()
          : locale === "fr"
            ? "Prix moyens estimés en supermarché — peuvent varier selon l'enseigne."
            : "Estimated average supermarket prices — actual store prices may vary.",
      shopping_list: shoppingList,
      recipes,
    });
  } catch (err) {
    console.error("Kitchen AI route error:", err);
    const classified =
      err && typeof err === "object" && "status" in err && "message" in err
        ? (err as ClassifiedGeminiError)
        : classifyGeminiError(err);
    return NextResponse.json(
      { error: classified.message },
      { status: classified.status }
    );
  }
}
