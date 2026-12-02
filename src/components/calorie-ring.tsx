"use client";

interface CalorieRingProps {
  consumed: number;
  target: number;
}

export function CalorieRing({ consumed, target }: CalorieRingProps) {
  const size = 196;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const rawRatio = target > 0 ? consumed / target : 0;
  const clampedRatio = Math.min(Math.max(rawRatio, 0), 1);
  const strokeDashoffset = circumference * (1 - clampedRatio);

  const remaining = target - consumed;
  const isOver = remaining < 0;
  const pct = Math.round(rawRatio * 100);

  return (
    <div className="relative mx-auto flex size-[196px] items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-label={`Calories consumed: ${consumed} of ${target} kcal`}
      >
        {/* Background track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#27272A"
          strokeWidth={strokeWidth}
        />
        {/* Active progress arc */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={isOver ? "#EF4444" : "#10B981"}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-[stroke-dashoffset,stroke] duration-500 ease-out"
        />
      </svg>

      {/* Center numeric readout */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
          {isOver ? "Over Target" : "Remaining"}
        </span>
        <span
          className={`mt-0.5 text-4xl font-bold tracking-tight tabular-nums ${
            isOver ? "text-red-400" : "text-[#FAFAFA]"
          }`}
        >
          {Math.abs(remaining).toLocaleString()}
        </span>
        <span className="text-xs font-medium text-[#A1A1AA]">kcal</span>
        <span
          className={`mt-2 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
            isOver
              ? "bg-red-500/15 text-red-400"
              : "bg-[#10B981]/15 text-[#10B981]"
          }`}
        >
          {pct}% of goal
        </span>
      </div>
    </div>
  );
}
