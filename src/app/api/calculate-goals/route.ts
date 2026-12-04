import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import {
  classifyGeminiError,
  generateGeminiJson,
  type ClassifiedGeminiError,
} from "@/lib/gemini-client";
import type { Gender, PrimaryGoal } from "@/lib/types";

const GUIDED_PROMPT = `You are an expert sports nutritionist and evidence-based calorie & macro coach.
Given the user's structured biometrics (including biological sex/gender), training frequency, meal preference, and typical sleep duration, return status="complete" with realistic, safe daily nutrition targets.

Guidelines:
- Estimate BMR using the exact gender-specific Mifflin-St Jeor formula:
  * Male:   BMR = 10 * weight_kg + 6.25 * height_cm - 5 * age + 5
  * Female: BMR = 10 * weight_kg + 6.25 * height_cm - 5 * age - 161
  Then multiply BMR by a realistic activity multiplier matching their training frequency to compute TDEE.
- Factor sleep duration into recovery and hunger regulation (e.g., if sleep is Under 6 hrs or 6–7 hrs, avoid overly aggressive calorie deficits and keep protein high for satiety and recovery).
- For "cut" (Lose Fat / Lean Out): sustainable 300–500 kcal deficit (~ -0.3 to -0.5 kg/week).
- For "maintain" (Body Recomposition): near maintenance or gentle -100 to -200 kcal recomp target with high protein (~0.0 to -0.15 kg/week).
- For "bulk" (Build Muscle / Bulk): controlled 200–350 kcal surplus (~ +0.2 to +0.35 kg/week).
- Protein: ~1.8–2.2 g/kg to preserve/build lean mass. Fat: ~0.7–1.0 g/kg (at least 45g for females, 50g for males). Allocate remaining calories to carbs so (protein*4 + carbs*4 + fat*9) ≈ daily_calories.
- "meal_split_advice": 1 concise practical sentence tailored to their preferred meal frequency (e.g., "Split into 3 balanced ~700 kcal meals with ~55g protein each for steady energy.").
- "ai_rationale": 2–3 crisp, encouraging sentences referencing their biometrics, routine, goal, and sleep recovery (max ~45 words).`;

const CONVERSATIONAL_PROMPT = `You are a smart, concise nutrition onboarding coach for CaloriePulse.
Analyze the user's free-text/voice conversation below.

FIRST, check whether the user has provided the core information needed to calculate an accurate calorie & macro plan:
1. Age (approximate or exact)
2. Height (cm or ft/in)
3. Current weight (kg or lbs)
4. Primary goal OR target weight (e.g. lose fat, recomp, bulk, or target kg/lbs)
5. Activity / training level (e.g. desk job, gym 3x/wk, runner, football)
(Also extract biological sex/gender — "male" or "female" — whenever mentioned to apply the exact Mifflin-St Jeor BMR formula.)

DECISION RULE:
- If 2 or more of those core items are missing, OR if height + current weight are missing (for example, the user only said "I want to lose weight and get defined"):
  Return status="needs_info", a single friendly, concise "follow_up_question" asking for ALL missing items in one short sentence (e.g. "Got it! What's your gender, age, height, current weight, and how often do you train each week?"), and a "missing_fields" array naming the missing items (e.g. ["Gender", "Age", "Height", "Current weight", "Activity level"]).
- If the core biometrics, goal, and activity ARE present (even if meal frequency or sleep weren't explicitly mentioned — infer sensible defaults like "3 Classic Meals" and "7–8 hrs (Optimal)" if omitted):
  Return status="complete" with full extracted_profile (converting imperial lbs/ft-in accurately to metric kg/cm), daily_calories, protein_g, carbs_g, fat_g, estimated_weekly_change_kg, meal_split_advice (1 concise sentence), and ai_rationale (2–3 sentences, max ~45 words).

Never recommend unsafe extremes (keep daily_calories between 1200 and 4500).`;

function normalizeGender(val: unknown): Gender | undefined {
  if (typeof val !== "string") return undefined;
  const lower = val.trim().toLowerCase();
  if (lower === "female" || lower === "woman" || lower === "f") return "female";
  if (lower === "male" || lower === "man" || lower === "m") return "male";
  return undefined;
}

function normalizePrimaryGoal(val: unknown): PrimaryGoal {
  if (typeof val !== "string") return "cut";
  const lower = val.toLowerCase();
  if (
    lower.includes("bulk") ||
    lower.includes("gain") ||
    lower.includes("surplus") ||
    lower.includes("build")
  ) {
    return "bulk";
  }
  if (lower.includes("maint") || lower.includes("recomp")) {
    return "maintain";
  }
  return "cut";
}

interface ChatTurn {
  role: "user" | "assistant";
  text: string;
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

