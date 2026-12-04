import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TodayPage from "@/app/page";
import { LogView } from "@/components/log-view";
import { TrackerProvider } from "@/context/tracker-context";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/supabase/config", () => ({
  isSupabaseConfigured: () => false,
}));

vi.mock("@/lib/supabase/client", () => ({
  getSupabaseBrowserClient: () => null,
}));

describe("LogView + FoodAddedModal + TodayPage — Meal Logging & Celebration", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem(
      "caloriepulse_state_v1",
      JSON.stringify({
        meals: [],
        weights: [],
        goals: {
          dailyCalories: 2200,
          dailyProtein: 160,
          dailyCarbs: 220,
          dailyFat: 70,
          goalWeightKg: 75,
        },
        userProfile: {
          age: 26,
          heightCm: 178,
          currentWeightKg: 80,
          targetWeightKg: 75,
          activityLevel: "Active Athlete / Gym (3–4x/wk)",
          primaryGoal: "cut",
          mealFrequency: "3 Classic Meals",
          sleepHours: "7–8 hrs (Optimal)",
          dietaryNotes: "",
          onboardingCompleted: true,
        },
        aiRecommendation: null,
      })
    );
  });

  it("shows the animated Food Added! celebration with food background, renders distinct meal photos, and updates Today totals live", async () => {
    render(
      <TrackerProvider>
        <LogView />
        <TodayPage />
      </TrackerProvider>
    );

    // Zero auto-selected meal type and blank inputs
    for (const label of ["Breakfast", "Lunch", "Dinner", "Snack"]) {
      expect(screen.getByRole("button", { name: label })).toHaveAttribute(
        "aria-pressed",
        "false"
      );
    }
    expect(
      (screen.getByLabelText(/Weight \/ Portion/i) as HTMLInputElement).value
    ).toBe("");

    // Switch to AI Scan tab and verify theme-aware cards (no hardcoded bg-white)
    fireEvent.click(screen.getByRole("tab", { name: /AI Scan/i }));
    const quickDescribeCard = screen
      .getByText("Quick Describe Meal")
      .closest('[data-slot="card"]');
    const scanCard = screen
      .getByText("Scan Label or Food Photo")
      .closest('[data-slot="card"]');
    expect(quickDescribeCard?.className).toContain(
      "bg-[var(--app-surface-elevated)]"
    );
    expect(scanCard?.className).toContain("bg-[var(--app-surface-elevated)]");
    fireEvent.click(screen.getByRole("tab", { name: /Manual/i }));

    // Log a Dinner meal
    fireEvent.click(screen.getByRole("button", { name: "Dinner" }));
    fireEvent.change(screen.getByLabelText(/Meal Name/i), {
      target: { value: "Chicken Rice Bowl" },
    });
    fireEvent.change(screen.getByLabelText(/Calories \(kcal\)/i), {
      target: { value: "620" },
    });
    fireEvent.change(screen.getByLabelText(/Total Protein/i), {
      target: { value: "48" },
    });
    fireEvent.change(screen.getByLabelText(/Total Carbs/i), {
      target: { value: "72" },
    });
    fireEvent.change(screen.getByLabelText(/Total Fat/i), {
      target: { value: "14" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Log Meal/i }));

    // Animated Food Added! celebration dialog pops up with theme-aware card & food backdrop
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText("Food Added!")).toBeInTheDocument();
    expect(dialog.innerHTML).toContain("bg-[var(--app-surface-elevated)]");
    expect(
      screen.getByText("You have successfully added a meal to your diet schedule")
    ).toBeInTheDocument();

    // Dismiss celebration
    fireEvent.click(screen.getByRole("button", { name: /Great, thanks!/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // Today dashboard displays the meal with its matched dinner photo and updated totals
    const dishImg = screen.getByAltText("Chicken Rice Bowl") as HTMLImageElement;
    expect(dishImg.getAttribute("src")).toBe("/meals/dinner-chicken.jpg");
    expect(screen.getByText("Eat 1,580 kcal left.")).toBeInTheDocument();

    // Deleting the meal restores Today back to empty state
    fireEvent.click(screen.getByLabelText("Delete Chicken Rice Bowl"));
    await waitFor(() => {
      expect(screen.getByText("No meals logged yet")).toBeInTheDocument();
    });
  });
});
