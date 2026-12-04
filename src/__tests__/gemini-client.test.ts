import { describe, expect, it, vi } from "vitest";
import {
  classifyGeminiError,
  generateGeminiJson,
  stripJsonFences,
} from "@/lib/gemini-client";

describe("gemini-client — resilience, retries & error classification", () => {
  it("strips markdown JSON fences cleanly", () => {
    expect(stripJsonFences('```json\n{"ok":true}\n```')).toBe('{"ok":true}');
    expect(stripJsonFences('```\n{"a":1}\n```')).toBe('{"a":1}');
    expect(stripJsonFences('  {"plain":true}  ')).toBe('{"plain":true}');
  });

  it("retries once on transient 503 and succeeds on the second attempt", async () => {
    const generateContent = vi
      .fn()
      .mockRejectedValueOnce({ status: 503, message: "UNAVAILABLE: high demand" })
      .mockResolvedValueOnce({ text: '```json\n{"status":"ok"}\n```' });
    const sleep = vi.fn().mockResolvedValue(undefined);

    const result = await generateGeminiJson<{ status: string }>({
      apiKey: "test-key",
      contents: "hello",
      models: ["gemini-3.5-flash-lite", "gemini-2.5-flash-lite"],
      sleep,
      clientFactory: () => ({ models: { generateContent } }),
    });

    expect(result).toEqual({
      data: { status: "ok" },
      model: "gemini-3.5-flash-lite",
    });
    expect(generateContent).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledTimes(1);
  });

  it("falls back immediately to the next model on 404 or persistent 429", async () => {
    const generateContent = vi
      .fn()
      .mockRejectedValueOnce({ status: 404, message: "NOT_FOUND" })
      .mockRejectedValueOnce({ status: 429, message: "RESOURCE_EXHAUSTED" })
      .mockRejectedValueOnce({ status: 429, message: "RESOURCE_EXHAUSTED" })
      .mockResolvedValueOnce({ text: '{"recovered":true}' });
    const sleep = vi.fn().mockResolvedValue(undefined);

    const result = await generateGeminiJson<{ recovered: boolean }>({
      apiKey: "test-key",
      contents: "hello",
      models: ["model-a", "model-b", "model-c"],
      sleep,
      clientFactory: () => ({ models: { generateContent } }),
    });

    expect(result).toEqual({
      data: { recovered: true },
      model: "model-c",
    });
    expect(generateContent).toHaveBeenCalledTimes(4);
  });

  it("fails fast without retrying when the API key itself is invalid (401/403)", async () => {
    const generateContent = vi
      .fn()
      .mockRejectedValue({ status: 403, message: "API_KEY_INVALID" });
    const sleep = vi.fn().mockResolvedValue(undefined);

    await expect(
      generateGeminiJson({
        apiKey: "bad-key",
        contents: "hello",
        models: ["model-a", "model-b"],
        sleep,
        clientFactory: () => ({ models: { generateContent } }),
      })
    ).rejects.toMatchObject({ status: 401 });

    expect(generateContent).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  it("classifies 429 rate-limit vs 503 overload into clear user-facing errors", () => {
    expect(
      classifyGeminiError({ status: 429, message: "RESOURCE_EXHAUSTED" })
    ).toMatchObject({ status: 429, retryable: true, shouldFallbackModel: true });

    expect(
      classifyGeminiError({ status: 503, message: "UNAVAILABLE" })
    ).toMatchObject({ status: 503, retryable: true, shouldFallbackModel: true });
  });
});
