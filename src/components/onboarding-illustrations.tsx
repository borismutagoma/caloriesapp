"use client";

interface IllustrationProps {
  selected?: boolean;
}

/** Step 1: Primary Goal — Custom Minimalist Duotone SVGs */
export function GoalCutIllustration({ selected }: IllustrationProps) {
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <rect
        width="44"
        height="44"
        rx="12"
        fill={selected ? "#10B981" : "#27272A"}
        fillOpacity={selected ? 0.18 : 0.65}
      />
      {/* Duotone descending trend + flame spark */}
      <path
        d="M11 16L18 22L24 18L33 27"
        stroke="#10B981"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M27.5 27H33V21.5"
        stroke="#10B981"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="22" r="3" fill="#8B5CF6" fillOpacity="0.9" />
      <circle cx="11" cy="16" r="2.2" fill="#FAFAFA" />
    </svg>
  );
}

export function GoalRecompIllustration({ selected }: IllustrationProps) {
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <rect
        width="44"
        height="44"
        rx="12"
        fill={selected ? "#10B981" : "#27272A"}
        fillOpacity={selected ? 0.18 : 0.65}
      />
      {/* Interlocking emerald & violet balance rings */}
      <circle
        cx="18.5"
        cy="22"
        r="7.5"
        fill="#10B981"
        fillOpacity="0.18"
        stroke="#10B981"
        strokeWidth="2.2"
      />
      <circle
        cx="25.5"
        cy="22"
        r="7.5"
        fill="#8B5CF6"
        fillOpacity="0.2"
        stroke="#8B5CF6"
        strokeWidth="2.2"
      />
      <circle cx="22" cy="22" r="2.2" fill="#FAFAFA" />
    </svg>
  );
}

export function GoalBulkIllustration({ selected }: IllustrationProps) {
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <rect
        width="44"
        height="44"
        rx="12"
        fill={selected ? "#10B981" : "#27272A"}
        fillOpacity={selected ? 0.18 : 0.65}
      />
      {/* Ascending strength pillars + upward chevron */}
      <rect x="11" y="25" width="5" height="8" rx="2" fill="#A1A1AA" fillOpacity="0.55" />
      <rect x="19.5" y="19" width="5" height="14" rx="2" fill="#8B5CF6" />
      <rect x="28" y="12" width="5" height="21" rx="2" fill="#10B981" />
      <path
        d="M12 17L21 11L30 11"
        stroke="#FAFAFA"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeOpacity="0.7"
      />
    </svg>
  );
}

/** Step 3: Daily Activity & Training — Custom Minimalist Duotone SVGs */
export function ActivityDeskIllustration({ selected }: IllustrationProps) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect
        width="40"
        height="40"
        rx="11"
        fill={selected ? "#10B981" : "#27272A"}
        fillOpacity={selected ? 0.18 : 0.65}
      />
      <rect
        x="10"
        y="12"
        width="20"
        height="13"
        rx="2.5"
        fill="#8B5CF6"
        fillOpacity="0.2"
        stroke="#FAFAFA"
        strokeWidth="1.8"
      />
      <path d="M8 28.5H32" stroke="#10B981" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="20" cy="18.5" r="2" fill="#10B981" />
    </svg>
  );
}

export function ActivityLightIllustration({ selected }: IllustrationProps) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect
        width="40"
        height="40"
        rx="11"
        fill={selected ? "#10B981" : "#27272A"}
        fillOpacity={selected ? 0.18 : 0.65}
      />
      <path
        d="M10 25C13 25 14 19 18 19C22 19 23 23 26 23C28.5 23 29.5 18 31 15"
        stroke="#10B981"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="18" cy="19" r="2.6" fill="#8B5CF6" />
      <circle cx="31" cy="15" r="2.2" fill="#FAFAFA" />
    </svg>
  );
}

