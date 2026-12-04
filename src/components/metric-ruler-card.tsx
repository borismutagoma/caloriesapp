"use client";

import { useEffect, useMemo, useRef } from "react";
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

const TICK_GAP = 12; // px per step tick

/**
 * Interactive Horizontal Scrollable Ruler Card inspired by Figma Weight step (4:2544):
 * Swipe/scroll left or right across crisp white ticks under a fixed center needle,
 * drag with a mouse, scroll with a wheel, tap steppers, or type directly.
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
  const scrollRef = useRef<HTMLDivElement>(null);
  const programmaticScrollRef = useRef(false);
  const programmaticTimerRef = useRef<number | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
  }>({ active: false, startX: 0, startScrollLeft: 0 });

  const totalSteps = useMemo(
    () => Math.max(1, Math.round((max - min) / step)),
    [min, max, step]
  );

  const tickIndices = useMemo(
    () => Array.from({ length: totalSteps + 1 }, (_, i) => i),
    [totalSteps]
  );

  // Label every 5 units (e.g., every 10 ticks for step=0.5, every 5 ticks for step=1)
  const majorInterval = step < 1 ? 10 : 5;
  const mediumInterval = step < 1 ? 2 : 1;

  const numeric = parseFloat(value);
  const hasValue = value.trim() !== "" && !Number.isNaN(numeric);
  const anchor = hasValue ? Math.min(max, Math.max(min, numeric)) : emptySeed;

  const formatStepValue = (stepIndex: number): string => {
    const raw = Math.min(max, Math.max(min, min + stepIndex * step));
    return decimals > 0 ? raw.toFixed(decimals) : String(Math.round(raw));
  };

  const scrollToNumericValue = (targetVal: number, smooth: boolean) => {
    const el = scrollRef.current;
    if (!el) return;
    const clamped = Math.min(max, Math.max(min, targetVal));
    const targetLeft = Math.round((clamped - min) / step) * TICK_GAP;
    if (Math.abs(el.scrollLeft - targetLeft) < 1) return;

    programmaticScrollRef.current = true;
    if (programmaticTimerRef.current !== null) {
      window.clearTimeout(programmaticTimerRef.current);
    }
    if (typeof el.scrollTo === "function") {
      el.scrollTo({
        left: targetLeft,
        behavior: smooth ? "smooth" : "auto",
      });
    } else {
      el.scrollLeft = targetLeft;
    }
    programmaticTimerRef.current = window.setTimeout(() => {
      programmaticScrollRef.current = false;
    }, smooth ? 240 : 60);
  };

  // Position silently to emptySeed on mount / unit switch (never calls onChange -> zero prefill)
  useEffect(() => {
    scrollToNumericValue(anchor, false);
    return () => {
      if (programmaticTimerRef.current !== null) {
        window.clearTimeout(programmaticTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [min, max, step]);

  // Sync scroll position when user types or taps -/+ steppers
  useEffect(() => {
    if (!hasValue) return;
    scrollToNumericValue(anchor, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchor, hasValue]);

  const adjust = (delta: number) => {
    if (value.trim() === "") {
      onChange(clampMetricValue("", 0, min, max, decimals, emptySeed));
      return;
    }
    onChange(clampMetricValue(value, delta, min, max, decimals, emptySeed));
  };

  const handleScroll = () => {
    if (programmaticScrollRef.current) return;
    const el = scrollRef.current;
    if (!el) return;
    const idx = Math.min(
      totalSteps,
      Math.max(0, Math.round(el.scrollLeft / TICK_GAP))
    );
    const nextStr = formatStepValue(idx);
    if (nextStr !== value) {
      onChange(nextStr);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Mouse drag support; touch devices use native horizontal inertial scroll + snap
    if (e.pointerType !== "mouse") return;
    const el = scrollRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
    };
    el.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    const el = scrollRef.current;
    if (!el) return;
    const dx = e.clientX - dragStateRef.current.startX;
    programmaticScrollRef.current = false;
    el.scrollLeft = dragStateRef.current.startScrollLeft - dx;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    const el = scrollRef.current;
    dragStateRef.current.active = false;
    el?.releasePointerCapture?.(e.pointerId);
    if (el) {
      const idx = Math.min(
        totalSteps,
        Math.max(0, Math.round(el.scrollLeft / TICK_GAP))
      );
      const nextStr = formatStepValue(idx);
      onChange(nextStr);
      scrollToNumericValue(min + idx * step, true);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = scrollRef.current;
    if (!el) return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (delta === 0) return;
    programmaticScrollRef.current = false;
    el.scrollLeft += delta * 0.6;
  };

  return (
    <div className="rounded-[24px] border border-white/25 bg-white/15 px-4 py-3.5 text-white backdrop-blur-sm">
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
      <div className="mt-1.5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => adjust(-step)}
          aria-label={`Decrease ${label}`}
          className="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-white transition-colors hover:bg-white/30 active:scale-95"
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
            className="w-28 bg-transparent text-center text-3xl font-bold tracking-tight text-white tabular-nums placeholder:text-white/40 focus:outline-none"
          />
          <span className="text-base font-semibold text-white/80">{unit}</span>
        </div>

        <button
          type="button"
          onClick={() => adjust(step)}
          aria-label={`Increase ${label}`}
          className="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-white transition-colors hover:bg-white/30 active:scale-95"
        >
          <Plus className="size-4 stroke-[2.5]" />
        </button>
      </div>

      {/* Horizontally Scrollable Tick Ruler + Fixed White Center Needle (Figma 4:2544) */}
      <div className="relative mt-2.5 select-none">
        {/* Fixed Tall White Center Needle */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-1/2 z-20 h-10 w-[3.5px] -translate-x-1/2 rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.85)]"
        />

        {/* Scrollable Track */}
        <div
          ref={scrollRef}
          data-testid={`${id}-ruler-scroll`}
          role="slider"
          aria-label={`Scroll ${label} ruler left or right`}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={hasValue ? anchor : undefined}
          tabIndex={0}
          onScroll={handleScroll}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              adjust(-step);
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              adjust(step);
            }
          }}
          className="no-scrollbar relative flex cursor-grab touch-pan-x items-start overflow-x-auto snap-x snap-mandatory pt-0.5 pb-1 active:cursor-grabbing"
        >
          {/* Left Half Spacer so index 0 aligns under center needle */}
          <div
            aria-hidden="true"
            className="shrink-0"
            style={{ width: `calc(50% - ${TICK_GAP / 2}px)` }}
          />

          {tickIndices.map((idx) => {
            const isMajor = idx % majorInterval === 0;
            const isMedium = !isMajor && idx % mediumInterval === 0;
            const tickVal = Math.round(min + idx * step);

            return (
              <div
                key={idx}
                style={{ width: `${TICK_GAP}px` }}
                className="flex shrink-0 snap-center flex-col items-center"
              >
                <div className="flex h-9 items-center justify-center">
                  <span
                    className={
                      isMajor
                        ? "h-7 w-[2px] rounded-full bg-white/90"
                        : isMedium
                          ? "h-5 w-[1.5px] rounded-full bg-white/60"
                          : "h-3.5 w-[1.5px] rounded-full bg-white/40"
                    }
                  />
                </div>
                {isMajor ? (
                  <span className="mt-0.5 text-[10px] font-semibold text-white/85 tabular-nums">
                    {tickVal}
                  </span>
                ) : (
                  <span className="mt-0.5 h-[14px]" aria-hidden="true" />
                )}
              </div>
            );
          })}

          {/* Right Half Spacer so last index aligns under center needle */}
          <div
            aria-hidden="true"
            className="shrink-0"
            style={{ width: `calc(50% - ${TICK_GAP / 2}px)` }}
          />
        </div>

        <p className="mt-0.5 text-center text-[10px] font-medium text-white/75">
          ← Slide ruler left or right →
        </p>
      </div>
    </div>
  );
}
