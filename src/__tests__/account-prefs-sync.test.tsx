import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  buildAuthMetadataPrefs,
  DEFAULT_USER_PREFS,
  extractPrefsFromMetadata,
  extractPrefsFromProfileRow,
  mergeSyncedPrefs,
} from "@/lib/account-prefs";

// Mock Supabase client & config for end-to-end TrackerProvider cross-device sync test
const mockUpdateUser = vi.fn();
const mockGetUser = vi.fn();
const mockGetSession = vi.fn();
const mockOnAuthStateChange = vi.fn();
const mockProfileMaybeSingle = vi.fn();
const mockProfileUpdateEq = vi.fn();
const mockMealsOrder = vi.fn();
const mockWeightsLimit = vi.fn();

const mockSupabaseClient = {
  auth: {
    getSession: mockGetSession,
    getUser: mockGetUser,
    updateUser: mockUpdateUser,
    onAuthStateChange: mockOnAuthStateChange,
    signOut: vi.fn().mockResolvedValue({ error: null }),
  },
  from: vi.fn((table: string) => {
    if (table === "profiles") {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: mockProfileMaybeSingle,
          }),
        }),
        update: (payload: Record<string, unknown>) => ({
          eq: (col: string, val: string) =>
            mockProfileUpdateEq(payload, col, val),
        }),
        upsert: vi.fn().mockResolvedValue({ error: null }),
      };
    }
    if (table === "meal_logs") {
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              order: mockMealsOrder,
            }),
          }),
        }),
      };
    }
    if (table === "weight_logs") {
      return {
        select: () => ({
          eq: () => ({
            order: () => ({
              limit: mockWeightsLimit,
            }),
          }),
        }),
      };
    }
    return {};
  }),
};

vi.mock("@/lib/supabase/config", () => ({
  isSupabaseConfigured: () => true,
}));

vi.mock("@/lib/supabase/client", () => ({
  getSupabaseBrowserClient: () => mockSupabaseClient,
}));

import { TrackerProvider, useTracker } from "@/context/tracker-context";

function SettingsHarness() {
  const {
    isLoaded,
    theme,
    weightUnit,
    hydrationGoalMl,
    effectiveAvatarUrl,
    setTheme,
    setCustomAvatar,
    setWeightUnit,
    updateHydrationGoal,
  } = useTracker();

  return (
    <div>
      <span data-testid="loaded">{String(isLoaded)}</span>
      <span data-testid="theme">{theme}</span>
      <span data-testid="unit">{weightUnit}</span>
      <span data-testid="water-goal">{hydrationGoalMl}</span>
      <span data-testid="avatar">{effectiveAvatarUrl ?? "none"}</span>
      <button type="button" onClick={() => setTheme("midnight")}>
        Set Midnight
      </button>
      <button
        type="button"
        onClick={() => setCustomAvatar("/avatars/avatar-athlete-2.png")}
      >
        Set Preset Avatar
      </button>
      <button type="button" onClick={() => setWeightUnit("lbs")}>
        Set Lbs
      </button>
      <button type="button" onClick={() => updateHydrationGoal(2750)}>
        Set Water 2750
      </button>
    </div>
  );
}

