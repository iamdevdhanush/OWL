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
      <div className="max-w-6xl mx-auto px-6 min-h-16 py-2 flex flex-wrap items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5" aria-label="OWL Home">
          <OwlMark className="w-6 h-6 text-[#F4F0EB]" inverted />
          <OwlWordmark className="h-[20px] w-auto text-[#F4F0EB]" />
        </Link>

        <nav aria-label="Primary" className="flex flex-wrap items-center gap-5 sm:gap-7 text-[13px] text-[#B8B0B5]">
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

        <div className="flex items-center gap-3">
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
              className="hidden sm:inline-block text-[13px] text-[#B8B0B5] hover:text-[#F4F0EB] transition-colors"
            >
              GitHub
            </a>
          )}
          <Link
            href="/install/"
            className="px-4 py-2 rounded-full bg-[#F4F0EB] text-[#141213] text-[13px] font-semibold hover:bg-white transition-colors"
          >
            Install OWL
          </Link>
        </div>
      </div>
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

