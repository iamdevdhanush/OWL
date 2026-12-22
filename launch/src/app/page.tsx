import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Eye, Layers, ShieldCheck, Sliders, Terminal } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import {
  CopyCommandButton,
  HeroActionToggle,
  SurfaceWorkflowSwitcher,
} from "@/components/LaunchInteractive";
import { GITHUB_REPO_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "OWL — Overnight Autonomous Software Engineering Agent",
  description:
    "Give OWL the night. Wake up to verified code. Plans with Omega, edits with Tirion on isolated branches, tests in Docker, verifies with SonarQube, and delivers a Morning Report.",
  alternates: {
    canonical: "/",
  },
};

const TOPO_SVG =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='320' viewBox='0 0 320 320'%3E%3Cg fill='none' stroke='%23ffffff' stroke-opacity='0.22' stroke-width='1.1'%3E%3Cpath d='M-20 40 C 40 10, 110 75, 170 35 C 230 -5, 290 55, 340 25'/%3E%3Cpath d='M-20 75 C 50 45, 105 110, 175 70 C 245 30, 290 90, 340 60'/%3E%3Cpath d='M-20 115 C 55 85, 115 145, 185 105 C 255 65, 295 125, 340 95'/%3E%3Cpath d='M-20 155 C 45 125, 125 185, 195 145 C 265 105, 300 165, 340 135'/%3E%3Cpath d='M-20 195 C 55 165, 115 225, 185 185 C 255 145, 295 205, 340 175'/%3E%3Cpath d='M-20 235 C 50 205, 120 265, 190 225 C 260 185, 300 245, 340 215'/%3E%3Cpath d='M-20 275 C 45 245, 115 305, 185 265 C 255 225, 295 285, 340 255'/%3E%3Cellipse cx='95' cy='95' rx='46' ry='28'/%3E%3Cellipse cx='95' cy='95' rx='26' ry='14'/%3E%3Cellipse cx='245' cy='230' rx='52' ry='32'/%3E%3Cellipse cx='245' cy='230' rx='28' ry='16'/%3E%3C/g%3E%3C/svg%3E";

const INSTALL_COMMAND =
  'git clone https://github.com/iamdevdhanush/OWL.git && cd OWL && pip install -e "apps/api[dev]" && docker compose up -d';