export function ActivityGymIllustration({ selected }: IllustrationProps) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect
        width="40"
        height="40"
        rx="11"
        fill={selected ? "#10B981" : "#27272A"}
        fillOpacity={selected ? 0.18 : 0.65}
      />
      {/* Minimalist barbell */}
      <rect x="8.5" y="15" width="3.5" height="10" rx="1.5" fill="#8B5CF6" />
      <rect x="13" y="13" width="3.5" height="14" rx="1.5" fill="#10B981" />
      <rect x="23.5" y="13" width="3.5" height="14" rx="1.5" fill="#10B981" />
      <rect x="28" y="15" width="3.5" height="10" rx="1.5" fill="#8B5CF6" />
      <path d="M16.5 20H23.5" stroke="#FAFAFA" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function ActivityHighIllustration({ selected }: IllustrationProps) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect
        width="40"
        height="40"
        rx="11"
        fill={selected ? "#10B981" : "#27272A"}
        fillOpacity={selected ? 0.18 : 0.65}
      />
      {/* High-output energy bolt */}
      <path
        d="M22 9L12.5 21.5H19.5L18 31L27.5 18.5H20.5L22 9Z"
        fill="#10B981"
        fillOpacity="0.25"
        stroke="#10B981"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="29" cy="12" r="2" fill="#8B5CF6" />
    </svg>
  );
}

/** Step 4: Meal Frequency — Custom Minimalist Duotone SVGs */
export function MealsTwoIllustration({ selected }: IllustrationProps) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect
        width="40"
        height="40"
        rx="11"
        fill={selected ? "#10B981" : "#27272A"}
        fillOpacity={selected ? 0.18 : 0.65}
      />
      <circle cx="14.5" cy="20" r="5.5" fill="#10B981" fillOpacity="0.22" stroke="#10B981" strokeWidth="2" />
      <circle cx="25.5" cy="20" r="5.5" fill="#8B5CF6" fillOpacity="0.22" stroke="#8B5CF6" strokeWidth="2" />
    </svg>
  );
}

export function MealsThreeIllustration({ selected }: IllustrationProps) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect
        width="40"
        height="40"
        rx="11"
        fill={selected ? "#10B981" : "#27272A"}
        fillOpacity={selected ? 0.18 : 0.65}
      />
      <circle cx="12" cy="22" r="3.8" fill="#10B981" fillOpacity="0.25" stroke="#10B981" strokeWidth="1.9" />
      <circle cx="20" cy="17" r="4.2" fill="#8B5CF6" fillOpacity="0.25" stroke="#8B5CF6" strokeWidth="1.9" />
      <circle cx="28" cy="22" r="3.8" fill="#10B981" fillOpacity="0.25" stroke="#10B981" strokeWidth="1.9" />
    </svg>
  );
}

export function MealsFourIllustration({ selected }: IllustrationProps) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect
        width="40"
        height="40"
        rx="11"
        fill={selected ? "#10B981" : "#27272A"}
        fillOpacity={selected ? 0.18 : 0.65}
      />
      <circle cx="13.5" cy="14.5" r="3.5" fill="#10B981" fillOpacity="0.25" stroke="#10B981" strokeWidth="1.8" />
      <circle cx="13.5" cy="25.5" r="3.5" fill="#10B981" fillOpacity="0.25" stroke="#10B981" strokeWidth="1.8" />
      <circle cx="25.5" cy="14.5" r="3.5" fill="#10B981" fillOpacity="0.25" stroke="#10B981" strokeWidth="1.8" />
      {/* Post-workout shaker dot */}
      <rect x="22.5" y="21.5" width="6" height="8" rx="2" fill="#8B5CF6" fillOpacity="0.35" stroke="#8B5CF6" strokeWidth="1.8" />
    </svg>
  );
}

export function MealsFiveIllustration({ selected }: IllustrationProps) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect
        width="40"
        height="40"
        rx="11"
        fill={selected ? "#10B981" : "#27272A"}
        fillOpacity={selected ? 0.18 : 0.65}
      />
      <circle cx="10.5" cy="22" r="2.4" fill="#10B981" />
      <circle cx="15.2" cy="16" r="2.4" fill="#8B5CF6" />
      <circle cx="20" cy="23" r="2.6" fill="#FAFAFA" />
      <circle cx="24.8" cy="16" r="2.4" fill="#8B5CF6" />
      <circle cx="29.5" cy="22" r="2.4" fill="#10B981" />
    </svg>
  );
}

