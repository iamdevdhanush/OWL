import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { CopyCommandButton } from "@/components/LaunchInteractive";

export const metadata: Metadata = {
  title: "Install OWL",
  description:
    "Verified local installation instructions for OWL on Windows 11 PowerShell: prerequisites, FastAPI control plane, Omega TypeScript runtime, Next.js web console, Tirion auth, and Docker Compose.",
  alternates: { canonical: "/install/" },
};

export default function InstallPage() {
  const cloneCmd = "git clone https://github.com/iamdevdhanush/OWL.git && cd OWL";

  return (
    <div className="min-h-screen bg-[#141213] text-[#F4F0EB]">
      <SiteHeader active="install" />
      <main className="max-w-5xl mx-auto px-6 py-14 space-y-10">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Install" }]} />

        <div className="space-y-4">
          <div className="font-mono text-[11px] uppercase tracking-widest text-[#B98B99]">
            INSTALLATION GUIDE
          </div>
          <h1 className="font-serif text-[38px] sm:text-[46px] leading-[1.1] text-[#FBF8F4]">
            Install and run OWL locally.
          </h1>
          <p className="text-[16px] text-[#A89FA5] max-w-2xl leading-relaxed">
            This public website runs standalone without a backend. To run autonomous jobs,
            install the full local OWL stack below.
          </p>
        </div>

        <section className="rounded-xl bg-[#1A1718] border border-white/10 p-6 space-y-4">
          <h2 className="font-serif text-[22px] text-[#FBF8F4]">Platform Support &amp; Prerequisites</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[13px]">
            <div className="p-4 rounded-lg bg-[#110F10] border border-[#648675]/40 space-y-1">
              <div className="font-mono text-[11px] uppercase text-[#648675]">Verified Environment</div>
              <p className="text-[#E5DFE2]">
                <strong>Windows 11 (PowerShell)</strong> with Docker Desktop, Python 3.10+, Node.js 18+, Git, and Tirion CLI.
              </p>
            </div>
            <div className="p-4 rounded-lg bg-[#110F10] border border-[#B58A62]/40 space-y-1">
              <div className="font-mono text-[11px] uppercase text-[#B58A62]">Experimental / Unverified</div>
              <p className="text-[#A89FA5]">
                <strong>Linux &amp; macOS</strong> runners have not been end-to-end verified in this repository; treat non-Windows setups as experimental.
              </p>
            </div>
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[12px] text-[#D8D1D5] pt-2">
            <li>• Python 3.10+</li>
            <li>• Node.js 18+ and npm</li>
            <li>• Git</li>
            <li>• Docker Desktop (for sandboxed pytest &amp; local SonarQube)</li>
            <li>• Tirion CLI (tirion in PATH)</li>
            <li>• SonarScanner (optional, for local/cloud scans)</li>
          </ul>
        </section>

        <section className="space-y-6">
          <div className="rounded-xl bg-[#1A1718] border border-white/10 p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono text-[11px] uppercase text-[#648675]">
                Step 1 · Clone &amp; Check Prerequisites
              </div>
              <CopyCommandButton command={cloneCmd} label="Copy Clone" />
            </div>
            <pre className="p-4 rounded-lg bg-[#110F10] border border-white/10 font-mono text-[12px] overflow-x-auto text-[#E5DFE2]">
{`git clone https://github.com/iamdevdhanush/OWL.git
cd OWL
python scripts/check_prerequisites.py`}
            </pre>
          </div>

          <div className="rounded-xl bg-[#1A1718] border border-white/10 p-6 space-y-3">
            <div className="font-mono text-[11px] uppercase text-[#B98B99]">
              Step 2 · Install Dependencies &amp; Build Runtimes
            </div>
            <pre className="p-4 rounded-lg bg-[#110F10] border border-white/10 font-mono text-[12px] overflow-x-auto text-[#E5DFE2]">
{`# FastAPI Control Plane
pip install -e "apps/api[dev]"

# Omega TypeScript Runtime
cd apps/runner/omega-runtime
npm install
npm run build
cd ../../..

# Operator Web App
cd apps/web
npm install
cd ../..`}
            </pre>
          </div>

          <div className="rounded-xl bg-[#1A1718] border border-white/10 p-6 space-y-3">
            <div className="font-mono text-[11px] uppercase text-[#B58A62]">
              Step 3 · Configure .env &amp; Authenticate Tirion
            </div>
            <pre className="p-4 rounded-lg bg-[#110F10] border border-white/10 font-mono text-[12px] overflow-x-auto text-[#E5DFE2]">
{`# Copy .env.example to .env and configure SONAR_HOST_URL, SONAR_TOKEN, and OWL_SANDBOX_MODE=docker
# Store your Tirion LLM provider key in Tirion's credential store:
tirion auth set google
tirion auth status`}
            </pre>
          </div>

          <div className="rounded-xl bg-[#1A1718] border border-white/10 p-6 space-y-3">
            <div className="font-mono text-[11px] uppercase text-[#648675]">
              Step 4 · Start Services (4 PowerShell Terminals)
            </div>
            <pre className="p-4 rounded-lg bg-[#110F10] border border-white/10 font-mono text-[12px] overflow-x-auto text-[#E5DFE2]">
{`# 1. Local Postgres & SonarQube (optional)
docker compose up -d postgres sonarqube

# 2. FastAPI Control Plane (port 8000)
cd apps/api; python -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# 3. OWL Runner (load .env variables into process first)
cd apps/runner; python runner.py

# 4. Operator Web Console (port 3000)
cd apps/web; npm run dev`}
            </pre>
          </div>
        </section>

        <div className="flex flex-wrap gap-4">
          <Link
            href="/docs/"
            className="px-6 py-3 rounded-full bg-[#F4F0EB] text-[#141213] text-[14px] font-semibold hover:bg-white transition-colors"
          >
            Read Documentation →
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

