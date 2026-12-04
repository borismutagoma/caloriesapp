"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { User } from "@supabase/supabase-js";
import {
  DEFAULT_HYDRATION_GOAL_ML,
  DEFAULT_REMINDERS_CONFIG,
  DEFAULT_USER_PREFS,
  type UserPrefs,
  buildAuthMetadataPrefs,
  clampHydrationGoalMl,
  mergeSyncedPrefs,
  sanitizeReminders,
  sanitizeUserPrefs,
} from "@/lib/account-prefs";
import { detectBrowserLocale } from "@/lib/i18n";
import {
  computeWeightSeries,
  EMPTY_GOALS,
  EMPTY_USER_PROFILE,
} from "@/lib/mock-data";
import { THEME_CSS_VARS } from "@/lib/media-catalog";
import { resolveStatusBarColor } from "@/lib/pwa-utils";
import {
  clampHydrationMl,
  resolveLatestWeightKg,
  upsertWeightEntry,
} from "@/lib/nutrition-utils";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type {
  AiGoalRecommendation,
  AppLocale,
  AppTheme,
  AuthUserInfo,
  MealCategory,
  MealEntry,
  MealIngredient,
  MealPreset,
  MealRemindersConfig,
  PrimaryGoal,
  UserGoals,
  UserProfile,
  WeightChartPoint,
  WeightEntry,
  WeightUnit,
} from "@/lib/types";

const STORAGE_KEY = "caloriepulse_state_v1";
const PENDING_PLAN_KEY = "caloriepulse_pending_plan_v1";
const USER_PRESETS_PREFIX = "caloriepulse_presets_v1_";
const USER_PREFS_PREFIX = "caloriepulse_prefs_v1_";
const USER_HYDRATION_PREFIX = "caloriepulse_hydration_v1_";
const KNOWN_USER_KEY = "caloriepulse_known_user_v1";

interface PersistedState {
  meals: MealEntry[];
  weights: WeightEntry[];
  goals: UserGoals;
  presets?: MealPreset[];
  userProfile?: UserProfile;
  aiRecommendation?: AiGoalRecommendation | null;
}

interface AddMealInput {
  name: string;
  category: MealEntry["category"];
  calories: number;
  protein: number;
  carbs?: number;
  fat?: number;
  ingredients?: MealIngredient[];
}

interface AddPresetInput {
  name: string;
  category: MealPreset["category"];
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  ingredients?: MealIngredient[];
}

interface TrackerContextValue {
  isLoaded: boolean;
  supabaseReady: boolean;
  isKnownUser: boolean;
  isRedoingOnboarding: boolean;
  authUser: AuthUserInfo | null;
  meals: MealEntry[];
  presets: MealPreset[];
  weights: WeightEntry[];
  weightSeries: WeightChartPoint[];
  goals: UserGoals;
  userProfile: UserProfile;
  aiRecommendation: AiGoalRecommendation | null;
  totals: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  hydrationMl: number;
  hydrationGoalMl: number;
  weightUnit: WeightUnit;
  theme: AppTheme;
  locale: AppLocale;
  reminders: MealRemindersConfig;
  customAvatarUrl: string | null;
  effectiveAvatarUrl: string | null;
  addHydration: (deltaMl: number) => void;
  updateHydrationGoal: (goalMl: number) => void;
  setWeightUnit: (unit: WeightUnit) => void;
  setTheme: (next: AppTheme) => void;
  setLocale: (next: AppLocale) => void;
  updateReminders: (next: MealRemindersConfig) => void;
  setCustomAvatar: (url: string | null) => void;
  addMeal: (meal: AddMealInput) => void;
  updateMeal: (
    id: string,
    patch: Partial<
      Pick<
        MealEntry,
        "name" | "category" | "calories" | "protein" | "carbs" | "fat" | "ingredients"
      >
    >
  ) => void;
  deleteMeal: (id: string) => void;
  addPreset: (preset: AddPresetInput) => void;
  deletePreset: (id: string) => void;
  togglePrepMealForToday: (preset: MealPreset) => "added" | "removed";
  logWeight: (weightKg: number, date?: string) => void;
  updateWeight: (
    originalDate: string,
    nextWeightKg: number,
    nextDate?: string
  ) => void;
  deleteWeight: (date: string) => void;
  updateGoals: (nextGoals: UserGoals) => void;
  updateUserProfile: (patch: Partial<UserProfile>) => void;
  setAiRecommendation: (rec: AiGoalRecommendation | null) => void;
  savePendingPlan: (rec: AiGoalRecommendation) => void;
  applyAiRecommendation: (rec: AiGoalRecommendation) => void;
  signInWithGoogle: () => Promise<{ error?: string }>;
  signInWithEmail: (
    email: string,
    password: string
  ) => Promise<{ error?: string }>;
  signUpWithEmail: (
    email: string,
    password: string
  ) => Promise<{ error?: string; needsConfirmation?: boolean }>;
  signOut: () => Promise<void>;
  resetOnboarding: () => void;
  cancelRedoOnboarding: () => void;
  resetFirstLaunch: () => void;
}

