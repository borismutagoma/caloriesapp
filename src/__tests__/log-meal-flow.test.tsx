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

describe("LogView (AI-First Log In) + FoodAddedModal + TodayPage", () => {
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

  it("removes manual tab in favor of AI-first Log In, opens 3D Spatial Scanner, logs EU restaurant meal, edits it on Today, and deletes cleanly", async () => {
    render(
      <TrackerProvider>
        <LogView />
        <TodayPage />
      </TrackerProvider>
    );

    // Manual tab removed; AI-first "Log In" & "Kitchen AI" tabs active
    expect(screen.queryByRole("tab", { name: /^Manual$/i })).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Log In/i })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    expect(screen.getByRole("tab", { name: /Kitchen AI/i })).toBeInTheDocument();

    // Theme-aware elevated cards (no hardcoded bg-white)
    const scanCard = screen
      .getByText(/3D Spatial Food & Label Scan/i)
      .closest('[data-slot="card"]');
    expect(scanCard?.className).toContain("bg-[var(--app-surface-elevated)]");

    // Zero auto-selected meal type
    for (const label of ["Breakfast", "Lunch", "Dinner", "Snack"]) {
      expect(screen.getByRole("button", { name: label })).toHaveAttribute(
        "aria-pressed",
        "false"
      );
    }

    // Open & close Cal-AI-style 3D Spatial Scanner modal
    fireEvent.click(screen.getByRole("button", { name: /Open AI Scanner/i }));
    expect(
      screen.getByRole("dialog", { name: /Spatial AI Food Scanner/i })
    ).toBeInTheDocument();
    expect(screen.getByText("Scan Food")).toBeInTheDocument();
    expect(screen.getByText("Food Label")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Close scanner"));

    // Pick an EU Restaurant dish (Pokawa Poulet Teriyaki: 610 kcal, 40g P)
    fireEvent.click(screen.getByRole("button", { name: /EU Restaurants/i }));
    fireEvent.change(screen.getByLabelText("Search EU restaurants"), {
      target: { value: "Pokawa" },
    });
    fireEvent.click(screen.getByText(/Poké Poulet Teriyaki/i));

    // Meal Plate renders staged ingredient in theme-aware card
    expect(screen.getByText(/Meal Plate \(1\)/i)).toBeInTheDocument();

    // Submit meal -> Food Added! celebration pops up
    fireEvent.click(screen.getByRole("button", { name: /Log Meal/i }));
    const dialog = await screen.findByRole("dialog");
    expect(screen.getByText("Food Added!")).toBeInTheDocument();
    expect(dialog.innerHTML).toContain("bg-[var(--app-surface-elevated)]");

    // Dismiss celebration
    fireEvent.click(screen.getByRole("button", { name: /Great, thanks!/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // Today displays updated remaining calories (2200 - 610 = 1590)
    expect(screen.getByText("Eat 1,590 kcal left.")).toBeInTheDocument();

    // Edit the logged meal via Today's contextual Edit Meal Bottom Sheet
    fireEvent.click(screen.getByLabelText(/Edit Pokawa Poké Poulet Teriyaki/i));
    expect(
      screen.getByRole("dialog", { name: "Edit Meal" })
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Calories \(kcal\)/i), {
      target: { value: "700" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/i }));

    // Remaining updates live (2200 - 700 = 1500)
    await waitFor(() => {
      expect(screen.getByText("Eat 1,500 kcal left.")).toBeInTheDocument();
    });

    // Deleting the meal restores Today back to empty state
    fireEvent.click(
      screen.getByLabelText(/Delete Pokawa Poké Poulet Teriyaki/i)
    );
    await waitFor(() => {
      expect(screen.getByText("No meals logged yet")).toBeInTheDocument();
    });
  });
});
