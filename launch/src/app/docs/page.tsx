import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, SiteFooter, SiteHeader } from "@/components/SiteChrome";

export const metadata: Metadata = {
  title: "Documentation",
  description:
    "OWL documentation hub: repository permissions, environment configuration, verification statuses, and automated test commands.",
  alternates: { canonical: "/docs/" },
};

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-[#141213] text-[#F4F0EB]">
      <SiteHeader active="docs" />
      <main className="max-w-5xl mx-auto px-6 py-14 space-y-10">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Docs" }]} />

        <div className="space-y-4">
          <div className="font-mono text-[11px] uppercase tracking-widest text-[#B98B99]">
            DOCUMENTATION
          </div>
          <h1 className="font-serif text-[38px] sm:text-[46px] leading-[1.1] text-[#FBF8F4]">
            Operating OWL end-to-end.
          </h1>
          <p className="text-[16px] text-[#A89FA5] max-w-2xl leading-relaxed">
            Reference guide for delegating repository tasks, managing permission tiers, running
            verified tests, and exporting Morning Reports.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section className="rounded-xl bg-[#1A1718] border border-white/10 p-6 space-y-3">
            <h2 className="font-serif text-[22px] text-[#FBF8F4]">1. Repository Permissions</h2>
            <p className="text-[14px] text-[#A89FA5] leading-relaxed">
              Connected repositories default to least privilege:
            </p>
            <ul className="space-y-1.5 font-mono text-[12px] text-[#D8D1D5]">
              <li>• read_only — Investigate, run tests/audits, write Morning Report without file edits.</li>
              <li>• branch_modify — Create isolated owl/task-* branch and apply Tirion changes.</li>
              <li>• pr_create — Branch modifications plus PR preparation.</li>
            </ul>
          </section>

          <section className="rounded-xl bg-[#1A1718] border border-white/10 p-6 space-y-3">
            <h2 className="font-serif text-[22px] text-[#FBF8F4]">2. Environment Variables</h2>
            <p className="text-[14px] text-[#A89FA5] leading-relaxed">
              Configured in root <code className="font-mono text-[#F4F0EB]">.env</code> (see <code className="font-mono text-[#F4F0EB]">.env.example</code>):
            </p>
            <ul className="space-y-1.5 font-mono text-[12px] text-[#D8D1D5]">
              <li>• OWL_SANDBOX_MODE=docker (mandatory container isolation)</li>
              <li>• SONAR_HOST_URL &amp; SONAR_TOKEN (local or SonarCloud)</li>
              <li>• TIRION_BUILD_PROVIDER_PROFILE (optional provider override)</li>
              <li>• NEXT_PUBLIC_API_URL (operator console to FastAPI URL)</li>
            </ul>
          </section>

          <section className="rounded-xl bg-[#1A1718] border border-white/10 p-6 space-y-3">
            <h2 className="font-serif text-[22px] text-[#FBF8F4]">3. Verification &amp; Quality Gates</h2>
            <p className="text-[14px] text-[#A89FA5] leading-relaxed">
              OWL distinguishes real verification from skipped or unavailable checks:
            </p>
            <ul className="space-y-1.5 font-mono text-[12px] text-[#D8D1D5]">
              <li>• VERIFIED — Tests and/or SonarQube Quality Gate actually ran and passed.</li>
              <li>• PARTIALLY_COMPLETED — Code step finished, but testing or SonarQube failed.</li>
              <li>• BLOCKED — Mandatory Docker sandbox or required dependency unavailable.</li>
            </ul>
          </section>

          <section className="rounded-xl bg-[#1A1718] border border-white/10 p-6 space-y-3">
            <h2 className="font-serif text-[22px] text-[#FBF8F4]">4. Running Automated Tests</h2>
            <pre className="p-3.5 rounded-lg bg-[#110F10] border border-white/10 font-mono text-[12px] overflow-x-auto text-[#E5DFE2]">
{`# Backend API tests
cd apps/api && python -m pytest -v

# Omega Runtime & hard-kill tests
cd apps/runner/omega-runtime && npm test

# Standalone public website build
cd launch && npm run typecheck && npm run build`}
            </pre>
          </section>
        </div>

        <div className="flex flex-wrap gap-4">
          <Link
            href="/install/"
            className="px-6 py-3 rounded-full bg-[#F4F0EB] text-[#141213] text-[14px] font-semibold hover:bg-white transition-colors"
          >
            Installation Guide →
          </Link>
          <Link
            href="/architecture/"
            className="px-6 py-3 rounded-full bg-[#1E1A1C] border border-white/15 text-[#F4F0EB] text-[14px] font-medium hover:border-[#B98B99] transition-colors"
          >
            Architecture &amp; Security
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

