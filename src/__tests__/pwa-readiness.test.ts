import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import {
  resolveStatusBarColor,
  shouldRegisterServiceWorker,
} from "@/lib/pwa-utils";

describe("Android & Samsung S24 PWA readiness", () => {
  it("declares standalone portrait manifest with 192px, 512px, and maskable PNG icons", () => {
    const m = manifest();
    expect(m.display).toBe("standalone");
    expect(m.orientation).toBe("portrait");
    expect(m.start_url).toBe("/");
    expect(m.theme_color).toBe("#111214");

    const icons = m.icons ?? [];
    expect(icons.some((i) => i.src === "/icons/icon-192.png" && i.sizes === "192x192")).toBe(true);
    expect(icons.some((i) => i.src === "/icons/icon-512.png" && i.sizes === "512x512")).toBe(true);
    expect(
      icons.some(
        (i) => i.src === "/icons/icon-maskable-512.png" && i.purpose === "maskable"
      )
    ).toBe(true);

    // Confirm every declared PNG icon and Service Worker file actually exists on disk
    for (const relPath of [
      "public/icons/icon-192.png",
      "public/icons/icon-512.png",
      "public/icons/icon-maskable-512.png",
      "public/sw.js",
    ]) {
      const fullPath = path.join(process.cwd(), relPath);
      expect(fs.existsSync(fullPath)).toBe(true);
      expect(fs.statSync(fullPath).size).toBeGreaterThan(100);
    }
  });

  it("maps each app theme to its matching Android status bar color", () => {
    expect(resolveStatusBarColor("light")).toBe("#111214");
    expect(resolveStatusBarColor("dark")).toBe("#1B1D23");
    expect(resolveStatusBarColor("midnight")).toBe("#20223A");
  });

  it("registers Service Worker on HTTPS or production builds, and skips insecure/dev contexts", () => {
    expect(
      shouldRegisterServiceWorker({
        hasNavigatorSw: true,
        isSecureContext: true,
        protocol: "https:",
        nodeEnv: "production",
      })
    ).toBe(true);

    expect(
      shouldRegisterServiceWorker({
        hasNavigatorSw: true,
        isSecureContext: true,
        protocol: "http:",
        nodeEnv: "development",
      })
    ).toBe(false);

    expect(
      shouldRegisterServiceWorker({
        hasNavigatorSw: false,
        isSecureContext: true,
        protocol: "https:",
        nodeEnv: "production",
      })
    ).toBe(false);
  });
});
