import type {
  AppLocale,
  AppTheme,
  MealRemindersConfig,
  WeightUnit,
} from "@/lib/types";

export const DEFAULT_HYDRATION_GOAL_ML = 2000;

export const DEFAULT_REMINDERS_CONFIG: MealRemindersConfig = {
  enabled: false,
  slots: [
    { category: "Breakfast", enabled: true, time: "08:00" },
    { category: "Lunch", enabled: true, time: "12:30" },
    { category: "Dinner", enabled: true, time: "19:30" },
    { category: "Snack", enabled: false, time: "16:00" },
  ],
};

export interface UserPrefs {
  weightUnit: WeightUnit;
  hydrationGoalMl: number;
  theme: AppTheme;
  customAvatarUrl: string | null;
  locale?: AppLocale;
  reminders?: MealRemindersConfig;
}

export const DEFAULT_USER_PREFS: UserPrefs = {
  weightUnit: "kg",
  hydrationGoalMl: DEFAULT_HYDRATION_GOAL_ML,
  theme: "light",
  customAvatarUrl: null,
};

export interface AuthMetadataPrefs {
  theme: AppTheme;
  weightUnit: WeightUnit;
  hydrationGoalMl: number;
  /** Preset avatar path (/avatars/...) or short URL; large data: URIs stay in profiles table */
  customAvatarUrl: string | null;
  locale?: AppLocale;
  reminders?: MealRemindersConfig;
  hasCustomUploadedAvatar?: boolean;
  updatedAt: string;
}

const MAX_JWT_AVATAR_LENGTH = 1024;

export function isValidLocale(val: unknown): val is AppLocale {
  return val === "en" || val === "fr";
}

export function sanitizeReminders(
  raw: unknown
): MealRemindersConfig | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as { enabled?: unknown; slots?: unknown };
  const validCategories = new Set(["Breakfast", "Lunch", "Dinner", "Snack"]);
  const rawSlots = Array.isArray(obj.slots) ? obj.slots : [];
  const cleanSlots = rawSlots
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === "object"))
    .filter((s) => validCategories.has(String(s.category)))
    .map((s) => ({
      category: s.category as MealRemindersConfig["slots"][number]["category"],
      enabled: Boolean(s.enabled),
      time:
        typeof s.time === "string" && /^\d{2}:\d{2}$/.test(s.time)
          ? s.time
          : "12:00",
    }));

  return {
    enabled: Boolean(obj.enabled),
    slots: cleanSlots.length > 0 ? cleanSlots : DEFAULT_REMINDERS_CONFIG.slots,
  };
}

export function isValidTheme(val: unknown): val is AppTheme {
  return val === "light" || val === "dark" || val === "midnight";
}

export function isValidWeightUnit(val: unknown): val is WeightUnit {
  return val === "kg" || val === "lbs";
}

export function clampHydrationGoalMl(val: unknown): number {
  const num = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(num) || num < 500) return DEFAULT_HYDRATION_GOAL_ML;
  return Math.min(6000, Math.round(num));
}

export function sanitizeAvatarUrl(val: unknown): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function sanitizeUserPrefs(raw: Partial<UserPrefs> | null | undefined): UserPrefs {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_USER_PREFS };
  }
  const cleanReminders = sanitizeReminders(raw.reminders);
  return {
    weightUnit: isValidWeightUnit(raw.weightUnit) ? raw.weightUnit : "kg",
    hydrationGoalMl:
      typeof raw.hydrationGoalMl === "number" && raw.hydrationGoalMl >= 500
        ? clampHydrationGoalMl(raw.hydrationGoalMl)
        : DEFAULT_HYDRATION_GOAL_ML,
    theme: isValidTheme(raw.theme) ? raw.theme : "light",
    customAvatarUrl: sanitizeAvatarUrl(raw.customAvatarUrl),
    ...(isValidLocale(raw.locale) ? { locale: raw.locale } : {}),
    ...(cleanReminders ? { reminders: cleanReminders } : {}),
  };
}

/**
 * Extracts CaloriePulse preferences stored inside Supabase Auth `user.user_metadata.caloriepulse_prefs`.
 * Kept separate from Google OAuth's `avatar_url` so re-authenticating with Google never wipes the user's chosen avatar.
 */
