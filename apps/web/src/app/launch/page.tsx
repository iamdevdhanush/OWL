"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Copy,
  Eye,
  GitBranch,
  Layers,
  ShieldCheck,
  Sliders,
  Terminal,
} from "lucide-react";
import { OwlMark, OwlWordmark } from "@/components/OwlShell";

const TOPO_SVG =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='320' viewBox='0 0 320 320'%3E%3Cg fill='none' stroke='%23ffffff' stroke-opacity='0.22' stroke-width='1.1'%3E%3Cpath d='M-20 40 C 40 10, 110 75, 170 35 C 230 -5, 290 55, 340 25'/%3E%3Cpath d='M-20 75 C 50 45, 105 110, 175 70 C 245 30, 290 90, 340 60'/%3E%3Cpath d='M-20 115 C 55 85, 115 145, 185 105 C 255 65, 295 125, 340 95'/%3E%3Cpath d='M-20 155 C 45 125, 125 185, 195 145 C 265 105, 300 165, 340 135'/%3E%3Cpath d='M-20 195 C 55 165, 115 225, 185 185 C 255 145, 295 205, 340 175'/%3E%3Cpath d='M-20 235 C 50 205, 120 265, 190 225 C 260 185, 300 245, 340 215'/%3E%3Cpath d='M-20 275 C 45 245, 115 305, 185 265 C 255 225, 295 285, 340 255'/%3E%3Cellipse cx='95' cy='95' rx='46' ry='28'/%3E%3Cellipse cx='95' cy='95' rx='26' ry='14'/%3E%3Cellipse cx='245' cy='230' rx='52' ry='32'/%3E%3Cellipse cx='245' cy='230' rx='28' ry='16'/%3E%3C/g%3E%3C/svg%3E";

