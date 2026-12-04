"use client";

import { useEffect, useRef } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

interface AssessmentAgeWheelProps {
  value: string;
  onChange: (nextAge: string) => void;
}

const MIN_AGE = 14;
const MAX_AGE = 100;
const DEFAULT_PREVIEW_CENTER = 22;
const ITEM_HEIGHT = 56;
const VISIBLE_SLOTS = 5;
const WHEEL_HEIGHT = ITEM_HEIGHT * VISIBLE_SLOTS; // 280px
const SPACER_HEIGHT = ITEM_HEIGHT * 2; // 112px top & bottom so MIN_AGE..MAX_AGE center cleanly

const AGES = Array.from(
  { length: MAX_AGE - MIN_AGE + 1 },
  (_, idx) => MIN_AGE + idx
);

/**
 * Interactive Vertical Scrollable Age Wheel replicating Figma 4:2488 ("What's your Age?"):
 * Supports native touch swipe up/down, mouse wheel, pointer click-drag, tap-to-select,
 * up/down steppers, and direct numeric input.
 * Starts completely blank ("") with zero prefill until the user scrolls, taps, steps, or types.
 */
export function AssessmentAgeWheel({
  value,
  onChange,
}: AssessmentAgeWheelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const programmaticScrollRef = useRef(false);
  const programmaticTimerRef = useRef<number | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startY: number;
    startScrollTop: number;
    moved: boolean;
  }>({ active: false, startY: 0, startScrollTop: 0, moved: false });

  const parsed = parseInt(value, 10);
  const hasSelection = value.trim() !== "" && !Number.isNaN(parsed);
  const center = hasSelection
    ? Math.min(MAX_AGE, Math.max(MIN_AGE, parsed))
    : DEFAULT_PREVIEW_CENTER;

  const scrollToAge = (targetAge: number, smooth: boolean) => {
    const el = scrollRef.current;
    if (!el) return;
    const clamped = Math.min(MAX_AGE, Math.max(MIN_AGE, targetAge));
    const targetTop = (clamped - MIN_AGE) * ITEM_HEIGHT;
    if (Math.abs(el.scrollTop - targetTop) < 1) return;

    programmaticScrollRef.current = true;
    if (programmaticTimerRef.current !== null) {
      window.clearTimeout(programmaticTimerRef.current);
    }
    if (typeof el.scrollTo === "function") {
      el.scrollTo({
        top: targetTop,
        behavior: smooth ? "smooth" : "auto",
      });
    } else {
      el.scrollTop = targetTop;
    }
    programmaticTimerRef.current = window.setTimeout(() => {
      programmaticScrollRef.current = false;
    }, smooth ? 260 : 60);
  };

  // Position silently to preview center on initial mount (does NOT call onChange -> zero prefill)
  useEffect(() => {
    scrollToAge(center, false);
    return () => {
      if (programmaticTimerRef.current !== null) {
        window.clearTimeout(programmaticTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep wheel synced when value changes externally (typed input / stepper / click)
  useEffect(() => {
    if (!hasSelection) return;
    scrollToAge(center, true);
  }, [center, hasSelection]);

  const selectAge = (next: number) => {
    const clamped = Math.min(MAX_AGE, Math.max(MIN_AGE, next));
    onChange(String(clamped));
  };

  const handleScroll = () => {
    if (programmaticScrollRef.current) return;
    const el = scrollRef.current;
    if (!el) return;
    const idx = Math.round(el.scrollTop / ITEM_HEIGHT);
    const nextAge = Math.min(MAX_AGE, Math.max(MIN_AGE, MIN_AGE + idx));
    if (String(nextAge) !== value) {
      onChange(String(nextAge));
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Only capture mouse drag; touch devices get native momentum scroll + snap
    if (e.pointerType !== "mouse") return;
    const el = scrollRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: true,
      startY: e.clientY,
      startScrollTop: el.scrollTop,
      moved: false,
    };
    el.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    const el = scrollRef.current;
    if (!el) return;
    const dy = e.clientY - dragStateRef.current.startY;
    if (Math.abs(dy) > 3) {
      dragStateRef.current.moved = true;
    }
    programmaticScrollRef.current = false;
    el.scrollTop = dragStateRef.current.startScrollTop - dy;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    const el = scrollRef.current;
    dragStateRef.current.active = false;
    el?.releasePointerCapture?.(e.pointerId);
    if (el && dragStateRef.current.moved) {
      const idx = Math.round(el.scrollTop / ITEM_HEIGHT);
      const snapped = Math.min(MAX_AGE, Math.max(MIN_AGE, MIN_AGE + idx));
      onChange(String(snapped));
      scrollToAge(snapped, true);
    }
  };

  return (
    <div className="flex flex-col items-center gap-3 py-1 select-none">
      {/* Vertical Scroll Wheel Drum */}
      <div className="relative flex w-full max-w-[260px] flex-col items-center">
        {/* Centered Pulse Orange Selection Highlight Window */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 z-0 h-[66px] w-40 -translate-x-1/2 -translate-y-1/2 rounded-[22px] bg-[#F97316] shadow-[0_14px_32px_rgba(249,115,22,0.35)]"
        />

        {/* Top & Bottom Soft Fade Masks */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-14 bg-gradient-to-b from-white to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-14 bg-gradient-to-t from-white to-transparent"
        />

        <div
          ref={scrollRef}
          data-testid="age-wheel-scroll"
          role="listbox"
          aria-label="Scroll to pick your age"
          onScroll={handleScroll}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ height: `${WHEEL_HEIGHT}px` }}
          className="no-scrollbar relative z-10 w-full cursor-grab touch-pan-y overflow-y-auto snap-y snap-mandatory active:cursor-grabbing"
        >
          {/* Top Spacer */}
          <div style={{ height: `${SPACER_HEIGHT}px` }} aria-hidden="true" />

          {AGES.map((num) => {
            const distance = Math.abs(num - center);
            const isCenter = distance === 0;
            const isNear = distance === 1;

            return (
              <button
                key={num}
                type="button"
                role="option"
                aria-selected={hasSelection && isCenter}
                aria-label={`Select age ${num}`}
                onClick={() => {
                  if (dragStateRef.current.moved) return;
                  selectAge(num);
                }}
                style={{ height: `${ITEM_HEIGHT}px` }}
                className={`flex w-full snap-center items-center justify-center leading-none tabular-nums transition-all ${
                  isCenter
                    ? hasSelection
                      ? "text-[46px] font-bold text-white"
                      : "text-[42px] font-bold text-white/85"
                    : isNear
                      ? "text-[32px] font-semibold text-[#676C75] hover:text-[#F97316]"
                      : "text-[22px] font-semibold text-[#676C75]/45 hover:text-[#F97316]"
                }`}
              >
                {num}
              </button>
            );
          })}

          {/* Bottom Spacer */}
          <div style={{ height: `${SPACER_HEIGHT}px` }} aria-hidden="true" />
        </div>
      </div>

      <p className="text-[11px] font-semibold text-[#676C75]">
        Scroll up or down · or enter your age below
      </p>

      {/* Accessible Direct Input + Fine Up/Down Steppers */}
      <div className="flex items-center gap-2.5 rounded-[18px] bg-[#F3F3F4] px-3 py-2">
        <button
          type="button"
          onClick={() => selectAge(hasSelection ? center - 1 : center)}
          aria-label="Decrease age"
          className="flex size-9 items-center justify-center rounded-xl bg-white text-[#111214] shadow-xs transition-colors hover:bg-[#F97316] hover:text-white active:scale-95"
        >
          <ChevronUp className="size-4" />
        </button>

        <div className="flex items-baseline gap-1.5 px-2">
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
            className="w-16 bg-transparent text-center text-2xl font-bold text-[#111214] tabular-nums placeholder:text-[#9EA0A5] focus:outline-none"
          />
          <span className="text-xs font-semibold text-[#676C75]">yrs</span>
        </div>

        <button
          type="button"
          onClick={() => selectAge(hasSelection ? center + 1 : center)}
          aria-label="Increase age"
          className="flex size-9 items-center justify-center rounded-xl bg-white text-[#111214] shadow-xs transition-colors hover:bg-[#F97316] hover:text-white active:scale-95"
        >
          <ChevronDown className="size-4" />
        </button>
      </div>
    </div>
  );
}
