import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AccountPage from "@/app/account/page";
import GoalsPage from "@/app/goals/page";
import TodayPage from "@/app/page";
import WeightPage from "@/app/weight/page";
import { computeCalloutPositions } from "@/components/food-scanner-modal";
import { RecipeCard } from "@/components/kitchen-ai-panel";
import { TrackerProvider } from "@/context/tracker-context";
import { searchEuRestaurants } from "@/lib/eu-restaurants";
import { getMessages, TRANSLATIONS } from "@/lib/i18n";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/account",
}));

vi.mock("@/lib/supabase/config", () => ({
  isSupabaseConfigured: () => false,
}));

vi.mock("@/lib/supabase/client", () => ({
  getSupabaseBrowserClient: () => null,
}));

describe("CaloriePulse v2 — Core Helpers (EU Restaurants, Spatial Callouts, i18n)", () => {
  it("finds official European restaurant chains and menu items accurately", () => {
    const pokawa = searchEuRestaurants("pokawa saumon");
    expect(pokawa.length).toBeGreaterThan(0);
    expect(pokawa[0]).toMatchObject({
      chain: "Pokawa",
      source: "official",
    });

    const otacos = searchEuRestaurants("o'tacos");
    expect(otacos.length).toBe(1);
    expect(otacos[0].calories).toBeGreaterThan(500);

    const bigMac = searchEuRestaurants("big mac");
    expect(bigMac[0].chain).toBe("McDonald's EU");
  });

  it("places Cal-AI spatial callout badges cleanly on left and right sides based on anchorX", () => {
    const pins = [
      {
        id: "1",
        name: "Lettuce",
        grams: 90,
        kcal: 15,
        protein: 1,
        carbs: 3,
        fat: 0,
        anchorX: 28,
        anchorY: 42,
        baseGrams: 90,
        baseKcal: 15,
        baseProtein: 1,
        baseCarbs: 3,
        baseFat: 0,
      },
      {
        id: "2",
        name: "Parmesan",
        grams: 25,
        kcal: 105,
        protein: 9,
        carbs: 1,
        fat: 7,
        anchorX: 72,
        anchorY: 45,
        baseGrams: 25,
        baseKcal: 105,
        baseProtein: 9,
        baseCarbs: 1,
        baseFat: 7,
      },
    ];

    const layout = computeCalloutPositions(pins);
    expect(layout[0].side).toBe("left");
    expect(layout[1].side).toBe("right");
    expect(layout[0].pillX).toBeLessThan(50);
    expect(layout[1].pillX).toBeGreaterThan(50);
  });

  it("maintains full key parity between English and French translation dictionaries", () => {
    const enKeys = Object.keys(TRANSLATIONS.en.account).sort();
    const frKeys = Object.keys(TRANSLATIONS.fr.account).sort();
    expect(frKeys).toEqual(enKeys);
    expect(getMessages("fr").nav.today).toBe("Aujourd'hui");
    expect(getMessages("en").nav.today).toBe("Today");
  });
});