const TrackerContext = createContext<TrackerContextValue | null>(null);

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatCurrentTime(): string {
  const now = new Date();
  return now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function formatTimeFromIso(isoTimestamp?: string | null): string {
  if (!isoTimestamp) return formatCurrentTime();
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return formatCurrentTime();
  return dt.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function formatDateLabel(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(year, (month ?? 1) - 1, day ?? 1);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function mapSupabaseUser(user: User | null): AuthUserInfo | null {
  if (!user) return null;
  const meta = user.user_metadata ?? {};
  return {
    id: user.id,
    email: user.email ?? "",
    fullName:
      (typeof meta.full_name === "string" && meta.full_name) ||
      (typeof meta.name === "string" && meta.name) ||
      null,
    avatarUrl:
      (typeof meta.avatar_url === "string" && meta.avatar_url) ||
      (typeof meta.picture === "string" && meta.picture) ||
      null,
    provider:
      typeof user.app_metadata?.provider === "string"
        ? user.app_metadata.provider
        : null,
  };
}

function readStoredState(): PersistedState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (
      Array.isArray(parsed.meals) &&
      Array.isArray(parsed.weights) &&
      parsed.goals &&
      typeof parsed.goals.dailyCalories === "number" &&
      typeof parsed.goals.dailyProtein === "number" &&
      typeof parsed.goals.goalWeightKg === "number"
    ) {
      return {
        meals: parsed.meals,
        weights: parsed.weights,
        goals: parsed.goals,
        presets: Array.isArray(parsed.presets) ? parsed.presets : undefined,
        userProfile:
          parsed.userProfile &&
          typeof parsed.userProfile.onboardingCompleted === "boolean"
            ? { ...EMPTY_USER_PROFILE, ...parsed.userProfile }
            : undefined,
        aiRecommendation: parsed.aiRecommendation ?? null,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function readUserPresets(userId: string): MealPreset[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(`${USER_PRESETS_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MealPreset[]) : [];
  } catch {
    return [];
  }
}

function writeUserPresets(userId: string, nextPresets: MealPreset[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${USER_PRESETS_PREFIX}${userId}`,
      JSON.stringify(nextPresets)
    );
  } catch {
    // ignore
  }
}

function readUserPrefs(scopeKey: string): UserPrefs | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(`${USER_PREFS_PREFIX}${scopeKey}`);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<UserPrefs>;
    return sanitizeUserPrefs(parsed);
  } catch {
    return null;
  }
}

function writeUserPrefs(scopeKey: string, prefs: UserPrefs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${USER_PREFS_PREFIX}${scopeKey}`,
      JSON.stringify(prefs)
    );
  } catch {
    // ignore
  }
}

function readDailyHydration(scopeKey: string, dateIso: string): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(
      `${USER_HYDRATION_PREFIX}${scopeKey}_${dateIso}`
    );
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0;
  } catch {
    return 0;
  }
}

function writeDailyHydration(
  scopeKey: string,
  dateIso: string,
  ml: number
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${USER_HYDRATION_PREFIX}${scopeKey}_${dateIso}`,
      String(Math.max(0, Math.round(ml)))
    );
  } catch {
    // ignore
  }
}

function readPendingPlan(): AiGoalRecommendation | null {
  if (typeof window === "undefined") return null;
  try {
    const raw =
      window.sessionStorage.getItem(PENDING_PLAN_KEY) ??
      window.localStorage.getItem(PENDING_PLAN_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AiGoalRecommendation;
  } catch {
    return null;
  }
}

function clearPendingPlan(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(PENDING_PLAN_KEY);
    window.localStorage.removeItem(PENDING_PLAN_KEY);
  } catch {
    // ignore
  }
}

function markKnownUser(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KNOWN_USER_KEY, "true");
  } catch {
    // ignore
  }
}

function readKnownUser(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(KNOWN_USER_KEY) === "true";
  } catch {
    return false;
  }
}

function clearKnownUser(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KNOWN_USER_KEY);
  } catch {
    // ignore
  }
}

