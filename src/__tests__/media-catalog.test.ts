import { describe, expect, it } from "vitest";
import {
  APP_THEMES,
  MEAL_IMAGE_CATALOG,
  PRESET_AVATARS,
  resolveMealImage,
  validateAvatarUpload,
} from "@/lib/media-catalog";

describe("media-catalog — avatars, meal images & themes", () => {
  it("provides 6 distinct premade avatars and 3 selectable themes", () => {
    expect(PRESET_AVATARS).toHaveLength(6);
    const uniqueSrcs = new Set(PRESET_AVATARS.map((a) => a.src));
    expect(uniqueSrcs.size).toBe(6);

    expect(APP_THEMES.map((t) => t.id)).toEqual(["light", "dark", "midnight"]);
  });

  it("maps different meals and categories to distinct food images", () => {
    const breakfast = resolveMealImage("Avocado Toast", "Breakfast");
    const lunch = resolveMealImage("Fresh Caesar Salad", "Lunch");
    const dinner = resolveMealImage("Grilled Chicken & Rice", "Dinner");
    const snack = resolveMealImage("Greek Yogurt Parfait", "Snack");

    expect(breakfast.src).toBe(MEAL_IMAGE_CATALOG.avocado);
    expect(lunch.src).toBe(MEAL_IMAGE_CATALOG.lunch);
    expect(dinner.src).toBe(MEAL_IMAGE_CATALOG.dinner);
    expect(snack.src).toBe(MEAL_IMAGE_CATALOG.snack);

    // Every meal category fallback maps to its own distinct dish image
    const fallbackSet = new Set([
      resolveMealImage("Mystery Plate", "Breakfast").src,
      resolveMealImage("Mystery Plate", "Lunch").src,
      resolveMealImage("Mystery Plate", "Dinner").src,
      resolveMealImage("Mystery Plate", "Snack").src,
    ]);
    expect(fallbackSet.size).toBe(4);
  });

  it("validates local avatar file uploads (type and 5MB max size)", () => {
    expect(
      validateAvatarUpload({ size: 1024 * 500, type: "image/png" })
    ).toEqual({ valid: true });

    expect(
      validateAvatarUpload({ size: 1024 * 500, type: "image/jpeg" })
    ).toEqual({ valid: true });

    expect(
      validateAvatarUpload({ size: 6 * 1024 * 1024, type: "image/png" })
    ).toEqual({ valid: false, error: "Image must be 5 MB or smaller." });

    expect(
      validateAvatarUpload({ size: 1024, type: "application/pdf" })
    ).toEqual({
      valid: false,
      error: "Please upload a JPG, PNG, or WebP image.",
    });
  });
});
