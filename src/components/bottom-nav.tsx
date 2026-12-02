"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Flame,
  Plus,
  Scale,
  Target,
  UtensilsCrossed,
} from "lucide-react";

const LEFT_TABS = [
  { href: "/", label: "Today", icon: Flame },
  { href: "/log", label: "Log", icon: UtensilsCrossed },
] as const;

const RIGHT_TABS = [
  { href: "/weight", label: "Weight", icon: Scale },
  { href: "/goals", label: "Goals", icon: Target },
] as const;

export function BottomNav() {
  const pathname = usePathname();

  const renderTab = (tab: {
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }) => {
    const Icon = tab.icon;
    const isActive =
      tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);

    return (
      <Link
        key={tab.href}
        href={tab.href}
        aria-current={isActive ? "page" : undefined}
        className={`flex flex-col items-center justify-center gap-1 py-1.5 transition-colors ${
          isActive
            ? "text-[#10B981]"
            : "text-[#A1A1AA] hover:text-[#FAFAFA]"
        }`}
      >
        <Icon
          className={`size-5 transition-transform ${
            isActive ? "scale-105" : ""
          }`}
        />
        <span className="text-[11px] font-medium leading-none tracking-tight">
          {tab.label}
        </span>
      </Link>
    );
  };

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 left-1/2 z-50 h-16 w-full max-w-md -translate-x-1/2 border-x border-t border-[#27272A] bg-[#09090B]/95 backdrop-blur-md"
    >
      <div className="grid h-full grid-cols-5 items-center px-2">
        {LEFT_TABS.map(renderTab)}

        {/* Centered floating + quick-add action button */}
        <div className="flex items-center justify-center">
          <Link
            href="/log?quick=1"
            aria-label="Quick add meal"
            className="flex size-13 -translate-y-4 items-center justify-center rounded-full bg-[#10B981] text-[#09090B] shadow-[0_8px_24px_rgba(16,185,129,0.35)] ring-4 ring-[#09090B] transition-all hover:bg-[#10B981]/90 active:scale-95"
          >
            <Plus className="size-6 stroke-[2.75]" />
          </Link>
        </div>

        {RIGHT_TABS.map(renderTab)}
      </div>
    </nav>
  );
}
