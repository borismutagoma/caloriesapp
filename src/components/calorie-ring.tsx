"use client";

import { computeMacroProgress } from "@/lib/nutrition-utils";

interface CalorieRingProps {
  consumed: number;
  target: number;
}

export function CalorieRing({ consumed, target }: CalorieRingProps) {
  const size = 200;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const { remaining, isOver, pct, clampedPct } = computeMacroProgress(
    consumed,
    target
  );
  const strokeDashoffset = circumference * (1 - clampedPct / 100);

  return (
    <div className="relative mx-auto flex size-[200px] items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-label={`Calories consumed: ${consumed} of ${target} kcal`}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={isOver ? "#F87171" : "#2563EB"}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-[stroke-dashoffset,stroke] duration-500 ease-out"
        />
      </svg>

      {/* Center readout + signature Warm Yellow callout pill from reference UI Kit */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[11px] font-medium uppercase tracking-wider text-white/55">
          {isOver ? "Over Target" : "Remaining"}
        </span>
        <span
          className={`mt-0.5 text-4xl font-bold tracking-tight tabular-nums ${
            isOver ? "text-red-300" : "text-white"
          }`}
        >
          {Math.abs(remaining).toLocaleString()}
        </span>
        <span className="text-xs font-medium text-white/55">kcal</span>
        <span
          className={`mt-2 rounded-full px-3 py-0.5 text-[11px] font-bold tabular-nums ${
            isOver
              ? "bg-red-500/20 text-red-200"
              : "bg-[#FEF08A] text-[#18192A]"
          }`}
        >
          {pct}% of goal
        </span>
      </div>
    </div>
  );
}
