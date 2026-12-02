import { NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

const ANALYSIS_PROMPT = `You are a precision nutrition analyst for a calorie tracking app.
Analyze the provided image. It is either:
1. A packaged food nutrition facts label / ingredient package, OR
2. A plated, cooked, or raw meal / snack.

Return strict JSON with these exact fields:
- "name": concise, clear product or meal name (e.g. "Greek Yogurt 2%", "Grilled Salmon with Rice & Broccoli")
- "estimated_grams": realistic serving/portion weight in grams (for a nutrition label, use the listed serving size in grams if shown, otherwise 100; for a plated meal, estimate the total edible weight in grams)
- "kcal_per_100g": calories (kcal) per 100 grams
- "protein_per_100g": protein (g) per 100 grams
- "carbs_per_100g": carbohydrates (g) per 100 grams
- "fat_per_100g": fat (g) per 100 grams
- "ai_note": one short verification note (max 18 words) stating whether values came from a label or visual portion estimate.

If a nutrition label only lists values per serving, convert them accurately to per-100g values. Never return negative numbers.`;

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

    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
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
              text: ANALYSIS_PROMPT,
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

    const rawText = response.text?.trim();
    if (!rawText) {
      return NextResponse.json(
        { error: "Gemini returned an empty response. Try a clearer photo." },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(rawText) as Partial<{
      name: string;
      estimated_grams: number;
      kcal_per_100g: number;
      protein_per_100g: number;
      carbs_per_100g: number;
      fat_per_100g: number;
      ai_note: string;
    }>;

    const sanitize = (val: unknown, fallback = 0) => {
      const n = Number(val);
      return Number.isFinite(n) && n >= 0 ? Number(n.toFixed(1)) : fallback;
    };

    const estimatedGrams = sanitize(parsed.estimated_grams, 100);

    return NextResponse.json({
      name:
        typeof parsed.name === "string" && parsed.name.trim()
          ? parsed.name.trim()
          : "Scanned Meal",
      estimated_grams: estimatedGrams > 0 ? Math.round(estimatedGrams) : 100,
      kcal_per_100g: sanitize(parsed.kcal_per_100g, 0),
      protein_per_100g: sanitize(parsed.protein_per_100g, 0),
      carbs_per_100g: sanitize(parsed.carbs_per_100g, 0),
      fat_per_100g: sanitize(parsed.fat_per_100g, 0),
      ai_note:
        typeof parsed.ai_note === "string" && parsed.ai_note.trim()
          ? parsed.ai_note.trim()
          : "Estimated from photo — review grams before logging.",
    });
  } catch (err) {
    console.error("Error analyzing food image:", err);
    return NextResponse.json(
      {
        error:
          "Could not analyze the image. Check your GEMINI_API_KEY or try another photo.",
      },
      { status: 500 }
    );
  }
}
