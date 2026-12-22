import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, SiteFooter, SiteHeader } from "@/components/SiteChrome";

export const metadata: Metadata = {
  title: "Features",
  description:
    "Explore OWL's verified autonomous engineering capabilities: Omega superstep orchestration, Tirion CLI on isolated branches, Docker sandboxed testing, SonarQube verification, and crash recovery.",
  alternates: { canonical: "/features/" },
};

const FEATURES = [
  {
    tag: "01 · INVESTIGATION & PLANNING",
    title: "Deterministic Repository Discovery & Scoped Planning",
    points: [
      "Investigator scans repository structure while skipping .git, node_modules, build caches, and binary or oversized files.",
      "Planner evaluates repository permission tier (read_only, branch_modify, pr_create) and selects only required capabilities.",
      "Passes structured repo_context and prioritized findings directly into downstream steps.",
    ],
  },
  {
    tag: "02 · OMEGA WORKFLOW ORCHESTRATION",
    title: "Superstep Checkpointing & Pull-the-Plug Recovery",
    points: [
      "Compiles and executes workflows with @future-agi/omega-core (AgentWorkflowRunner, inputStep, toolStep, outputStep).",
      "Persists durable checkpoints via onCheckpoint (FileWorkflowRunStore + database Checkpoint rows) alongside a 30s runner lease.",
      "On runner restart, expired RUNNING jobs transition to RECOVERING and resume pending steps via runner.resume() without repeating completed side effects.",
    ],
  },
  {
    tag: "03 · TIRION + GIT ISOLATION",
    title: "Headless Code Execution on Isolated Task Branches",
    points: [
      "Checks out a dedicated owl/task-<id> branch and records the base commit SHA—never modifying main directly.",
      "Invokes tirion headlessly (--format result-json --prompt-permission-mode fail-on-ask) with control-plane and Sonar secrets stripped from its environment.",
      "Optional Human Approval Gate pauses at WAITING_FOR_APPROVAL before any file modification.",
    ],
  },
  {
    tag: "04 · DOCKER SANDBOX & SONARQUBE",
    title: "Independent Verification & Honest Reporting",
    points: [
      "Executes test suites (such as pytest) inside a Docker container (OWL_SANDBOX_MODE=docker) without exposing docker.sock.",
      "Runs sonar-scanner, polls /api/ce/task, and evaluates /api/qualitygates/project_status on local SonarQube or SonarCloud.",
      "Never fabricates VERIFIED status: missing dependencies or failed checks report BLOCKED, FAILED, or PARTIALLY_COMPLETED honestly.",
    ],
  },
  {
    tag: "05 · TRUST LEDGER & MORNING REPORT",
    title: "Evidence-Backed Engineering Handoff",
    points: [
      "Records ordered TaskEvent entries in the Trust Ledger with secret redaction.",
      "Compiles Job Summary, Investigation, Implementation diffs, Testing, Verification, Failures/Blockers, and Recommendations.",
      "Exportable directly as Markdown from the OWL Operator Console when running the full local stack.",
    ],
  },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-[#141213] text-[#F4F0EB]">
      <SiteHeader active="features" />
      <main className="max-w-5xl mx-auto px-6 py-14 space-y-10">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Features" }]} />

        <div className="space-y-4">
          <div className="font-mono text-[11px] uppercase tracking-widest text-[#B98B99]">
            CAPABILITIES
          </div>
          <h1 className="font-serif text-[38px] sm:text-[46px] leading-[1.1] text-[#FBF8F4]">
            Built for unattended engineering, verified by morning.
          </h1>
          <p className="text-[16px] text-[#A89FA5] max-w-2xl leading-relaxed">
            OWL coordinates specialized agents, isolated Git branches, container sandboxes, and
            static analysis so overnight tasks end with verifiable evidence rather than unverified chat claims.
          </p>
        </div>

        <div className="space-y-6">
          {FEATURES.map((f) => (
            <section key={f.tag} className="rounded-xl bg-[#1A1718] border border-white/10 p-6 space-y-3">
              <div className="font-mono text-[11px] uppercase tracking-wider text-[#B98B99]">
                {f.tag}
              </div>
              <h2 className="font-serif text-[24px] text-[#FBF8F4]">{f.title}</h2>
              <ul className="space-y-2 text-[14px] text-[#D8D1D5]">
                {f.points.map((p) => (
                  <li key={p} className="flex items-start gap-2.5">
                    <span className="font-mono text-[#648675]">•</span>
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div className="flex flex-wrap gap-4 pt-4">
          <Link
            href="/install/"
            className="px-6 py-3 rounded-full bg-[#F4F0EB] text-[#141213] text-[14px] font-semibold hover:bg-white transition-colors"
          >
            Install OWL Locally →
          </Link>
          <Link
            href="/architecture/"
            className="px-6 py-3 rounded-full bg-[#1E1A1C] border border-white/15 text-[#F4F0EB] text-[14px] font-medium hover:border-[#B98B99] transition-colors"
          >
            Explore Architecture
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

