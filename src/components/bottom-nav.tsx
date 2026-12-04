"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flame, Scale, Target, User, UtensilsCrossed } from "lucide-react";
import { useTracker } from "@/context/tracker-context";
import { getMessages } from "@/lib/i18n";

const NAV_ITEMS = [
  { href: "/", key: "today", icon: Flame },
  { href: "/log", key: "log", icon: UtensilsCrossed },
  { href: "/weight", key: "weight", icon: Scale },
  { href: "/goals", key: "goals", icon: Target },
] as const;

export function BottomNav() {
  const pathname = usePathname();
  const { authUser, effectiveAvatarUrl, locale } = useTracker();
  const t = getMessages(locale);

  const isAccountActive = pathname === "/account";
  const accountInitial = (
    authUser?.fullName?.trim() ||
    authUser?.email?.split("@")[0] ||
    ""
  )
    .charAt(0)
    .toUpperCase();

  return (
    <nav
      aria-label="Primary navigation"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md px-4 pb-[max(0.85rem,env(safe-area-inset-bottom))]"
    >
      {/* Floating Sandow pill dock: 5 tabs including Account widget, no center + button */}
      <div
        style={{ backgroundColor: "var(--app-dock-bg)" }}
        className="pointer-events-auto flex items-center justify-between rounded-[28px] border border-[var(--app-border)] px-2.5 py-2 shadow-[0_12px_36px_rgba(17,18,20,0.18)] backdrop-blur-xl"
      >
        {NAV_ITEMS.map(({ href, key, icon: Icon }) => {
          const isActive =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          const label = t.nav[key];

          return (
            <Link
              key={href}
              href={href}
              aria-label={label}
              aria-current={isActive ? "page" : undefined}
              className={`flex size-12 items-center justify-center rounded-[18px] transition-all active:scale-95 ${
                isActive
                  ? "bg-[#111214] text-white shadow-[0_6px_16px_rgba(17,18,20,0.28)] dark:bg-white dark:text-[#111214]"
                  : "bg-[var(--app-surface)] text-[var(--app-ink-muted)] hover:text-[var(--app-ink)]"
              }`}
            >
              <Icon className="size-5 stroke-[2]" />
            </Link>
          );
        })}

        {/* 5th Tab: Account Widget (displays selected premade or uploaded avatar) */}
        <Link
          href="/account"
          aria-label={t.nav.account}
          aria-current={isAccountActive ? "page" : undefined}
          className={`flex size-12 items-center justify-center rounded-[18px] transition-all active:scale-95 ${
            isAccountActive
              ? "bg-[#F97316] text-white shadow-[0_6px_16px_rgba(249,115,22,0.35)]"
              : "bg-[var(--app-surface)] text-[var(--app-ink-muted)] hover:text-[var(--app-ink)]"
          }`}
        >
          {effectiveAvatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={effectiveAvatarUrl}
              alt="Account"
              referrerPolicy="no-referrer"
              className="size-9 rounded-[14px] object-cover ring-2 ring-white/80"
            />
          ) : authUser && accountInitial ? (
            <span
              className={`flex size-8 items-center justify-center rounded-xl text-xs font-bold ${
                isAccountActive
                  ? "bg-white/20 text-white"
                  : "bg-[#111214] text-white dark:bg-white dark:text-[#111214]"
              }`}
            >
              {accountInitial}
            </span>
          ) : (
            <User className="size-5 stroke-[2]" />
          )}
        </Link>
      </div>
    </nav>
  );
}