describe("account-prefs pure helpers", () => {
  it("restores preferences from Supabase Auth user_metadata even without profiles columns", () => {
    const merged = mergeSyncedPrefs({
      profileRow: {
        id: "user-1",
        daily_calories: 2200,
        // Notice: app_theme / custom_avatar_url columns not yet migrated
      },
      userMetadata: {
        avatar_url: "https://lh3.googleusercontent.com/google-default.jpg",
        caloriepulse_prefs: {
          theme: "dark",
          weightUnit: "lbs",
          hydrationGoalMl: 2500,
          customAvatarUrl: "/avatars/avatar-athlete-3.png",
        },
      },
      localPrefs: null,
    });

    expect(merged.hasCloudPrefs).toBe(true);
    expect(merged.prefs).toEqual({
      theme: "dark",
      weightUnit: "lbs",
      hydrationGoalMl: 2500,
      customAvatarUrl: "/avatars/avatar-athlete-3.png",
    });
  });

  it("prefers custom uploaded avatar from profiles table while keeping JWT metadata compact", () => {
    const bigDataUri = `data:image/jpeg;base64,${"A".repeat(2500)}`;
    const authPayload = buildAuthMetadataPrefs({
      theme: "midnight",
      weightUnit: "kg",
      hydrationGoalMl: 3000,
      customAvatarUrl: bigDataUri,
    });

    // Large data URI is omitted from JWT metadata to avoid cookie bloat
    expect(authPayload.customAvatarUrl).toBeNull();
    expect(authPayload.hasCustomUploadedAvatar).toBe(true);
    expect(authPayload.theme).toBe("midnight");

    // When hydrated on Device B, profiles.custom_avatar_url supplies the uploaded photo
    const merged = mergeSyncedPrefs({
      profileRow: {
        app_theme: "midnight",
        custom_avatar_url: bigDataUri,
        weight_unit: "kg",
        hydration_goal_ml: 3000,
      },
      userMetadata: {
        caloriepulse_prefs: authPayload,
      },
      localPrefs: null,
    });

    expect(merged.prefs.customAvatarUrl).toBe(bigDataUri);
    expect(merged.prefs.theme).toBe("midnight");
    expect(merged.prefs.hydrationGoalMl).toBe(3000);
  });

  it("ignores null profile columns (after SQL migration) so metadata prefs are never reset to light", () => {
    expect(
      extractPrefsFromProfileRow({
        app_theme: null,
        custom_avatar_url: null,
        weight_unit: null,
        hydration_goal_ml: null,
      })
    ).toBeNull();

    const merged = mergeSyncedPrefs({
      profileRow: {
        app_theme: null,
        custom_avatar_url: null,
        weight_unit: null,
        hydration_goal_ml: null,
      },
      userMetadata: {
        caloriepulse_prefs: {
          theme: "dark",
          customAvatarUrl: "/avatars/avatar-athlete-1.png",
        },
      },
      localPrefs: null,
    });

    expect(merged.prefs.theme).toBe("dark");
    expect(merged.prefs.customAvatarUrl).toBe("/avatars/avatar-athlete-1.png");
  });

  it("flags local-only prefs for one-time cloud backfill when cloud has no prefs yet", () => {
    const merged = mergeSyncedPrefs({
      profileRow: { id: "u1" },
      userMetadata: {},
      localPrefs: {
        ...DEFAULT_USER_PREFS,
        theme: "dark",
        customAvatarUrl: "/avatars/avatar-athlete-4.svg",
      },
    });

    expect(merged.hasCloudPrefs).toBe(false);
    expect(merged.shouldBackfillCloud).toBe(true);
    expect(merged.prefs.theme).toBe("dark");
    expect(merged.prefs.customAvatarUrl).toBe("/avatars/avatar-athlete-4.svg");
  });

  it("extractPrefsFromMetadata ignores invalid values gracefully", () => {
    expect(
      extractPrefsFromMetadata({
        caloriepulse_prefs: { theme: "neon", hydrationGoalMl: 10 },
      })
    ).toBeNull();
  });
});

