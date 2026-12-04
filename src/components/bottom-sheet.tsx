"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

/**
 * Minimalist Sandow Bottom Sheet used for contextual editing (meals, weigh-ins, macro targets)
 * so primary screens stay calm and uncluttered.
 */
export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
}: BottomSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 mx-auto flex max-w-md items-end justify-center"
    >
      {/* Dimmed Backdrop */}
      <button
        type="button"
        aria-label="Close sheet"
        onClick={onClose}
        className="animate-food-backdrop absolute inset-0 bg-[#111214]/55 backdrop-blur-[2px]"
      />

      {/* Sheet Surface */}
      <div className="animate-food-card relative z-10 max-h-[88vh] w-full overflow-y-auto rounded-t-[32px] border-t border-[var(--app-border)] bg-[var(--app-surface-elevated)] px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-[var(--app-ink)] shadow-[0_-16px_48px_rgba(0,0,0,0.35)]">
        <div
          aria-hidden="true"
          className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-[var(--app-border)]"
        />

        <div className="flex items-start justify-between gap-3 pb-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-tight text-[var(--app-ink)]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[var(--app-ink-muted)]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="flex size-9 shrink-0 items-center justify-center rounded-[14px] bg-[var(--app-surface)] text-[var(--app-ink-muted)] transition-colors hover:text-[var(--app-ink)]"
          >
            <X className="size-4" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}
