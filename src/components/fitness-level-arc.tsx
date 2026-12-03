"use client";

import { HelpCircle, RefreshCw } from "lucide-react";

export interface FitnessLevelOption {
  level: 1 | 2 | 3 | 4;
  value: string;
  shortTitle: string;
  subtitle: string;
}

export const FITNESS_LEVEL_OPTIONS: FitnessLevelOption[] = [
  {
    level: 1,
    value: "Mostly Seated / Desk",
    shortTitle: "Mostly Seated",
    subtitle: "Desk work, light daily walking",
  },
  {
    level: 2,
    value: "Lightly Active (1–2x/wk)",
    shortTitle: "Lightly Active",
    subtitle: "1–2 casual workouts per week",
  },
  {
    level: 3,
    value: "Active Athlete / Gym (3–4x/wk)",
    shortTitle: "Somewhat Athletic",
    subtitle: "Consistent lifting, running, or sport (3–4x/wk)",
  },
  {
    level: 4,
    value: "Very High Output (5+x/wk)",
    shortTitle: "High Output Athlete",
    subtitle: "Intense training or physical job (5+x/wk)",
  },
];

// Coordinates along the diagonal upward-right quadratic Bezier curve: M 28 248 Q 88 94 292 36
function pointOnArc(t: number): { x: number; y: number } {
  const mt = 1 - t;
  const x = mt * mt * 28 + 2 * mt * t * 88 + t * t * 292;
  const y = mt * mt * 248 + 2 * mt * t * 94 + t * t * 36;
  return { x, y };
}

const LEVEL_T: Record<1 | 2 | 3 | 4, number> = {
  1: 0.08,
  2: 0.36,
  3: 0.65,
  4: 0.92,
};

interface FitnessLevelArcProps {
  value: string;
  onChange: (activityValue: string) => void;
}

/**
 * Interactive Curved Arc Fitness Level Selector replicating Figma 4:2664
 * ("How would you rate your fitness level? · Drag to adjust · 3 · Somewhat Athletic").
 * Starts unselected until the user taps a notch/level or drags the slider.
 */
export function FitnessLevelArc({ value, onChange }: FitnessLevelArcProps) {
  const activeOption =
    FITNESS_LEVEL_OPTIONS.find((o) => o.value === value) ?? null;
  const activeT = activeOption ? LEVEL_T[activeOption.level] : 0;
  const thumbPos = activeOption ? pointOnArc(activeT) : pointOnArc(0.08);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--app-ink-muted)]">
        <HelpCircle className="size-4" />
        <span>Drag or tap the arc to adjust</span>
      </div>

      {/* Curved Arc SVG + Massive Numeral matching Figma 4:2664 */}
      <div className="relative mx-auto h-[265px] w-full max-w-[330px] select-none">
        <svg
          viewBox="0 0 320 270"
          className="h-full w-full overflow-visible"
          aria-hidden="true"
        >
          {/* Remaining Track Arc */}
          <path
            d="M 28 248 Q 88 94 292 36"
            fill="none"
            stroke="currentColor"
            className="text-[#111214] dark:text-white/30"
            strokeWidth="8"
            strokeLinecap="round"
          />

          {/* Active Pulse Orange Arc */}
          {activeOption && (
            <path
              d="M 28 248 Q 88 94 292 36"
              fill="none"
              stroke="#F97316"
              strokeWidth="9"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray={`${Math.round(activeT * 100)} 100`}
            />
          )}

          {/* Tick Notches on the 4 Levels */}
          {FITNESS_LEVEL_OPTIONS.map((opt) => {
            const p = pointOnArc(LEVEL_T[opt.level]);
            const isActive = activeOption?.level === opt.level;
            return (
              <g
                key={opt.level}
                onClick={() => onChange(opt.value)}
                className="cursor-pointer"
              >
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isActive ? 14 : 11}
                  fill={isActive ? "#F97316" : "var(--app-surface)"}
                  stroke={isActive ? "#FFFFFF" : "var(--app-ink-muted)"}
                  strokeWidth={isActive ? 3 : 2}
                />
                <text
                  x={p.x}
                  y={p.y + 4}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill={isActive ? "#FFFFFF" : "var(--app-ink)"}
                >
                  {opt.level}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Rotated Orange Diamond-Squircle Handle */}
        {activeOption && (
          <div
            style={{
              left: `${(thumbPos.x / 320) * 100}%`,
              top: `${(thumbPos.y / 270) * 100}%`,
            }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
          >
            <div className="flex size-12 rotate-45 items-center justify-center rounded-[15px] bg-[#F97316] text-white shadow-[0_10px_24px_rgba(249,115,22,0.45)] ring-4 ring-white dark:ring-[#111214]">
              <RefreshCw className="size-4 -rotate-45" />
            </div>
          </div>
        )}

        {/* Massive Bold Level Numeral on Bottom-Right matching Figma 4:2664 */}
        <div className="pointer-events-none absolute right-2 bottom-2 text-right">
          <p className="text-[84px] leading-none font-bold tracking-tighter text-[var(--app-ink)] tabular-nums">
            {activeOption ? activeOption.level : "?"}
          </p>
          <p className="mt-1 text-base font-bold text-[var(--app-ink)]">
            {activeOption ? activeOption.shortTitle : "Select your level"}
          </p>
          <p className="max-w-[190px] text-xs text-[var(--app-ink-muted)]">
            {activeOption
              ? activeOption.subtitle
              : "Tap a point on the arc or pick below"}
          </p>
        </div>
      </div>

      {/* Accessible Interactive Slider + Direct Level Buttons */}
      <div className="space-y-3">
        <input
          type="range"
          min={1}
          max={4}
          step={1}
          aria-label="Fitness level slider"
          value={activeOption?.level ?? 1}
          onChange={(e) => {
            const lvl = Number(e.target.value) as 1 | 2 | 3 | 4;
            const found = FITNESS_LEVEL_OPTIONS.find((o) => o.level === lvl);
            if (found) onChange(found.value);
          }}
          className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[var(--app-surface)] accent-[#F97316]"
        />

        <div className="grid grid-cols-2 gap-2">
          {FITNESS_LEVEL_OPTIONS.map((opt) => {
            const selected = value === opt.value;
            return (
              <button
                key={opt.level}
                type="button"
                aria-pressed={selected}
                onClick={() => onChange(opt.value)}
                className={`rounded-[16px] px-3 py-2.5 text-left transition-all ${
                  selected
                    ? "bg-[#F97316] text-white ring-4 ring-[#F97316]/20"
                    : "bg-[var(--app-surface)] text-[var(--app-ink)] hover:border-[#F97316]/40"
                }`}
              >
                <p className="text-xs font-bold">
                  {opt.level}. {opt.shortTitle}
                </p>
                <p
                  className={`mt-0.5 text-[10px] ${
                    selected ? "text-white/85" : "text-[var(--app-ink-muted)]"
                  }`}
                >
                  {opt.value}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
