import { describe, expect, it } from "vitest";
import { resolveMealEmblems } from "@/lib/meal-visuals";

describe("resolveMealEmblems (bilingual ingredient-matched meal visuals)", () => {
  it("matches Milk, bread, eggs to egg, bread, and milk emblems", () => {
    const res = resolveMealEmblems("Milk bread eggs", "Breakfast");
    expect(res.emblems).toEqual(["egg", "bread", "milk"]);
  });

  it("matches French meal descriptions accurately", () => {
    const res = resolveMealEmblems("Poulet, riz basmati et brocoli", "Dinner");
    expect(res.emblems).toEqual(["chicken", "rice", "salad"]);

    const frenchBreakfast = resolveMealEmblems("Lait, pain et œufs", "Breakfast");
    expect(frenchBreakfast.emblems).toEqual(["egg", "bread", "milk"]);
  });

  it("inspects structured ingredients even when the meal title is generic", () => {
    const res = resolveMealEmblems("Morning Fuel", "Breakfast", [
      { name: "2 Eggs" },
      { name: "250ml Milk" },
      { name: "2 slices Toast" },
    ]);
    expect(res.emblems).toEqual(["egg", "bread", "milk"]);
  });

  it("matches restaurant & specialty dishes and falls back cleanly for unknown names", () => {
    expect(resolveMealEmblems("McDonald's Big Mac", "Lunch").emblems).toEqual([
      "burger",
    ]);
    expect(
      resolveMealEmblems("Pokawa Poké Saumon", "Lunch").emblems
    ).toEqual(["fish"]);
    expect(resolveMealEmblems("Chef Mystery Dish", "Snack").emblems).toEqual([
      "yogurt",
    ]);
  });
});