function generateUuid(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function TrackerProvider({ children }: { children: React.ReactNode }) {
  const supabaseReady = isSupabaseConfigured();

  // Zero dummy data anywhere — every array and target starts clean
  const [isLoaded, setIsLoaded] = useState(false);
  const [isKnownUser, setIsKnownUser] = useState(false);
  const [isRedoingOnboarding, setIsRedoingOnboarding] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUserInfo | null>(null);
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [presets, setPresets] = useState<MealPreset[]>([]);
  const [weights, setWeights] = useState<WeightEntry[]>([]);
  const [goals, setGoals] = useState<UserGoals>(EMPTY_GOALS);
  const [userProfile, setUserProfile] =
    useState<UserProfile>(EMPTY_USER_PROFILE);
  const [aiRecommendation, setAiRecommendation] =
    useState<AiGoalRecommendation | null>(null);
  const [hydrationMl, setHydrationMl] = useState(0);
  const [hydrationGoalMl, setHydrationGoalMl] = useState(
    DEFAULT_HYDRATION_GOAL_ML
  );
  const [weightUnit, setWeightUnitState] = useState<WeightUnit>("kg");
  const [theme, setThemeState] = useState<AppTheme>("light");
  const [locale, setLocaleState] = useState<AppLocale>("en");
  const [reminders, setRemindersState] = useState<MealRemindersConfig>(
    DEFAULT_REMINDERS_CONFIG
  );
  const [customAvatarUrl, setCustomAvatarState] = useState<string | null>(null);

  const hasHydratedRef = useRef(false);
  const authUserRef = useRef<AuthUserInfo | null>(null);
  const weightsRef = useRef<WeightEntry[]>([]);
  const userProfileRef = useRef<UserProfile>(EMPTY_USER_PROFILE);
  const aiRecRef = useRef<AiGoalRecommendation | null>(null);
  const prefsRef = useRef<UserPrefs>({ ...DEFAULT_USER_PREFS });

  authUserRef.current = authUser;
  weightsRef.current = weights;
  userProfileRef.current = userProfile;
  aiRecRef.current = aiRecommendation;

  const applyPrefsState = useCallback(
    (nextPrefs: UserPrefs, scopeKey: string) => {
      const sanitized = sanitizeUserPrefs(nextPrefs);
      prefsRef.current = sanitized;
      setWeightUnitState(sanitized.weightUnit);
      setHydrationGoalMl(sanitized.hydrationGoalMl);
      setThemeState(sanitized.theme);
      setCustomAvatarState(sanitized.customAvatarUrl);
      setLocaleState(sanitized.locale ?? detectBrowserLocale());
      setRemindersState(sanitized.reminders ?? DEFAULT_REMINDERS_CONFIG);
      writeUserPrefs(scopeKey, sanitized);
    },
    []
  );

  const persistPrefsToSupabase = useCallback(
    async (userId: string, nextPrefs: UserPrefs) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;

      const sanitized = sanitizeUserPrefs(nextPrefs);

      // 1. Always sync compact prefs to Supabase Auth user_metadata (instant cross-device sync, zero SQL required)
      try {
        if (typeof supabase.auth.updateUser === "function") {
          const { error: authErr } = await supabase.auth.updateUser({
            data: {
              caloriepulse_prefs: buildAuthMetadataPrefs(sanitized),
            },
          });
          if (authErr) {
            console.error(
              "Supabase auth preferences sync error:",
              authErr.message
            );
          }
        }
      } catch (err) {
        console.error("Supabase auth preferences sync failed:", err);
      }

      // 2. Also sync full prefs (including custom uploaded avatar data URLs) to public.profiles
      //    Gracefully ignores missing-column errors if the optional SQL migration hasn't been applied yet.
      try {
        const { error: profileErr } = await supabase
          .from("profiles")
          .update({
            app_theme: sanitized.theme,
            custom_avatar_url: sanitized.customAvatarUrl,
            weight_unit: sanitized.weightUnit,
            hydration_goal_ml: sanitized.hydrationGoalMl,
          })
          .eq("id", userId);

        if (
          profileErr &&
          !profileErr.message.includes("column") &&
          !profileErr.message.includes("schema cache")
        ) {
          console.error(
            "Supabase profile preferences sync error:",
            profileErr.message
          );
        }
      } catch (err) {
        console.error("Supabase profile preferences sync failed:", err);
      }
    },
    []
  );

  const persistProfileToSupabase = useCallback(
    async (
      userId: string,
      profile: UserProfile,
      nextGoals: UserGoals,
      rec: AiGoalRecommendation | null
    ) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;

      const { error } = await supabase.from("profiles").upsert(
        {
          id: userId,
          age: profile.age,
          height_cm: profile.heightCm,
          current_weight_kg: profile.currentWeightKg,
          target_weight_kg: nextGoals.goalWeightKg,
          activity_level: profile.activityLevel,
          primary_goal: profile.primaryGoal,
          meal_frequency: profile.mealFrequency,
          sleep_hours: profile.sleepHours,
          dietary_notes: profile.dietaryNotes,
          daily_calories: nextGoals.dailyCalories,
          protein_g: nextGoals.dailyProtein,
          carbs_g: nextGoals.dailyCarbs ?? rec?.carbs_g ?? 0,
          fat_g: nextGoals.dailyFat ?? rec?.fat_g ?? 0,
          estimated_weekly_change_kg: rec?.estimated_weekly_change_kg ?? 0,
          meal_split_advice: rec?.meal_split_advice ?? "",
          ai_rationale: rec?.ai_rationale ?? "",
          onboarding_completed: profile.onboardingCompleted,
        },
        { onConflict: "id" }
      );

      if (error) {
        console.error("Supabase profile sync error:", error.message);
      } else if (profile.gender === "male" || profile.gender === "female") {
        // Persist optional gender column separately so pre-migration schemas never fail core profile sync
        const { error: genderErr } = await supabase
          .from("profiles")
          .update({ gender: profile.gender })
          .eq("id", userId);
        if (
          genderErr &&
          !genderErr.message.includes("column") &&
          !genderErr.message.includes("schema cache")
        ) {
          console.error("Supabase gender sync error:", genderErr.message);
        }
      }
    },
    []
  );

  // Hydrate authenticated user strictly from Supabase (zero dummy data)
  const syncAuthenticatedUser = useCallback(
    async (user: User) => {
      const supabase = getSupabaseBrowserClient();
      const mapped = mapSupabaseUser(user);
      setAuthUser(mapped);
      markKnownUser();
      setIsKnownUser(true);

      setMeals([]);
      setWeights([]);
      setPresets(readUserPresets(user.id));
      const localUserPrefs = readUserPrefs(user.id);
      const pendingPlan = readPendingPlan();
      const onboardingLocalPrefs = pendingPlan ? readUserPrefs("local") : null;

      // Apply immediate merge from Auth user_metadata + local cache before network queries resolve
      const initialMerge = mergeSyncedPrefs({
        userMetadata: user.user_metadata,
        localPrefs: localUserPrefs,
        onboardingLocalPrefs,
      });
      applyPrefsState(initialMerge.prefs, user.id);
      setHydrationMl(readDailyHydration(user.id, getTodayIsoDate()));

      if (!supabase) return;

      const todayIso = getTodayIsoDate();

      if (pendingPlan) {
        clearPendingPlan();

        const nextProfile: UserProfile = {
          ...pendingPlan.extracted_profile,
          onboardingCompleted: true,
        };
        const nextGoals: UserGoals = {
          dailyCalories: pendingPlan.daily_calories,
          dailyProtein: pendingPlan.protein_g,
          dailyCarbs: pendingPlan.carbs_g,
          dailyFat: pendingPlan.fat_g,
          goalWeightKg: pendingPlan.extracted_profile.targetWeightKg,
        };

        setUserProfile(nextProfile);
        setGoals(nextGoals);
        setAiRecommendation(pendingPlan);
        setIsRedoingOnboarding(false);

        await persistProfileToSupabase(
          user.id,
          nextProfile,
          nextGoals,
          pendingPlan
        );

        if (nextProfile.currentWeightKg > 0) {
          await supabase.from("weight_logs").upsert(
            {
              user_id: user.id,
              date: todayIso,
              weight_kg: Number(nextProfile.currentWeightKg.toFixed(1)),
            },
            { onConflict: "user_id,date" }
          );
        }
      }

      const [profileRes, mealsRes, weightsRes, freshUserRes] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase
          .from("meal_logs")
          .select("*")
          .eq("user_id", user.id)
          .eq("date", todayIso)
          .order("created_at", { ascending: false }),
        supabase
          .from("weight_logs")
          .select("*")
          .eq("user_id", user.id)
          .order("date", { ascending: true })
          .limit(30),
        typeof supabase.auth.getUser === "function"
          ? supabase.auth.getUser().catch(() => ({ data: { user: null } }))
          : Promise.resolve({ data: { user: null } }),
      ]);

      const freshMetadata =
        freshUserRes?.data?.user?.user_metadata ?? user.user_metadata;
      const cloudPresetsRaw = (
        freshMetadata as Record<string, unknown> | undefined
      )?.caloriepulse_presets;
      if (Array.isArray(cloudPresetsRaw) && cloudPresetsRaw.length > 0) {
        const cloudPresets = cloudPresetsRaw.filter(
          (p): p is MealPreset =>
            Boolean(p && typeof p === "object" && typeof (p as MealPreset).name === "string")
        );
        if (cloudPresets.length > 0) {
          setPresets(cloudPresets);
          writeUserPresets(user.id, cloudPresets);
        }
      }
      const syncedPrefsResult = mergeSyncedPrefs({
        profileRow: (profileRes.data as Record<string, unknown> | null) ?? null,
        userMetadata: freshMetadata,
        localPrefs: localUserPrefs,
        onboardingLocalPrefs,
      });
      applyPrefsState(syncedPrefsResult.prefs, user.id);
      if (syncedPrefsResult.shouldBackfillCloud || Boolean(pendingPlan)) {
        void persistPrefsToSupabase(user.id, syncedPrefsResult.prefs);
      }

      if (!pendingPlan) {
        if (profileRes.data) {
          const row = profileRes.data;
          const loadedGender =
            row.gender === "male" || row.gender === "female"
              ? row.gender
              : undefined;
          const loadedProfile: UserProfile = {
            ...(loadedGender ? { gender: loadedGender } : {}),
            age: Number(row.age ?? 0),
            heightCm: Number(row.height_cm ?? 0),
            currentWeightKg: Number(row.current_weight_kg ?? 0),
            targetWeightKg: Number(row.target_weight_kg ?? 0),
            activityLevel: String(row.activity_level ?? ""),
            primaryGoal: (row.primary_goal as PrimaryGoal) ?? "cut",
            mealFrequency: String(row.meal_frequency ?? ""),
            sleepHours: String(row.sleep_hours ?? ""),
            dietaryNotes: String(row.dietary_notes ?? ""),
            onboardingCompleted: Boolean(row.onboarding_completed),
          };
          const loadedGoals: UserGoals = {
            dailyCalories: Number(row.daily_calories ?? 0),
            dailyProtein: Number(row.protein_g ?? 0),
            dailyCarbs: Number(row.carbs_g ?? 0),
            dailyFat: Number(row.fat_g ?? 0),
            goalWeightKg: Number(row.target_weight_kg ?? 0),
          };

          setUserProfile(loadedProfile);
          setGoals(loadedGoals);
          // Existing user with completed profile goes straight into their account
          setIsRedoingOnboarding(!loadedProfile.onboardingCompleted);

          if (row.ai_rationale || row.meal_split_advice) {
            setAiRecommendation({
              extracted_profile: {
                ...(loadedProfile.gender
                  ? { gender: loadedProfile.gender }
                  : {}),
                age: loadedProfile.age,
                heightCm: loadedProfile.heightCm,
                currentWeightKg: loadedProfile.currentWeightKg,
                targetWeightKg: loadedProfile.targetWeightKg,
                activityLevel: loadedProfile.activityLevel,
                primaryGoal: loadedProfile.primaryGoal,
                mealFrequency: loadedProfile.mealFrequency,
                sleepHours: loadedProfile.sleepHours,
                dietaryNotes: loadedProfile.dietaryNotes,
              },
              daily_calories: loadedGoals.dailyCalories,
              protein_g: loadedGoals.dailyProtein,
              carbs_g: loadedGoals.dailyCarbs ?? 0,
              fat_g: loadedGoals.dailyFat ?? 0,
              estimated_weekly_change_kg: Number(
                row.estimated_weekly_change_kg ?? 0
              ),
              meal_split_advice: String(row.meal_split_advice ?? ""),
              ai_rationale: String(row.ai_rationale ?? ""),
            });
          } else {
            setAiRecommendation(null);
          }
        } else {
          if (profileRes.error) {
            console.error(
              "Supabase profiles query error:",
              profileRes.error.message
            );
          }
          // Brand-new account with no profile row yet -> propose building their plan!
          setUserProfile(EMPTY_USER_PROFILE);
          setGoals(EMPTY_GOALS);
          setAiRecommendation(null);
          setIsRedoingOnboarding(true);
        }
      }

      if (!mealsRes.error && Array.isArray(mealsRes.data)) {
        const mappedMeals: MealEntry[] = mealsRes.data.map((row) => ({
          id: String(row.id),
          name: String(row.name),
          category: (row.meal_type as MealCategory) ?? "Snack",
          time: formatTimeFromIso(row.created_at),
          calories: Number(row.calories ?? 0),
          protein: Number(row.protein ?? 0),
          carbs: Number(row.carbs ?? 0),
          fat: Number(row.fat ?? 0),
          ingredients: Array.isArray(row.ingredients_json)
            ? (row.ingredients_json as MealIngredient[])
            : undefined,
        }));
        setMeals(mappedMeals);
      } else {
        if (mealsRes.error) {
          console.error("Supabase meal_logs query error:", mealsRes.error.message);
        }
        setMeals([]);
      }

      if (!weightsRes.error && Array.isArray(weightsRes.data)) {
        if (weightsRes.data.length > 0) {
          const mappedWeights: WeightEntry[] = weightsRes.data.map((row) => ({
            id: String(row.id),
            date: String(row.date),
            label: formatDateLabel(String(row.date)),
            weightKg: Number(row.weight_kg),
          }));
          setWeights(mappedWeights);
          const syncedLatestKg = resolveLatestWeightKg(mappedWeights, 0);
          if (syncedLatestKg > 0) {
            setUserProfile((prev) =>
              prev.currentWeightKg === syncedLatestKg
                ? prev
                : { ...prev, currentWeightKg: syncedLatestKg }
            );
          }
        } else if (pendingPlan?.extracted_profile.currentWeightKg) {
          setWeights([
            {
              id: `w-${todayIso}`,
              date: todayIso,
              label: formatDateLabel(todayIso),
              weightKg: pendingPlan.extracted_profile.currentWeightKg,
            },
          ]);
        } else {
          setWeights([]);
        }
      } else {
        if (weightsRes.error) {
          console.error(
            "Supabase weight_logs query error:",
            weightsRes.error.message
          );
        }
        setWeights([]);
      }
    },
    [applyPrefsState, persistPrefsToSupabase, persistProfileToSupabase]
  );

  // Initial hydration
  useEffect(() => {
    let active = true;

    const init = async () => {
      setIsKnownUser(readKnownUser());

      if (!supabaseReady) {
        const saved = readStoredState();
        if (saved) {
          setMeals(saved.meals);
          setWeights(saved.weights);
          setGoals(saved.goals);
          if (saved.presets) setPresets(saved.presets);
          if (saved.userProfile) setUserProfile(saved.userProfile);
          if (saved.aiRecommendation !== undefined) {
            setAiRecommendation(saved.aiRecommendation);
          }
        }
        const localPrefs = readUserPrefs("local") ?? DEFAULT_USER_PREFS;
        applyPrefsState(localPrefs, "local");
        setHydrationMl(readDailyHydration("local", getTodayIsoDate()));
      }

      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        try {
          const {
            data: { session },
          } = await supabase.auth.getSession();

          if (active && session?.user) {
            await syncAuthenticatedUser(session.user);
          } else if (active) {
            setAuthUser(null);
            setMeals([]);
            setWeights([]);
            setPresets([]);
            setGoals(EMPTY_GOALS);
            setAiRecommendation(null);
            setUserProfile(EMPTY_USER_PROFILE);
          }
        } catch (err) {
          console.error("Supabase session init error:", err);
        }
      }

      if (active) {
        hasHydratedRef.current = true;
        setIsLoaded(true);
      }
    };

    void init();

    const supabase = getSupabaseBrowserClient();
    const authSub = supabase?.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "SIGNED_IN" && session?.user) {
        void syncAuthenticatedUser(session.user);
      } else if (event === "SIGNED_OUT") {
        setAuthUser(null);
        setMeals([]);
        setWeights([]);
        setPresets([]);
        setGoals(EMPTY_GOALS);
        setUserProfile(EMPTY_USER_PROFILE);
        setAiRecommendation(null);
        setIsRedoingOnboarding(false);
        prefsRef.current = { ...DEFAULT_USER_PREFS };
        setWeightUnitState(DEFAULT_USER_PREFS.weightUnit);
        setHydrationGoalMl(DEFAULT_USER_PREFS.hydrationGoalMl);
        setThemeState(DEFAULT_USER_PREFS.theme);
        setCustomAvatarState(null);
      }
    });

    const handleStorage = (event: StorageEvent) => {
      if (supabaseReady || event.key !== STORAGE_KEY || authUserRef.current) {
        return;
      }
      const updated = readStoredState();
      if (updated) {
        setMeals(updated.meals);
        setWeights(updated.weights);
        setGoals(updated.goals);
        if (updated.presets) setPresets(updated.presets);
        if (updated.userProfile) setUserProfile(updated.userProfile);
        if (updated.aiRecommendation !== undefined) {
          setAiRecommendation(updated.aiRecommendation);
        }
      }
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      active = false;
      authSub?.data.subscription.unsubscribe();
      window.removeEventListener("storage", handleStorage);
    };
  }, [applyPrefsState, supabaseReady, syncAuthenticatedUser]);

  useEffect(() => {
    if (!hasHydratedRef.current) return;
    if (supabaseReady) {
      if (authUser) {
        writeUserPresets(authUser.id, presets);
      }
      return;
    }
    try {
      const payload: PersistedState = {
        meals,
        presets,
        weights,
        goals,
        userProfile,
        aiRecommendation,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }, [
    supabaseReady,
    authUser,
    meals,
    presets,
    weights,
    goals,
    userProfile,
    aiRecommendation,
  ]);

  const totals = useMemo(() => {
    return meals.reduce(
      (acc, meal) => ({
        calories: acc.calories + meal.calories,
        protein: acc.protein + meal.protein,
        carbs: acc.carbs + meal.carbs,
        fat: acc.fat + meal.fat,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [meals]);

  const weightSeries = useMemo(() => computeWeightSeries(weights), [weights]);

  const addHydration = (deltaMl: number) => {
    const scope = authUserRef.current?.id ?? "local";
    const todayIso = getTodayIsoDate();
    setHydrationMl((prev) => {
      const next = clampHydrationMl(prev, deltaMl);
      writeDailyHydration(scope, todayIso, next);
      return next;
    });
  };

  // Sync selected theme to <html> classes, data-theme, and CSS custom properties
  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.classList.remove("dark", "theme-dark", "theme-midnight");
    if (theme === "dark") {
      root.classList.add("dark", "theme-dark");
    } else if (theme === "midnight") {
      root.classList.add("dark", "theme-midnight");
    }
    const vars = THEME_CSS_VARS[theme];
    for (const [key, value] of Object.entries(vars)) {
      root.style.setProperty(key, value);
    }
    // Sync Android / Samsung S24 status bar color dynamically with active theme
    const metaTheme = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]'
    );
    if (metaTheme) {
      metaTheme.content = resolveStatusBarColor(theme);
    }
  }, [theme]);

  // Sync active regional language to <html lang="...">
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.lang = locale;
  }, [locale]);

  // Lightweight local notification reminder scheduler when reminders are enabled
  const mealsRef = useRef<MealEntry[]>([]);
  mealsRef.current = meals;

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !reminders.enabled ||
      typeof Notification === "undefined" ||
      Notification.permission !== "granted"
    ) {
      return;
    }

    const checkReminders = () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      const currentHHMM = `${hh}:${mm}`;
      const todayIso = getTodayIsoDate();

      for (const slot of reminders.slots) {
        if (!slot.enabled || slot.time !== currentHHMM) continue;
        const alreadyLogged = mealsRef.current.some(
          (m) => m.category === slot.category
        );
        if (alreadyLogged) continue;

        const sentKey = `caloriepulse_rem_sent_${todayIso}_${slot.category}`;
        try {
          if (window.sessionStorage.getItem(sentKey)) continue;
          window.sessionStorage.setItem(sentKey, "1");
        } catch {
          // ignore
        }

        const isFr = locale === "fr";
        const title = isFr
          ? `Heure du repas · ${slot.category}`
          : `Meal Reminder · ${slot.category}`;
        const body = isFr
          ? "N'oubliez pas d'enregistrer votre repas dans CaloriePulse !"
          : "Time to eat! Tap to scan or log your meal in CaloriePulse.";

        if ("serviceWorker" in navigator) {
          void navigator.serviceWorker.ready
            .then((reg) =>
              reg.showNotification(title, {
                body,
                icon: "/icons/icon-192.png",
                badge: "/icons/icon-192.png",
                tag: `meal-reminder-${slot.category}`,
                data: { url: "/log" },
              })
            )
            .catch(() => {
              new Notification(title, { body, icon: "/icons/icon-192.png" });
            });
        } else {
          new Notification(title, { body, icon: "/icons/icon-192.png" });
        }
      }
    };

    const interval = window.setInterval(checkReminders, 30000);
    return () => window.clearInterval(interval);
  }, [locale, reminders]);

  const updateUserPrefs = useCallback(
    (patch: Partial<UserPrefs>) => {
      const user = authUserRef.current;
      const scope = user?.id ?? "local";
      const nextPrefs = sanitizeUserPrefs({
        ...prefsRef.current,
        ...patch,
      });
      applyPrefsState(nextPrefs, scope);
      if (user) {
        void persistPrefsToSupabase(user.id, nextPrefs);
      }
    },
    [applyPrefsState, persistPrefsToSupabase]
  );

  const updateHydrationGoal = (goalMl: number) => {
    updateUserPrefs({ hydrationGoalMl: clampHydrationGoalMl(goalMl) });
  };

  const setWeightUnit = (unit: WeightUnit) => {
    updateUserPrefs({ weightUnit: unit });
  };

  const setTheme = (nextTheme: AppTheme) => {
    updateUserPrefs({ theme: nextTheme });
  };

  const setLocale = (nextLocale: AppLocale) => {
    updateUserPrefs({ locale: nextLocale });
  };

  const updateReminders = (nextReminders: MealRemindersConfig) => {
    const clean = sanitizeReminders(nextReminders) ?? DEFAULT_REMINDERS_CONFIG;
    updateUserPrefs({ reminders: clean });
  };

  const setCustomAvatar = (url: string | null) => {
    updateUserPrefs({ customAvatarUrl: url });
  };

  const effectiveAvatarUrl = customAvatarUrl || authUser?.avatarUrl || null;

  const addMeal = (input: AddMealInput) => {
    const id = generateUuid();
    const entry: MealEntry = {
      id,
      name: input.name.trim(),
      category: input.category,
      time: formatCurrentTime(),
      calories: Math.max(0, Math.round(input.calories)),
      protein: Math.max(0, Math.round(input.protein)),
      carbs: Math.max(0, Math.round(input.carbs ?? 0)),
      fat: Math.max(0, Math.round(input.fat ?? 0)),
      ingredients:
        input.ingredients && input.ingredients.length > 0
          ? input.ingredients
          : undefined,
    };

    setMeals((prev) => [entry, ...prev]);

    const user = authUserRef.current;
    const supabase = getSupabaseBrowserClient();
    if (user && supabase) {
      void supabase
        .from("meal_logs")
        .insert({
          id,
          user_id: user.id,
          date: getTodayIsoDate(),
          meal_type: entry.category,
          name: entry.name,
          calories: entry.calories,
          protein: entry.protein,
          carbs: entry.carbs,
          fat: entry.fat,
          ingredients_json: entry.ingredients ?? null,
        })
        .then(({ error }) => {
          if (error) console.error("Supabase addMeal error:", error.message);
        });
    }
  };

  const updateMeal = (
    id: string,
    patch: Partial<
      Pick<
        MealEntry,
        "name" | "category" | "calories" | "protein" | "carbs" | "fat" | "ingredients"
      >
    >
  ) => {
    let updatedEntry: MealEntry | null = null;
    setMeals((prev) =>
      prev.map((meal) => {
        if (meal.id !== id) return meal;
        updatedEntry = {
          ...meal,
          name: patch.name !== undefined ? patch.name.trim() || meal.name : meal.name,
          category: patch.category ?? meal.category,
          calories:
            patch.calories !== undefined
              ? Math.max(0, Math.round(patch.calories))
              : meal.calories,
          protein:
            patch.protein !== undefined
              ? Math.max(0, Math.round(patch.protein))
              : meal.protein,
          carbs:
            patch.carbs !== undefined
              ? Math.max(0, Math.round(patch.carbs))
              : meal.carbs,
          fat:
            patch.fat !== undefined
              ? Math.max(0, Math.round(patch.fat))
              : meal.fat,
          ingredients:
            patch.ingredients !== undefined
              ? patch.ingredients.length > 0
                ? patch.ingredients
                : undefined
              : meal.ingredients,
        };
        return updatedEntry;
      })
    );

    const user = authUserRef.current;
    const supabase = getSupabaseBrowserClient();
    if (user && supabase && updatedEntry) {
      const entryToSync: MealEntry = updatedEntry;
      void supabase
        .from("meal_logs")
        .update({
          name: entryToSync.name,
          meal_type: entryToSync.category,
          calories: entryToSync.calories,
          protein: entryToSync.protein,
          carbs: entryToSync.carbs,
          fat: entryToSync.fat,
          ingredients_json: entryToSync.ingredients ?? null,
        })
        .eq("id", id)
        .eq("user_id", user.id)
        .then(({ error }) => {
          if (error) console.error("Supabase updateMeal error:", error.message);
        });
    }
  };

  const deleteMeal = (id: string) => {
    setMeals((prev) => prev.filter((meal) => meal.id !== id));

    const user = authUserRef.current;
    const supabase = getSupabaseBrowserClient();
    if (user && supabase) {
      void supabase
        .from("meal_logs")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id)
        .then(({ error }) => {
          if (error) console.error("Supabase deleteMeal error:", error.message);
        });
    }
  };

  const syncPresetsToCloud = (nextPresets: MealPreset[]) => {
    const user = authUserRef.current;
    const supabase = getSupabaseBrowserClient();
    if (!user || !supabase || typeof supabase.auth.updateUser !== "function") {
      return;
    }
    const compactPresets = nextPresets.slice(0, 12).map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      calories: p.calories,
      protein: p.protein,
      carbs: p.carbs,
      fat: p.fat,
      isCustom: true,
    }));
    void supabase.auth
      .updateUser({
        data: { caloriepulse_presets: compactPresets },
      })
      .catch(() => undefined);
  };

  const addPreset = (input: AddPresetInput) => {
    const trimmedName = input.name.trim();
    if (!trimmedName) return;

    const newPreset: MealPreset = {
      id: `preset-custom-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: trimmedName,
      category: input.category,
      calories: Math.max(0, Math.round(input.calories)),
      protein: Math.max(0, Math.round(input.protein)),
      carbs: Math.max(0, Math.round(input.carbs)),
      fat: Math.max(0, Math.round(input.fat)),
      ingredients:
        input.ingredients && input.ingredients.length > 0
          ? input.ingredients
          : undefined,
      isCustom: true,
    };

    setPresets((prev) => {
      const filtered = prev.filter(
        (p) => p.name.toLowerCase() !== trimmedName.toLowerCase()
      );
      const next = [newPreset, ...filtered];
      syncPresetsToCloud(next);
      return next;
    });
  };

  const deletePreset = (id: string) => {
    setPresets((prev) => {
      const next = prev.filter((p) => p.id !== id);
      syncPresetsToCloud(next);
      return next;
    });
  };

  const togglePrepMealForToday = (preset: MealPreset): "added" | "removed" => {
    const targetName = preset.name.trim().toLowerCase();
    const existing = mealsRef.current.find(
      (m) =>
        m.category === preset.category &&
        m.name.trim().toLowerCase() === targetName
    );
    if (existing) {
      deleteMeal(existing.id);
      return "removed";
    }
    addMeal({
      name: preset.name,
      category: preset.category,
      calories: preset.calories,
      protein: preset.protein,
      carbs: preset.carbs,
      fat: preset.fat,
      ingredients: preset.ingredients,
    });
    return "added";
  };

  const logWeight = (weightKg: number, date?: string) => {
    const targetDate = date ?? getTodayIsoDate();
    const rounded = Number(weightKg.toFixed(1));

    const nextWeights = upsertWeightEntry(weightsRef.current, {
      id: `w-${Date.now()}`,
      date: targetDate,
      label: formatDateLabel(targetDate),
      weightKg: rounded,
    });
    weightsRef.current = nextWeights;
    setWeights(nextWeights);

    const latestKg = resolveLatestWeightKg(
      nextWeights,
      userProfileRef.current.currentWeightKg
    );

    if (latestKg > 0 && latestKg !== userProfileRef.current.currentWeightKg) {
      const nextProfile: UserProfile = {
        ...userProfileRef.current,
        currentWeightKg: latestKg,
      };
      userProfileRef.current = nextProfile;
      setUserProfile(nextProfile);

      if (aiRecRef.current) {
        const nextRec: AiGoalRecommendation = {
          ...aiRecRef.current,
          extracted_profile: {
            ...aiRecRef.current.extracted_profile,
            currentWeightKg: latestKg,
          },
        };
        aiRecRef.current = nextRec;
        setAiRecommendation(nextRec);
      }
    }

    const user = authUserRef.current;
    const supabase = getSupabaseBrowserClient();
    if (user && supabase) {
      void supabase
        .from("weight_logs")
        .upsert(
          {
            user_id: user.id,
            date: targetDate,
            weight_kg: rounded,
          },
          { onConflict: "user_id,date" }
        )
        .then(({ error }) => {
          if (error) console.error("Supabase logWeight error:", error.message);
        });

      if (latestKg > 0) {
        void supabase
          .from("profiles")
          .update({ current_weight_kg: latestKg })
          .eq("id", user.id)
          .then(({ error }) => {
            if (error) {
              console.error(
                "Supabase profile current_weight_kg sync error:",
                error.message
              );
            }
          });
      }
    }
  };

  const syncProfileLatestWeight = (nextWeights: WeightEntry[]) => {
    const latestKg = resolveLatestWeightKg(
      nextWeights,
      userProfileRef.current.currentWeightKg
    );
    if (latestKg > 0 && latestKg !== userProfileRef.current.currentWeightKg) {
      const nextProfile: UserProfile = {
        ...userProfileRef.current,
        currentWeightKg: latestKg,
      };
      userProfileRef.current = nextProfile;
      setUserProfile(nextProfile);

      if (aiRecRef.current) {
        const nextRec: AiGoalRecommendation = {
          ...aiRecRef.current,
          extracted_profile: {
            ...aiRecRef.current.extracted_profile,
            currentWeightKg: latestKg,
          },
        };
        aiRecRef.current = nextRec;
        setAiRecommendation(nextRec);
      }

      const user = authUserRef.current;
      const supabase = getSupabaseBrowserClient();
      if (user && supabase) {
        void supabase
          .from("profiles")
          .update({ current_weight_kg: latestKg })
          .eq("id", user.id);
      }
    }
  };

  const updateWeight = (
    originalDate: string,
    nextWeightKg: number,
    nextDate?: string
  ) => {
    const targetDate = nextDate && nextDate.trim() ? nextDate.trim() : originalDate;
    const rounded = Number(nextWeightKg.toFixed(1));
    const filtered = weightsRef.current.filter((w) => w.date !== originalDate);
    const nextWeights = upsertWeightEntry(filtered, {
      id: `w-${targetDate}`,
      date: targetDate,
      label: formatDateLabel(targetDate),
      weightKg: rounded,
    });
    weightsRef.current = nextWeights;
    setWeights(nextWeights);
    syncProfileLatestWeight(nextWeights);

    const user = authUserRef.current;
    const supabase = getSupabaseBrowserClient();
    if (user && supabase) {
      if (targetDate !== originalDate) {
        void supabase
          .from("weight_logs")
          .delete()
          .eq("user_id", user.id)
          .eq("date", originalDate);
      }
      void supabase
        .from("weight_logs")
        .upsert(
          {
            user_id: user.id,
            date: targetDate,
            weight_kg: rounded,
          },
          { onConflict: "user_id,date" }
        )
        .then(({ error }) => {
          if (error) console.error("Supabase updateWeight error:", error.message);
        });
    }
  };

  const deleteWeight = (date: string) => {
    const nextWeights = weightsRef.current.filter((w) => w.date !== date);
    weightsRef.current = nextWeights;
    setWeights(nextWeights);
    syncProfileLatestWeight(nextWeights);

    const user = authUserRef.current;
    const supabase = getSupabaseBrowserClient();
    if (user && supabase) {
      void supabase
        .from("weight_logs")
        .delete()
        .eq("user_id", user.id)
        .eq("date", date)
        .then(({ error }) => {
          if (error) console.error("Supabase deleteWeight error:", error.message);
        });
    }
  };

  const updateGoals = (nextGoals: UserGoals) => {
    const sanitized: UserGoals = {
      dailyCalories: Math.max(1000, Math.round(nextGoals.dailyCalories)),
      dailyProtein: Math.max(40, Math.round(nextGoals.dailyProtein)),
      goalWeightKg: Number(nextGoals.goalWeightKg.toFixed(1)),
      dailyCarbs:
        nextGoals.dailyCarbs !== undefined
          ? Math.max(0, Math.round(nextGoals.dailyCarbs))
          : goals.dailyCarbs,
      dailyFat:
        nextGoals.dailyFat !== undefined
          ? Math.max(0, Math.round(nextGoals.dailyFat))
          : goals.dailyFat,
    };

    setGoals(sanitized);

    const user = authUserRef.current;
    if (user) {
      void persistProfileToSupabase(
        user.id,
        userProfileRef.current,
        sanitized,
        aiRecRef.current
      );
    }
  };

  const updateUserProfile = (patch: Partial<UserProfile>) => {
    setUserProfile((prev) => ({ ...prev, ...patch }));
  };

  const savePendingPlan = (rec: AiGoalRecommendation) => {
    if (typeof window === "undefined") return;
    try {
      const serialized = JSON.stringify(rec);
      window.sessionStorage.setItem(PENDING_PLAN_KEY, serialized);
      window.localStorage.setItem(PENDING_PLAN_KEY, serialized);
    } catch {
      // ignore
    }
  };

  const applyAiRecommendation = (rec: AiGoalRecommendation) => {
    const nextGoals: UserGoals = {
      dailyCalories: Math.max(1000, Math.round(rec.daily_calories)),
      dailyProtein: Math.max(40, Math.round(rec.protein_g)),
      dailyCarbs: Math.max(0, Math.round(rec.carbs_g)),
      dailyFat: Math.max(0, Math.round(rec.fat_g)),
      goalWeightKg: Number(rec.extracted_profile.targetWeightKg.toFixed(1)),
    };
    const nextProfile: UserProfile = {
      ...rec.extracted_profile,
      onboardingCompleted: true,
    };

    setGoals(nextGoals);
    setUserProfile(nextProfile);
    setAiRecommendation(rec);
    setIsRedoingOnboarding(false);
    markKnownUser();
    setIsKnownUser(true);
    clearPendingPlan();

    if (nextProfile.currentWeightKg > 0) {
      logWeight(nextProfile.currentWeightKg);
    }

    const user = authUserRef.current;
    if (user) {
      void persistProfileToSupabase(user.id, nextProfile, nextGoals, rec).then(
        () => persistPrefsToSupabase(user.id, prefsRef.current)
      );
    }
  };

  const signInWithGoogle = async (): Promise<{ error?: string }> => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return {
        error:
          "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local and restart.",
      };
    }

    const redirectTo = `${window.location.origin}/auth/callback`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });

    if (error) {
      return { error: error.message };
    }
    return {};
  };

  const signInWithEmail = async (
    email: string,
    password: string
  ): Promise<{ error?: string }> => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return {
        error:
          "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local and restart.",
      };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      return { error: error.message };
    }

    if (data.user) {
      await syncAuthenticatedUser(data.user);
    }
    return {};
  };

  const signUpWithEmail = async (
    email: string,
    password: string
  ): Promise<{ error?: string; needsConfirmation?: boolean }> => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return {
        error:
          "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local and restart.",
      };
    }

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      return { error: error.message };
    }

    if (data.session?.user) {
      await syncAuthenticatedUser(data.session.user);
      return {};
    }

    return { needsConfirmation: true };
  };

  const signOut = async () => {
    clearPendingPlan();
    markKnownUser();
    setIsKnownUser(true);
    setIsRedoingOnboarding(false);
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setAuthUser(null);
    setMeals([]);
    setWeights([]);
    setPresets([]);
    setGoals(EMPTY_GOALS);
    setAiRecommendation(null);
    setUserProfile(EMPTY_USER_PROFILE);
    setHydrationMl(0);
    prefsRef.current = { ...DEFAULT_USER_PREFS };
    setWeightUnitState(DEFAULT_USER_PREFS.weightUnit);
    setHydrationGoalMl(DEFAULT_USER_PREFS.hydrationGoalMl);
    setThemeState(DEFAULT_USER_PREFS.theme);
    setCustomAvatarState(null);
  };

  const resetOnboarding = () => {
    setIsRedoingOnboarding(true);
  };

  const cancelRedoOnboarding = () => {
    setIsRedoingOnboarding(false);
  };

  const resetFirstLaunch = () => {
    clearPendingPlan();
    clearKnownUser();
    setIsKnownUser(false);
    setIsRedoingOnboarding(false);
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      void supabase.auth.signOut();
    }
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setAuthUser(null);
    setMeals([]);
    setPresets([]);
    setWeights([]);
    setGoals(EMPTY_GOALS);
    setUserProfile(EMPTY_USER_PROFILE);
    setAiRecommendation(null);
    setHydrationMl(0);
  };

  return (
    <TrackerContext.Provider
      value={{
        isLoaded,
        supabaseReady,
        isKnownUser,
        isRedoingOnboarding,
        authUser,
        meals,
        presets,
        weights,
        weightSeries,
        goals,
        userProfile,
        aiRecommendation,
        totals,
        hydrationMl,
        hydrationGoalMl,
        weightUnit,
        theme,
        locale,
        reminders,
        customAvatarUrl,
        effectiveAvatarUrl,
        addHydration,
        updateHydrationGoal,
        setWeightUnit,
        setTheme,
        setLocale,
        updateReminders,
        setCustomAvatar,
        addMeal,
        updateMeal,
        deleteMeal,
        addPreset,
        deletePreset,
        togglePrepMealForToday,
        logWeight,
        updateWeight,
        deleteWeight,
        updateGoals,
        updateUserProfile,
        setAiRecommendation,
        savePendingPlan,
        applyAiRecommendation,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        signOut,
        resetOnboarding,
        cancelRedoOnboarding,
        resetFirstLaunch,
      }}
    >
      {children}
    </TrackerContext.Provider>
  );
}

export function useTracker() {
  const ctx = useContext(TrackerContext);
  if (!ctx) {
    throw new Error("useTracker must be used within TrackerProvider");
  }
  return ctx;
}
