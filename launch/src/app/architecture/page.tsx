import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, SiteFooter, SiteHeader } from "@/components/SiteChrome";

export const metadata: Metadata = {
  title: "Architecture",
  description:
    "OWL system architecture: Next.js Web App, FastAPI Control Plane, SQLAlchemy + PostgreSQL/SQLite, Omega TypeScript Runtime, Tirion CLI, Docker Sandbox, and Threat Model.",
  alternates: { canonical: "/architecture/" },
};

const THREATS = [
  {
    threat: "Prompt Injection via Untrusted Repo Files",
    mitigation:
      "Repo content is tagged as untrusted data; system policies, permission levels, and approval gates are enforced in Python/Omega code, never by LLM judgment alone.",
  },
  {
    threat: "Privilege Escalation / Destructive Git Ops",
    mitigation:
      "Least-privilege RepositoryPermission (read_only default). Modifying tasks run on isolated owl/task-* branches and trigger WAITING_FOR_APPROVAL when configured.",
  },
  {
    threat: "Container Escape / Docker Socket Abuse",
    mitigation:
      "Agent processes and Tirion never receive /var/run/docker.sock. Test containers run with restricted network, CPU/RAM/PID limits, and non-root execution.",
  },
  {
    threat: "Path Traversal",
    mitigation:
      "All file reads and writes resolve canonical paths and enforce containment within workspace_root; traversal, UNC, and unexpected flags are rejected.",
  },
  {
    threat: "Secret Exposure in Logs or Events",
    mitigation:
      "Provider secrets are encrypted at rest with Fernet (OWL_ENCRYPTION_KEY); control-plane secrets are stripped from Tirion env and redacted from logs/events.",
  },
  {
    threat: "False Completion / Fabricated Verification",
    mitigation:
      "Only real TestResult and SonarAnalysis records from actual tool/API executions can mark a task VERIFIED.",
  },
];

export default function ArchitecturePage() {
  return (
    <div className="min-h-screen bg-[#141213] text-[#F4F0EB]">
      <SiteHeader active="architecture" />
      <main className="max-w-5xl mx-auto px-6 py-14 space-y-10">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Architecture" }]} />

        <div className="space-y-4">
          <div className="font-mono text-[11px] uppercase tracking-widest text-[#B98B99]">
            SYSTEM ARCHITECTURE
          </div>
          <h1 className="font-serif text-[38px] sm:text-[46px] leading-[1.1] text-[#FBF8F4]">
            Separation of Control Plane, Orchestration, and Sandboxed Execution.
          </h1>
          <p className="text-[16px] text-[#A89FA5] max-w-2xl leading-relaxed">
            OWL decouples its Next.js Web App, FastAPI Control Plane, and Execution Runner so
            long-running autonomous jobs never depend on browser sessions or short HTTP timeouts.
          </p>
        </div>

        <section className="rounded-xl bg-[#1A1718] border border-white/10 p-6 space-y-4">
          <h2 className="font-serif text-[22px] text-[#FBF8F4]">Monorepo Topology</h2>
          <pre className="p-4 rounded-lg bg-[#110F10] border border-white/10 font-mono text-[12px] leading-relaxed overflow-x-auto text-[#E5DFE2]">
{`+-----------------------------------------------------------------------+
|                       OWL Web App (apps/web)                          |
|  Next.js App Router · TypeScript · Tailwind CSS · SSE Live Stream     |
+----------------------------------+------------------------------------+
                                   | HTTP / SSE
+----------------------------------v------------------------------------+
|                   OWL Control Plane (apps/api)                        |
|  FastAPI · SQLAlchemy · Alembic · Auth · Trust Ledger · Checkpoints   |
+----------------+----------------------------------+-------------------+
                 | SQLite / PostgreSQL              | Lease / Heartbeat
+----------------v----------------+   +-------------v-------------------+
|  DB + Fernet Encrypted Secrets  |   |   OWL Runner (apps/runner)      |
+---------------------------------+   |  - Omega Runtime (Node/TS)      |
                                      |  - Tirion CLI (headless)        |
                                      |  - Docker Sandbox & SonarQube   |
                                      +---------------------------------+`}
          </pre>
        </section>

        <section className="rounded-xl bg-[#1A1718] border border-white/10 p-6 space-y-4">
          <h2 className="font-serif text-[22px] text-[#FBF8F4]">Task Lifecycle &amp; Crash Recovery</h2>
          <div className="p-4 rounded-lg bg-[#110F10] border border-white/10 font-mono text-[12px] text-[#B98B99] overflow-x-auto">
            CREATED → UNDERSTANDING → PLANNING → (WAITING_FOR_APPROVAL) → READY → RUNNING → (PAUSED | RECOVERING) → VERIFYING → COMPLETED | PARTIALLY_COMPLETED | FAILED | BLOCKED
          </div>
          <p className="text-[14px] text-[#A89FA5] leading-relaxed">
            Every Omega superstep persists a <code className="font-mono text-[#F4F0EB]">Checkpoint</code> row
            with <code className="font-mono text-[#F4F0EB]">workflow_id</code>, <code className="font-mono text-[#F4F0EB]">completed_steps</code>,{" "}
            <code className="font-mono text-[#F4F0EB]">pending_steps</code>, and <code className="font-mono text-[#F4F0EB]">git_ref</code>.
            When a runner lease expires, stale <code className="font-mono text-[#F4F0EB]">RUNNING</code> tasks transition
            to <code className="font-mono text-[#F4F0EB]">RECOVERING</code> and resume incomplete steps cleanly.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="font-serif text-[24px] text-[#FBF8F4]">Security Threat Model</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {THREATS.map((item) => (
              <div key={item.threat} className="rounded-xl bg-[#1A1718] border border-white/10 p-5 space-y-2">
                <div className="font-mono text-[12px] font-semibold text-[#F4F0EB]">{item.threat}</div>
                <p className="text-[13px] text-[#A89FA5] leading-relaxed">{item.mitigation}</p>
              </div>
            ))}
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