/** Step 5: Sleep & Recovery — Custom Minimalist Duotone SVGs */
export function SleepLowIllustration({ selected }: IllustrationProps) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect
        width="40"
        height="40"
        rx="11"
        fill={selected ? "#10B981" : "#27272A"}
        fillOpacity={selected ? 0.18 : 0.65}
      />
      <rect x="10" y="15" width="18" height="10" rx="2.5" stroke="#A1A1AA" strokeWidth="1.8" />
      <rect x="29.5" y="18" width="2" height="4" rx="1" fill="#A1A1AA" />
      <rect x="12.5" y="17.5" width="4" height="5" rx="1" fill="#8B5CF6" />
    </svg>
  );
}

export function SleepMediumIllustration({ selected }: IllustrationProps) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect
        width="40"
        height="40"
        rx="11"
        fill={selected ? "#10B981" : "#27272A"}
        fillOpacity={selected ? 0.18 : 0.65}
      />
      <path
        d="M24.5 25.5A8 8 0 0 1 15.5 13A7.5 7.5 0 1 0 26.5 23.8A7.5 7.5 0 0 1 24.5 25.5Z"
        fill="#8B5CF6"
        fillOpacity="0.28"
        stroke="#8B5CF6"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <circle cx="26.5" cy="14" r="1.8" fill="#FAFAFA" />
    </svg>
  );
}

export function SleepOptimalIllustration({ selected }: IllustrationProps) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect
        width="40"
        height="40"
        rx="11"
        fill={selected ? "#10B981" : "#27272A"}
        fillOpacity={selected ? 0.18 : 0.65}
      />
      <path
        d="M24.5 25.5A8 8 0 0 1 15.5 13A7.5 7.5 0 1 0 26.5 23.8A7.5 7.5 0 0 1 24.5 25.5Z"
        fill="#10B981"
        fillOpacity="0.28"
        stroke="#10B981"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M26 11V15M24 13H28"
        stroke="#8B5CF6"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <circle cx="29.5" cy="17.5" r="1.4" fill="#FAFAFA" />
    </svg>
  );
}

export function SleepHighIllustration({ selected }: IllustrationProps) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect
        width="40"
        height="40"
        rx="11"
        fill={selected ? "#10B981" : "#27272A"}
        fillOpacity={selected ? 0.18 : 0.65}
      />
      <circle cx="20" cy="20" r="9" fill="#10B981" fillOpacity="0.14" stroke="#10B981" strokeWidth="1.8" strokeDasharray="3 3" />
      <path
        d="M15 21C16.5 18.5 18.5 18.5 20 20C21.5 21.5 23.5 21.5 25 19"
        stroke="#8B5CF6"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="20" cy="14" r="1.8" fill="#10B981" />
    </svg>
  );
}

export function GuidedPathIllustration() {
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <rect width="44" height="44" rx="12" fill="#10B981" fillOpacity="0.15" />
      <rect x="11" y="13" width="22" height="4.5" rx="2.25" fill="#10B981" />
      <rect x="11" y="20" width="16" height="4.5" rx="2.25" fill="#8B5CF6" />
      <rect x="11" y="27" width="19" height="4.5" rx="2.25" fill="#FAFAFA" fillOpacity="0.7" />
      <circle cx="31" cy="22.25" r="2.25" fill="#10B981" />
    </svg>
  );
}

export function FastAiPathIllustration() {
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <rect width="44" height="44" rx="12" fill="#8B5CF6" fillOpacity="0.16" />
      <line x1="13" y1="18" x2="13" y2="26" stroke="#8B5CF6" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="17.5" y1="14" x2="17.5" y2="30" stroke="#10B981" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="22" y1="11" x2="22" y2="33" stroke="#FAFAFA" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="26.5" y1="14" x2="26.5" y2="30" stroke="#10B981" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="31" y1="18" x2="31" y2="26" stroke="#8B5CF6" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
