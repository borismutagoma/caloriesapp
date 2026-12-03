import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AccountPage from "@/app/account/page";
import { TrackerProvider } from "@/context/tracker-context";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/lib/supabase/config", () => ({
  isSupabaseConfigured: () => false,
}));

vi.mock("@/lib/supabase/client", () => ({
  getSupabaseBrowserClient: () => null,
}));

describe("AccountPage — Theme Picker, Avatar Picker & Preferences", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
    document.documentElement.classList.remove("dark");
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
          goalWeightKg: 75,
        },
        userProfile: {
          age: 28,
          heightCm: 178,
          currentWeightKg: 79.2,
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

  it("switches between Sandow Light, Sandow Dark, and Midnight Pro themes and updates document root", async () => {
    render(
      <TrackerProvider>
        <AccountPage />
      </TrackerProvider>
    );

    expect(await screen.findByText("Account Settings")).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);

    // Switch via Dark Mode toggle -> dark
    fireEvent.click(screen.getByRole("switch", { name: /Toggle Dark Mode/i }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    // Switch to Midnight Pro theme card
    fireEvent.click(screen.getByRole("button", { name: /Midnight Pro/i }));
    expect(document.documentElement.dataset.theme).toBe("midnight");
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    // Switch back to Sandow Light
    fireEvent.click(screen.getByRole("button", { name: /Sandow Light/i }));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("opens the Profile Avatar picker, chooses a premade avatar, and updates unit & hydration prefs", async () => {
    render(
      <TrackerProvider>
        <AccountPage />
      </TrackerProvider>
    );

    expect(await screen.findByText("79.2 kg")).toBeInTheDocument();

    // Open Profile Avatar picker and select Runner Bear
    fireEvent.click(screen.getByLabelText("Change profile avatar"));
    fireEvent.click(screen.getByLabelText("Choose Runner Bear"));

    const headerAvatar = screen.getByAltText("Guest") as HTMLImageElement;
    expect(headerAvatar.getAttribute("src")).toBe("/avatars/avatar-bear.jpg");

    // Toggle kg -> lbs and adjust water goal
    fireEvent.click(screen.getByRole("button", { name: /^lbs$/i }));
    expect(screen.getByText("174.6 lbs")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Increase water goal by 250ml"));
    expect(screen.getByText("2250 ml / day")).toBeInTheDocument();
  });
});
