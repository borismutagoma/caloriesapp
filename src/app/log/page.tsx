import { Suspense } from "react";
import { LogView } from "@/components/log-view";

export default function LogPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-12 w-36 animate-pulse rounded-xl bg-[#18181B]" />
          <div className="h-80 animate-pulse rounded-2xl border border-[#27272A] bg-[#18181B]" />
        </div>
      }
    >
      <LogView />
    </Suspense>
  );
}
