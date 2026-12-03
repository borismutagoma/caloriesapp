import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TodayPage from "@/app/page";
import { TrackerProvider } from "@/context/tracker-context";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock("@/lib/supabase/config", () => ({
  isSupabaseConfigured: () => false,
}));

vi.mock("@/lib/supabase/client", () => ({
  getSupabaseBrowserClient: () => null,
}));

describe("TodayPage — Hydration, Search, Category Filter & Zero Dummy Data", () => {
  beforeEach(() => {
    mockPush.mockReset();
    window.localStorage.clear();
    window.localStorage.setItem(
      "caloriepulse_state_v1",
      JSON.stringify({
        meals: [],
        weights: [],
        goals: {
          dailyCalories: 2000,
          dailyProtein: 150,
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

  it("starts with zero dummy meals and zero hydration, and updates Hydration live on tap", async () => {
    render(
      <TrackerProvider>
        <TodayPage />
      </TrackerProvider>
    );

    expect(await screen.findByText("No meals logged yet")).toBeInTheDocument();
    expect(screen.getByText("You need 2000ml for today.")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Add 250ml water"));
    expect(screen.getByText("You need 1750ml for today.")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Add 500ml water"));
    expect(screen.getByText("You need 1250ml for today.")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Remove 250ml water"));
    expect(screen.getByText("You need 1500ml for today.")).toBeInTheDocument();
  });

  it("navigates to /log?q=... when searching from the header food database bar", async () => {
    render(
      <TrackerProvider>
        <TodayPage />
      </TrackerProvider>
    );

    const searchInput = await screen.findByLabelText("Search food database");
    fireEvent.change(searchInput, { target: { value: "Greek Yogurt" } });
    fireEvent.click(screen.getByLabelText("Search food"));

    expect(mockPush).toHaveBeenCalledWith("/log?q=Greek%20Yogurt");
  });

  it("filters dashboard sections with Browse Category pills", async () => {
    render(
      <TrackerProvider>
        <TodayPage />
      </TrackerProvider>
    );

    expect(await screen.findByText("Calorie Intake")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Hydration" })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Hydration$/i }));
    expect(
      screen.getByRole("heading", { name: "Hydration" })
    ).toBeInTheDocument();
    expect(screen.queryByText("Calorie Intake")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^See All$/i }));
    expect(screen.getByText("Calorie Intake")).toBeInTheDocument();
  });
});
