"use client";

import { useEffect } from "react";
import { shouldRegisterServiceWorker } from "@/lib/pwa-utils";

export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const canRegister = shouldRegisterServiceWorker({
      hasNavigatorSw: "serviceWorker" in navigator,
      isSecureContext: window.isSecureContext,
      protocol: window.location.protocol,
      nodeEnv: process.env.NODE_ENV,
    });
    if (!canRegister) return;

    void navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .catch((err) => {
        console.warn("Service worker registration skipped:", err);
      });
  }, []);

  return null;
}