export default function LaunchShowcasePage() {
  const [mode, setMode] = useState<"install" | "console">("install");
  const [focusTab, setFocusTab] = useState<"investigate" | "execute" | "verify">("investigate");
  const [copied, setCopied] = useState(false);

  const installCommand =
    "git clone https://github.com/iamdevdhanush/OWL.git && cd OWL && pip install -e \"apps/api[dev]\" && docker compose up -d";

  function copyInstall() {
    navigator.clipboard?.writeText(installCommand).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="min-h-screen bg-[#141213] text-[#F4F0EB] selection:bg-[#793D53] selection:text-[#FBF8F4]">
      {/* TOP NAVIGATION */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#141213]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <OwlMark className="w-6 h-6 text-[#F4F0EB]" inverted />
            <OwlWordmark className="h-[20px] w-auto text-[#F4F0EB]" />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-[13px] text-[#B8B0B5]">
            <a href="#features" className="hover:text-[#F4F0EB] transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#F4F0EB] transition-colors">
              How It Works
            </a>
            <a href="#architecture" className="hover:text-[#F4F0EB] transition-colors">
              Architecture
            </a>
            <a href="#resources" className="hover:text-[#F4F0EB] transition-colors">
              Resources
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="hidden sm:inline-block text-[13px] text-[#B8B0B5] hover:text-[#F4F0EB] transition-colors"
            >
              Web Console
            </Link>
            <a
              href="#install"
              className="px-4 py-2 rounded-full bg-[#F4F0EB] text-[#141213] text-[13px] font-semibold hover:bg-white transition-colors"
            >
              Install OWL
            </a>
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
      <section className="max-w-6xl mx-auto px-6 pt-16 pb-14 space-y-8">
        <div className="max-w-3xl space-y-4">
          <h1 className="font-serif text-[40px] sm:text-[52px] leading-[1.08] tracking-tight text-[#FBF8F4]">
            Give OWL the night.
            <br />
            Wake up to verified code.
          </h1>
          <p className="text-[16px] text-[#A89FA5] max-w-2xl leading-relaxed">
            An autonomous software engineering agent that investigates repositories, plans with
            Omega, codes with Tirion on isolated branches, tests in Docker, and delivers an
            honest Morning Report.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          {mode === "install" ? (
            <button
              type="button"
              onClick={copyInstall}
              className="inline-flex items-center gap-3 px-5 py-3 rounded-full bg-[#F4F0EB] text-[#141213] font-mono text-[12px] font-semibold hover:bg-white transition-colors"
            >
              <Terminal className="w-4 h-4 shrink-0" />
              <span className="truncate max-w-[70vw] sm:max-w-none">Install OWL — {installCommand}</span>
              {copied ? <Check className="w-4 h-4 text-[#2B6E57] shrink-0" /> : <Copy className="w-4 h-4 shrink-0" />}
            </button>
          ) : (
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-[#F4F0EB] text-[#141213] text-[14px] font-semibold hover:bg-white transition-colors"
            >
              Open Web Console
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}

          <div className="inline-flex items-center p-1 rounded-full bg-[#1E1A1C] border border-white/10 text-[12px]">
            <button
              type="button"
              onClick={() => setMode("install")}
              className={`px-4 py-1.5 rounded-full font-medium transition-colors ${
                mode === "install" ? "bg-[#F4F0EB] text-[#141213]" : "text-[#A89FA5] hover:text-white"
              }`}
            >
              Install CLI
            </button>
            <button
              type="button"
              onClick={() => setMode("console")}
              className={`px-4 py-1.5 rounded-full font-medium transition-colors ${
                mode === "console" ? "bg-[#F4F0EB] text-[#141213]" : "text-[#A89FA5] hover:text-white"
              }`}
            >
              Web Console
            </button>
          </div>
        </div>

        {/* TOPOGRAPHIC SHOWCASE FRAME */}
        <div
          className="rounded-2xl p-5 sm:p-8 border border-white/10 overflow-hidden"
          style={{
            background:
              "radial-gradient(circle at 20% 20%, rgba(185, 139, 153, 0.25), transparent 55%), linear-gradient(135deg, #542638 0%, #8E475D 48%, #C96B52 100%)",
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
                {["1. Investigator", "2. Planner", "3. Tirion (Coding)", "4. Docker Tests", "5. SonarQube"].map(
                  (step) => (
                    <div
                      key={step}
                      className="px-3 py-2 rounded-lg bg-white/[0.04] border border-white/10 flex items-center justify-between"
                    >
                      <span>{step}</span>
                      <span className="text-[10px] text-[#648675]">COMPLETED</span>
                    </div>
                  )
                )}
              </div>
              <div className="md:col-span-2 rounded-lg bg-[#110F10] border border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between text-[11px] text-[#B98B99]">
                  <span>packages/sample-repo/billing.py</span>
                  <span>owl/task-a9ec1874</span>
                </div>
                <pre className="text-[12px] leading-relaxed overflow-x-auto text-[#F4F0EB]">
{`- return round(price - percent, 2)
+ return round(price * (1 - percent / 100), 2)

[Docker Sandbox] pytest -q -> 4 passed, 0 failed (exit 0)
[SonarQube]      Quality Gate: PASSED
[Trust Ledger]   Checkpoint persisted & Morning Report ready`}
                </pre>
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

        <div className="inline-flex flex-wrap p-1 rounded-full bg-[#1E1A1C] border border-white/10 text-[13px]">
          {[
            { id: "investigate", label: "Investigate & Plan" },
            { id: "execute", label: "Code on Isolated Branch" },
            { id: "verify", label: "Verify & Recover" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFocusTab(t.id as typeof focusTab)}
              className={`px-5 py-2 rounded-full font-medium transition-colors ${
                focusTab === t.id ? "bg-[#F4F0EB] text-[#141213]" : "text-[#A89FA5] hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 rounded-xl bg-[#1A1718] border border-white/10 p-6 font-mono text-[12px] space-y-3">
            {focusTab === "investigate" && (
              <>
                <div className="text-[#B98B99]">OMEGA · INVESTIGATOR & PLANNER</div>
                <p className="text-[#E5DFE2] leading-relaxed">
                  Scans repository structure (filtering .git, node_modules, caches, and binary files),
                  builds structured repo_context, clamps actions to least-privilege permission tiers,
                  and compiles a deterministic TaskPlan before touching any file.
                </p>
              </>
            )}
            {focusTab === "execute" && (
              <>
                <div className="text-[#B98B99]">TIRION CLI · ISOLATED GIT BRANCH</div>
                <p className="text-[#E5DFE2] leading-relaxed">
                  Pauses at the Human Approval Gate when enabled, checks out owl/task-&lt;id&gt;, strips
                  control-plane and Sonar secrets from the environment, and runs tirion headlessly
                  with fail-on-ask safety.
                </p>
              </>
            )}
            {focusTab === "verify" && (
              <>
                <div className="text-[#648675]">DOCKER SANDBOX + SONARQUBE + RECOVERY</div>
                <p className="text-[#E5DFE2] leading-relaxed">
                  Runs pytest inside Docker without docker.sock, evaluates SonarQube Quality Gates,
                  persists onCheckpoint supersteps, and resumes RECOVERING jobs via runner.resume() if
                  interrupted mid-run.
                </p>
              </>
            )}
          </div>

          <div className="lg:col-span-5 space-y-3">
            <h3 className="font-serif text-[24px] text-[#FBF8F4]">
              {focusTab === "investigate"
                ? "Full repository context before edits"
                : focusTab === "execute"
                ? "Minimal diffs on dedicated branches"
                : "Honest evidence, even when things break"}
            </h3>
            <p className="text-[14px] text-[#A89FA5] leading-relaxed">
              Every step is recorded in the Trust Ledger and summarized in an exportable Morning
              Report—clearly distinguishing verified passes from blocked or failed runs.
            </p>
          </div>
        </div>

        {/* 3-COLUMN FEATURE STRIP */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-10 border-t border-white/10">
          <div className="space-y-3">
            <div className="w-9 h-9 rounded-lg bg-[#1E1A1C] border border-white/10 flex items-center justify-center">
              <Eye className="w-4 h-4 text-[#B98B99]" />
            </div>
            <h4 className="font-serif text-[18px] text-[#FBF8F4]">Full context awareness</h4>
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
            <h4 className="font-serif text-[18px] text-[#FBF8F4]">Isolated by default</h4>
            <ul className="space-y-1.5 text-[13px] text-[#A89FA5]">
              <li>• Dedicated owl/task-* branches</li>
              <li>• Docker test execution without docker.sock</li>
              <li>• Secrets stripped from agent env & logs</li>
            </ul>
          </div>
          <div className="space-y-3">
            <div className="w-9 h-9 rounded-lg bg-[#1E1A1C] border border-white/10 flex items-center justify-center">
              <Sliders className="w-4 h-4 text-[#B98B99]" />
            </div>
            <h4 className="font-serif text-[18px] text-[#FBF8F4]">Pull-the-plug resilient</h4>
            <ul className="space-y-1.5 text-[13px] text-[#A89FA5]">
              <li>• Durable onCheckpoint persistence</li>
              <li>• Lease expiration & RECOVERING state</li>
              <li>• Resumes pending steps without duplicates</li>
            </ul>
          </div>
        </div>
      </section>

      {/* ARCHITECTURE / 3 COLORED CARDS */}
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
                bg: "#34D078",
                tag: "01 · OMEGA ORCHESTRATION",
                tagColor: "#34D078",
                code: "repo_context = investigate(repo)\nplan = omega.compile(repo_context)\ncheckpoint.save(superstep=1)",
                heading: "Investigate with full repo context",
                desc: "Maps your codebase, ignores generated caches, and compiles a scoped execution plan before modifying any file.",
              },
              {
                bg: "#6E3DF0",
                tag: "02 · TIRION + GIT ISOLATION",
                tagColor: "#B98B99",
                code: "git checkout -B owl/task-a9ec1874\ntirion --cd . --format result-json\n# approval gate + minimal diff",
                heading: "Fix bugs on isolated branches",
                desc: "Hands every code change to Tirion on a dedicated owl/task-* branch—never mutating main directly.",
              },
              {
                bg: "#D9A14A",
                tag: "03 · DOCKER + SONARQUBE",
                tagColor: "#F6DC8D",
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
                Run the full autonomous stack (FastAPI, Omega Runtime, Tirion Runner, Docker &amp; SonarQube) on your machine.
              </p>
            </div>
            <button
              type="button"
              onClick={copyInstall}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#F4F0EB] text-[#141213] font-mono text-[12px] font-semibold hover:bg-white transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#2B6E57]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Copied Install Command" : "Copy Quick Install"}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono text-[12px]">
            <div className="rounded-xl bg-[#1A1718] border border-white/10 p-5 space-y-2">
              <div className="text-[10px] text-[#34D078] uppercase">Step 1 · Clone &amp; API</div>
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
              <div className="text-[10px] text-[#F6DC8D] uppercase">Step 3 · Auth &amp; Run</div>
              <pre className="text-[#E5DFE2] whitespace-pre-wrap leading-relaxed">
{`tirion auth set google
docker compose up -d postgres sonarqube
python apps/runner/runner.py`}
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* RESOURCES FOOTER */}
      <section id="resources" className="border-t border-white/10 py-16">
        <div className="max-w-6xl mx-auto px-6 space-y-6">
          <div>
            <h2 className="font-serif text-[28px] text-[#FBF8F4]">Resources</h2>
            <p className="text-[14px] text-[#A89FA5] mt-1">
              Explore the live console, Nexus Commerce demo mission, or source repository.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Link
              href="/"
              className="group rounded-xl overflow-hidden border border-white/10 bg-[#1A1718] hover:border-[#B98B99]/60 transition-colors"
            >
              <div className="h-36 bg-gradient-to-br from-[#542638] to-[#C96B52] flex items-center justify-center">
                <span className="font-serif text-[28px] text-[#FBF8F4]">Live Console</span>
              </div>
              <div className="p-5 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-[#FBF8F4]">Open OWL Workspace</div>
                  <div className="text-[13px] text-[#A89FA5]">
                    Sign in to run real jobs or explore Nexus Commerce Demo Mode.
                  </div>
                </div>
                <GitBranch className="w-4 h-4 text-[#B98B99]" />
              </div>
            </Link>

            <a
              href="https://github.com/iamdevdhanush/OWL"
              target="_blank"
              rel="noreferrer"
              className="group rounded-xl overflow-hidden border border-white/10 bg-[#1A1718] hover:border-[#648675]/60 transition-colors"
            >
              <div className="h-36 bg-gradient-to-br from-[#1D4D3D] to-[#3B8B71] flex items-center justify-center">
                <span className="font-serif text-[28px] text-[#FBF8F4]">GitHub Repo</span>
              </div>
              <div className="p-5 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-[#FBF8F4]">iamdevdhanush/OWL</div>
                  <div className="text-[13px] text-[#A89FA5]">
                    Architecture docs, tests, 6-hour endurance runner, and Morning Reports.
                  </div>
                </div>
                <ShieldCheck className="w-4 h-4 text-[#648675]" />
              </div>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

