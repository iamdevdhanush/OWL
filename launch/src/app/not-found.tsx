import React from "react";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#141213] text-[#F4F0EB] flex flex-col">
      <SiteHeader />
      <main className="flex-1 max-w-4xl mx-auto px-6 py-24 flex flex-col items-start justify-center space-y-5">
        <div className="font-mono text-[11px] uppercase tracking-widest text-[#B98B99]">
          404 · PAGE NOT FOUND
        </div>
        <h1 className="font-serif text-[36px] text-[#FBF8F4]">
          This page could not be found.
        </h1>
        <p className="text-[15px] text-[#A89FA5]">
          Return to the OWL homepage or browse the installation and architecture documentation.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/"
            className="px-5 py-2.5 rounded-full bg-[#F4F0EB] text-[#141213] text-[13px] font-semibold hover:bg-white transition-colors"
          >
            Back to Home
          </Link>
          <Link
            href="/docs/"
            className="px-5 py-2.5 rounded-full bg-[#1E1A1C] border border-white/15 text-[#F4F0EB] text-[13px]"
          >
            Browse Docs
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

