"use client";

import { Flame } from "lucide-react";
import { BottomNav } from "@/components/bottom-nav";
import { GoalOnboardingOverlay } from "@/components/goal-onboarding-overlay";
import { useTracker } from "@/context/tracker-context";
import { shouldShowMainApp } from "@/lib/nutrition-utils";

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    isLoaded,
    supabaseReady,
    authUser,
    userProfile,
    isRedoingOnboarding,
  } = useTracker();

  const showMainApp = shouldShowMainApp({
    isLoaded,
    supabaseReady,
    hasAuthUser: authUser !== null,
    onboardingCompleted: userProfile.onboardingCompleted,
    isRedoingOnboarding,
  });

  return (
    <>
      {/* Hydration-safe Sandow splash while session & storage load */}
      {!isLoaded && (
        <div className="flex min-h-screen items-center justify-center bg-[#111214] text-white">
          <div className="flex flex-col items-center gap-3">
            <span className="flex size-16 items-center justify-center rounded-[20px] bg-[#F97316] text-white shadow-[0_12px_32px_rgba(249,115,22,0.4)]">
              <Flame className="size-8 animate-pulse" />
            </span>
            <span className="text-base font-bold tracking-tight text-white">
              CaloriePulse
            </span>
            <span className="text-xs font-medium text-white/55">
              Your personal nutrition AI coach
            </span>
          </div>
        </div>
      )}

      {/* First-time Onboarding OR Returning User Sign-In Gate */}
      {isLoaded && !showMainApp && <GoalOnboardingOverlay />}

      {/* Keep route segment mounted (hidden while gated) for Next.js 16 instant-navigation compatibility */}
      <main
        className={
          showMainApp
            ? "min-h-screen bg-[var(--app-bg)] text-[var(--app-ink)] pb-28 transition-colors duration-200"
            : "hidden"
        }
        aria-hidden={!showMainApp}
      >
        {children}
      </main>

      {showMainApp && <BottomNav />}
    </>
  );
}
