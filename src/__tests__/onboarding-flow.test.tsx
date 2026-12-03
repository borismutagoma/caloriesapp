import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GoalOnboardingOverlay } from "@/components/goal-onboarding-overlay";
import type { WeightUnit } from "@/lib/types";

const mockPush = vi.fn();
const mockSetCustomAvatar = vi.fn();

let mockContextState = {
  authUser: null,
  supabaseReady: true,
  isKnownUser: false,
  isRedoingOnboarding: false,
  weightUnit: "kg" as WeightUnit,
  effectiveAvatarUrl: null as string | null,
  setWeightUnit: vi.fn((u: WeightUnit) => {
    mockContextState.weightUnit = u;
  }),
  setCustomAvatar: mockSetCustomAvatar,
  userProfile: {
    age: 0,
    heightCm: 0,
    currentWeightKg: 0,
    targetWeightKg: 0,
    activityLevel: "",
    primaryGoal: "cut" as const,
    mealFrequency: "",
    sleepHours: "",
    dietaryNotes: "",
    onboardingCompleted: false,
  },
  updateUserProfile: vi.fn(),
  setAiRecommendation: vi.fn(),
  savePendingPlan: vi.fn(),
  applyAiRecommendation: vi.fn(),
  signInWithGoogle: vi.fn(),
  signInWithEmail: vi.fn(),
  signUpWithEmail: vi.fn(),
  signOut: vi.fn(),
  cancelRedoOnboarding: vi.fn(),
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock("@/context/tracker-context", () => ({
  useTracker: () => mockContextState,
}));

describe("GoalOnboardingOverlay (6-step Figma Assessment)", () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockSetCustomAvatar.mockReset();
    mockContextState = {
      ...mockContextState,
      isKnownUser: false,
      authUser: null,
      isRedoingOnboarding: false,
      weightUnit: "kg",
      effectiveAvatarUrl: null,
    };
  });

  it("walks through all 6 Figma Assessment steps with zero pre-selected choices or prefilled inputs, saves picked avatar, and submits structured profile to calculate-goals", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: "complete",
        extracted_profile: {
          age: 23,
          heightCm: 180,
          currentWeightKg: 80,
          targetWeightKg: 75,
          activityLevel: "Active Athlete / Gym (3–4x/wk)",
          primaryGoal: "cut",
          mealFrequency: "3 Classic Meals",
          sleepHours: "7–8 hrs (Optimal)",
          dietaryNotes: "",
        },
        daily_calories: 2250,
        protein_g: 165,
        carbs_g: 230,
        fat_g: 70,
        estimated_weekly_change_kg: -0.4,
        meal_split_advice: "Split into 3 balanced ~750 kcal meals.",
        ai_rationale: "Steady deficit with high protein for recovery.",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    try {
      render(<GoalOnboardingOverlay />);

      expect(screen.getByText("Let's build your plan")).toBeInTheDocument();
      fireEvent.click(screen.getByText("Start Guided Setup"));

      // Step 1 of 6: Primary Goal (unselected)
      expect(screen.getByText("1 of 6")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /continue/i })).toBeDisabled();
      fireEvent.click(screen.getByText("Lose Fat / Lean Out"));
      fireEvent.click(screen.getByRole("button", { name: /continue/i }));

      // Step 2 of 6: Figma Age Vertical Wheel (starts blank "")
      expect(screen.getByText("2 of 6")).toBeInTheDocument();
      expect(
        (screen.getByLabelText("Age (yrs)") as HTMLInputElement).value
      ).toBe("");
      expect(screen.getByRole("button", { name: /continue/i })).toBeDisabled();
      fireEvent.click(screen.getByLabelText("Select age 23"));
      expect(
        (screen.getByLabelText("Age (yrs)") as HTMLInputElement).value
      ).toBe("23");
      fireEvent.click(screen.getByRole("button", { name: /continue/i }));

      // Step 3 of 6: Pulse Orange Weight & Height Ruler (all 3 inputs blank)
      expect(screen.getByText("3 of 6")).toBeInTheDocument();
      expect((screen.getByLabelText("Height") as HTMLInputElement).value).toBe(
        ""
      );
      expect(
        (screen.getByLabelText("Current Weight") as HTMLInputElement).value
      ).toBe("");
      expect(
        (screen.getByLabelText(/Target Weight/i) as HTMLInputElement).value
      ).toBe("");
      expect(screen.getByRole("button", { name: /continue/i })).toBeDisabled();

      fireEvent.change(screen.getByLabelText("Current Weight"), {
        target: { value: "80" },
      });
      fireEvent.change(screen.getByLabelText("Height"), {
        target: { value: "180" },
      });
      fireEvent.change(screen.getByLabelText(/Target Weight/i), {
        target: { value: "75" },
      });
      fireEvent.click(screen.getByRole("button", { name: /continue/i }));

      // Step 4 of 6: Curved Arc Fitness Level Gauge (unselected)
      expect(screen.getByText("4 of 6")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /continue/i })).toBeDisabled();
      fireEvent.click(screen.getByText(/Somewhat Athletic/i));
      fireEvent.click(screen.getByRole("button", { name: /continue/i }));

      // Step 5 of 6: Meals & Sleep Rhythm (both unselected)
      expect(screen.getByText("5 of 6")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /continue/i })).toBeDisabled();
      fireEvent.click(screen.getByText(/3 Classic Meals/i));
      expect(screen.getByRole("button", { name: /continue/i })).toBeDisabled();
      fireEvent.click(screen.getByText(/7–8 hrs/i));
      fireEvent.click(screen.getByRole("button", { name: /continue/i }));

      // Step 6 of 6: Select your Avatar (Figma 10:2960) & submit
      expect(screen.getByText("6 of 6")).toBeInTheDocument();
      expect(screen.getByText("Select your Avatar")).toBeInTheDocument();
      fireEvent.click(screen.getByLabelText("Choose Beanie Wolf"));
      expect(mockSetCustomAvatar).toHaveBeenCalledWith(
        "/avatars/avatar-wolf.png"
      );

      const buildBtn = screen.getByRole("button", {
        name: /build my custom blueprint/i,
      });
      expect(buildBtn).not.toBeDisabled();
      fireEvent.click(buildBtn);

      // Transitions cleanly to the Blueprint screen with exact structured payload
      expect(await screen.findByText("Your Custom Plan")).toBeInTheDocument();
      expect(screen.getByText("2,250")).toBeInTheDocument();

      const [, init] = fetchMock.mock.calls[0];
      const sentBody = JSON.parse(init.body as string);
      expect(sentBody).toMatchObject({
        mode: "form",
        profile: {
          age: 23,
          heightCm: 180,
          currentWeightKg: 80,
          targetWeightKg: 75,
          primaryGoal: "cut",
          activityLevel: "Active Athlete / Gym (3–4x/wk)",
          mealFrequency: "3 Classic Meals",
          sleepHours: "7–8 hrs (Optimal)",
        },
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("supports Fast AI Mode entry and displays conversational follow-up when API returns needs_info", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: "needs_info",
        follow_up_question: "What is your current height and weight?",
        missing_fields: ["height", "current_weight"],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    try {
      render(<GoalOnboardingOverlay />);

      fireEvent.click(screen.getByText(/Fast AI Mode/i));
      const input = screen.getByLabelText("Tell us about yourself");
      fireEvent.change(input, {
        target: { value: "I want to lose fat and get leaner." },
      });

      fireEvent.click(screen.getByLabelText("Submit goals"));

      expect(
        await screen.findByText("What is your current height and weight?")
      ).toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("lands returning signed-out users directly on the Sign-In screen", () => {
    mockContextState = {
      ...mockContextState,
      isKnownUser: true,
    };

    render(<GoalOnboardingOverlay />);

    expect(screen.getByText("Sign In To CaloriePulse")).toBeInTheDocument();
    expect(screen.getByText("Continue with Google")).toBeInTheDocument();
    expect(screen.queryByText("Start Guided Setup")).not.toBeInTheDocument();
  });
});
