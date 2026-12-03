"use client";

import { Minus, Plus } from "lucide-react";
import { clampMetricValue } from "@/lib/nutrition-utils";

interface MetricRulerCardProps {
  id: string;
  label: string;
  unit: string;
  value: string;
  placeholder: string;
  min: number;
  max: number;
  step?: number;
  decimals?: number;
  emptySeed: number;
  onChange: (next: string) => void;
}

const TICK_INDICES = Array.from({ length: 21 }, (_, i) => i - 10);

/**
 * Interactive ruler card inspired by the Sandow / Uplift.ai Figma Weight step (4:2544):
 * crisp white ticks + tall center needle over a vibrant Pulse Orange (#F97316) surface.
 * Starts completely empty ("") with zero prefilled values.
 */
export function MetricRulerCard({
  id,
  label,
  unit,
  value,
  placeholder,
  min,
  max,
  step = 1,
  decimals = 0,
  emptySeed,
  onChange,
}: MetricRulerCardProps) {
  const numeric = parseFloat(value);
  const anchor = Number.isNaN(numeric) ? emptySeed : numeric;

  const adjust = (delta: number) => {
    if (value.trim() === "") {
      onChange(clampMetricValue("", 0, min, max, decimals, emptySeed));
      return;
    }
    onChange(clampMetricValue(value, delta, min, max, decimals, emptySeed));
  };

  return (
    <div className="rounded-[24px] border border-white/25 bg-white/15 px-4 py-4 text-white backdrop-blur-sm">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-xs font-semibold tracking-tight text-white/90"
        >
          {label}
        </label>
        <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#F97316]">
          {unit}
        </span>
      </div>

      {/* Center Value + Direct Numeric Entry + Steppers */}
      <div className="mt-2 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => adjust(-step)}
          aria-label={`Decrease ${label}`}
          className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-white transition-colors hover:bg-white/30 active:scale-95"
        >
          <Minus className="size-4 stroke-[2.5]" />
        </button>

        <div className="flex min-w-0 flex-1 items-baseline justify-center gap-1.5">
          <input
            id={id}
            type="number"
            step={step}
            inputMode={decimals > 0 ? "decimal" : "numeric"}
            min={min}
            max={max}
            placeholder={placeholder}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-28 bg-transparent text-center text-4xl font-bold tracking-tight text-white tabular-nums placeholder:text-white/40 focus:outline-none"
          />
          <span className="text-lg font-semibold text-white/80">{unit}</span>
        </div>

        <button
          type="button"
          onClick={() => adjust(step)}
          aria-label={`Increase ${label}`}
          className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-white transition-colors hover:bg-white/30 active:scale-95"
        >
          <Plus className="size-4 stroke-[2.5]" />
        </button>
      </div>

      {/* White Vertical Tick Scale + Tall Center Needle (matching Figma 4:2544) */}
      <div className="mt-3.5" aria-hidden="true">
        <div className="relative flex h-10 items-center justify-between px-1">
          {TICK_INDICES.map((offset) => {
            const isCenter = offset === 0;
            const isMajor = offset % 5 === 0;
            return (
              <span
                key={offset}
                className={
                  isCenter
                    ? "h-10 w-[3.5px] rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.65)]"
                    : isMajor
                      ? "h-7 w-[2px] rounded-full bg-white/80"
                      : "h-4 w-[1.5px] rounded-full bg-white/45"
                }
              />
            );
          })}
        </div>
        <div className="mt-1 flex items-center justify-between px-1 text-[11px] font-semibold text-white/80 tabular-nums">
          <span>{Math.max(min, Math.round(anchor - 10 * step))}</span>
          <span>{Math.max(min, Math.round(anchor - 5 * step))}</span>
          <span className="font-bold text-white">
            {value.trim() !== "" ? value : "—"}
          </span>
          <span>{Math.min(max, Math.round(anchor + 5 * step))}</span>
          <span>{Math.min(max, Math.round(anchor + 10 * step))}</span>
        </div>
      </div>
    </div>
  );
}