describe("CaloriePulse v2 — Interactive Editing, Language Switch & Meal Reminders", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem(
      "caloriepulse_state_v1",
      JSON.stringify({
        meals: [],
        weights: [
          { id: "w-1", date: "2026-12-01", label: "Dec 1", weightKg: 81.0 },
          { id: "w-2", date: "2026-12-03", label: "Dec 3", weightKg: 80.2 },
        ],
        goals: {
          dailyCalories: 2200,
          dailyProtein: 160,
          dailyCarbs: 220,
          dailyFat: 70,
          goalWeightKg: 75,
        },
        userProfile: {
          gender: "male",
          age: 26,
          heightCm: 178,
          currentWeightKg: 80.2,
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

  it("allows editing and deleting weigh-ins on WeightPage with live trend recalculation", async () => {
    render(
      <TrackerProvider>
        <WeightPage />
      </TrackerProvider>
    );

    fireEvent.click(screen.getByLabelText("Edit weigh-in for Dec 3"));
    expect(
      screen.getByRole("dialog", { name: "Edit Weigh-In" })
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Weight \(kg\)/i), {
      target: { value: "79.4" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save Weigh-In/i }));

    await waitFor(() => {
      expect(screen.getByText("79.4 kg")).toBeInTheDocument();
    });

    // Now delete Dec 1 weigh-in
    fireEvent.click(screen.getByLabelText("Edit weigh-in for Dec 1"));
    fireEvent.click(screen.getByRole("button", { name: /^Delete$/i }));
    await waitFor(() => {
      expect(
        screen.queryByLabelText("Edit weigh-in for Dec 1")
      ).not.toBeInTheDocument();
    });
  });

  it("allows manually editing daily calories, protein, carbs, fat, and target weight on GoalsPage", async () => {
    render(
      <TrackerProvider>
        <GoalsPage />
      </TrackerProvider>
    );

    fireEvent.click(screen.getByLabelText("Edit daily targets manually"));
    expect(
      screen.getByRole("dialog", { name: "Manual Daily Targets" })
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Daily Calories (kcal)"), {
      target: { value: "2450" },
    });
    fireEvent.change(screen.getByLabelText(/Protein \(g\)/i), {
      target: { value: "185" },
    });
    fireEvent.change(screen.getByLabelText(/Carbs \(g\)/i), {
      target: { value: "260" },
    });
    fireEvent.change(screen.getByLabelText(/Fat \(g\)/i), {
      target: { value: "74" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Save Targets/i }));

    await waitFor(() => {
      expect(screen.getAllByText("2,450").length).toBeGreaterThan(0);
      expect(screen.getByText("260g")).toBeInTheDocument();
      expect(screen.getByText("74g")).toBeInTheDocument();
    });
  });

  it("switches language between English & French and configures Meal Reminders in AccountPage", async () => {
    render(
      <TrackerProvider>
        <AccountPage />
      </TrackerProvider>
    );

    // Switch language to French
    fireEvent.click(screen.getByRole("button", { name: "FR" }));
    await waitFor(() => {
      expect(document.documentElement.lang).toBe("fr");
      expect(screen.getByText("Paramètres du compte")).toBeInTheDocument();
    });

    // Open Meal Reminders accordion and enable reminders + adjust time
    fireEvent.click(screen.getByText("Rappels de repas"));
    const switchBtn = screen.getByRole("switch", {
      name: "Enable Meal Reminders",
    });
    expect(switchBtn).toHaveAttribute("aria-checked", "false");
    fireEvent.click(switchBtn);
    await waitFor(() => {
      expect(switchBtn).toHaveAttribute("aria-checked", "true");
    });

    fireEvent.change(screen.getByLabelText("Breakfast reminder time"), {
      target: { value: "07:45" },
    });
    expect(
      (screen.getByLabelText("Breakfast reminder time") as HTMLInputElement)
        .value
    ).toBe("07:45");

    // Theme picker renders as a clean vertical list without color swatch circles
    const themeList = screen.getByRole("radiogroup", { name: "App Theme" });
    expect(themeList).toBeInTheDocument();
    expect(themeList.querySelectorAll('[style*="background-color"]').length).toBe(
      0
    );
  });

  it("supports 1-tap Daily Meal Prep Checklist check/uncheck and Log All on TodayPage", async () => {
    window.localStorage.setItem(
      "caloriepulse_state_v1",
      JSON.stringify({
        meals: [],
        presets: [
          {
            id: "prep-1",
            name: "Milk, Bread & Eggs",
            category: "Breakfast",
            calories: 450,
            protein: 28,
            carbs: 46,
            fat: 16,
          },
          {
            id: "prep-2",
            name: "Chicken & Rice Prep",
            category: "Lunch",
            calories: 650,
            protein: 52,
            carbs: 72,
            fat: 14,
          },
        ],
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
          activityLevel: "Active",
          primaryGoal: "cut",
          mealFrequency: "3 Classic Meals",
          sleepHours: "7–8 hrs",
          dietaryNotes: "",
          onboardingCompleted: true,
        },
        aiRecommendation: null,
      })
    );

    render(
      <TrackerProvider>
        <TodayPage />
      </TrackerProvider>
    );

    expect(screen.getByText("Daily Meal Prep")).toBeInTheDocument();
    expect(screen.getByText("0/2")).toBeInTheDocument();

    // Check off Breakfast prep with 1 tap -> immediately logs 450 kcal & updates badge
    fireEvent.click(screen.getByLabelText("Check off Milk, Bread & Eggs"));
    await waitFor(() => {
      expect(screen.getByText("1/2")).toBeInTheDocument();
      expect(screen.getByText("Eat 1,750 kcal left.")).toBeInTheDocument();
    });

    // Verify smart ingredient emblem matched egg, bread, milk!
    const mealEmblem = screen.getAllByRole("img", {
      name: "Milk, Bread & Eggs",
    })[0];
    expect(mealEmblem.getAttribute("data-emblems")).toBe("egg,bread,milk");

    // Tap "Log All" -> logs remaining Chicken & Rice Prep (450 + 650 = 1100 -> 1100 left)
    fireEvent.click(screen.getByRole("button", { name: /Log All/i }));
    await waitFor(() => {
      expect(screen.getByText("2/2")).toBeInTheDocument();
      expect(screen.getByText("Eat 1,100 kcal left.")).toBeInTheDocument();
    });

    // Unchecking removes the logged meal cleanly
    fireEvent.click(screen.getByLabelText("Uncheck Milk, Bread & Eggs"));
    await waitFor(() => {
      expect(screen.getByText("1/2")).toBeInTheDocument();
      expect(screen.getByText("Eat 1,550 kcal left.")).toBeInTheDocument();
    });
  });

  it("renders exact gram ingredient portions and goal-fit percentages on Kitchen AI RecipeCard", () => {
    render(
      <RecipeCard
        recipe={{
          name: "High-Protein Chicken Rice Bowl",
          category: "Lunch",
          prep_minutes: 20,
          calories: 640,
          protein: 56,
          carbs: 68,
          fat: 14,
          goal_fit_summary: "Lean cut portion with high satiety",
          ingredients: [
            {
              name: "Chicken Breast",
              grams: 180,
              amount_label: "180g",
              calories: 297,
              protein: 50,
              carbs: 0,
              fat: 6,
            },
            {
              name: "Cooked Basmati Rice",
              grams: 160,
              amount_label: "160g",
              calories: 210,
              protein: 4,
              carbs: 46,
              fat: 1,
            },
          ],
          ingredients_used: ["180g Chicken Breast", "160g Cooked Basmati Rice"],
          steps: ["Sear chicken 6 min", "Serve over warm rice"],
        }}
        dailyCalories={2000}
        dailyProtein={160}
        isFr={false}
        justLogged={false}
        justSavedPrep={false}
        onLog={vi.fn()}
        onSavePrep={vi.fn()}
      />
    );

    expect(screen.getByText("Chicken Breast")).toBeInTheDocument();
    expect(screen.getByText("180g")).toBeInTheDocument();
    expect(screen.getByText("Cooked Basmati Rice")).toBeInTheDocument();
    expect(screen.getByText("160g")).toBeInTheDocument();
    expect(screen.getByText(/32% daily kcal · 35% protein/i)).toBeInTheDocument();
  });
});
