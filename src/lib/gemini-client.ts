import { GoogleGenAI, type GenerateContentParameters } from "@google/genai";

export const DEFAULT_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
] as const;

export interface ClassifiedGeminiError {
  status: number;
  message: string;
  retryable: boolean;
  shouldFallbackModel: boolean;
}

export function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

export function classifyGeminiError(err: unknown): ClassifiedGeminiError {
  const errObj = err as {
    status?: number;
    code?: number;
    message?: string;
  } | null;

  const statusCode =
    typeof errObj?.status === "number"
      ? errObj.status
      : typeof errObj?.code === "number"
        ? errObj.code
        : 0;
  const rawMsg =
    err instanceof Error
      ? err.message
      : typeof errObj?.message === "string"
        ? errObj.message
        : String(err ?? "");
  const lower = rawMsg.toLowerCase();

  if (
    statusCode === 401 ||
    statusCode === 403 ||
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("permission_denied")
  ) {
    return {
      status: 401,
      message:
        "Gemini API key was rejected. Verify GEMINI_API_KEY in Vercel/env settings.",
      retryable: false,
      shouldFallbackModel: false,
    };
  }

  if (
    statusCode === 404 ||
    lower.includes("not_found") ||
    lower.includes("is not found for api version")
  ) {
    return {
      status: 404,
      message: "Selected Gemini model is unavailable for this API key.",
      retryable: false,
      shouldFallbackModel: true,
    };
  }

  if (
    statusCode === 429 ||
    lower.includes("429") ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota") ||
    lower.includes("rate limit")
  ) {
    return {
      status: 429,
      message:
        "Gemini free-tier rate limit reached — wait 15–30 seconds and try again.",
      retryable: true,
      shouldFallbackModel: true,
    };
  }

  if (
    statusCode === 503 ||
    statusCode === 500 ||
    statusCode === 502 ||
    statusCode === 504 ||
    lower.includes("503") ||
    lower.includes("unavailable") ||
    lower.includes("overloaded") ||
    lower.includes("high demand") ||
    lower.includes("timeout") ||
    lower.includes("fetch failed")
  ) {
    return {
      status: 503,
      message:
        "Gemini servers are temporarily busy — please retry in a moment.",
      retryable: true,
      shouldFallbackModel: true,
    };
  }

  return {
    status: 502,
    message:
      "AI request failed temporarily. Please try again in a moment.",
    retryable: false,
    shouldFallbackModel: false,
  };
}

export interface ResilientGeminiOptions {
  apiKey: string;
  contents: GenerateContentParameters["contents"];
  config?: GenerateContentParameters["config"];
  models?: readonly string[];
  retryDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  clientFactory?: (apiKey: string) => {
    models: {
      generateContent: (
        params: GenerateContentParameters
      ) => Promise<{ text?: string }>;
    };
  };
}

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Calls Gemini with automatic retry on transient 429/503 errors and model fallback
 * across flash-lite / flash models so intermittent free-tier or capacity spikes recover cleanly.
 */
export async function generateGeminiJson<T = unknown>(
  options: ResilientGeminiOptions
): Promise<{ data: T; model: string }> {
  const envOverride = process.env.GEMINI_MODEL?.trim();
  const baseModels = options.models ?? DEFAULT_GEMINI_MODELS;
  const candidateModels = envOverride
    ? [envOverride, ...baseModels.filter((m) => m !== envOverride)]
    : [...baseModels];

  const ai = options.clientFactory
    ? options.clientFactory(options.apiKey)
    : new GoogleGenAI({ apiKey: options.apiKey });
  const wait = options.sleep ?? defaultSleep;
  const retryDelay = options.retryDelayMs ?? 450;

  let lastClassified: ClassifiedGeminiError | null = null;

  for (const model of candidateModels) {
    const maxAttempts = 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: options.contents,
          config: options.config,
        });

        const rawText = response.text?.trim();
        if (!rawText) {
          throw new Error("Empty Gemini response (503 unavailable)");
        }

        const cleaned = stripJsonFences(rawText);
        const data = JSON.parse(cleaned) as T;
        return { data, model };
      } catch (err) {
        const classified = classifyGeminiError(err);
        lastClassified = classified;

        // Invalid API key: fail fast without pointless retries
        if (!classified.retryable && !classified.shouldFallbackModel) {
          throw classified;
        }

        // Model unavailable on this account: jump immediately to next fallback model
        if (classified.status === 404) {
          break;
        }

        // Transient 429/503: brief backoff then retry once before trying fallback model
        if (classified.retryable && attempt < maxAttempts) {
          await wait(retryDelay);
          continue;
        }

        // Exhausted retries on this model -> try next fallback model if allowed
        if (classified.shouldFallbackModel) {
          break;
        }

        throw classified;
      }
    }
  }

  throw (
    lastClassified ?? {
      status: 503,
      message: "Gemini is temporarily unavailable. Please try again shortly.",
      retryable: true,
      shouldFallbackModel: false,
    }
  );
}
