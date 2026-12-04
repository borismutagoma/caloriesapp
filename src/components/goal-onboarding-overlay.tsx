"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ChevronLeft,
  Eye,
  EyeOff,
  Flame,
  Loader2,
  Lock,
  Mail,
  Mic,
  Moon,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Utensils,
} from "lucide-react";
import { AssessmentAgeWheel } from "@/components/assessment-age-wheel";
import { AvatarPicker } from "@/components/avatar-picker";
import { FitnessLevelArc } from "@/components/fitness-level-arc";
import { MetricRulerCard } from "@/components/metric-ruler-card";
import {
  GoalBulkIllustration,
  GoalCutIllustration,
  GoalRecompIllustration,
  MealsFiveIllustration,
  MealsFourIllustration,
  MealsThreeIllustration,
  MealsTwoIllustration,
  SleepHighIllustration,
  SleepLowIllustration,
  SleepMediumIllustration,
  SleepOptimalIllustration,
} from "@/components/onboarding-illustrations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTracker } from "@/context/tracker-context";
import {
  canAdvanceGuidedStep,
  kgToLbs,
  lbsToKg,
} from "@/lib/nutrition-utils";
import type {
  AiGoalRecommendation,
  Gender,
  PrimaryGoal,
  WeightUnit,
} from "@/lib/types";

type GuidedStep = 1 | 2 | 3 | 4 | 5 | 6 | 7;
const TOTAL_ASSESSMENT_STEPS = 7;

const GENDER_CARDS: Array<{
  id: Gender;
  title: string;
  subtitle: string;
  symbol: string;
}> = [
  {
    id: "male",
    title: "Male",
    subtitle: "Uses male metabolic baseline (Mifflin-St Jeor +5)",
    symbol: "♂",
  },
  {
    id: "female",
    title: "Female",
    subtitle: "Uses female metabolic baseline (Mifflin-St Jeor −161)",
    symbol: "♀",
  },
];

type ScreenMode = "choose" | "guided" | "fast-ai" | "blueprint" | "auth";
type AuthIntent = "signup" | "signin";

interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<{
    isFinal?: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

const PRIMARY_GOAL_CARDS: Array<{
  id: PrimaryGoal;
  title: string;
  subtitle: string;
  Illustration: React.ComponentType<{ selected?: boolean }>;
}> = [
  {
    id: "cut",
    title: "Lose Fat / Lean Out",
    subtitle: "Steady calorie deficit while protecting lean muscle",
    Illustration: GoalCutIllustration,
  },
  {
    id: "maintain",
    title: "Body Recomposition",
    subtitle: "Trim body fat & build strength near maintenance",
    Illustration: GoalRecompIllustration,
  },
  {
    id: "bulk",
    title: "Build Muscle / Bulk",
    subtitle: "Controlled surplus for lean size & performance",
    Illustration: GoalBulkIllustration,
  },
];

const MEAL_FREQUENCY_CARDS: Array<{
  value: string;
  title: string;
  subtitle: string;
  Illustration: React.ComponentType<{ selected?: boolean }>;
}> = [
  {
    value: "2 Big Meals",
    title: "2 Big Meals",
    subtitle: "Intermittent fasting or larger satiating plates",
    Illustration: MealsTwoIllustration,
  },
  {
    value: "3 Classic Meals",
    title: "3 Classic Meals",
    subtitle: "Balanced breakfast, lunch, and dinner rhythm",
    Illustration: MealsThreeIllustration,
  },
  {
    value: "4 Meals + Post-Workout",
    title: "4 Meals + Post-Workout",
    subtitle: "Steady protein feedings around training",
    Illustration: MealsFourIllustration,
  },
  {
    value: "5+ Small Meals",
    title: "5+ Small Meals",
    subtitle: "Frequent lighter meals for high output or lean bulks",
    Illustration: MealsFiveIllustration,
  },
];

const SLEEP_CARDS: Array<{
  value: string;
  title: string;
  subtitle: string;
  Illustration: React.ComponentType<{ selected?: boolean }>;
}> = [
  {
    value: "Under 6 hrs",
    title: "Under 6 hrs",
    subtitle: "Higher recovery & hunger-management support",
    Illustration: SleepLowIllustration,
  },
  {
    value: "6–7 hrs",
    title: "6–7 hrs",
    subtitle: "Moderate sleep — steady protein & satiety focus",
    Illustration: SleepMediumIllustration,
  },
  {
    value: "7–8 hrs (Optimal)",
    title: "7–8 hrs (Optimal)",
    subtitle: "Great baseline for recovery & body composition",
    Illustration: SleepOptimalIllustration,
  },
  {
    value: "8+ hrs",
    title: "8+ hrs",
    subtitle: "Deep recovery supporting intense training volume",
    Illustration: SleepHighIllustration,
  },
];

// Acoustic waveform bars matching Figma 4:2387 ("AI Vocal Analysis")
const VOCAL_BARS = [
  { h: 24, shade: "bg-[#D7D8D9]" },
  { h: 72, shade: "bg-[#D7D8D9]" },
  { h: 46, shade: "bg-[#D7D8D9]" },
  { h: 64, shade: "bg-[#9EA0A5]" },
  { h: 36, shade: "bg-[#676C75]" },
  { h: 78, shade: "bg-[#393C43]" },
  { h: 112, shade: "bg-[#111214]" },
  { h: 52, shade: "bg-[#393C43]" },
  { h: 76, shade: "bg-[#676C75]" },
  { h: 44, shade: "bg-[#9EA0A5]" },
  { h: 98, shade: "bg-[#D7D8D9]" },
  { h: 68, shade: "bg-[#D7D8D9]" },
  { h: 42, shade: "bg-[#D7D8D9]" },
  { h: 26, shade: "bg-[#D7D8D9]" },
];

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

/** Sandow radio indicator matching Figma 4:2863 */
function OptionRadio({ selected }: { selected: boolean }) {
  return (
    <span
      className={`flex size-6 shrink-0 items-center justify-center rounded-[7px] border-2 transition-colors ${
        selected ? "border-white bg-white/15" : "border-[#111214]/80 bg-transparent"
      }`}
    >
      {selected && <span className="size-2.5 rounded-full bg-white" />}
    </span>
  );
}

export function GoalOnboardingOverlay() {
  const router = useRouter();
  const {
    authUser,
    supabaseReady,
    isRedoingOnboarding,
    userProfile,
    weightUnit,
    effectiveAvatarUrl,
    setWeightUnit,
    setCustomAvatar,
    updateUserProfile,
    setAiRecommendation,
    savePendingPlan,
    applyAiRecommendation,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signOut,
    cancelRedoOnboarding,
  } = useTracker();

  // Always show the "Welcome To CaloriePulse" home page first when signed out
  const [mode, setMode] = useState<ScreenMode>("choose");
  const [authIntent, setAuthIntent] = useState<AuthIntent>("signin");
  const [returnMode, setReturnMode] = useState<ScreenMode>("choose");

  // Guided Setup (7 Figma steps) — ZERO prefilled inputs and ZERO auto-selected answers
  const [step, setStep] = useState<GuidedStep>(1);
  const [primaryGoal, setPrimaryGoal] = useState<PrimaryGoal | null>(null);
  const [gender, setGender] = useState<Gender | null>(null);
  const [age, setAge] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [currentWeight, setCurrentWeight] = useState("");
  const [targetWeight, setTargetWeight] = useState("");
  const [activityLevel, setActivityLevel] = useState("");
  const [mealFrequency, setMealFrequency] = useState("");
  const [sleepHours, setSleepHours] = useState("");
  const [selectedAvatar, setSelectedAvatar] = useState<string | null>(
    effectiveAvatarUrl
  );

  // Fast AI Conversational Mode state
  const [fastText, setFastText] = useState("");
  const [conversation, setConversation] = useState<ChatTurn[]>([]);
  const [followUpQuestion, setFollowUpQuestion] = useState<string | null>(null);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [isListening, setIsListening] = useState(false);

  // Shared plan calculation & error state
  const [isCalculating, setIsCalculating] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [recommendation, setRecommendation] =
    useState<AiGoalRecommendation | null>(null);

  // Auth form state
  const [showEmailForm, setShowEmailForm] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const fastInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const err = params.get("auth_error");
    const notice = params.get("auth_notice");

    if (err || notice) {
      setMode("auth");
      setAuthIntent("signin");
      setShowEmailForm(true);
      if (err) setAuthError(err);
      if (notice === "email_verified") {
        setAuthInfo(
          "Your email is verified! Sign in below with your email and password to access your account."
        );
      }
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const handleToggleUnit = (nextUnit: WeightUnit) => {
    if (nextUnit === weightUnit) return;
    const convertStr = (val: string) => {
      const n = parseFloat(val);
      if (Number.isNaN(n) || n <= 0) return val;
      return nextUnit === "lbs" ? kgToLbs(n).toFixed(1) : lbsToKg(n).toFixed(1);
    };
    setCurrentWeight((prev) => convertStr(prev));
    setTargetWeight((prev) => convertStr(prev));
    setWeightUnit(nextUnit);
  };

  const toKgValue = (val: string): string => {
    if (val.trim() === "") return "";
    const n = parseFloat(val);
    if (Number.isNaN(n)) return "";
    return weightUnit === "lbs" ? String(lbsToKg(n)) : String(n);
  };

  const canAdvanceCurrentStep = canAdvanceGuidedStep(step, {
    primaryGoal,
    gender,
    age,
    heightCm,
    currentWeight: toKgValue(currentWeight),
    targetWeight: toKgValue(targetWeight),
    activityLevel,
    mealFrequency,
    sleepHours,
  });

  const handleCalculateGuided = async () => {
    if (!primaryGoal || !gender || !activityLevel || !mealFrequency || !sleepHours)
      return;
    setPlanError(null);
    setIsCalculating(true);

    const parsedAge = Number(age);
    const parsedHeight = Number(heightCm);
    const parsedCurrentKg = Number(toKgValue(currentWeight));
    const parsedTargetKg = Number(toKgValue(targetWeight));

    try {
      const res = await fetch("/api/calculate-goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "form",
          profile: {
            gender,
            age: parsedAge,
            heightCm: parsedHeight,
            currentWeightKg: parsedCurrentKg,
            targetWeightKg: parsedTargetKg,
            activityLevel,
            primaryGoal,
            mealFrequency,
            sleepHours,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPlanError(
          data.error || "Could not build your plan. Please try again."
        );
        return;
      }

      const rec: AiGoalRecommendation = {
        extracted_profile: data.extracted_profile,
        daily_calories: data.daily_calories,
        protein_g: data.protein_g,
        carbs_g: data.carbs_g,
        fat_g: data.fat_g,
        estimated_weekly_change_kg: data.estimated_weekly_change_kg ?? 0,
        meal_split_advice: data.meal_split_advice ?? "",
        ai_rationale: data.ai_rationale ?? "",
      };

      setRecommendation(rec);
      updateUserProfile(rec.extracted_profile);
      setAiRecommendation(rec);
      setReturnMode("guided");
      setMode("blueprint");
    } catch {
      setPlanError("Network error while building your plan. Please try again.");
    } finally {
      setIsCalculating(false);
    }
  };

  const handleFastAiSubmit = async (overrideText?: string) => {
    const trimmed = (overrideText ?? fastText).trim();
    if (!trimmed || isCalculating) return;

    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
    }

    const nextTurns: ChatTurn[] = [
      ...conversation,
      { role: "user", text: trimmed },
    ];
    setConversation(nextTurns);
    setFastText("");
    setPlanError(null);
    setIsCalculating(true);

    try {
      const res = await fetch("/api/calculate-goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "text",
          description: trimmed,
          messages: nextTurns,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setPlanError(
          data.error || "Could not analyze your goals. Please try again."
        );
        return;
      }

      if (data.status === "needs_info") {
        const question =
          data.follow_up_question ||
          "Could you share your age, height, current weight, target weight, and weekly activity?";
        setFollowUpQuestion(question);
        setMissingFields(
          Array.isArray(data.missing_fields) ? data.missing_fields : []
        );
        setConversation((prev) => [
          ...prev,
          { role: "assistant", text: question },
        ]);
        window.setTimeout(() => fastInputRef.current?.focus(), 80);
        return;
      }

      const rec: AiGoalRecommendation = {
        extracted_profile: data.extracted_profile,
        daily_calories: data.daily_calories,
        protein_g: data.protein_g,
        carbs_g: data.carbs_g,
        fat_g: data.fat_g,
        estimated_weekly_change_kg: data.estimated_weekly_change_kg ?? 0,
        meal_split_advice: data.meal_split_advice ?? "",
        ai_rationale: data.ai_rationale ?? "",
      };

      setFollowUpQuestion(null);
      setMissingFields([]);
      setRecommendation(rec);
      updateUserProfile(rec.extracted_profile);
      setAiRecommendation(rec);
      setReturnMode("fast-ai");
      setMode("blueprint");
    } catch {
      setPlanError("Network error while analyzing your goals.");
    } finally {
      setIsCalculating(false);
    }
  };

  const handleToggleVoice = () => {
    setPlanError(null);

    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setPlanError(
        "Voice input isn't supported in this browser — type your goals above instead."
      );
      fastInputRef.current?.focus();
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.lang = "en-US";
      recognition.continuous = false;
      recognition.interimResults = true;

      let latestTranscript = "";

      recognition.onresult = (event) => {
        let combined = "";
        for (let i = 0; i < event.results.length; i++) {
          combined += event.results[i][0].transcript;
        }
        latestTranscript = combined.trim();
        setFastText(latestTranscript);
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error !== "no-speech" && event.error !== "aborted") {
          setPlanError(
            "Couldn't access microphone. Check browser mic permissions or type instead."
          );
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        if (latestTranscript.trim().length > 0) {
          void handleFastAiSubmit(latestTranscript);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setPlanError("Could not start microphone. Try typing your goals above.");
    }
  };

  const handleSaveAlreadySignedIn = () => {
    if (!recommendation) return;
    applyAiRecommendation(recommendation);
    router.push("/");
  };

  const handleGoogleAuth = async () => {
    setAuthError(null);
    setAuthInfo(null);
    if (recommendation) {
      savePendingPlan(recommendation);
    }
    setAuthLoading(true);
    const { error } = await signInWithGoogle();
    setAuthLoading(false);
    if (error) {
      setAuthError(error);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);

    if (!email.trim() || password.length < 6) {
      setAuthError("Enter a valid email and a password of at least 6 characters.");
      return;
    }

    if (recommendation) {
      savePendingPlan(recommendation);
    }

    setAuthLoading(true);
    if (authIntent === "signin") {
      const { error } = await signInWithEmail(email, password);
      setAuthLoading(false);
      if (error) {
        setAuthError(error);
      } else {
        router.push("/");
      }
      return;
    }

    const { error, needsConfirmation } = await signUpWithEmail(email, password);
    setAuthLoading(false);
    if (error) {
      setAuthError(error);
      return;
    }
    if (needsConfirmation) {
      setAuthInfo(
        "Check your email to confirm your account — once verified, your custom blueprint will be ready."
      );
      return;
    }
    router.push("/");
  };

  const handleContinueLocalDemo = () => {
    if (!recommendation) return;
    applyAiRecommendation(recommendation);
    router.push("/");
  };

  const handleGuidedBack = () => {
    setPlanError(null);
    if (step === 1) {
      setMode("choose");
    } else {
      setStep((prev) => (prev - 1) as GuidedStep);
    }
  };

  const isOrangeStep = mode === "guided" && step === 4;
  const isWelcome = mode === "choose";

  const weightMin = weightUnit === "lbs" ? 66 : 30;
  const weightMax = weightUnit === "lbs" ? 550 : 250;
  const weightPlaceholder = weightUnit === "lbs" ? "165" : "75.0";
  const weightSeed = weightUnit === "lbs" ? 165 : 75;

  return (
    <div
      className={`flex min-h-screen flex-col transition-colors duration-300 ${
        isWelcome
          ? "relative overflow-hidden bg-[#111214] text-white"
          : isOrangeStep
            ? "bg-[#F97316] text-white"
            : "bg-white text-[#111214]"
      }`}
      role="main"
      aria-label="Interactive health and lifestyle onboarding"
    >
      {/* ===================== SCREEN 1: WELCOME (FIGMA 4:335) ===================== */}
      {mode === "choose" && (
        <>
          {/* Full-bleed Figma hero artwork + bottom charcoal fade */}
          <div
            className="pointer-events-none absolute inset-0 overflow-hidden"
            aria-hidden="true"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/figma/welcome-hero.png"
              alt=""
              className="h-full w-full object-cover object-center opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#111214]/25 via-[#111214]/60 to-[#111214]" />
          </div>

          {/* Top Bar (Cancel if redoing, Sign out if brand-new account) */}
          <header className="relative z-10 flex items-center justify-between px-5 pt-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#111214]/55 px-3 py-1.5 backdrop-blur-md">
              <span className="flex size-6 items-center justify-center rounded-lg bg-[#F97316] text-white">
                <Flame className="size-3.5" />
              </span>
              <span className="text-xs font-bold tracking-tight text-white">
                CaloriePulse
              </span>
            </div>

            {isRedoingOnboarding && userProfile.onboardingCompleted ? (
              <button
                type="button"
                onClick={cancelRedoOnboarding}
                className="rounded-full bg-[#111214]/65 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-[#111214]"
              >
                Cancel
              </button>
            ) : authUser ? (
              <button
                type="button"
                onClick={() => void signOut()}
                className="rounded-full bg-[#111214]/65 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-[#111214]"
              >
                Sign Out
              </button>
            ) : null}
          </header>

          {/* Bottom-aligned Hero Content matching Figma 4:335 */}
          <div className="relative z-10 mt-auto flex flex-col items-center px-6 pt-12 pb-10 text-center">
            <span className="flex size-16 items-center justify-center rounded-[22px] border border-white/25 bg-white/15 text-white shadow-[0_12px_32px_rgba(0,0,0,0.35)] backdrop-blur-md">
              <Flame className="size-8 text-white" />
            </span>

            <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-[#F97316]">
              Let&apos;s build your plan
            </p>
            <h1 className="mt-1.5 text-[34px] leading-[1.15] font-bold tracking-tight text-white">
              Welcome To
              <br />
              CaloriePulse
            </h1>
            <p className="mt-2.5 max-w-[280px] text-sm leading-relaxed text-white/80">
              Your personal nutrition &amp; fitness AI assistant.
            </p>

            <div className="mt-8 w-full space-y-3">
              {/* Primary CTA: Pulse Orange Get Started -> Guided Setup */}
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setPlanError(null);
                  setMode("guided");
                }}
                className="flex h-14 w-full items-center justify-center gap-3 rounded-[21px] bg-[#F97316] px-6 text-base font-semibold text-white shadow-[0_12px_28px_rgba(249,115,22,0.4)] transition-all hover:bg-[#EA580C] active:scale-[0.98]"
              >
                <span>Start Guided Setup</span>
                <ArrowRight className="size-5" />
              </button>

              {/* Secondary Fast AI Mode CTA */}
              <button
                type="button"
                onClick={() => {
                  setPlanError(null);
                  setMode("fast-ai");
                  window.setTimeout(() => fastInputRef.current?.focus(), 80);
                }}
                className="flex h-13 w-full items-center justify-center gap-2.5 rounded-[21px] border border-white/20 bg-[#111214]/70 px-5 text-sm font-semibold text-white backdrop-blur-md transition-all hover:bg-[#111214]/90 active:scale-[0.98]"
              >
                <Sparkles className="size-4 text-[#F97316]" />
                <span>Fast AI Mode (Voice or Text)</span>
              </button>
            </div>

            {!authUser && (
              <p className="mt-6 text-sm font-medium text-white/80">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setAuthIntent("signin");
                    setShowEmailForm(true);
                    setAuthError(null);
                    setAuthInfo(null);
                    setReturnMode("choose");
                    setMode("auth");
                  }}
                  className="font-semibold text-[#F97316] underline underline-offset-4 hover:text-[#FB923C]"
                >
                  Sign In
                </button>
              </p>
            )}
          </div>
        </>
      )}

      {/* ===================== SCREEN 2: 6-STEP FIGMA ASSESSMENT (4:2863, 4:2488, 4:2544, 4:2664, 10:2960) ===================== */}
      {mode === "guided" && (
        <>
          <header className="flex items-center gap-3 px-5 pt-6">
            <button
              type="button"
              onClick={handleGuidedBack}
              aria-label="Go back"
              className={`flex size-12 shrink-0 items-center justify-center rounded-[18px] transition-all active:scale-95 ${
                isOrangeStep
                  ? "bg-white text-[#111214] shadow-sm hover:bg-white/90"
                  : "bg-[#F3F3F4] text-[#111214] hover:bg-[#E5E7EB]"
              }`}
            >
              <ChevronLeft className="size-5 stroke-[2.2]" />
            </button>

            <span
              className={`flex-1 text-lg font-bold tracking-tight ${
                isOrangeStep ? "text-white" : "text-[#111214]"
              }`}
            >
              Assessment
            </span>

            <span
              role="progressbar"
              aria-label="Onboarding progress"
              aria-valuemin={1}
              aria-valuemax={TOTAL_ASSESSMENT_STEPS}
              aria-valuenow={step}
              className="rounded-[11px] bg-[#DBEAFE] px-3 py-1.5 text-xs font-semibold text-[#2563EB] tabular-nums"
            >
              {step} of {TOTAL_ASSESSMENT_STEPS}
            </span>
          </header>

          <div className="flex flex-1 flex-col justify-between px-5 pt-6 pb-8">
            <div className="space-y-5">
              {/* STEP 1 OF 6: PRIMARY GOAL (FIGMA 4:2863) */}
              {step === 1 && (
                <>
                  <div className="text-center">
                    <h1 className="text-[28px] leading-[1.2] font-bold tracking-tight text-[#111214]">
                      What&apos;s your fitness goal/target?
                    </h1>
                    <p className="mt-1.5 text-sm text-[#676C75]">
                      Choose your primary target to tailor your calories.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {PRIMARY_GOAL_CARDS.map((card) => {
                      const selected = primaryGoal === card.id;
                      const Illustration = card.Illustration;
                      return (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => setPrimaryGoal(card.id)}
                          aria-pressed={selected}
                          className={`flex w-full items-center gap-3.5 rounded-[20px] px-4 py-3.5 text-left transition-all active:scale-[0.99] ${
                            selected
                              ? "bg-[#F97316] text-white ring-4 ring-[#F97316]/25"
                              : "bg-[#F3F3F4] text-[#111214] hover:bg-[#EAEBEF]"
                          }`}
                        >
                          <div className="shrink-0">
                            <Illustration selected={selected} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-base font-semibold ${
                                selected ? "text-white" : "text-[#111214]"
                              }`}
                            >
                              {card.title}
                            </p>
                            <p
                              className={`mt-0.5 text-xs leading-snug ${
                                selected ? "text-white/85" : "text-[#676C75]"
                              }`}
                            >
                              {card.subtitle}
                            </p>
                          </div>
                          <OptionRadio selected={selected} />
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* STEP 2 OF 7: GENDER (MALE / FEMALE FOR MIFFLIN-ST JEOR BMR) */}
              {step === 2 && (
                <>
                  <div className="text-center">
                    <h1 className="text-[28px] leading-[1.2] font-bold tracking-tight text-[#111214]">
                      What&apos;s your gender?
                    </h1>
                    <p className="mt-1.5 text-sm text-[#676C75]">
                      Helps personalize your daily calorie &amp; macro baseline.
                    </p>
                  </div>

                  <div className="space-y-3 pt-2">
                    {GENDER_CARDS.map((card) => {
                      const selected = gender === card.id;
                      return (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => setGender(card.id)}
                          aria-pressed={selected}
                          className={`flex w-full items-center gap-4 rounded-[22px] px-4 py-4 text-left transition-all active:scale-[0.99] ${
                            selected
                              ? "bg-[#F97316] text-white ring-4 ring-[#F97316]/25"
                              : "bg-[#F3F3F4] text-[#111214] hover:bg-[#EAEBEF]"
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`flex size-14 shrink-0 items-center justify-center rounded-[18px] text-2xl font-bold ${
                              selected
                                ? "bg-white/20 text-white"
                                : "bg-white text-[#F97316] shadow-xs"
                            }`}
                          >
                            {card.symbol}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-lg font-bold ${
                                selected ? "text-white" : "text-[#111214]"
                              }`}
                            >
                              {card.title}
                            </p>
                            <p
                              className={`mt-0.5 text-xs leading-snug ${
                                selected ? "text-white/85" : "text-[#676C75]"
                              }`}
                            >
                              {card.subtitle}
                            </p>
                          </div>
                          <OptionRadio selected={selected} />
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* STEP 3 OF 7: AGE VERTICAL SCROLL WHEEL (FIGMA 4:2488) */}
              {step === 3 && (
                <>
                  <div className="text-center">
                    <h1 className="text-[28px] leading-[1.2] font-bold tracking-tight text-[#111214]">
                      What&apos;s your Age?
                    </h1>
                    <p className="mt-1.5 text-sm text-[#676C75]">
                      Scroll up or down to pick your age and personalize your
                      BMR.
                    </p>
                  </div>

                  <AssessmentAgeWheel value={age} onChange={setAge} />
                </>
              )}

              {/* STEP 4 OF 7: WEIGHT & HEIGHT — FULL PULSE ORANGE HORIZONTAL SCROLL RULERS (FIGMA 4:2544) */}
              {step === 4 && (
                <>
                  <div className="text-center">
                    <h1 className="text-[26px] leading-[1.2] font-bold tracking-tight text-white">
                      What&apos;s your weight &amp; height?
                    </h1>
                    <p className="mt-1 text-xs font-medium text-white/85">
                      Slide each ruler left or right to compute exact macros.
                    </p>
                  </div>

                  {/* Kg / Lbs Toggle Pills matching Figma 4:2544 */}
                  <div className="grid grid-cols-2 gap-3">
                    {(["kg", "lbs"] as const).map((unit) => {
                      const active = weightUnit === unit;
                      return (
                        <button
                          key={unit}
                          type="button"
                          onClick={() => handleToggleUnit(unit)}
                          aria-pressed={active}
                          className={`h-11 rounded-[16px] text-sm font-bold transition-all ${
                            active
                              ? "bg-white text-[#F97316] shadow-md"
                              : "bg-white/20 text-white hover:bg-white/30"
                          }`}
                        >
                          {unit === "kg" ? "Kg" : "Lbs"}
                        </button>
                      );
                    })}
                  </div>

                  {/* Ruler 1: Current Weight (horizontal scroll left/right) */}
                  <MetricRulerCard
                    id="onb-current-weight"
                    label="Current Weight"
                    unit={weightUnit}
                    value={currentWeight}
                    placeholder={weightPlaceholder}
                    min={weightMin}
                    max={weightMax}
                    step={0.5}
                    decimals={1}
                    emptySeed={weightSeed}
                    onChange={setCurrentWeight}
                  />

                  {/* Ruler 2: Height (horizontal scroll left/right) */}
                  <MetricRulerCard
                    id="onb-height"
                    label="Height"
                    unit="cm"
                    value={heightCm}
                    placeholder="175"
                    min={120}
                    max={230}
                    step={1}
                    decimals={0}
                    emptySeed={175}
                    onChange={setHeightCm}
                  />

                  {/* Ruler 3: Target Weight (horizontal scroll left/right) */}
                  <MetricRulerCard
                    id="onb-target-weight"
                    label={`Target Weight (${weightUnit})`}
                    unit={weightUnit}
                    value={targetWeight}
                    placeholder={weightUnit === "lbs" ? "155" : "70.0"}
                    min={weightMin}
                    max={weightMax}
                    step={0.5}
                    decimals={1}
                    emptySeed={weightUnit === "lbs" ? 155 : 70}
                    onChange={setTargetWeight}
                  />
                </>
              )}

              {/* STEP 5 OF 7: FITNESS LEVEL ARC GAUGE (FIGMA 4:2664) */}
              {step === 5 && (
                <>
                  <div className="text-center">
                    <h1 className="text-[28px] leading-[1.2] font-bold tracking-tight text-[#111214]">
                      How would you rate your fitness level?
                    </h1>
                    <p className="mt-1.5 text-sm text-[#676C75]">
                      Matches your weekly training output for accurate calories.
                    </p>
                  </div>

                  <FitnessLevelArc
                    value={activityLevel}
                    onChange={setActivityLevel}
                  />
                </>
              )}

              {/* STEP 6 OF 7: EATING HABITS & SLEEP RECOVERY */}
              {step === 6 && (
                <>
                  <div className="text-center">
                    <h1 className="text-[26px] leading-[1.2] font-bold tracking-tight text-[#111214]">
                      Meals &amp; Sleep Rhythm
                    </h1>
                    <p className="mt-1 text-sm text-[#676C75]">
                      Helps shape your macro timing and recovery baseline.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#676C75]">
                        Preferred Meals / Day
                      </p>
                      <div className="grid grid-cols-2 gap-2.5">
                        {MEAL_FREQUENCY_CARDS.map((card) => {
                          const selected = mealFrequency === card.value;
                          const Illustration = card.Illustration;
                          return (
                            <button
                              key={card.value}
                              type="button"
                              onClick={() => setMealFrequency(card.value)}
                              aria-pressed={selected}
                              className={`flex flex-col items-start gap-2 rounded-[18px] p-3 text-left transition-all active:scale-[0.98] ${
                                selected
                                  ? "bg-[#F97316] text-white ring-4 ring-[#F97316]/25"
                                  : "bg-[#F3F3F4] text-[#111214] hover:bg-[#EAEBEF]"
                              }`}
                            >
                              <div className="flex w-full items-center justify-between">
                                <Illustration selected={selected} />
                                <OptionRadio selected={selected} />
                              </div>
                              <p
                                className={`text-xs font-bold ${
                                  selected ? "text-white" : "text-[#111214]"
                                }`}
                              >
                                {card.title}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#676C75]">
                        Typical Nightly Sleep
                      </p>
                      <div className="grid grid-cols-2 gap-2.5">
                        {SLEEP_CARDS.map((card) => {
                          const selected = sleepHours === card.value;
                          const Illustration = card.Illustration;
                          return (
                            <button
                              key={card.value}
                              type="button"
                              onClick={() => setSleepHours(card.value)}
                              aria-pressed={selected}
                              className={`flex flex-col items-start gap-2 rounded-[18px] p-3 text-left transition-all active:scale-[0.98] ${
                                selected
                                  ? "bg-[#F97316] text-white ring-4 ring-[#F97316]/25"
                                  : "bg-[#F3F3F4] text-[#111214] hover:bg-[#EAEBEF]"
                              }`}
                            >
                              <div className="flex w-full items-center justify-between">
                                <Illustration selected={selected} />
                                <OptionRadio selected={selected} />
                              </div>
                              <p
                                className={`text-xs font-bold ${
                                  selected ? "text-white" : "text-[#111214]"
                                }`}
                              >
                                {card.title}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* STEP 7 OF 7: SELECT YOUR AVATAR (FIGMA 10:2960) */}
              {step === 7 && (
                <>
                  <div className="text-center">
                    <h1 className="text-[28px] leading-[1.2] font-bold tracking-tight text-[#111214]">
                      Select your Avatar
                    </h1>
                    <p className="mt-1.5 text-sm text-[#676C75]">
                      Choose from our custom premade avatars or upload a profile
                      photo locally.
                    </p>
                  </div>

                  <AvatarPicker
                    selectedAvatarUrl={selectedAvatar}
                    onSelect={(url) => {
                      setSelectedAvatar(url);
                      setCustomAvatar(url);
                    }}
                  />
                </>
              )}

              {planError && (
                <p
                  className={`rounded-2xl px-4 py-3 text-xs font-medium ${
                    isOrangeStep
                      ? "bg-[#111214]/85 text-white"
                      : "border border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  {planError}
                </p>
              )}
            </div>

            {/* Bottom Full-Width Continue CTA matching Figma 4:2863, 4:2488, 4:2544, 4:2664, 10:2960 */}
            <div className="pt-6">
              {step < TOTAL_ASSESSMENT_STEPS ? (
                <button
                  type="button"
                  disabled={!canAdvanceCurrentStep}
                  onClick={() => setStep((prev) => (prev + 1) as GuidedStep)}
                  className={`flex h-14 w-full items-center justify-center gap-2.5 rounded-[20px] px-6 text-base font-semibold transition-all active:scale-[0.99] disabled:opacity-40 ${
                    isOrangeStep
                      ? "bg-white text-[#111214] shadow-lg hover:bg-white/95"
                      : "bg-[#111214] text-white hover:bg-[#1F2126]"
                  }`}
                >
                  <span>Continue</span>
                  <ArrowRight className="size-5" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isCalculating || !canAdvanceCurrentStep}
                  onClick={handleCalculateGuided}
                  className="flex h-14 w-full items-center justify-center gap-2.5 rounded-[20px] bg-[#111214] px-6 text-base font-semibold text-white transition-all hover:bg-[#1F2126] active:scale-[0.99] disabled:opacity-40"
                >
                  {isCalculating ? (
                    <>
                      <Loader2 className="size-5 animate-spin" />
                      Building Your Blueprint...
                    </>
                  ) : (
                    <>
                      <span>Build My Custom Blueprint</span>
                      <ArrowRight className="size-5" />
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {/* ===================== SCREEN 3: FAST AI VOCAL / TEXT MODE (FIGMA 4:2387) ===================== */}
      {mode === "fast-ai" && (
        <>
          <header className="flex items-center gap-3 px-5 pt-6">
            <button
              type="button"
              onClick={() => {
                setPlanError(null);
                setMode("choose");
              }}
              aria-label="Back to welcome"
              className="flex size-12 shrink-0 items-center justify-center rounded-[18px] bg-[#F3F3F4] text-[#111214] transition-colors hover:bg-[#E5E7EB]"
            >
              <ChevronLeft className="size-5 stroke-[2.2]" />
            </button>
            <span className="flex-1 text-lg font-bold tracking-tight text-[#111214]">
              AI Vocal Analysis
            </span>
            <span className="rounded-[11px] bg-[#DBEAFE] px-3 py-1.5 text-xs font-semibold text-[#2563EB]">
              Fast AI
            </span>
          </header>

          <div className="flex flex-1 flex-col justify-between px-5 pt-8 pb-8">
            <div className="space-y-6">
              <div className="text-center">
                <h1 className="text-[28px] leading-[1.2] font-bold tracking-tight text-[#111214]">
                  Tell us about yourself
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[#676C75]">
                  Share your age, height, weight, target, and weekly training —
                  speak or type naturally.
                </p>
              </div>

              {/* Acoustic Waveform Visualizer matching Figma 4:2387 */}
              <div
                className="flex h-32 items-center justify-center gap-1.5"
                aria-hidden="true"
              >
                {VOCAL_BARS.map((bar, idx) => (
                  <span
                    key={idx}
                    style={{ height: `${bar.h}px` }}
                    className={`w-3 rounded-[6px] transition-all duration-300 ${
                      isListening
                        ? idx % 2 === 0
                          ? "animate-pulse bg-[#F97316]"
                          : "bg-[#111214]"
                        : bar.shade
                    }`}
                  />
                ))}
              </div>

              {/* Conversation History / Missing-Info Follow-Up */}
              {followUpQuestion && (
                <div className="rounded-[20px] border border-[#F97316]/30 bg-[#FFF7ED] p-4">
                  <div className="flex items-start gap-2.5">
                    <Sparkles className="mt-0.5 size-4 shrink-0 text-[#F97316]" />
                    <div className="space-y-1.5">
                      <p className="text-sm font-semibold text-[#111214]">
                        {followUpQuestion}
                      </p>
                      {missingFields.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {missingFields.map((field) => (
                            <span
                              key={field}
                              className="rounded-full bg-[#F97316]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#C2410C]"
                            >
                              {field.replace(/_/g, " ")}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Text Input + Circular Voice Button */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleFastAiSubmit();
                }}
                className="space-y-3"
              >
                <div className="flex items-center gap-2 rounded-[20px] border-2 border-[#E6E7EA] bg-[#F3F3F4] px-4 py-2 transition-all focus-within:border-[#F97316] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#F97316]/15">
                  <input
                    ref={fastInputRef}
                    type="text"
                    aria-label="Tell us about yourself"
                    placeholder="e.g. 26yo, 178cm, 80kg -> 74kg, gym 4x/wk..."
                    value={fastText}
                    onChange={(e) => setFastText(e.target.value)}
                    disabled={isCalculating}
                    className="min-w-0 flex-1 bg-transparent py-2 text-sm font-medium text-[#111214] placeholder:text-[#676C75] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleToggleVoice}
                    aria-label={
                      isListening ? "Stop voice input" : "Start voice input"
                    }
                    aria-pressed={isListening}
                    className={`flex size-10 shrink-0 items-center justify-center rounded-2xl transition-all active:scale-95 ${
                      isListening
                        ? "animate-pulse bg-[#F97316] text-white"
                        : "bg-[#111214] text-white hover:bg-[#27292E]"
                    }`}
                  >
                    <Mic className="size-4" />
                  </button>
                </div>

                {planError && (
                  <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
                    {planError}
                  </p>
                )}

                <button
                  type="submit"
                  aria-label="Submit goals"
                  disabled={isCalculating || fastText.trim().length === 0}
                  className="flex h-14 w-full items-center justify-center gap-2.5 rounded-[20px] bg-[#111214] px-6 text-base font-semibold text-white transition-all hover:bg-[#1F2126] active:scale-[0.99] disabled:opacity-40"
                >
                  {isCalculating ? (
                    <>
                      <Loader2 className="size-5 animate-spin" />
                      Analyzing with AI...
                    </>
                  ) : (
                    <>
                      <span>Continue</span>
                      <ArrowRight className="size-5" />
                    </>
                  )}
                </button>
              </form>
            </div>

            <div className="pt-4 text-center">
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setMode("guided");
                }}
                className="text-xs font-semibold text-[#676C75] hover:text-[#111214]"
              >
                Prefer step-by-step cards? Switch to Guided Setup →
              </button>
            </div>
          </div>
        </>
      )}

      {/* ===================== SCREEN 4: YOUR CUSTOM BLUEPRINT ===================== */}
      {mode === "blueprint" && recommendation && (
        <div className="flex flex-1 flex-col justify-between px-5 pt-6 pb-8">
          <div className="space-y-4">
            <header className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMode(returnMode)}
                aria-label="Edit inputs"
                className="flex size-12 shrink-0 items-center justify-center rounded-[18px] bg-[#F3F3F4] text-[#111214] hover:bg-[#E5E7EB]"
              >
                <ChevronLeft className="size-5 stroke-[2.2]" />
              </button>
              <div className="flex-1">
                <p className="text-xs font-semibold text-[#F97316]">
                  AI Nutrition Blueprint
                </p>
                <h1 className="text-xl font-bold tracking-tight text-[#111214]">
                  Your Custom Plan
                </h1>
              </div>
            </header>

            {/* Dark Charcoal Calorie Hero Card */}
            <div className="rounded-[28px] bg-[#111214] p-5 text-white">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white/65">
                  Daily Calorie Target
                </span>
                {recommendation.estimated_weekly_change_kg !== 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F97316] px-2.5 py-0.5 text-[11px] font-bold text-white tabular-nums">
                    {recommendation.estimated_weekly_change_kg < 0 ? (
                      <TrendingDown className="size-3" />
                    ) : (
                      <TrendingUp className="size-3" />
                    )}
                    {recommendation.estimated_weekly_change_kg > 0 ? "+" : ""}
                    {recommendation.estimated_weekly_change_kg.toFixed(2)} kg/wk
                  </span>
                )}
              </div>

              <div className="mt-2 flex items-baseline gap-2 tabular-nums">
                <span className="text-4xl font-bold tracking-tight text-white">
                  {recommendation.daily_calories.toLocaleString()}
                </span>
                <span className="text-base font-semibold text-[#F97316]">
                  kcal / day
                </span>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-2.5 tabular-nums">
                <div className="rounded-2xl bg-white/10 p-3 text-center">
                  <p className="text-[11px] font-medium text-white/65">
                    Protein
                  </p>
                  <p className="mt-1 text-lg font-bold text-[#60A5FA]">
                    {recommendation.protein_g}g
                  </p>
                </div>
                <div className="rounded-2xl bg-white/10 p-3 text-center">
                  <p className="text-[11px] font-medium text-white/65">Carbs</p>
                  <p className="mt-1 text-lg font-bold text-[#F97316]">
                    {recommendation.carbs_g}g
                  </p>
                </div>
                <div className="rounded-2xl bg-white/10 p-3 text-center">
                  <p className="text-[11px] font-medium text-white/65">Fat</p>
                  <p className="mt-1 text-lg font-bold text-[#4ADE80]">
                    {recommendation.fat_g}g
                  </p>
                </div>
              </div>
            </div>

            {/* Meal Rhythm & Coaching Note */}
            <div className="space-y-2.5 rounded-[24px] bg-[#F3F3F4] p-4">
              {recommendation.extracted_profile.mealFrequency && (
                <div className="flex items-start gap-2.5">
                  <Utensils className="mt-0.5 size-4 shrink-0 text-[#F97316]" />
                  <div>
                    <p className="text-xs font-bold text-[#111214]">
                      {recommendation.extracted_profile.mealFrequency}
                    </p>
                    {recommendation.meal_split_advice && (
                      <p className="mt-0.5 text-xs text-[#676C75]">
                        {recommendation.meal_split_advice}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {recommendation.extracted_profile.sleepHours && (
                <div className="flex items-center gap-2.5 border-t border-[#E6E7EA] pt-2.5">
                  <Moon className="size-4 shrink-0 text-[#2563EB]" />
                  <p className="text-xs font-semibold text-[#111214]">
                    Recovery baseline:{" "}
                    <span className="text-[#676C75]">
                      {recommendation.extracted_profile.sleepHours}
                    </span>
                  </p>
                </div>
              )}

              {recommendation.ai_rationale && (
                <div className="flex items-start gap-2.5 border-t border-[#E6E7EA] pt-2.5">
                  <Sparkles className="mt-0.5 size-4 shrink-0 text-[#F97316]" />
                  <p className="text-xs leading-relaxed text-[#393C43]">
                    {recommendation.ai_rationale}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2.5 pt-6">
            {authUser ? (
              <button
                type="button"
                onClick={handleSaveAlreadySignedIn}
                className="flex h-14 w-full items-center justify-center gap-2 rounded-[20px] bg-[#F97316] px-6 text-base font-semibold text-white shadow-[0_10px_24px_rgba(249,115,22,0.3)] hover:bg-[#EA580C]"
              >
                <span>Save Plan &amp; Start Tracking</span>
                <ArrowRight className="size-5" />
              </button>
            ) : supabaseReady ? (
              <>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={handleGoogleAuth}
                  className="flex h-14 w-full items-center justify-center gap-2.5 rounded-[20px] bg-[#111214] px-6 text-sm font-semibold text-white hover:bg-[#1F2126]"
                >
                  <GoogleLogo />
                  <span>Continue with Google to Save Plan</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthIntent("signup");
                    setShowEmailForm(true);
                    setReturnMode("blueprint");
                    setMode("auth");
                  }}
                  className="flex h-13 w-full items-center justify-center gap-2 rounded-[20px] bg-[#F3F3F4] px-6 text-sm font-semibold text-[#111214] hover:bg-[#E5E7EB]"
                >
                  <Mail className="size-4 text-[#F97316]" />
                  <span>Save with Email &amp; Password</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleContinueLocalDemo}
                className="flex h-14 w-full items-center justify-center gap-2 rounded-[20px] bg-[#F97316] px-6 text-base font-semibold text-white hover:bg-[#EA580C]"
              >
                <span>Start Tracking Locally</span>
                <ArrowRight className="size-5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* ===================== SCREEN 5: SIGN IN / SIGN UP (FIGMA 4:666 & 4:1200) ===================== */}
      {mode === "auth" && (
        <div className="flex flex-1 flex-col justify-between bg-white px-6 pt-8 pb-8">
          <div className="space-y-6">
            {/* Soft top branding header matching Figma 4:666 */}
            <div className="flex flex-col items-center text-center">
              <span className="flex size-16 items-center justify-center rounded-[20px] bg-[#F97316] text-white shadow-[0_12px_28px_rgba(249,115,22,0.3)]">
                <Flame className="size-8" />
              </span>
              <h1 className="mt-4 text-[28px] leading-tight font-bold tracking-tight text-[#111214]">
                {authIntent === "signin"
                  ? "Sign In To CaloriePulse"
                  : "Sign Up For Free"}
              </h1>
              <p className="mt-1.5 text-sm text-[#676C75]">
                {authIntent === "signin"
                  ? "Let's personalize your nutrition with AI"
                  : "Quickly make your account in a minute"}
              </p>
            </div>

            {authInfo && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                {authInfo}
              </div>
            )}

            {authError && (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                {authError}
              </div>
            )}

            {showEmailForm && (
              <form onSubmit={handleEmailAuth} className="space-y-4">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="auth-email"
                    className="text-xs font-bold text-[#111214]"
                  >
                    Email Address
                  </Label>
                  <div className="flex items-center gap-3 rounded-[18px] border-2 border-transparent bg-[#F3F3F4] px-4 transition-all focus-within:border-[#F97316] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#F97316]/15">
                    <Mail className="size-4 shrink-0 text-[#111214]" />
                    <Input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="h-13 border-0 bg-transparent px-0 text-sm font-medium text-[#111214] shadow-none placeholder:text-[#676C75] focus-visible:ring-0"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="auth-password"
                    className="text-xs font-bold text-[#111214]"
                  >
                    Password
                  </Label>
                  <div className="flex items-center gap-3 rounded-[18px] border-2 border-transparent bg-[#F3F3F4] px-4 transition-all focus-within:border-[#F97316] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#F97316]/15">
                    <Lock className="size-4 shrink-0 text-[#111214]" />
                    <Input
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={
                        authIntent === "signin"
                          ? "current-password"
                          : "new-password"
                      }
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-13 border-0 bg-transparent px-0 text-sm font-medium text-[#111214] shadow-none placeholder:text-[#676C75] focus-visible:ring-0"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      className="text-[#676C75] hover:text-[#111214]"
                    >
                      {showPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="flex h-14 w-full items-center justify-center gap-2.5 rounded-[20px] bg-[#111214] px-6 text-base font-semibold text-white transition-all hover:bg-[#1F2126] active:scale-[0.99] disabled:opacity-50"
                >
                  {authLoading ? (
                    <Loader2 className="size-5 animate-spin" />
                  ) : (
                    <>
                      <span>
                        {authIntent === "signin" ? "Sign In" : "Create Account"}
                      </span>
                      <ArrowRight className="size-5" />
                    </>
                  )}
                </button>
              </form>
            )}

            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-[#E6E7EA]" />
              <span className="text-[11px] font-semibold text-[#676C75]">
                OR
              </span>
              <span className="h-px flex-1 bg-[#E6E7EA]" />
            </div>

            <Button
              type="button"
              variant="outline"
              disabled={authLoading}
              onClick={handleGoogleAuth}
              className="h-13 w-full rounded-[20px] border-[#E6E7EA] bg-white text-sm font-semibold text-[#111214] hover:bg-[#F3F3F4]"
            >
              <GoogleLogo />
              Continue with Google
            </Button>
          </div>

          <div className="space-y-3 pt-6 text-center">
            <p className="text-sm font-medium text-[#676C75]">
              {authIntent === "signin"
                ? "Don't have an account? "
                : "Already have an account? "}
              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  setAuthInfo(null);
                  setAuthIntent((prev) =>
                    prev === "signin" ? "signup" : "signin"
                  );
                }}
                className="font-semibold text-[#F97316] underline underline-offset-4 hover:text-[#EA580C]"
              >
                {authIntent === "signin" ? "Sign Up." : "Sign In."}
              </button>
            </p>

            <button
              type="button"
              onClick={() => setMode(returnMode)}
              className="text-xs font-semibold text-[#676C75] hover:text-[#111214]"
            >
              New to CaloriePulse? Build your custom plan →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