export function extractPrefsFromMetadata(
  userMetadata: Record<string, unknown> | null | undefined
): Partial<UserPrefs> | null {
  if (!userMetadata || typeof userMetadata !== "object") return null;
  const raw = userMetadata.caloriepulse_prefs;
  if (!raw || typeof raw !== "object") return null;

  const obj = raw as Record<string, unknown>;
  const extracted: Partial<UserPrefs> = {};

  if (isValidTheme(obj.theme)) extracted.theme = obj.theme;
  if (isValidWeightUnit(obj.weightUnit)) extracted.weightUnit = obj.weightUnit;
  if (typeof obj.hydrationGoalMl === "number" && obj.hydrationGoalMl >= 500) {
    extracted.hydrationGoalMl = clampHydrationGoalMl(obj.hydrationGoalMl);
  }
  if ("customAvatarUrl" in obj) {
    extracted.customAvatarUrl = sanitizeAvatarUrl(obj.customAvatarUrl);
  }
  if (isValidLocale(obj.locale)) {
    extracted.locale = obj.locale;
  }
  const parsedRem = sanitizeReminders(obj.reminders);
  if (parsedRem) {
    extracted.reminders = parsedRem;
  }

  return Object.keys(extracted).length > 0 ? extracted : null;
}

/**
 * Extracts account preference columns from a `public.profiles` row when present.
 * Gracefully ignores missing columns so the app still works before the optional SQL migration is run.
 */
export function extractPrefsFromProfileRow(
  row: Record<string, unknown> | null | undefined
): Partial<UserPrefs> | null {
  if (!row || typeof row !== "object") return null;
  const extracted: Partial<UserPrefs> = {};

  if ("app_theme" in row && isValidTheme(row.app_theme)) {
    extracted.theme = row.app_theme;
  }
  if ("weight_unit" in row && isValidWeightUnit(row.weight_unit)) {
    extracted.weightUnit = row.weight_unit;
  }
  if (
    "hydration_goal_ml" in row &&
    row.hydration_goal_ml !== null &&
    row.hydration_goal_ml !== undefined
  ) {
    const parsed = Number(row.hydration_goal_ml);
    if (Number.isFinite(parsed) && parsed >= 500) {
      extracted.hydrationGoalMl = clampHydrationGoalMl(parsed);
    }
  }
  if ("custom_avatar_url" in row) {
    const avatar = sanitizeAvatarUrl(row.custom_avatar_url);
    if (avatar) {
      extracted.customAvatarUrl = avatar;
    }
  }

  return Object.keys(extracted).length > 0 ? extracted : null;
}

export function hasNonDefaultPrefs(prefs: UserPrefs): boolean {
  return (
    prefs.theme !== DEFAULT_USER_PREFS.theme ||
    prefs.weightUnit !== DEFAULT_USER_PREFS.weightUnit ||
    prefs.hydrationGoalMl !== DEFAULT_USER_PREFS.hydrationGoalMl ||
    prefs.customAvatarUrl !== null ||
    prefs.locale !== undefined ||
    Boolean(prefs.reminders?.enabled)
  );
}

/**
 * Resolves authoritative user preferences across cloud (`profiles` + Auth `user_metadata`)
 * and device-local cache.
 *
 * Priority:
 * 1. `profiles` table columns (supports full custom uploaded avatars too)
 * 2. Supabase Auth `user_metadata.caloriepulse_prefs` (instant cross-device sync, zero SQL required)
 * 3. `localPrefs` (preserves customizations made before cloud sync or during onboarding)
 * 4. `DEFAULT_USER_PREFS`
 */