export default function HomePage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "OWL",
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Windows 11",
    description:
      "Overnight autonomous software engineering agent combining Omega workflow orchestration, Tirion CLI, Docker sandboxed testing, and SonarQube verification.",
    url: GITHUB_REPO_URL,
  };

  return (
    <div className="min-h-screen bg-[#141213] text-[#F4F0EB] selection:bg-[#793D53] selection:text-[#FBF8F4]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SiteHeader active="home" />

      <main className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[700px]"
          style={{
            backgroundImage:
              "radial-gradient(ellipse 75% 55% at 50% -5%, rgba(121, 61, 83, 0.22), transparent 70%), radial-gradient(circle at 1px 1px, rgba(255, 255, 255, 0.13) 1px, transparent 0)",
            backgroundSize: "100% 100%, 24px 24px",
            maskImage: "linear-gradient(to bottom, rgba(0,0,0,1) 60%, rgba(0,0,0,0) 100%)",
          }}
        />
        {/* CRISP WHITE ARCHITECTURAL GUTTER RAILS */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden xl:flex justify-between absolute inset-x-3 top-10 h-[440px] font-mono text-[11px] text-white/60 select-none"
        >
          <div className="flex flex-col justify-between items-center border-l border-white/25 pl-2.5 py-2">
            <span className="text-white/80">+</span>
            <span className="[writing-mode:vertical-rl] rotate-180 tracking-[0.28em] text-[10px]">
              OWL // OVERNIGHT ENGINE
            </span>
            <span className="text-white/80">+</span>
          </div>
          <div className="flex flex-col justify-between items-center border-r border-white/25 pr-2.5 py-2">
            <span className="text-white/80">+</span>
            <span className="[writing-mode:vertical-rl] tracking-[0.28em] text-[10px]">
              OMEGA · TIRION · DOCKER
            </span>
            <span className="text-white/80">+</span>
          </div>
        </div>
        {/* HERO SECTION */}
        <section className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-14 space-y-8 owl-reveal">
          {/* CLOUDFLARE-INSPIRED BURGUNDY HERO BANNER */}
          <div className="owl-hero-beam-wrap">
            <div
              className="relative rounded-[14.5px] overflow-hidden px-5 sm:px-12 py-14 sm:py-28 text-center"
              style={{
                backgroundColor: "#542638",
                backgroundImage:
                  "radial-gradient(ellipse 58% 42% at 50% 104%, rgba(255, 236, 179, 0.82) 0%, rgba(212, 162, 78, 0.45) 36%, rgba(121, 61, 83, 0.15) 68%, transparent 85%), radial-gradient(circle at 1px 1px, rgba(255, 255, 255, 0.08) 1px, transparent 0), linear-gradient(160deg, #542638 0%, #6E3349 52%, #471F2E 100%)",
                backgroundSize: "100% 100%, 10px 10px, 100% 100%",
              }}
            >
              <div className="relative z-10 max-w-3xl mx-auto space-y-5">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#141213]/35 border border-white/15 font-mono text-[11px] uppercase tracking-widest text-[#FBF8F4]">
                  <img
                    src="/owl-mark.svg"
                    alt="OWL autonomous software engineering emblem"
                    width={16}
                    height={16}
                    className="w-4 h-4 rounded-sm"
                  />
                  <span>Autonomous Engineering Agent</span>
                </div>

                <h1 className="font-serif text-[34px] sm:text-[56px] leading-[1.08] sm:leading-[1.06] tracking-tight text-[#FBF8F4]">
                  Give OWL the night.
                  <br />
                  Wake up to verified code.
                </h1>

                <p className="text-[15px] sm:text-[17px] text-[#F4F0EB]/85 max-w-xl mx-auto leading-relaxed">
                  Plans with Omega, codes with Tirion on isolated branches, tests in Docker, and
                  delivers an honest Morning Report—without clocking out.
                </p>

                <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                  <Link
                    href="/install/"
                    className="px-7 py-3 rounded-full bg-[#FBF8F4] text-[#171416] text-[14px] font-semibold hover:bg-white transition-colors shadow-lg"
                  >
                    Install OWL →
                  </Link>
                  <Link
                    href="/docs/"
                    className="px-6 py-3 rounded-full bg-[#141213]/40 border border-white/20 text-[#FBF8F4] text-[14px] font-medium hover:bg-[#141213]/60 transition-colors"
                  >
                    Read Docs
                  </Link>
                </div>
              </div>
            </div>
          </div>

          <HeroActionToggle installCommand={INSTALL_COMMAND} />

          {/* MIDNIGHT INDIGO TOPOGRAPHIC SHOWCASE FRAME */}
          <div
            className="rounded-2xl p-5 sm:p-8 border border-white/10 overflow-hidden"
            style={{
              backgroundColor: "#1B194E",
              backgroundImage: `url("${TOPO_SVG}"), linear-gradient(135deg, #161442 0%, #1F1D5C 55%, #2D2A7A 100%)`,
              backgroundSize: "320px 320px, cover",
            }}
          >
            <div className="rounded-xl bg-[#171416] border border-white/15 shadow-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between text-[11px] font-mono text-[#A89FA5]">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#B76C70]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#B58A62]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#648675]" />
                  <span className="ml-2">owl / task-a9ec1874 — isolated branch</span>
                </div>
                <span className="text-[#648675]">QUALITY GATE: OK</span>
              </div>
              <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-5 font-mono text-[12px]">
                <div className="space-y-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-[#A89FA5]">
                    Workflow Steps
                  </div>
                  {[
                    "1. Investigator",
                    "2. Planner",
                    "3. Tirion (Coding)",
                    "4. Docker Tests",
                    "5. SonarQube",
                  ].map((step) => (
                    <div
                      key={step}
                      className="px-3 py-2 rounded-lg bg-white/[0.04] border border-white/10 flex items-center justify-between"
                    >
                      <span>{step}</span>
                      <span className="text-[10px] text-[#648675]">COMPLETED</span>
                    </div>
                  ))}
                </div>
                <div className="md:col-span-2 rounded-lg bg-[#110F10] border border-white/10 p-4 space-y-3">
                  <div className="flex items-center justify-between text-[11px] text-[#B98B99]">
                    <span>packages/sample-repo/billing.py</span>
                    <span>owl/task-a9ec1874</span>
                  </div>
                  <div className="font-mono text-[12px] leading-relaxed overflow-x-auto space-y-1">
                    <div className="px-2.5 py-1 rounded bg-[#B76C70]/15 text-[#F4B8BC]">
                      - return round(price - percent, 2)
                    </div>
                    <div className="px-2.5 py-1 rounded bg-[#648675]/15 text-[#A7DFC2]">
                      + return round(price * (1 - percent / 100), 2)
                    </div>
                    <div className="pt-3 space-y-1 text-[#D8D1D5]">
                      <div>
                        <span className="text-[#60A5FA]">[Docker Sandbox]</span> pytest -q → 4 passed, 0 failed (exit 0)
                      </div>
                      <div>
                        <span className="text-[#648675]">[SonarQube]</span>      Quality Gate: PASSED
                      </div>
                      <div>
                        <span className="text-[#B98B99]">[Trust Ledger]</span>   Checkpoint persisted &amp; Morning Report ready
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CAPABILITY PILLS */}
        <section id="features" className="border-t border-white/10 py-14">
          <div className="max-w-6xl mx-auto px-6 space-y-8">
            <div className="text-center font-mono text-[12px] text-[#A89FA5] uppercase tracking-widest">
              Everything needed for unattended engineering
            </div>
            <div className="flex flex-wrap justify-center gap-2.5 font-mono text-[12px]">
              {[
                "Omega Orchestration",
                "Tirion CLI",
                "Isolated Git Branches",
                "Approval Gate",
                "Docker Sandbox",
                "SonarQube & SonarCloud",
                "Crash Recovery",
                "Trust Ledger",
              ].map((pill) => (
                <span
                  key={pill}
                  className="px-3.5 py-2 rounded-lg bg-[#1E1A1C] border border-white/10 text-[#E5DFE2]"
                >
                  {pill}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* INTERACTIVE SURFACE SWITCHER */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-6 py-16 space-y-10">
          <div className="max-w-2xl space-y-3">
            <h2 className="font-serif text-[34px] leading-[1.12] text-[#FBF8F4]">
              One workflow across every verification surface.
            </h2>
            <p className="text-[15px] text-[#A89FA5] leading-relaxed">
              Instead of an unverified chat reply, OWL hands work cleanly between investigation,
              coding, isolated execution, and static analysis.
            </p>
          </div>

          <SurfaceWorkflowSwitcher />

          {/* 3-COLUMN FEATURE STRIP */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-10 border-t border-white/10">
            <div className="space-y-3">
              <div className="w-9 h-9 rounded-lg bg-[#1E1A1C] border border-white/10 flex items-center justify-center">
                <Eye className="w-4 h-4 text-[#B98B99]" />
              </div>
              <h3 className="font-serif text-[18px] text-[#FBF8F4]">Full context awareness</h3>
              <ul className="space-y-1.5 text-[13px] text-[#A89FA5]">
                <li>• Deterministic repository discovery</li>
                <li>• Structured Omega superstep handoffs</li>
                <li>• Prioritized findings with file/line refs</li>
              </ul>
            </div>
            <div className="space-y-3">
              <div className="w-9 h-9 rounded-lg bg-[#1E1A1C] border border-white/10 flex items-center justify-center">
                <Layers className="w-4 h-4 text-[#B98B99]" />
              </div>
              <h3 className="font-serif text-[18px] text-[#FBF8F4]">Isolated by default</h3>
              <ul className="space-y-1.5 text-[13px] text-[#A89FA5]">
                <li>• Dedicated owl/task-* branches</li>
                <li>• Docker test execution without docker.sock</li>
                <li>• Secrets stripped from agent env &amp; logs</li>
              </ul>
            </div>
            <div className="space-y-3">
              <div className="w-9 h-9 rounded-lg bg-[#1E1A1C] border border-white/10 flex items-center justify-center">
                <Sliders className="w-4 h-4 text-[#B98B99]" />
              </div>
              <h3 className="font-serif text-[18px] text-[#FBF8F4]">Pull-the-plug resilient</h3>
              <ul className="space-y-1.5 text-[13px] text-[#A89FA5]">
                <li>• Durable onCheckpoint persistence</li>
                <li>• Lease expiration &amp; RECOVERING state</li>
                <li>• Resumes pending steps without duplicates</li>
              </ul>
            </div>
          </div>
        </section>

        {/* ARCHITECTURE / 3 TOPOGRAPHIC CARDS (OBSIDIAN, BURGUNDY, EMERALD & GOLD) */}
        <section id="architecture" className="border-t border-white/10 py-16">
          <div className="max-w-6xl mx-auto px-6 space-y-10">
            <div className="text-center space-y-2">
              <h2 className="font-serif text-[34px] text-[#FBF8F4]">One mission, start to morning.</h2>
              <p className="text-[14px] text-[#A89FA5]">
                Plan, implement, verify, and recover — without losing state overnight.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  bg: "#2D7A5E",
                  tag: "01 · OMEGA ORCHESTRATION",
                  tagColor: "#648675",
                  code: "repo_context = investigate(repo)\nplan = omega.compile(repo_context)\ncheckpoint.save(superstep=1)",
                  heading: "Investigate with full repo context",
                  desc: "Maps your codebase, ignores generated caches, and compiles a scoped execution plan before modifying any file.",
                },
                {
                  bg: "#793D53",
                  tag: "02 · TIRION + GIT ISOLATION",
                  tagColor: "#B98B99",
                  code: "git checkout -B owl/task-a9ec1874\ntirion --cd . --format result-json\n# approval gate + minimal diff",
                  heading: "Fix bugs on isolated branches",
                  desc: "Hands every code change to Tirion on a dedicated owl/task-* branch—never mutating main directly.",
                },
                {
                  bg: "#B58A62",
                  tag: "03 · DOCKER + SONARQUBE",
                  tagColor: "#F4D6A0",
                  code: "docker run pytest -q  # 4 passed\nsonar-scanner -> Quality Gate: OK\nmorning_report.export('MORNING.md')",
                  heading: "Verify in Docker and ship by morning",
                  desc: "Runs tests in isolation, checks SonarQube Quality Gates, and records honest evidence in the Trust Ledger.",
                },
              ].map((card) => (
                <div key={card.tag} className="space-y-4">
                  <div
                    className="rounded-xl p-5 sm:p-6 min-h-[340px] flex flex-col border border-white/10"
                    style={{
                      backgroundColor: card.bg,
                      backgroundImage: `url("${TOPO_SVG}")`,
                      backgroundSize: "320px 320px",
                    }}
                  >
                    <div className="flex-1 rounded-xl bg-[#191819] border border-white/10 p-4 flex flex-col justify-between shadow-xl">
                      <div className="space-y-3">
                        <div className="flex items-center gap-1.5 pb-2 border-b border-white/10">
                          <span className="w-2 h-2 rounded-full bg-white/20" />
                          <span className="w-2 h-2 rounded-full bg-white/20" />
                          <span className="w-2 h-2 rounded-full bg-white/20" />
                        </div>
                        <div className="font-mono text-[10px] uppercase tracking-wider" style={{ color: card.tagColor }}>
                          {card.tag}
                        </div>
                        <pre className="font-mono text-[11px] leading-relaxed text-[#D8D1D5] whitespace-pre-wrap">
                          {card.code}
                        </pre>
                      </div>
                      <div className="space-y-2 pt-4">
                        <div className="h-2 w-3/4 rounded bg-white/[0.06]" />
                        <div className="h-2 w-1/2 rounded bg-white/[0.04]" />
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-serif text-[18px] text-[#FBF8F4]">{card.heading}</h3>
                    <p className="text-[13px] text-[#A89FA5] leading-relaxed">{card.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* INSTALL OWL SECTION */}
        <section id="install" className="border-t border-white/10 py-16">
          <div className="max-w-6xl mx-auto px-6 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-serif text-[32px] text-[#FBF8F4]">Install OWL locally</h2>
                <p className="text-[14px] text-[#A89FA5] mt-1">
                  Run the full autonomous stack (FastAPI, Omega Runtime, Tirion Runner, Docker &amp; SonarQube) locally.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link href="/install/" className="text-[13px] font-mono text-[#B98B99] hover:underline">
                  Full Install Guide →
                </Link>
                <CopyCommandButton
                  command={INSTALL_COMMAND}
                  label="Copy Quick Install"
                  copiedLabel="Copied Install Command"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono text-[12px]">
              <div className="rounded-xl bg-[#1A1718] border border-white/10 p-5 space-y-2">
                <div className="text-[10px] text-[#648675] uppercase">Step 1 · Clone &amp; API</div>
                <pre className="text-[#E5DFE2] whitespace-pre-wrap leading-relaxed">
{`git clone https://github.com/iamdevdhanush/OWL.git
cd OWL
pip install -e "apps/api[dev]"`}
                </pre>
              </div>
              <div className="rounded-xl bg-[#1A1718] border border-white/10 p-5 space-y-2">
                <div className="text-[10px] text-[#B98B99] uppercase">Step 2 · Build Omega &amp; Web</div>
                <pre className="text-[#E5DFE2] whitespace-pre-wrap leading-relaxed">
{`cd apps/runner/omega-runtime && npm i && npm run build
cd ../../web && npm i && npm run build`}
                </pre>
              </div>
              <div className="rounded-xl bg-[#1A1718] border border-white/10 p-5 space-y-2">
                <div className="text-[10px] text-[#B58A62] uppercase">Step 3 · Auth &amp; Run</div>
                <pre className="text-[#E5DFE2] whitespace-pre-wrap leading-relaxed">
{`tirion auth set google
docker compose up -d postgres sonarqube
python apps/runner/runner.py`}
                </pre>
              </div>
            </div>
          </div>
        </section>

        {/* RESOURCES FOOTER CARDS */}
        <section id="resources" className="border-t border-white/10 py-16">
          <div className="max-w-6xl mx-auto px-6 space-y-6">
            <div>
              <h2 className="font-serif text-[28px] text-[#FBF8F4]">Resources</h2>
              <p className="text-[14px] text-[#A89FA5] mt-1">
                Explore verified features, architecture docs, or the open-source repository.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Link
                href="/architecture/"
                className="group rounded-xl overflow-hidden border border-white/10 bg-[#1A1718] hover:border-[#B98B99]/60 transition-colors"
              >
                <div className="h-36 bg-gradient-to-br from-[#542638] to-[#793D53] flex items-center justify-center">
                  <span className="font-serif text-[28px] text-[#FBF8F4]">Architecture</span>
                </div>
                <div className="p-5 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-[#F4F0EB]">System &amp; Security Model</div>
                    <div className="text-[13px] text-[#A89FA5]">
                      Control plane, Omega checkpoints, Docker isolation, and threat model.
                    </div>
                  </div>
                  <ShieldCheck className="w-4 h-4 text-[#B98B99]" />
                </div>
              </Link>

              <Link
                href="/docs/"
                className="group rounded-xl overflow-hidden border border-white/10 bg-[#1A1718] hover:border-[#60A5FA]/60 transition-colors"
              >
                <div
                  className="h-36 flex items-center justify-center"
                  style={{
                    backgroundColor: "#1B194E",
                    backgroundImage: `url("${TOPO_SVG}"), linear-gradient(135deg, #161442 0%, #26236E 100%)`,
                    backgroundSize: "320px 320px, cover",
                  }}
                >
                  <span className="font-serif text-[28px] text-[#FBF8F4]">Documentation</span>
                </div>
                <div className="p-5 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-[#F4F0EB]">Guides &amp; CLI Reference</div>
                    <div className="text-[13px] text-[#A89FA5]">
                      Setup prerequisites, environment variables, and verification workflows.
                    </div>
                  </div>
                  <Terminal className="w-4 h-4 text-[#60A5FA]" />
                </div>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

