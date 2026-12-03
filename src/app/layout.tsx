import type { Metadata, Viewport } from "next";
import { Geist_Mono, Work_Sans } from "next/font/google";
import { AppShell } from "@/components/app-shell";
import { ServiceWorkerRegistrar } from "@/components/sw-registrar";
import { TrackerProvider } from "@/context/tracker-context";
import "./globals.css";

const workSans = Work_Sans({
  variable: "--font-work-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CaloriePulse — AI Nutrition & Weight Tracker",
  description:
    "Mobile-first calorie, protein, hydration, and weight tracker with AI meal building and trend analytics.",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "CaloriePulse",
  },
};

export const viewport: Viewport = {
  themeColor: "#111214",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${workSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body
        className={`${workSans.className} min-h-full bg-[var(--app-outer-bg)] text-[var(--app-ink)]`}
      >
        <ServiceWorkerRegistrar />
        <TrackerProvider>
          <div className="sandow-shell relative mx-auto min-h-screen max-w-md border-x border-[var(--app-border)] shadow-[0_12px_48px_rgba(17,18,20,0.12)]">
            <AppShell>{children}</AppShell>
          </div>
        </TrackerProvider>
      </body>
    </html>
  );
}
