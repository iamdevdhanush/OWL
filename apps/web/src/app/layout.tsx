import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OWL — Autonomous Development Team",
  description: "Your development team doesn't clock out.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-owl-bg text-owl-text min-h-screen font-sans">{children}</body>
    </html>
  );
}

