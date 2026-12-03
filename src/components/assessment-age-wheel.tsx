"use client";

import { ChevronDown, ChevronUp } from "lucide-react";

interface AssessmentAgeWheelProps {
  value: string;
  onChange: (nextAge: string) => void;
}

const MIN_AGE = 14;
const MAX_AGE = 100;
const DEFAULT_PREVIEW_CENTER = 22;

/**
 * Interactive Vertical Age Wheel replicating Figma 4:2488 ("What's your Age?"):
 * Faded outer rows + big Pulse Orange (#F97316) center tile with crisp white numeral.
 * Starts completely blank ("") with zero prefill until user taps, steps, or types.
 */
export function AssessmentAgeWheel({
  value,
  onChange,
}: AssessmentAgeWheelProps) {
  const parsed = parseInt(value, 10);
  const hasSelection = value.trim() !== "" && !Number.isNaN(parsed);
  const center = hasSelection
    ? Math.min(MAX_AGE, Math.max(MIN_AGE, parsed))
    : DEFAULT_PREVIEW_CENTER;

  const selectAge = (next: number) => {
    const clamped = Math.min(MAX_AGE, Math.max(MIN_AGE, next));
    onChange(String(clamped));
  };

  const rows = [center - 2, center - 1, center, center + 1, center + 2];

  return (
    <div className="flex flex-col items-center gap-2 py-2 select-none">
      <button
        type="button"
        onClick={() => selectAge(hasSelection ? center - 1 : center)}
        aria-label="Decrease age"
        className="flex size-9 items-center justify-center rounded-xl bg-[var(--app-surface)] text-[var(--app-ink-muted)] transition-colors hover:bg-[#F97316] hover:text-white"
      >
        <ChevronUp className="size-4" />
      </button>

      {/* 5-Row Vertical Wheel */}
      <div className="flex flex-col items-center gap-1 tabular-nums">
        {rows.map((num, idx) => {
          const isCenter = idx === 2;
          const isNear = idx === 1 || idx === 3;
          const outOfRange = num < MIN_AGE || num > MAX_AGE;

          if (isCenter) {
            return (
              <div
                key="center"
                className="my-1 flex h-28 w-36 flex-col items-center justify-center rounded-[24px] bg-[#F97316] text-white shadow-[0_14px_32px_rgba(249,115,22,0.35)]"
              >
                <input
                  id="onb-age"
                  type="number"
                  inputMode="numeric"
                  min={MIN_AGE}
                  max={MAX_AGE}
                  aria-label="Age (yrs)"
                  placeholder="—"
                  value={value}
                  onChange={(e) => onChange(e.target.value)}
                  className="w-28 bg-transparent text-center text-[64px] leading-none font-bold tracking-tight text-white tabular-nums placeholder:text-white/60 focus:outline-none"
                />
                <span className="mt-0.5 text-[11px] font-semibold text-white/85">
                  {hasSelection ? "years old" : "tap or type age"}
                </span>
              </div>
            );
          }

          return (
            <button
              key={`${idx}-${num}`}
              type="button"
              disabled={outOfRange}
              onClick={() => selectAge(num)}
              aria-label={`Select age ${num}`}
              className={`leading-none font-semibold transition-all hover:text-[#F97316] disabled:opacity-0 ${
                isNear
                  ? "py-1 text-[42px] text-[var(--app-ink-muted)]"
                  : "py-0.5 text-[30px] text-[var(--app-ink-muted)]/45"
              }`}
            >
              {num}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => selectAge(hasSelection ? center + 1 : center)}
        aria-label="Increase age"
        className="flex size-9 items-center justify-center rounded-xl bg-[var(--app-surface)] text-[var(--app-ink-muted)] transition-colors hover:bg-[#F97316] hover:text-white"
      >
        <ChevronDown className="size-4" />
      </button>
    </div>
  );
}
