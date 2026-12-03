import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import GoalsPage from "@/app/goals/page";
import WeightPage from "@/app/weight/page";
import { TrackerProvider } from "@/context/tracker-context";

vi.mock("@/lib/supabase/config", () => ({
  isSupabaseConfigured: () => false,
}));

vi.mock("@/lib/supabase/client", () => ({
  getSupabaseBrowserClient: () => null,
}));

vi.mock("@/components/weight-chart", () => ({
  WeightChart: () => <div data-testid="weight-chart-mock" />,
}));

describe("Weight -> Goals auto-sync & Kg/Lbs conversion", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem(
      "caloriepulse_state_v1",
      JSON.stringify({
        meals: [],
        weights: [],
        goals: {
          dailyCalories: 2150,
          dailyProtein: 165,
          dailyCarbs: 215,
          dailyFat: 70,
          goalWeightKg: 75.0,
        },
        userProfile: {
          age: 28,
          heightCm: 178,
          currentWeightKg: 80.0,
          targetWeightKg: 75.0,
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

  it("immediately updates Current Weight, goal delta, and unit display on Goals when logged or toggled on Weight", async () => {
    render(
      <TrackerProvider>
        <WeightPage />
        <GoalsPage />
      </TrackerProvider>
    );

    // Before logging a weigh-in, Goals shows the initial profile weight (80.0 kg) and -5.0 kg goal
    expect(await screen.findByText("80.0")).toBeInTheDocument();
    expect(screen.getByText("-5.0 kg goal")).toBeInTheDocument();

    // User logs a new weight of 77.2 kg on the Weight screen
    const input = screen.getByLabelText("Today's weight in kilograms");
    fireEvent.change(input, { target: { value: "77.2" } });
    fireEvent.click(screen.getByRole("button", { name: /^save$/i }));

    // Goals automatically syncs to 77.2 kg and recalculates the goal delta (-2.2 kg goal)
    await waitFor(() => {
      expect(screen.getByText("-2.2 kg goal")).toBeInTheDocument();
    });
    expect(screen.getAllByText(/77\.2/).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText("-5.0 kg goal")).not.toBeInTheDocument();

    // Toggling to lbs updates both Weight and Goals displays cleanly
    fireEvent.click(screen.getByRole("button", { name: /^lbs$/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/170\.2/).length).toBeGreaterThanOrEqual(2);
    });
  });
});