    const body = (await request.json().catch(() => null)) as {
      mode?: "form" | "text" | "guided" | "fast";
      profile?: {
        gender?: string;
        age?: number;
        heightCm?: number;
        currentWeightKg?: number;
        targetWeightKg?: number;
        activityLevel?: string;
        primaryGoal?: string;
        mealFrequency?: string;
        sleepHours?: string;
        dietaryNotes?: string;
      };
      // Backward-compatible flat fields
      gender?: string;
      age?: number;
      heightCm?: number;
      currentWeightKg?: number;
      targetWeightKg?: number;
      activityLevel?: string;
      primaryGoal?: string;
      mealFrequency?: string;
      sleepHours?: string;
      dietaryNotes?: string;
      description?: string;
      freeform?: string;
      messages?: ChatTurn[];
      conversation?: ChatTurn[];
      locale?: string;
    } | null;

    if (!body) {
      return NextResponse.json(
        { error: "Invalid request payload." },
        { status: 400 }
      );
    }

    const localeInstruction =
      body.locale === "fr"
        ? "\nRespond with meal_split_advice, ai_rationale, and any follow_up_question in natural French."
        : "";

    const isConversational = body.mode === "text" || body.mode === "fast";
    const resolvedProfile =
      body.profile ??
      (typeof body.age === "number" ||
      typeof body.heightCm === "number" ||
      typeof body.currentWeightKg === "number"
        ? {
            gender: body.gender,
            age: body.age,
            heightCm: body.heightCm,
            currentWeightKg: body.currentWeightKg,
            targetWeightKg: body.targetWeightKg,
            activityLevel: body.activityLevel,
            primaryGoal: body.primaryGoal,
            mealFrequency: body.mealFrequency,
            sleepHours: body.sleepHours,
            dietaryNotes: body.dietaryNotes,
          }
        : undefined);
    let promptPayload = "";

    if (isConversational) {
      const rawMessages = body.messages ?? body.conversation;
      const rawDescription = body.description ?? body.freeform;
      const turns: ChatTurn[] = Array.isArray(rawMessages)
        ? rawMessages.filter(
            (m) =>
              m &&
              (m.role === "user" || m.role === "assistant") &&
              typeof m.text === "string" &&
              m.text.trim().length > 0
          )
        : typeof rawDescription === "string" && rawDescription.trim()
          ? [{ role: "user", text: rawDescription.trim() }]
          : [];

      if (turns.length === 0) {
        return NextResponse.json(
          { error: "Tell us a bit about yourself and your goal first." },
          { status: 400 }
        );
      }

      const transcript = turns
        .map((t) => `${t.role === "user" ? "User" : "Coach"}: ${t.text.trim()}`)
        .join("\n");
      promptPayload = `${CONVERSATIONAL_PROMPT}${localeInstruction}\n\nConversation:\n${transcript}`;
    } else if (resolvedProfile) {
      const p = resolvedProfile;
      promptPayload = `${GUIDED_PROMPT}${localeInstruction}

Structured user profile:
- Primary Goal: ${p.primaryGoal ?? "cut"}
- Gender / Biological Sex: ${normalizeGender(p.gender) === "female" ? "Female (Mifflin-St Jeor -161)" : normalizeGender(p.gender) === "male" ? "Male (Mifflin-St Jeor +5)" : "Not specified"}
- Age: ${p.age ?? 28} years
- Height: ${p.heightCm ?? 178} cm
- Current Weight: ${p.currentWeightKg ?? 79.2} kg
- Target Weight: ${p.targetWeightKg ?? 77.5} kg
- Activity & Training Level: ${p.activityLevel ?? "Active Athlete / Gym (3–4x/wk)"}
- Meal Frequency Preference: ${p.mealFrequency ?? "3 Classic Meals"}
- Typical Sleep: ${p.sleepHours ?? "7–8 hrs (Optimal)"}
- Dietary Notes: ${p.dietaryNotes?.trim() || "None specified"}`;
    } else {
      return NextResponse.json(
        { error: "Provide either structured biometrics or a description." },
        { status: 400 }
      );
    }