describe("TrackerProvider cross-device account settings sync", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
    mockUpdateUser.mockResolvedValue({ data: { user: null }, error: null });
    mockProfileUpdateEq.mockResolvedValue({ error: null });
    mockMealsOrder.mockResolvedValue({ data: [], error: null });
    mockWeightsLimit.mockResolvedValue({ data: [], error: null });
    mockOnAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } },
    });
  });

  it("hydrates theme, avatar, weight unit, and water goal on a brand-new device with empty localStorage", async () => {
    const cloudUser = {
      id: "user-cross-device-1",
      email: "boris@example.com",
      app_metadata: { provider: "google" },
      user_metadata: {
        full_name: "Boris",
        avatar_url: "https://lh3.googleusercontent.com/google-photo.jpg",
        caloriepulse_prefs: {
          theme: "dark",
          weightUnit: "lbs",
          hydrationGoalMl: 2750,
          customAvatarUrl: "/avatars/avatar-athlete-2.png",
        },
      },
    };

    mockGetSession.mockResolvedValue({ data: { session: { user: cloudUser } } });
    mockGetUser.mockResolvedValue({ data: { user: cloudUser }, error: null });
    mockProfileMaybeSingle.mockResolvedValue({
      data: {
        id: cloudUser.id,
        age: 26,
        height_cm: 180,
        current_weight_kg: 80,
        target_weight_kg: 76,
        activity_level: "Active",
        primary_goal: "cut",
        daily_calories: 2200,
        protein_g: 170,
        carbs_g: 210,
        fat_g: 70,
        onboarding_completed: true,
      },
      error: null,
    });

    render(
      <TrackerProvider>
        <SettingsHarness />
      </TrackerProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("loaded")).toHaveTextContent("true");
    });

    // Device B (empty localStorage) immediately receives Device A's saved account settings
    expect(screen.getByTestId("theme")).toHaveTextContent("dark");
    expect(screen.getByTestId("unit")).toHaveTextContent("lbs");
    expect(screen.getByTestId("water-goal")).toHaveTextContent("2750");
    expect(screen.getByTestId("avatar")).toHaveTextContent(
      "/avatars/avatar-athlete-2.png"
    );
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("pushes theme, avatar, unit, and hydration goal updates to Supabase Auth + profiles", async () => {
    const signedInUser = {
      id: "user-sync-write-1",
      email: "boris@example.com",
      app_metadata: { provider: "email" },
      user_metadata: {},
    };

    mockGetSession.mockResolvedValue({
      data: { session: { user: signedInUser } },
    });
    mockGetUser.mockResolvedValue({
      data: { user: signedInUser },
      error: null,
    });
    mockProfileMaybeSingle.mockResolvedValue({
      data: {
        id: signedInUser.id,
        onboarding_completed: true,
        daily_calories: 2000,
        protein_g: 150,
        target_weight_kg: 75,
      },
      error: null,
    });

    render(
      <TrackerProvider>
        <SettingsHarness />
      </TrackerProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("loaded")).toHaveTextContent("true");
    });

    fireEvent.click(screen.getByRole("button", { name: "Set Midnight" }));
    fireEvent.click(screen.getByRole("button", { name: "Set Preset Avatar" }));
    fireEvent.click(screen.getByRole("button", { name: "Set Lbs" }));
    fireEvent.click(screen.getByRole("button", { name: "Set Water 2750" }));

    await waitFor(() => {
      expect(mockUpdateUser).toHaveBeenCalled();
      expect(mockProfileUpdateEq).toHaveBeenCalled();
    });

    // Latest call preserves ALL 4 updated preferences (no stale-closure clobbering)
    const lastAuthCall =
      mockUpdateUser.mock.calls[mockUpdateUser.mock.calls.length - 1][0];
    expect(lastAuthCall.data.caloriepulse_prefs).toMatchObject({
      theme: "midnight",
      customAvatarUrl: "/avatars/avatar-athlete-2.png",
      weightUnit: "lbs",
      hydrationGoalMl: 2750,
    });

    const lastProfileCall =
      mockProfileUpdateEq.mock.calls[mockProfileUpdateEq.mock.calls.length - 1];
    expect(lastProfileCall[0]).toEqual({
      app_theme: "midnight",
      custom_avatar_url: "/avatars/avatar-athlete-2.png",
      weight_unit: "lbs",
      hydration_goal_ml: 2750,
    });
    expect(lastProfileCall[1]).toBe("id");
    expect(lastProfileCall[2]).toBe("user-sync-write-1");
  });
});
