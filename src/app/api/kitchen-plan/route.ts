import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import {
  classifyGeminiError,
  generateGeminiJson,
  type ClassifiedGeminiError,
} from "@/lib/gemini-client";
import type { MealCategory } from "@/lib/types";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export interface KitchenRecipeIdea {
  name: string;
  category: MealCategory;
  prep_minutes: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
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
  if (val === "Breakfast" || val === "Lunch" || val === "Dinner" || val === "Snack") {
    return val;
  }
  return "Lunch";
}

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
    let dailyCalories = 2000;
    let dailyProtein = 150;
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
      dailyCalories = Math.max(1200, Number(formData.get("dailyCalories")) || 2000);
      dailyProtein = Math.max(50, Number(formData.get("dailyProtein")) || 150);
      remainingCalories = Math.max(250, Number(formData.get("remainingCalories")) || dailyCalories);
      remainingProtein = Math.max(20, Number(formData.get("remainingProtein")) || dailyProtein);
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
      const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
      if (!body) {
        return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
      }
      mode = body.mode === "market" ? "market" : "groceries";
      groceriesText = typeof body.groceriesText === "string" ? body.groceriesText.trim() : "";
      locale = body.locale === "fr" ? "fr" : "en";
      region = body.region === "US" ? "US" : "EU";
      primaryGoal = typeof body.primaryGoal === "string" ? body.primaryGoal : "cut";
      dailyCalories = Math.max(1200, Number(body.dailyCalories) || 2000);
      dailyProtein = Math.max(50, Number(body.dailyProtein) || 150);
      remainingCalories = Math.max(250, Number(body.remainingCalories) || dailyCalories);
      remainingProtein = Math.max(20, Number(body.remainingProtein) || dailyProtein);
      days = Math.min(7, Math.max(1, Math.round(Number(body.days) || 3)));
      budgetTier = typeof body.budgetTier === "string" ? body.budgetTier : "balanced";
    }

    const langRule =
      locale === "fr"
        ? "Write ALL recipe names, ingredient names, cooking steps, and notes in natural French (keep category strictly one of Breakfast, Lunch, Dinner, Snack)."
        : "Write ALL recipe names, ingredient names, cooking steps, and notes in crisp, practical English.";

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
        const buf = Buffer.from(await imageFile.arrayBuffer()).toString("base64");
        parts.push({
          inlineData: { mimeType: imageFile.type, data: buf },
        });
      }

      parts.push({
        text: `You are CaloriePulse's smart AI nutrition chef.
Read the user's groceries from the image and/or text below, then craft 3 custom, realistic, delicious meals specifically matched to their fitness objective.
${langRule}

User context:
- Primary goal: ${primaryGoal}
- Remaining calories today: ~${Math.round(remainingCalories)} kcal (daily target ${Math.round(dailyCalories)} kcal)
- Remaining protein today: ~${Math.round(remainingProtein)}g (daily target ${Math.round(dailyProtein)}g)
- Groceries note: ${groceriesText || "Read directly from the uploaded grocery/fridge/receipt photo."}

Rules:
- Detect and list every visible/mentioned grocery item in "detected_groceries".
- Build 3 practical meals using those groceries (plus basic staples like salt, pepper, olive oil) that fit comfortably within their remaining daily budget and maximize protein quality.
- Each meal must include exact calories, protein, carbs, fat, prep_minutes (5–35), ingredients_used (with grams/quantities), and 3 concise cooking steps.`,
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
                items: {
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
                    ingredients_used: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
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
                    "ingredients_used",
                    "steps",
                  ],
                },
              },
            },
            required: ["detected_groceries", "meals"],
          },
        },
      });

      const meals: KitchenRecipeIdea[] = (parsed.meals ?? [])
        .slice(0, 3)
        .map((m) => ({
          name: typeof m.name === "string" && m.name.trim() ? m.name.trim() : "Custom Bowl",
          category: normalizeCategory(m.category),
          prep_minutes: Math.max(5, Math.min(60, Math.round(Number(m.prep_minutes) || 15))),
          calories: Math.max(50, Math.round(Number(m.calories) || 450)),
          protein: Math.max(0, Math.round(Number(m.protein) || 35)),
          carbs: Math.max(0, Math.round(Number(m.carbs) || 40)),
          fat: Math.max(0, Math.round(Number(m.fat) || 14)),
          ingredients_used: Array.isArray(m.ingredients_used)
            ? m.ingredients_used.filter((s): s is string => typeof s === "string").slice(0, 8)
            : [],
          steps: Array.isArray(m.steps)
            ? m.steps.filter((s): s is string => typeof s === "string").slice(0, 4)
            : [],
        }));

      return NextResponse.json({
        mode: "groceries",
        detected_groceries: Array.isArray(parsed.detected_groceries)
          ? parsed.detected_groceries.filter((s): s is string => typeof s === "string").slice(0, 20)
          : [],
        meals,
      });
    }

    // Mode 2: Market Shopping List + Estimated Supermarket Prices + Ways to Cook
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
              text: `You are CaloriePulse's smart grocery & meal-prep planner.
Create a concise, realistic ${days}-day market shopping list with estimated prices AND 3 easy ways to cook those groceries to hit the user's daily nutrition goals.
${langRule}

User context:
- Goal: ${primaryGoal}
- Daily target: ${Math.round(dailyCalories)} kcal, ${Math.round(dailyProtein)}g protein
- Plan length: ${days} days
- Budget style: ${budgetTier}
- Pricing basis: ${marketContext}

Rules:
- Return 8 to 14 practical grocery items grouped by aisle ("Protein", "Produce", "Carbs", "Dairy", "Pantry"), each with realistic quantity (e.g. "600g", "1kg", "6 eggs") and realistic "estimated_price" as a positive decimal number in ${currency}.
- Return 3 simple, high-protein recipes showing how to cook those exact groceries (with calories, protein, carbs, fat, prep_minutes, ingredients_used, and 3 crisp steps).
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
              items: {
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
                  ingredients_used: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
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
                  "ingredients_used",
                  "steps",
                ],
              },
            },
          },
          required: ["shopping_list", "recipes"],
        },
      },
    });

    const validAisles = new Set(["Protein", "Produce", "Carbs", "Dairy", "Pantry"]);
    const shoppingList: MarketShoppingItem[] = (marketParsed.shopping_list ?? [])
      .slice(0, 16)
      .map((item) => ({
        name: typeof item.name === "string" && item.name.trim() ? item.name.trim() : "Grocery Item",
        aisle: validAisles.has(String(item.aisle))
          ? (item.aisle as MarketShoppingItem["aisle"])
          : "Pantry",
        quantity: typeof item.quantity === "string" && item.quantity.trim() ? item.quantity.trim() : "1 pack",
        estimated_price: Number(Math.max(0.5, Number(item.estimated_price) || 2.5).toFixed(2)),
      }));

    const estimatedTotal = Number(
      shoppingList.reduce((sum, item) => sum + item.estimated_price, 0).toFixed(2)
    );

    const recipes: KitchenRecipeIdea[] = (marketParsed.recipes ?? [])
      .slice(0, 4)
      .map((r) => ({
        name: typeof r.name === "string" && r.name.trim() ? r.name.trim() : "High-Protein Meal",
        category: normalizeCategory(r.category),
        prep_minutes: Math.max(5, Math.min(60, Math.round(Number(r.prep_minutes) || 20))),
        calories: Math.max(50, Math.round(Number(r.calories) || 500)),
        protein: Math.max(0, Math.round(Number(r.protein) || 40)),
        carbs: Math.max(0, Math.round(Number(r.carbs) || 45)),
        fat: Math.max(0, Math.round(Number(r.fat) || 15)),
        ingredients_used: Array.isArray(r.ingredients_used)
          ? r.ingredients_used.filter((s): s is string => typeof s === "string").slice(0, 8)
          : [],
        steps: Array.isArray(r.steps)
          ? r.steps.filter((s): s is string => typeof s === "string").slice(0, 4)
          : [],
      }));

    return NextResponse.json({
      mode: "market",
      currency,
      estimated_total_price: estimatedTotal,
      price_note:
        typeof marketParsed.price_note === "string" && marketParsed.price_note.trim()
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
