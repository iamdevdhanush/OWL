import type { Metadata } from "next";
import { IBM_Plex_Mono, Manrope } from "next/font/google";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://owl.dev";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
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
    <html lang="en" className={`${manrope.variable} ${ibmPlexMono.variable}`} suppressHydrationWarning>
      <body className="bg-owl-bg text-owl-text min-h-screen font-sans">{children}</body>
    </html>
  );
}
