import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import {
  classifyGeminiError,
  generateGeminiJson,
  type ClassifiedGeminiError,
} from "@/lib/gemini-client";

const PARSE_MEAL_PROMPT = `You are a nutrition parser for a calorie tracking app.
Convert the user's free-text meal description (in any language, including French/English) into a structured list of individual ingredients with realistic gram weights and accurate nutrition totals for each portion.

Handle household units accurately:
- Liquids (ml, cup, glass, verre) -> realistic weight in grams (e.g. 250ml whole milk ≈ 258g, portion_label: "250ml")
- Slices (slice, tranche) -> realistic weight in grams (e.g. 2 slices bread ≈ 70g, portion_label: "2 slices")
- Spoons (tsp, tbsp, spoon, cuillère) -> realistic weight in grams (e.g. 1 tbsp honey ≈ 21g, portion_label: "1 tbsp")
- Whole items (small/medium/large banana, egg, apple) -> realistic edible weight in grams (e.g. 1 medium banana ≈ 118g, portion_label: "1 medium")
- Explicit weights (80g, 150g) -> use exact grams and label (e.g. "80g")

IMPORTANT:
- Return total kcal, protein, carbs, and fat for EACH item's specific portion (NOT per 100g).
- Keep ingredient names clean and concise (e.g. "Lait entier", "Bread", "Honey", "Banana").
- Provide a short, natural "suggested_meal_name" summarizing the meal (e.g. "Morning Breakfast" or "Milk, Bread & Honey").
- Never return negative numbers.`;

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "your_key_here") {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY is not configured. Add it to .env.local and restart the dev server.",
        },
        { status: 500 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      text?: unknown;
      locale?: unknown;
      context?: unknown;
    } | null;
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    const locale = body?.locale === "fr" ? "fr" : "en";
    const isRestaurant = body?.context === "restaurant";

    if (!text) {
      return NextResponse.json(
        { error: "Describe at least one ingredient to parse." },
        { status: 400 }
      );
    }

    if (text.length > 1000) {
      return NextResponse.json(
        { error: "Meal description is too long (max 1000 characters)." },
        { status: 400 }
      );
    }

    const { data: parsed } = await generateGeminiJson<{
      suggested_meal_name?: unknown;
      items?: Array<Record<string, unknown>>;
    }>({
      apiKey,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `${PARSE_MEAL_PROMPT}
${locale === "fr" ? "Respond with ingredient names, portion_label, and suggested_meal_name in natural French." : "Respond in clear English."}
${isRestaurant ? "Note: This is a European restaurant/bistro/fast-food dish — use realistic EU restaurant portion sizes and nutritional values." : ""}

Meal description: "${text}"`,
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggested_meal_name: { type: Type.STRING },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  portion_label: { type: Type.STRING },
                  grams: { type: Type.NUMBER },
                  kcal: { type: Type.NUMBER },
                  protein: { type: Type.NUMBER },
                  carbs: { type: Type.NUMBER },
                  fat: { type: Type.NUMBER },
                },
                required: [
                  "name",
                  "portion_label",
                  "grams",
                  "kcal",
                  "protein",
                  "carbs",
                  "fat",
                ],
              },
            },
          },
          required: ["suggested_meal_name", "items"],
        },
      },
    });

    const sanitizeInt = (val: unknown) => {
      const n = Number(val);
      return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
    };

    const items = Array.isArray(parsed.items)
      ? parsed.items
          .map((item) => {
            const grams = sanitizeInt(item.grams) || 100;
            const name =
              typeof item.name === "string" && item.name.trim()
                ? item.name.trim()
                : "Ingredient";
            const portionLabel =
              typeof item.portion_label === "string" &&
              item.portion_label.trim()
                ? item.portion_label.trim()
                : `${grams}g`;

            return {
              name,
              portion_label: portionLabel,
              grams,
              kcal: sanitizeInt(item.kcal),
              protein: sanitizeInt(item.protein),
              carbs: sanitizeInt(item.carbs),
              fat: sanitizeInt(item.fat),
            };
          })
          .filter((item) => item.name.length > 0)
      : [];

    if (items.length === 0) {
      return NextResponse.json(
        { error: "Could not identify ingredients. Try adding amounts (e.g. 200g chicken)." },
        { status: 422 }
      );
    }

    return NextResponse.json({
      suggested_meal_name:
        typeof parsed.suggested_meal_name === "string" &&
        parsed.suggested_meal_name.trim()
          ? parsed.suggested_meal_name.trim()
          : "Custom Meal",
      items,
    });
  } catch (err) {
    console.error("Error parsing natural-language meal:", err);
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
