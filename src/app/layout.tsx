import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { BottomNav } from "@/components/bottom-nav";
import { TrackerProvider } from "@/context/tracker-context";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CaloriePulse — Daily Nutrition & Weight",
  description:
    "Mobile-first calorie, protein, and weight tracker with 7-day moving average analytics.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "CaloriePulse",
  },
};

export const viewport: Viewport = {
  themeColor: "#09090B",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-[#09090B] text-[#FAFAFA]">
        <TrackerProvider>
          <div className="relative mx-auto min-h-screen max-w-md border-x border-[#27272A] bg-[#09090B] text-[#FAFAFA]">
            <main className="px-4 pt-5 pb-24">{children}</main>
            <BottomNav />
          </div>
        </TrackerProvider>
      </body>
    </html>
  );
}
