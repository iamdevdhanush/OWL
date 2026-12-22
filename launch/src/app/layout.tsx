import type { Metadata } from "next";
import { IBM_Plex_Mono, Manrope, Newsreader } from "next/font/google";
import "./globals.css";
import { SITE_URL } from "@/lib/site";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.svg",
    apple: "/icon.svg",
  },
  title: {
    default: "OWL — Overnight Autonomous Software Engineering Agent",
    template: "%s | OWL",
  },
  description:
    "Give OWL the night. Wake up to verified code. Autonomous engineering with Omega orchestration, Tirion CLI on isolated branches, Docker sandboxing, and SonarQube verification.",
  openGraph: {
    type: "website",
    siteName: "OWL",
    title: "OWL — Overnight Autonomous Software Engineering Agent",
    description:
      "Autonomous software engineering that investigates repositories, executes changes on isolated branches, runs tests in Docker, verifies with SonarQube, and delivers a Morning Report.",
  },
  twitter: {
    card: "summary_large_image",
    title: "OWL — Overnight Autonomous Software Engineering Agent",
    description:
      "Give OWL the night. Wake up to verified code with Omega, Tirion, Docker, and SonarQube.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${manrope.variable} ${newsreader.variable} ${ibmPlexMono.variable}`}>
      <body className="bg-[#141213] text-[#F4F0EB] min-h-screen font-sans">{children}</body>
    </html>
  );
}

