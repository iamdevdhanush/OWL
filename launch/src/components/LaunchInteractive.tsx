"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy, Terminal } from "lucide-react";

export function CopyCommandButton({
  command,
  label = "Copy Command",
  copiedLabel = "Copied",
  className = "inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#F4F0EB] text-[#141213] font-mono text-[12px] font-semibold hover:bg-white transition-colors",
}: {
  command: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  function handleCopy() {
    navigator.clipboard?.writeText(command).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <button type="button" onClick={handleCopy} className={className}>
      {copied ? <Check className="w-3.5 h-3.5 text-[#2B6E57] shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}

export function HeroActionToggle({ installCommand }: { installCommand: string }) {
  const [mode, setMode] = useState<"install" | "docs">("install");
  const [copied, setCopied] = useState(false);

  function copyInstall() {
    navigator.clipboard?.writeText(installCommand).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      {mode === "install" ? (
        <span className="owl-pill-beam-wrap max-w-full">
          <button
            type="button"
            onClick={copyInstall}
            title={installCommand}
            className="owl-pill-beam-inner inline-flex items-center gap-2.5 px-4 py-2.5 text-[#E5DFE2] font-mono text-[11px] sm:text-[12px] hover:text-white transition-colors max-w-full"
          >
            <Terminal className="w-3.5 h-3.5 text-[#F6DC8D] shrink-0" />
            <span className="sm:hidden truncate">git clone .../OWL.git</span>
            <span className="hidden sm:inline">git clone https://github.com/iamdevdhanush/OWL.git</span>
            {copied ? <Check className="w-3.5 h-3.5 text-[#648675] shrink-0" /> : <Copy className="w-3.5 h-3.5 text-[#A89FA5] shrink-0" />}
          </button>
        </span>
      ) : (
        <Link
          href="/docs/"
          className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-[#1C181A] border border-white/15 text-[#F4F0EB] text-[13px] font-medium hover:border-[#B98B99]/60 transition-colors"
        >
          Read Documentation
          <ArrowRight className="w-4 h-4 text-[#B98B99]" />
        </Link>
      )}

      <div className="hidden lg:flex items-center gap-2 font-mono text-[11px] text-[#A89FA5]">
        {["Omega", "Tirion", "Docker", "SonarQube", "Trust Ledger"].map((item, idx) => (
          <React.Fragment key={item}>
            {idx > 0 && <span className="text-white/20">·</span>}
            <span>{item}</span>
          </React.Fragment>
        ))}
      </div>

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
          onClick={() => setMode("docs")}
          className={`px-4 py-1.5 rounded-full font-medium transition-colors ${
            mode === "docs" ? "bg-[#F4F0EB] text-[#141213]" : "text-[#A89FA5] hover:text-white"
          }`}
        >
          Documentation
        </button>
      </div>
    </div>
  );
}

export function SurfaceWorkflowSwitcher() {
  const [focusTab, setFocusTab] = useState<"investigate" | "execute" | "verify">("investigate");

  return (
    <div className="space-y-8">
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
              <div className="text-[#B98B99]">OMEGA · INVESTIGATOR &amp; PLANNER</div>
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
    </div>
  );
}

