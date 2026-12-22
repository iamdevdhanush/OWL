import React from "react";
import Link from "next/link";
import { OwlMark, OwlWordmark } from "@/components/OwlBrand";
import { CONSOLE_URL, GITHUB_REPO_URL } from "@/lib/site";

export function SiteHeader({
  active = "",
}: {
  active?: "home" | "features" | "architecture" | "install" | "docs" | "";
}) {
  const nav = [
    { id: "features", href: "/features/", label: "Features" },
    { id: "architecture", href: "/architecture/", label: "Architecture" },
    { id: "install", href: "/install/", label: "Install" },
    { id: "docs", href: "/docs/", label: "Docs" },
  ] as const;

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#141213]/90 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5 shrink-0" aria-label="OWL Home">
          <OwlMark className="w-6 h-6 text-[#F4F0EB]" inverted />
          <OwlWordmark className="h-[20px] w-auto text-[#F4F0EB]" />
        </Link>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-[13px] text-[#B8B0B5]">
          {nav.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              className={
                active === item.id
                  ? "text-[#F4F0EB] font-medium transition-colors"
                  : "hover:text-[#F4F0EB] transition-colors"
              }
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          {CONSOLE_URL ? (
            <a
              href={CONSOLE_URL}
              className="hidden sm:inline-block text-[13px] text-[#B8B0B5] hover:text-[#F4F0EB] transition-colors"
            >
              Web Console
            </a>
          ) : (
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="OWL on GitHub"
              title="OWL on GitHub"
              className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-white/10 bg-[#1C181A] text-[#D8D1D5] hover:text-[#FBF8F4] hover:border-white/25 transition-colors"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden="true">
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
              </svg>
            </a>
          )}
          <span className="owl-pill-beam-wrap">
            <Link
              href="/install/"
              className="owl-pill-beam-inner inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 text-[#FBF8F4] text-[12px] sm:text-[13px] font-semibold hover:text-white transition-colors"
            >
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 text-[#F6DC8D]" aria-hidden="true">
                <path d="M8 2.5v7.5m0 0-3-3m3 3 3-3M3 13.5h10" />
              </svg>
              <span>Install OWL</span>
            </Link>
          </span>
        </div>
      </div>

      {/* MOBILE SUB-NAV */}
      <nav aria-label="Mobile" className="md:hidden border-t border-white/5 px-4 py-2 flex items-center justify-center gap-5 text-[12px] text-[#B8B0B5] overflow-x-auto">
        {nav.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            className={
              active === item.id
                ? "text-[#F4F0EB] font-medium whitespace-nowrap"
                : "hover:text-[#F4F0EB] whitespace-nowrap"
            }
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}

export function Breadcrumbs({
  items,
}: {
  items: { label: string; href?: string }[];
}) {
  return (
    <nav aria-label="Breadcrumb" className="font-mono text-[11px] text-[#A89FA5]">
      <ol className="flex flex-wrap items-center gap-2">
        {items.map((item, idx) => (
          <li key={item.label} className="flex items-center gap-2">
            {idx > 0 && <span aria-hidden="true">/</span>}
            {item.href ? (
              <Link href={item.href} className="hover:text-[#F4F0EB] transition-colors">
                {item.label}
              </Link>
            ) : (
              <span className="text-[#F4F0EB]">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-white/10 py-12 bg-[#141213] text-[#A89FA5]">
      <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5 text-[#F4F0EB]">
            <OwlMark className="w-5 h-5" inverted />
            <OwlWordmark className="h-[18px] w-auto" />
          </div>
          <p className="text-[12px] max-w-md">
            Give OWL the night. Get the work by morning. Autonomous software engineering with Omega,
            Tirion, Docker, and SonarQube.
          </p>
        </div>

        <div className="flex flex-wrap gap-6 text-[13px]">
          <Link href="/" className="hover:text-[#F4F0EB]">Home</Link>
          <Link href="/features/" className="hover:text-[#F4F0EB]">Features</Link>
          <Link href="/architecture/" className="hover:text-[#F4F0EB]">Architecture</Link>
          <Link href="/install/" className="hover:text-[#F4F0EB]">Install</Link>
          <Link href="/docs/" className="hover:text-[#F4F0EB]">Docs</Link>
          <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer" className="hover:text-[#F4F0EB]">
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}

