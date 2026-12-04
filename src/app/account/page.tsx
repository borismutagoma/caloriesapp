"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  Cloud,
  Droplets,
  Flame,
  Globe,
  LogOut,
  Minus,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  Scale,
  Shield,
  Sparkles,
  User,
} from "lucide-react";
import { AvatarPicker } from "@/components/avatar-picker";
import { useTracker } from "@/context/tracker-context";
import { getMessages } from "@/lib/i18n";
import { APP_THEMES } from "@/lib/media-catalog";
import {
  formatWeightByUnit,
  resolveLatestWeightKg,
} from "@/lib/nutrition-utils";

export default function AccountPage() {
  const router = useRouter();
  const {
    authUser,
    effectiveAvatarUrl,
    meals,
    weights,
    presets,
    goals,
    userProfile,
    weightUnit,
    hydrationGoalMl,
    theme,
    locale,
    reminders,
    setWeightUnit,
    updateHydrationGoal,
    setTheme,
    setLocale,
    updateReminders,
    setCustomAvatar,
    resetOnboarding,
    resetFirstLaunch,
    signOut,
  } = useTracker();

  const t = getMessages(locale);
  const [signingOut, setSigningOut] = useState(false);
  const [showAvatarDrawer, setShowAvatarDrawer] = useState(false);
  const [showRemindersDrawer, setShowRemindersDrawer] = useState(false);
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);

  const handleToggleReminders = async () => {
    const nextEnabled = !reminders.enabled;
    setNotifFeedback(null);
    if (
      nextEnabled &&
      typeof window !== "undefined" &&
      typeof Notification !== "undefined" &&
      Notification.permission === "default"
    ) {
      const perm = await Notification.requestPermission().catch(() => "denied");
      if (perm !== "granted") {
        setNotifFeedback(
          locale === "fr"
            ? "Autorisez les notifications dans votre navigateur pour recevoir les rappels."
            : "Allow notifications in your browser settings to receive meal reminders."
        );
      }
    }
    updateReminders({ ...reminders, enabled: nextEnabled });
  };

  const handleSendTestReminder = async () => {
    setNotifFeedback(null);
    if (typeof window === "undefined" || typeof Notification === "undefined") {
      setNotifFeedback(
        locale === "fr"
          ? "Notifications non supportées sur ce navigateur."
          : "Notifications aren't supported in this browser."
      );
      return;
    }
    let perm = Notification.permission;
    if (perm === "default") {
      perm = await Notification.requestPermission().catch(() => "denied");
    }
    if (perm !== "granted") {
      setNotifFeedback(
        locale === "fr"
          ? "Notifications bloquées — activez-les dans les paramètres du site."
          : "Notifications are blocked — enable them in browser site settings."
      );
      return;
    }

    const title =
      locale === "fr"
        ? "Rappel CaloriePulse"
        : "CaloriePulse Meal Reminder";
    const body =
      locale === "fr"
        ? "C'est l'heure de manger ! Ouvrez l'app pour scanner votre repas."
        : "Time to eat! Tap to scan or log your meal.";

    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification(title, {
          body,
          icon: "/icons/icon-192.png",
          data: { url: "/log" },
        });
      } else {
        new Notification(title, { body, icon: "/icons/icon-192.png" });
      }
      setNotifFeedback(
        locale === "fr" ? "Notification envoyée !" : "Test notification sent!"
      );
    } catch {
      setNotifFeedback(
        locale === "fr"
          ? "Impossible d'afficher la notification."
          : "Could not display notification."
      );
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut();
    setSigningOut(false);
    router.push("/");
  };

  const displayName =
    authUser?.fullName || authUser?.email?.split("@")[0] || "Guest";
  const avatarInitial = displayName.charAt(0).toUpperCase();
  const latestWeightKg = resolveLatestWeightKg(
    weights,
    userProfile.currentWeightKg
  );

  const isDarkActive = theme === "dark" || theme === "midnight";

  return (
    <div className="space-y-5">
      {/* Curved Header matching Figma 14:555 ("Account Settings") */}
      <header
        style={{ backgroundColor: "var(--app-header-bg)" }}
        className="rounded-b-[32px] px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-6 text-white"
      >
        <h1 className="text-2xl font-bold tracking-tight text-white">
          {t.account.title}
        </h1>

        <div className="mt-4 flex items-center gap-3.5 rounded-[22px] bg-white/[0.08] p-3.5">
          <button
            type="button"
            onClick={() => setShowAvatarDrawer((v) => !v)}
            aria-label="Change profile avatar"
            className="relative shrink-0 transition-transform active:scale-95"
          >
            {effectiveAvatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={effectiveAvatarUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="size-15 rounded-[20px] object-cover ring-2 ring-[#F97316]"
              />
            ) : (
              <span className="flex size-15 items-center justify-center rounded-[20px] bg-[#F97316] text-xl font-bold text-white">
                {authUser ? avatarInitial : <Cloud className="size-6" />}
              </span>
            )}
            <span className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full bg-[#F97316] text-[10px] font-bold text-white ring-2 ring-[#111214]">
              ✎
            </span>
          </button>

          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-bold text-white">
              {displayName}
            </p>
            <p className="truncate text-xs text-white/65">
              {authUser?.email || "Not signed in"}
            </p>
            <div className="mt-1.5 flex items-center gap-2 text-[11px] font-semibold tabular-nums">
              {latestWeightKg > 0 && (
                <span className="rounded-full bg-[#F97316]/25 px-2 py-0.5 text-[#F97316]">
                  {formatWeightByUnit(latestWeightKg, weightUnit)}
                </span>
              )}
              <span className="text-white/60">
                {meals.length} meals · {weights.length} logs · {presets.length}{" "}
                saved
              </span>
            </div>
          </div>
        </div>
      </header>

      <div className="space-y-5 px-5">
        {/* General Section matching Figma 14:555 */}
        <section className="space-y-2.5">
          <h2 className="text-sm font-bold text-[var(--app-ink)]">General</h2>

          <div className="space-y-2.5">
            {/* Profile Avatar Picker Toggle Row */}
            <div className="overflow-hidden rounded-[22px] border border-[var(--app-border)] bg-[var(--app-surface)]">
              <button
                type="button"
                onClick={() => setShowAvatarDrawer((v) => !v)}
                aria-expanded={showAvatarDrawer}
                className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.03]"
              >
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-[14px] bg-[var(--app-surface-elevated)] text-[#F97316] shadow-xs">
                    <User className="size-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[var(--app-ink)]">
                      Profile Avatar
                    </p>
                    <p className="text-xs text-[var(--app-ink-muted)]">
                      Choose a premade 3D avatar or upload a photo
                    </p>
                  </div>
                </div>
                {showAvatarDrawer ? (
                  <ChevronDown className="size-4 text-[var(--app-ink-muted)]" />
                ) : (
                  <ChevronRight className="size-4 text-[var(--app-ink-muted)]" />
                )}
              </button>

              {showAvatarDrawer && (
                <div className="border-t border-[var(--app-border)] bg-[var(--app-bg)] px-4 py-5">
                  <AvatarPicker
                    selectedAvatarUrl={effectiveAvatarUrl}
                    onSelect={(url) => setCustomAvatar(url)}
                    compact
                  />
                </div>
              )}
            </div>

            {/* Appearance & Theme Choice (Light / Dark / Midnight Pro + Dark Mode Toggle from Figma 14:555) */}
            <div className="space-y-3 rounded-[22px] border border-[var(--app-border)] bg-[var(--app-surface)] p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-[14px] bg-[var(--app-surface-elevated)] text-[#F97316] shadow-xs">
                    <Moon className="size-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[var(--app-ink)]">
                      Dark Mode
                    </p>
                    <p className="text-xs text-[var(--app-ink-muted)]">
                      Quick switch or pick a custom palette below
                    </p>
                  </div>
                </div>

                {/* Orange Pill Toggle matching Figma 14:555 */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={isDarkActive}
                  aria-label="Toggle Dark Mode"
                  onClick={() => setTheme(isDarkActive ? "light" : "dark")}
                  className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors ${
                    isDarkActive ? "bg-[#F97316]" : "bg-[#D7D8D9]"
                  }`}
                >
                  <span
                    className={`size-6 rounded-full bg-white shadow-sm transition-transform ${
                      isDarkActive ? "translate-x-6" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* Clean Minimalist Vertical Theme List (no color swatch circles) */}
              <div className="space-y-1.5 pt-1">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--app-ink-muted)]">
                  <Palette className="size-3.5 text-[#F97316]" />
                  {t.account.appTheme}
                </p>
                <div
                  role="radiogroup"
                  aria-label="App Theme"
                  className="divide-y divide-[var(--app-border)] overflow-hidden rounded-[16px] border border-[var(--app-border)] bg-[var(--app-surface-elevated)]"
                >
                  {APP_THEMES.map((option) => {
                    const active = theme === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setTheme(option.id)}
                        className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors ${
                          active
                            ? "bg-[#F97316]/10"
                            : "hover:bg-[var(--app-surface)]"
                        }`}
                      >
                        <div className="min-w-0">
                          <p
                            className={`text-xs font-bold ${
                              active ? "text-[#F97316]" : "text-[var(--app-ink)]"
                            }`}
                          >
                            {option.name}
                          </p>
                          <p className="text-[11px] leading-snug text-[var(--app-ink-muted)]">
                            {option.subtitle}
                          </p>
                        </div>
                        <span
                          className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                            active
                              ? "border-[#F97316] bg-[#F97316] text-white"
                              : "border-[var(--app-border)] bg-transparent"
                          }`}
                        >
                          {active && <Check className="size-3 stroke-[3]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Language & Region Row (EN / FR auto-detected + cross-device synced) */}
            <div className="flex items-center justify-between gap-3 rounded-[20px] border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 py-3">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-[14px] bg-[var(--app-surface-elevated)] text-[#2563EB] shadow-xs">
                  <Globe className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[var(--app-ink)]">
                    {t.account.language}
                  </p>
                  <p className="text-xs text-[var(--app-ink-muted)]">
                    {t.account.languageDesc}
                  </p>
                </div>
              </div>

              <div className="inline-flex shrink-0 rounded-[12px] bg-[var(--app-surface-elevated)] p-1 shadow-xs">
                {(
                  [
                    { id: "en", label: "EN" },
                    { id: "fr", label: "FR" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={locale === opt.id}
                    onClick={() => setLocale(opt.id)}
                    className={`rounded-[9px] px-2.5 py-1 text-xs font-bold uppercase transition-colors ${
                      locale === opt.id
                        ? "bg-[#F97316] text-white"
                        : "text-[var(--app-ink-muted)] hover:text-[var(--app-ink)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Expandable Meal Reminders Drawer (clean, zero clutter) */}
            <div className="overflow-hidden rounded-[22px] border border-[var(--app-border)] bg-[var(--app-surface)]">
              <button
                type="button"
                onClick={() => setShowRemindersDrawer((v) => !v)}
                aria-expanded={showRemindersDrawer}
                className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.03]"
              >
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-[14px] bg-[var(--app-surface-elevated)] text-[#F97316] shadow-xs">
                    <Bell className="size-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[var(--app-ink)]">
                      {t.account.reminders}
                    </p>
                    <p className="text-xs text-[var(--app-ink-muted)]">
                      {reminders.enabled
                        ? `${reminders.slots.filter((s) => s.enabled).length} ${
                            locale === "fr" ? "rappels actifs" : "active slots"
                          }`
                        : t.account.remindersDesc}
                    </p>
                  </div>
                </div>
                {showRemindersDrawer ? (
                  <ChevronDown className="size-4 text-[var(--app-ink-muted)]" />
                ) : (
                  <ChevronRight className="size-4 text-[var(--app-ink-muted)]" />
                )}
              </button>

              {showRemindersDrawer && (
                <div className="space-y-3 border-t border-[var(--app-border)] bg-[var(--app-bg)] px-4 py-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-bold text-[var(--app-ink)]">
                      {t.account.enableReminders}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={reminders.enabled}
                      aria-label="Enable Meal Reminders"
                      onClick={() => void handleToggleReminders()}
                      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors ${
                        reminders.enabled ? "bg-[#F97316]" : "bg-[#D7D8D9]"
                      }`}
                    >
                      <span
                        className={`size-5 rounded-full bg-white shadow-sm transition-transform ${
                          reminders.enabled ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>

                  <div className="space-y-2">
                    {reminders.slots.map((slot) => (
                      <div
                        key={slot.category}
                        className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--app-surface)] px-3 py-2 text-xs"
                      >
                        <label className="flex cursor-pointer items-center gap-2 font-semibold text-[var(--app-ink)]">
                          <input
                            type="checkbox"
                            checked={slot.enabled}
                            onChange={() =>
                              updateReminders({
                                ...reminders,
                                slots: reminders.slots.map((s) =>
                                  s.category === slot.category
                                    ? { ...s, enabled: !s.enabled }
                                    : s
                                ),
                              })
                            }
                            className="size-4 rounded accent-[#F97316]"
                          />
                          {t.categories[slot.category]}
                        </label>
                        <input
                          type="time"
                          aria-label={`${slot.category} reminder time`}
                          value={slot.time}
                          onChange={(e) =>
                            updateReminders({
                              ...reminders,
                              slots: reminders.slots.map((s) =>
                                s.category === slot.category
                                  ? { ...s, time: e.target.value }
                                  : s
                              ),
                            })
                          }
                          className="rounded-xl bg-[var(--app-surface-elevated)] px-2.5 py-1 text-xs font-bold text-[var(--app-ink)] tabular-nums"
                        />
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleSendTestReminder()}
                    className="flex h-10 w-full items-center justify-center gap-1.5 rounded-[14px] bg-[var(--app-surface)] text-xs font-bold text-[var(--app-ink)] transition-colors hover:bg-[#F97316] hover:text-white"
                  >
                    <Bell className="size-3.5" />
                    {t.account.sendTest}
                  </button>

                  {notifFeedback && (
                    <p className="text-[11px] font-medium text-[#F97316]">
                      {notifFeedback}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Active Target Row */}
            <div className="flex items-center justify-between gap-3 rounded-[20px] border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 py-3 tabular-nums">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-[14px] bg-[var(--app-surface-elevated)] text-[#F97316] shadow-xs">
                  <Flame className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[var(--app-ink)]">
                    Active Daily Target
                  </p>
                  <p className="text-xs font-medium text-[var(--app-ink-muted)]">
                    {goals.dailyCalories > 0
                      ? `${goals.dailyCalories.toLocaleString()} kcal · ${goals.dailyProtein}g Protein`
                      : "Not configured yet"}
                  </p>
                </div>
              </div>
            </div>

            {/* Weight Unit Toggle Row (Kg / Lbs) */}
            <div className="flex items-center justify-between gap-3 rounded-[20px] border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 py-3">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-[14px] bg-[var(--app-surface-elevated)] text-[#2563EB] shadow-xs">
                  <Scale className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[var(--app-ink)]">
                    Weight Unit
                  </p>
                  <p className="text-xs text-[var(--app-ink-muted)]">
                    Applies to Weight, Goals &amp; Assessment
                  </p>
                </div>
              </div>

              <div className="inline-flex rounded-[12px] bg-[var(--app-surface-elevated)] p-1 shadow-xs">
                {(["kg", "lbs"] as const).map((unit) => (
                  <button
                    key={unit}
                    type="button"
                    aria-pressed={weightUnit === unit}
                    onClick={() => setWeightUnit(unit)}
                    className={`rounded-[9px] px-2.5 py-1 text-xs font-bold uppercase transition-colors ${
                      weightUnit === unit
                        ? "bg-[#F97316] text-white"
                        : "text-[var(--app-ink-muted)] hover:text-[var(--app-ink)]"
                    }`}
                  >
                    {unit}
                  </button>
                ))}
              </div>
            </div>

            {/* Daily Hydration Goal Row */}
            <div className="flex items-center justify-between gap-3 rounded-[20px] border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 py-3 tabular-nums">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-[14px] bg-[var(--app-surface-elevated)] text-[#2563EB] shadow-xs">
                  <Droplets className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[var(--app-ink)]">
                    Daily Water Goal
                  </p>
                  <p className="text-xs font-medium text-[var(--app-ink-muted)]">
                    {hydrationGoalMl} ml / day
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Decrease water goal by 250ml"
                  onClick={() => updateHydrationGoal(hydrationGoalMl - 250)}
                  className="flex size-8 items-center justify-center rounded-xl bg-[var(--app-surface-elevated)] text-[var(--app-ink)] shadow-xs hover:bg-[#F97316] hover:text-white"
                >
                  <Minus className="size-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Increase water goal by 250ml"
                  onClick={() => updateHydrationGoal(hydrationGoalMl + 250)}
                  className="flex size-8 items-center justify-center rounded-xl bg-[var(--app-surface-elevated)] text-[var(--app-ink)] shadow-xs hover:bg-[#F97316] hover:text-white"
                >
                  <Plus className="size-3.5" />
                </button>
              </div>
            </div>

            {/* Redo AI Plan Row */}
            <button
              type="button"
              onClick={resetOnboarding}
              className="flex w-full items-center justify-between gap-3 rounded-[20px] border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 py-3 text-left transition-colors hover:border-[#F97316]/50"
            >
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-[14px] bg-[var(--app-surface-elevated)] text-[#F97316] shadow-xs">
                  <Sparkles className="size-4" />
                </span>
                <span className="text-sm font-semibold text-[var(--app-ink)]">
                  {goals.dailyCalories > 0
                    ? "Redo AI Plan Builder"
                    : "Build My Plan with AI"}
                </span>
              </div>
              <ChevronRight className="size-4 text-[var(--app-ink-muted)]" />
            </button>
          </div>
        </section>

        {/* Security & Session Section */}
        <section className="space-y-2.5">
          <h2 className="text-sm font-bold text-[var(--app-ink)]">
            Security &amp; Session
          </h2>

          <div className="space-y-2.5">
            {authUser && (
              <button
                type="button"
                disabled={signingOut}
                onClick={handleSignOut}
                className="flex w-full items-center justify-between gap-3 rounded-[20px] border border-red-500/20 bg-red-500/10 px-3.5 py-3 text-left transition-colors hover:bg-red-500/15 disabled:opacity-60"
              >
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-[14px] bg-[var(--app-surface-elevated)] text-red-500 shadow-xs">
                    <LogOut className="size-4" />
                  </span>
                  <span className="text-sm font-semibold text-red-500">
                    {signingOut ? "Signing out..." : "Sign Out"}
                  </span>
                </div>
                <ChevronRight className="size-4 text-red-400" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                resetFirstLaunch();
                router.push("/");
              }}
              className="flex w-full items-center justify-between gap-3 rounded-[20px] border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 py-3 text-left transition-colors hover:border-[#F97316]/50"
            >
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-[14px] bg-[var(--app-surface-elevated)] text-[var(--app-ink)] shadow-xs">
                  <Shield className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[var(--app-ink)]">
                    Demo / Reset First Launch
                  </p>
                  <p className="text-xs text-[var(--app-ink-muted)]">
                    Clears local state to preview first-time onboarding
                  </p>
                </div>
              </div>
              <RotateCcw className="size-4 text-[var(--app-ink-muted)]" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
