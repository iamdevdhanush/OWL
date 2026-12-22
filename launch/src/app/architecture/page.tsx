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

        <section className="rounded-xl bg-[#1A1718] border border-white/10 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-[22px] text-[#FBF8F4]">Monorepo Topology</h2>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#B98B99]">
              3-TIER DECOUPLED ARCHITECTURE
            </span>
          </div>

          <div className="space-y-3 font-mono text-[12px]">
            {/* Layer 1: Web App */}
            <div className="rounded-xl bg-[#110F10] border border-[#60A5FA]/35 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[10px] uppercase text-[#60A5FA]">Layer 1 · Presentation</div>
                <div className="text-[14px] font-semibold text-[#FBF8F4] mt-0.5">
                  OWL Web App <span className="text-[#A89FA5] font-normal">(apps/web)</span>
                </div>
              </div>
              <div className="text-[11px] text-[#D8D1D5]">
                Next.js App Router · TypeScript · Tailwind CSS · SSE Live Stream
              </div>
            </div>

            <div className="flex justify-center text-[11px] text-[#A89FA5]">↓ HTTP / SSE</div>

            {/* Layer 2: Control Plane */}
            <div className="rounded-xl bg-[#110F10] border border-[#793D53]/60 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[10px] uppercase text-[#B98B99]">Layer 2 · Control Plane</div>
                <div className="text-[14px] font-semibold text-[#FBF8F4] mt-0.5">
                  OWL FastAPI Server <span className="text-[#A89FA5] font-normal">(apps/api)</span>
                </div>
              </div>
              <div className="text-[11px] text-[#D8D1D5]">
                FastAPI · SQLAlchemy · Alembic · Auth · Trust Ledger · Checkpoints
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <div className="space-y-2">
                <div className="text-center text-[11px] text-[#A89FA5]">↓ SQLite / PostgreSQL</div>
                <div className="rounded-xl bg-[#110F10] border border-[#B58A62]/40 p-4 space-y-1.5 h-full">
                  <div className="text-[10px] uppercase text-[#B58A62]">Persistence &amp; Secrets</div>
                  <div className="text-[13px] font-semibold text-[#FBF8F4]">
                    Database + Fernet Secrets
                  </div>
                  <p className="text-[11px] text-[#A89FA5]">
                    Encrypted provider keys, Trust Ledger events, checkpoints, and verification records.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-center text-[11px] text-[#A89FA5]">↓ Lease / Heartbeat</div>
                <div className="rounded-xl bg-[#110F10] border border-[#648675]/45 p-4 space-y-2 h-full">
                  <div className="text-[10px] uppercase text-[#648675]">Layer 3 · Execution Runner</div>
                  <div className="text-[13px] font-semibold text-[#FBF8F4]">
                    OWL Runner <span className="text-[#A89FA5] font-normal">(apps/runner)</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px] text-[#D8D1D5]">
                    <span className="px-2 py-0.5 rounded bg-white/[0.05] border border-white/10">Omega Runtime (TS)</span>
                    <span className="px-2 py-0.5 rounded bg-white/[0.05] border border-white/10">Tirion CLI</span>
                    <span className="px-2 py-0.5 rounded bg-white/[0.05] border border-white/10">Docker Sandbox</span>
                    <span className="px-2 py-0.5 rounded bg-white/[0.05] border border-white/10">SonarQube</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-xl bg-[#1A1718] border border-white/10 p-6 space-y-4">
          <h2 className="font-serif text-[22px] text-[#FBF8F4]">Task Lifecycle &amp; Crash Recovery</h2>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            {[
              { label: "CREATED", cls: "border-white/15 text-[#D8D1D5]" },
              { label: "PLANNING", cls: "border-white/15 text-[#D8D1D5]" },
              { label: "WAITING_FOR_APPROVAL", cls: "border-[#B58A62]/50 text-[#B58A62]" },
              { label: "RUNNING", cls: "border-[#60A5FA]/50 text-[#60A5FA]" },
              { label: "RECOVERING", cls: "border-[#B98B99]/50 text-[#B98B99]" },
              { label: "VERIFYING", cls: "border-[#648675]/50 text-[#648675]" },
              { label: "COMPLETED", cls: "border-[#648675] bg-[#648675]/15 text-[#A7DFC2]" },
            ].map((st, i) => (
              <React.Fragment key={st.label}>
                {i > 0 && <span className="text-[#A89FA5]">→</span>}
                <span className={`px-2.5 py-1 rounded-md border bg-[#110F10] ${st.cls}`}>
                  {st.label}
                </span>
              </React.Fragment>
            ))}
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