export function mergeSyncedPrefs(params: {
  profileRow?: Record<string, unknown> | null;
  userMetadata?: Record<string, unknown> | null;
  localPrefs?: UserPrefs | null;
  onboardingLocalPrefs?: UserPrefs | null;
}): {
  prefs: UserPrefs;
  hasCloudPrefs: boolean;
  shouldBackfillCloud: boolean;
} {
  const fromProfile = extractPrefsFromProfileRow(params.profileRow);
  const fromMetadata = extractPrefsFromMetadata(params.userMetadata);

  const hasCloudPrefs = Boolean(fromProfile || fromMetadata);

  // Merge cloud layers: profile columns win for custom uploaded avatars (and any present value),
  // while metadata fills anything not present on the profile row.
  const cloudAvatar =
    fromProfile?.customAvatarUrl ??
    (fromMetadata && "customAvatarUrl" in fromMetadata
      ? fromMetadata.customAvatarUrl
      : undefined);

  const cloudTheme = fromProfile?.theme ?? fromMetadata?.theme;
  const cloudUnit = fromProfile?.weightUnit ?? fromMetadata?.weightUnit;
  const cloudHydration =
    fromProfile?.hydrationGoalMl ?? fromMetadata?.hydrationGoalMl;

  // If the user just completed onboarding before signing in, carry over their chosen avatar/unit
  const onboarding = params.onboardingLocalPrefs ?? null;
  const local = params.localPrefs ?? null;

  if (hasCloudPrefs) {
    const resolved: UserPrefs = {
      theme: cloudTheme ?? local?.theme ?? DEFAULT_USER_PREFS.theme,
      weightUnit:
        cloudUnit ??
        onboarding?.weightUnit ??
        local?.weightUnit ??
        DEFAULT_USER_PREFS.weightUnit,
      hydrationGoalMl:
        cloudHydration ??
        local?.hydrationGoalMl ??
        DEFAULT_USER_PREFS.hydrationGoalMl,
      customAvatarUrl:
        cloudAvatar !== undefined
          ? cloudAvatar
          : (onboarding?.customAvatarUrl ?? local?.customAvatarUrl ?? null),
      ...(fromMetadata?.locale ?? local?.locale
        ? { locale: fromMetadata?.locale ?? local?.locale }
        : {}),
      ...(fromMetadata?.reminders ?? local?.reminders
        ? { reminders: fromMetadata?.reminders ?? local?.reminders }
        : {}),
    };

    // If onboarding supplied a brand-new avatar/unit when cloud had none, push it up
    const onboardingAddedAvatar =
      !cloudAvatar && Boolean(onboarding?.customAvatarUrl);

    return {
      prefs: sanitizeUserPrefs(resolved),
      hasCloudPrefs: true,
      shouldBackfillCloud: onboardingAddedAvatar,
    };
  }

  // No cloud prefs exist yet (first time syncing an existing device, or brand-new user after onboarding)
  const fallbackSource =
    onboarding && hasNonDefaultPrefs(onboarding)
      ? {
          theme: local?.theme ?? onboarding.theme,
          weightUnit: onboarding.weightUnit,
          hydrationGoalMl: local?.hydrationGoalMl ?? onboarding.hydrationGoalMl,
          customAvatarUrl:
            onboarding.customAvatarUrl ?? local?.customAvatarUrl ?? null,
        }
      : local ?? DEFAULT_USER_PREFS;

  const resolved = sanitizeUserPrefs(fallbackSource);

  return {
    prefs: resolved,
    hasCloudPrefs: false,
    shouldBackfillCloud: hasNonDefaultPrefs(resolved),
  };
}

/**
 * Builds a compact payload for `supabase.auth.updateUser({ data: { caloriepulse_prefs } })`.
 * Keeps Auth JWT cookies small by excluding oversized base64 `data:` images (those sync via `profiles`).
 */
export function buildAuthMetadataPrefs(prefs: UserPrefs): AuthMetadataPrefs {
  const sanitized = sanitizeUserPrefs(prefs);
  const avatar = sanitized.customAvatarUrl;
  const isLargeDataUri =
    Boolean(avatar) &&
    avatar!.startsWith("data:") &&
    avatar!.length > MAX_JWT_AVATAR_LENGTH;

  return {
    theme: sanitized.theme,
    weightUnit: sanitized.weightUnit,
    hydrationGoalMl: sanitized.hydrationGoalMl,
    customAvatarUrl: isLargeDataUri ? null : avatar,
    ...(sanitized.locale ? { locale: sanitized.locale } : {}),
    ...(sanitized.reminders ? { reminders: sanitized.reminders } : {}),
    hasCustomUploadedAvatar: isLargeDataUri || undefined,
    updatedAt: new Date().toISOString(),
  };
}