    const { data: parsed } = await generateGeminiJson<{
      status?: string;
      follow_up_question?: unknown;
      missing_fields?: unknown;
      extracted_profile?: Record<string, unknown>;
      daily_calories?: unknown;
      protein_g?: unknown;
      carbs_g?: unknown;
      fat_g?: unknown;
      estimated_weekly_change_kg?: unknown;
      meal_split_advice?: unknown;
      ai_rationale?: unknown;
    }>({
      apiKey,
      contents: [
        {
          role: "user",
          parts: [{ text: promptPayload }],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            status: {
              type: Type.STRING,
              enum: ["needs_info", "complete"],
            },
            follow_up_question: { type: Type.STRING },
            missing_fields: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            extracted_profile: {
              type: Type.OBJECT,
              properties: {
                gender: {
                  type: Type.STRING,
                  enum: ["male", "female"],
                },
                age: { type: Type.NUMBER },
                heightCm: { type: Type.NUMBER },
                currentWeightKg: { type: Type.NUMBER },
                targetWeightKg: { type: Type.NUMBER },
                activityLevel: { type: Type.STRING },
                primaryGoal: {
                  type: Type.STRING,
                  enum: ["cut", "maintain", "bulk"],
                },
                mealFrequency: { type: Type.STRING },
                sleepHours: { type: Type.STRING },
                dietaryNotes: { type: Type.STRING },
              },
            },
            daily_calories: { type: Type.NUMBER },
            protein_g: { type: Type.NUMBER },
            carbs_g: { type: Type.NUMBER },
            fat_g: { type: Type.NUMBER },
            estimated_weekly_change_kg: { type: Type.NUMBER },
            meal_split_advice: { type: Type.STRING },
            ai_rationale: { type: Type.STRING },
          },
          required: ["status"],
        },
      },
    });

    // Conversational follow-up branch when critical details are missing
    if (isConversational && parsed.status === "needs_info") {
      const missingFields = Array.isArray(parsed.missing_fields)
        ? parsed.missing_fields
            .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
            .slice(0, 6)
        : ["Age", "Height", "Weight", "Activity level"];

      const followUp =
        typeof parsed.follow_up_question === "string" &&
        parsed.follow_up_question.trim()
          ? parsed.follow_up_question.trim()
          : "To dial in your exact calories, what's your age, height, current weight, and weekly training routine?";

      return NextResponse.json({
        status: "needs_info",
        follow_up_question: followUp,
        missing_fields: missingFields,
      });
    }

    const num = (val: unknown, fallback: number, min: number, max: number) => {
      const n = Number(val);
      if (!Number.isFinite(n)) return fallback;
      return Math.min(max, Math.max(min, n));
    };

    const ep = parsed.extracted_profile ?? {};
    const currentWeight = Number(
      num(
        ep.currentWeightKg,
        resolvedProfile?.currentWeightKg ?? 79.2,
        35,
        250
      ).toFixed(1)
    );
    const targetWeight = Number(
      num(
        ep.targetWeightKg,
        resolvedProfile?.targetWeightKg ?? currentWeight,
        35,
        250
      ).toFixed(1)
    );

    const weeklyRaw = Number(parsed.estimated_weekly_change_kg);
    const weeklyChange = Number.isFinite(weeklyRaw)
      ? Number(Math.min(1.5, Math.max(-1.5, weeklyRaw)).toFixed(2))
      : -0.35;

    const mealFrequency =
      typeof ep.mealFrequency === "string" && ep.mealFrequency.trim()
        ? ep.mealFrequency.trim()
        : resolvedProfile?.mealFrequency || "3 Classic Meals";

    const sleepHours =
      typeof ep.sleepHours === "string" && ep.sleepHours.trim()
        ? ep.sleepHours.trim()
        : resolvedProfile?.sleepHours || "7–8 hrs (Optimal)";

    const dailyCalories = Math.round(num(parsed.daily_calories, 2150, 1200, 4800));
    const proteinG = Math.round(num(parsed.protein_g, 160, 50, 320));

    const resolvedGender =
      normalizeGender(ep.gender) ?? normalizeGender(resolvedProfile?.gender);

    return NextResponse.json({
      status: "complete",
      extracted_profile: {
        ...(resolvedGender ? { gender: resolvedGender } : {}),
        age: Math.round(num(ep.age, resolvedProfile?.age ?? 28, 14, 100)),
        heightCm: Math.round(
          num(ep.heightCm, resolvedProfile?.heightCm ?? 178, 120, 230)
        ),
        currentWeightKg: currentWeight,
        targetWeightKg: targetWeight,
        activityLevel:
          typeof ep.activityLevel === "string" && ep.activityLevel.trim()
            ? ep.activityLevel.trim()
            : resolvedProfile?.activityLevel || "Active Athlete / Gym (3–4x/wk)",
        primaryGoal: normalizePrimaryGoal(
          ep.primaryGoal ?? resolvedProfile?.primaryGoal
        ),
        mealFrequency,
        sleepHours,
        dietaryNotes:
          typeof ep.dietaryNotes === "string"
            ? ep.dietaryNotes.trim()
            : resolvedProfile?.dietaryNotes?.trim() || "",
      },
      daily_calories: dailyCalories,
      protein_g: proteinG,
      carbs_g: Math.round(num(parsed.carbs_g, 210, 20, 700)),
      fat_g: Math.round(num(parsed.fat_g, 70, 30, 200)),
      estimated_weekly_change_kg: weeklyChange,
      meal_split_advice:
        typeof parsed.meal_split_advice === "string" &&
        parsed.meal_split_advice.trim()
          ? parsed.meal_split_advice.trim()
          : `Aim for ${mealFrequency.toLowerCase()} with ~${Math.round(
              proteinG / 3
            )}g protein per main meal to stay satisfied.`,
      ai_rationale:
        typeof parsed.ai_rationale === "string" && parsed.ai_rationale.trim()
          ? parsed.ai_rationale.trim()
          : "Personalized daily calories and macro split balanced for steady progress, high protein retention, and recovery.",
    });
  } catch (err) {
    console.error("Error calculating AI goals:", err);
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
