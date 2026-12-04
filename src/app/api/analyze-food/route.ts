import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import {
  classifyGeminiError,
  generateGeminiJson,
  type ClassifiedGeminiError,
} from "@/lib/gemini-client";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface SpatialFoodItem {
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** Normalized horizontal coordinate (0..100%) on the photo where this item sits */
  anchorX: number;
  /** Normalized vertical coordinate (0..100%) on the photo where this item sits */
  anchorY: number;
}

function buildAnalysisPrompt(scanMode: string, locale: string): string {
  const langInstruction =
    locale === "fr"
      ? "Write all food names, ingredient labels, and ai_note in natural French."
      : "Write all food names, ingredient labels, and ai_note in clear English.";

  if (scanMode === "label") {
    return `You are a precision nutrition-label OCR analyst.
Read the packaged nutrition facts label / ingredient table in the image.
${langInstruction}

Return strict JSON:
- "name": concise product name visible on the label
- "estimated_grams": listed serving size in grams (or 100 if only per-100g is shown)
- "kcal_per_100g", "protein_per_100g", "carbs_per_100g", "fat_per_100g": exact per-100g values (convert per-serving accurately to per-100g if needed)
- "ai_note": short verification note (max 18 words)
- "items": 1 item representing the scanned serving with anchorX=50, anchorY=50 and exact macros for estimated_grams.`;
  }

  return `You are a precision 3D/spatial nutrition analyst (like Cal AI) for a calorie tracking app.
Analyze the provided image (either a plated meal or packaged food).
${langInstruction}

Return strict JSON with these exact fields:
- "name": concise, clear dish or product name (e.g. "Caesar Salad with Croutons", "Grilled Salmon & Rice")
- "estimated_grams": realistic total edible weight in grams
- "kcal_per_100g", "protein_per_100g", "carbs_per_100g", "fat_per_100g": overall per-100g nutrition values
- "ai_note": one short verification note (max 18 words) stating whether values came from a label or visual portion estimate
- "items": array of 1 to 6 distinct visible ingredients/components on the plate (e.g. Lettuce, Parmesan, Cherry Tomatoes, Croutons). For EACH item return:
  - "name": short ingredient label (1–3 words)
  - "grams": estimated portion weight in grams
  - "kcal", "protein", "carbs", "fat": macros for that portion (non-negative)
  - "anchorX": integer 12..88 representing horizontal percentage position of that ingredient on the photo
  - "anchorY": integer 18..82 representing vertical percentage position of that ingredient on the photo

Never return negative numbers. Spread anchorX/anchorY accurately onto each visible ingredient.`;
}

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

    const formData = await request.formData();
    const file = formData.get("image");
    const scanMode =
      typeof formData.get("mode") === "string"
        ? String(formData.get("mode"))
        : "food";
    const locale =
      typeof formData.get("locale") === "string"
        ? String(formData.get("locale"))
        : "en";

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please upload an image file." },
        { status: 400 }
      );
    }

    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "Only image files are supported." },
        { status: 400 }
      );
    }

    if (file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "Image is too large (max 10 MB)." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString("base64");

    const { data: parsed } = await generateGeminiJson<
      Partial<{
        name: string;
        estimated_grams: number;
        kcal_per_100g: number;
        protein_per_100g: number;
        carbs_per_100g: number;
        fat_per_100g: number;
        ai_note: string;
        items: Array<Partial<SpatialFoodItem>>;
      }>
    >({
      apiKey,
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType: file.type,
                data: base64Data,
              },
            },
            {
              text: buildAnalysisPrompt(scanMode, locale),
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            estimated_grams: { type: Type.NUMBER },
            kcal_per_100g: { type: Type.NUMBER },
            protein_per_100g: { type: Type.NUMBER },
            carbs_per_100g: { type: Type.NUMBER },
            fat_per_100g: { type: Type.NUMBER },
            ai_note: { type: Type.STRING },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  grams: { type: Type.NUMBER },
                  kcal: { type: Type.NUMBER },
                  protein: { type: Type.NUMBER },
                  carbs: { type: Type.NUMBER },
                  fat: { type: Type.NUMBER },
                  anchorX: { type: Type.NUMBER },
                  anchorY: { type: Type.NUMBER },
                },
                required: [
                  "name",
                  "grams",
                  "kcal",
                  "protein",
                  "carbs",
                  "fat",
                  "anchorX",
                  "anchorY",
                ],
              },
            },
          },
          required: [
            "name",
            "estimated_grams",
            "kcal_per_100g",
            "protein_per_100g",
            "carbs_per_100g",
            "fat_per_100g",
            "ai_note",
          ],
        },
      },
    });

    const sanitize = (val: unknown, fallback = 0) => {
      const n = Number(val);
      return Number.isFinite(n) && n >= 0 ? Number(n.toFixed(1)) : fallback;
    };

    const clampCoord = (val: unknown, min: number, max: number, fallback: number) => {
      const n = Number(val);
      if (!Number.isFinite(n)) return fallback;
      return Math.round(Math.min(max, Math.max(min, n)));
    };

    const estimatedGrams = sanitize(parsed.estimated_grams, 100);
    const finalGrams = estimatedGrams > 0 ? Math.round(estimatedGrams) : 100;
    const kcal100 = sanitize(parsed.kcal_per_100g, 0);
    const prot100 = sanitize(parsed.protein_per_100g, 0);
    const carbs100 = sanitize(parsed.carbs_per_100g, 0);
    const fat100 = sanitize(parsed.fat_per_100g, 0);
    const dishName =
      typeof parsed.name === "string" && parsed.name.trim()
        ? parsed.name.trim()
        : "Scanned Meal";

    const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
    const defaultAnchors = [
      { x: 32, y: 38 },
      { x: 64, y: 40 },
      { x: 34, y: 62 },
      { x: 66, y: 64 },
      { x: 50, y: 28 },
      { x: 50, y: 74 },
    ];

    const normalizedItems: SpatialFoodItem[] =
      rawItems.length > 0
        ? rawItems.slice(0, 6).map((item, idx) => {
            const fallback = defaultAnchors[idx % defaultAnchors.length];
            const g = Math.max(5, Math.round(sanitize(item.grams, 80)));
            return {
              name:
                typeof item.name === "string" && item.name.trim()
                  ? item.name.trim()
                  : `Item ${idx + 1}`,
              grams: g,
              kcal: Math.round(sanitize(item.kcal, 0)),
              protein: Math.round(sanitize(item.protein, 0)),
              carbs: Math.round(sanitize(item.carbs, 0)),
              fat: Math.round(sanitize(item.fat, 0)),
              anchorX: clampCoord(item.anchorX, 12, 88, fallback.x),
              anchorY: clampCoord(item.anchorY, 18, 82, fallback.y),
            };
          })
        : [
            {
              name: dishName,
              grams: finalGrams,
              kcal: Math.round((kcal100 * finalGrams) / 100),
              protein: Math.round((prot100 * finalGrams) / 100),
              carbs: Math.round((carbs100 * finalGrams) / 100),
              fat: Math.round((fat100 * finalGrams) / 100),
              anchorX: 50,
              anchorY: 50,
            },
          ];

    return NextResponse.json({
      name: dishName,
      estimated_grams: finalGrams,
      kcal_per_100g: kcal100,
      protein_per_100g: prot100,
      carbs_per_100g: carbs100,
      fat_per_100g: fat100,
      ai_note:
        typeof parsed.ai_note === "string" && parsed.ai_note.trim()
          ? parsed.ai_note.trim()
          : "Estimated from photo — review portions before logging.",
      items: normalizedItems,
    });
  } catch (err) {
    console.error("Error analyzing food image:", err);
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
