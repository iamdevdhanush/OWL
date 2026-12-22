"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import {
  DEFAULT_DEMO_UI_STATE,
  DEMO_AGENTS,
  DEMO_FINDINGS,
  DEMO_MISSION,
  DEMO_STORAGE_KEY,
  DEMO_TIMELINE,
  DEMO_TRUST_LEDGER,
  DEMO_VALIDATION_DETAIL,
  DEMO_WORKSPACE,
  type DemoFinding,
  type DemoUiState,
} from "@/lib/demoData";
import { DEMO_ARTIFACTS } from "@/lib/demoArtifacts";
import { StatusBadge } from "@/components/OwlShell";

function severityBadgeClass(severity: DemoFinding["severity"]): string {
  if (severity === "Critical") {
    return "bg-[#B76C70]/15 text-[#B76C70] border-[#B76C70]/40";
  }
  if (severity === "High") {
    return "bg-[#B58A62]/15 text-[#B58A62] border-[#B58A62]/40";
  }
  return "bg-[#8C8199]/15 text-[#8C8199] border-[#8C8199]/40";
}

function downloadMarkdown(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/markdown" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function DemoMissionWorkspace({
  initialTab,
  onSyncNavScreen,
}: {
  initialTab?: DemoUiState["activeTab"];
  onSyncNavScreen?: (tab: DemoUiState["activeTab"]) => void;
}) {
  const [ui, setUi] = useState<DemoUiState>(DEFAULT_DEMO_UI_STATE);
  const [composerText, setComposerText] = useState("");
  const [composerRepo, setComposerRepo] = useState("nexus-commerce/platform-core");
  const [composerBranch, setComposerBranch] = useState("main");
  const [composerPerm, setComposerPerm] = useState("branch_modify");
  const [composerDeadline, setComposerDeadline] = useState("08:00 AM");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DemoUiState>;
        setUi({
          ...DEFAULT_DEMO_UI_STATE,
          ...parsed,
          activeTab: initialTab || parsed.activeTab || DEFAULT_DEMO_UI_STATE.activeTab,
        });
      } else if (initialTab) {
        setUi((prev) => ({ ...prev, activeTab: initialTab }));
      }
    } catch {
      // Ignore storage errors and keep deterministic defaults
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (initialTab) {
      setUi((prev) => (prev.activeTab === initialTab ? prev : { ...prev, activeTab: initialTab }));
    }
  }, [initialTab]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(ui));
    } catch {
      // Ignore storage quota errors
    }
  }, [ui, hydrated]);

  function setTab(tab: DemoUiState["activeTab"]) {
    setUi((prev) => ({ ...prev, activeTab: tab }));
    onSyncNavScreen?.(tab);
  }

  function resetDemo() {
    try {
      window.localStorage.removeItem(DEMO_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setUi(DEFAULT_DEMO_UI_STATE);
    onSyncNavScreen?.("mission");
  }

  function openArtifact(filename: string) {
    setUi((prev) => ({
      ...prev,
      activeTab: "deliverables",
      selectedArtifactFilename: filename,
    }));
  }

  function toggleReviewedFinding(id: string) {
    setUi((prev) => {
      const exists = prev.reviewedFindingIds.includes(id);
      return {
        ...prev,
        reviewedFindingIds: exists
          ? prev.reviewedFindingIds.filter((x) => x !== id)
          : [...prev.reviewedFindingIds, id],
      };
    });
  }

  function toggleLedgerExpand(eventId: string) {
    setUi((prev) => {
      const exists = prev.expandedLedgerIds.includes(eventId);
      return {
        ...prev,
        expandedLedgerIds: exists
          ? prev.expandedLedgerIds.filter((x) => x !== eventId)
          : [...prev.expandedLedgerIds, eventId],
      };
    });
  }

  const selectedFinding =
    DEMO_FINDINGS.find((f) => f.id === ui.selectedFindingId) || DEMO_FINDINGS[0];
  const selectedAgent =
    DEMO_AGENTS.find((a) => a.id === ui.selectedAgentId) || DEMO_AGENTS[0];
  const selectedArtifact =
    DEMO_ARTIFACTS.find((a) => a.filename === ui.selectedArtifactFilename) || DEMO_ARTIFACTS[0];
  const morningArtifact =
    DEMO_ARTIFACTS.find((a) => a.filename === "MORNING_REPORT.md") || DEMO_ARTIFACTS[DEMO_ARTIFACTS.length - 1];

  const tabs: { id: DemoUiState["activeTab"]; label: string }[] = [
    { id: "mission", label: "Mission Overview" },
    { id: "findings", label: "Findings (5)" },
    { id: "agents", label: "Agents (5)" },
    { id: "timeline", label: "Timeline & Ledger" },
    { id: "validation", label: "Validation" },
    { id: "deliverables", label: "Deliverables (8)" },
    { id: "report", label: "Morning Report" },
  ];

  return (
    <div className="space-y-6 owl-reveal">
      {ui.activeTab === "mission" && (
        <section className="space-y-4">
          <div className="space-y-1.5">
            <div className="font-mono text-[10px] font-semibold tracking-widest uppercase text-[#793D53] dark:text-[#B98B99]">
              READY · 1 REPOSITORY CONNECTED
            </div>
            <h2 className="text-[28px] md:text-[32px] leading-[1.1] font-bold tracking-tight text-owl-text">
              What needs to get done?
            </h2>
            <p className="text-[14px] text-owl-muted">
              Give OWL a task and a deadline. It plans, executes and works independently while you&apos;re away.
            </p>
          </div>
          <div className="owl-beam-wrap">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setTab("findings");
              }}
              className="owl-beam-inner p-5 space-y-3"
            >
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-owl-muted">
                NEW AUTONOMOUS TASK
              </div>
              <textarea
                rows={3}
                value={composerText}
                onChange={(e) => setComposerText(e.target.value)}
                placeholder="Investigate this repository, fix safe high-priority issues, run tests, and prepare a morning report."
                className="w-full resize-none px-4 py-3 text-[14px] bg-[#FBF8F4] text-[#171416] placeholder:text-[#7A6F75] border border-[#DED5D4] rounded-lg transition-colors focus:outline-none focus:border-[#793D53] focus:ring-2 focus:ring-[#793D53]/25"
              />
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Repository"
                    value={composerRepo}
                    onChange={(e) => setComposerRepo(e.target.value)}
                    className="owl-input px-3 py-1.5 font-mono text-[11px]"
                  >
                    <option value="nexus-commerce/platform-core">nexus-commerce/platform-core (branch_modify)</option>
                  </select>
                  <input
                    aria-label="Branch"
                    value={composerBranch}
                    onChange={(e) => setComposerBranch(e.target.value)}
                    className="owl-input w-24 px-3 py-1.5 font-mono text-[11px]"
                  />
                  <select
                    aria-label="Permission"
                    value={composerPerm}
                    onChange={(e) => setComposerPerm(e.target.value)}
                    className="owl-input px-3 py-1.5 font-mono text-[11px]"
                  >
                    <option value="branch_modify">Branch modify (Isolated branch)</option>
                    <option value="read_only">Read-only (Investigate &amp; report)</option>
                  </select>
                  <select
                    aria-label="Deadline"
                    value={composerDeadline}
                    onChange={(e) => setComposerDeadline(e.target.value)}
                    className="owl-input px-3 py-1.5 font-mono text-[11px]"
                  >
                    <option value="08:00 AM">Deadline: 08:00 AM (Overnight)</option>
                    <option value="6h">Deadline: 6h (Overnight)</option>
                  </select>
                </div>
                <button type="submit" className="owl-btn-primary px-4 py-2 font-mono text-[11px] font-semibold uppercase">
                  Start a Task →
                </button>
              </div>
            </form>
          </div>
        </section>
      )}

      {/* MISSION HEADER */}
      <section className="owl-card p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-wider">
              <span className="text-owl-muted">
                WORKSPACE: {DEMO_WORKSPACE.name.toUpperCase()} ({DEMO_WORKSPACE.industry})
              </span>
            </div>
            <h1 className="text-[24px] md:text-[28px] font-bold tracking-tight leading-snug">
              {DEMO_MISSION.title}
            </h1>
            <p className="text-[14px] text-owl-muted leading-relaxed">
              {DEMO_MISSION.summary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={resetDemo}
              className="owl-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] font-medium uppercase"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={() => setTab("report")}
              className="owl-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase"
            >
              Morning Report →
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-owl-border font-mono text-[11px]">
          <div className="p-2.5 owl-panel">
            <div className="text-[10px] text-owl-muted uppercase">Priority</div>
            <div className="font-semibold text-[#B76C70] mt-0.5">{DEMO_MISSION.priority}</div>
          </div>
          <div className="p-2.5 owl-panel">
            <div className="text-[10px] text-owl-muted uppercase">Deadline</div>
            <div className="font-semibold mt-0.5">{DEMO_MISSION.deadline}</div>
          </div>
          <div className="p-2.5 owl-panel">
            <div className="text-[10px] text-owl-muted uppercase">Environment</div>
            <div className="font-semibold mt-0.5 truncate">{DEMO_MISSION.environment}</div>
          </div>
          <div className="p-2.5 owl-panel">
            <div className="text-[10px] text-owl-muted uppercase">Execution Mode</div>
            <div className="font-semibold mt-0.5">{DEMO_MISSION.executionMode}</div>
          </div>
          <div className="p-2.5 owl-panel col-span-2 sm:col-span-1">
            <div className="text-[10px] text-owl-muted uppercase">Status</div>
            <div className="font-semibold text-[#648675] mt-0.5">{DEMO_MISSION.completionStatus}</div>
          </div>
        </div>

        {/* SECTION TABS */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-owl-border">
          {tabs.map((t) => {
            const active = ui.activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-md font-mono text-[11px] font-medium uppercase tracking-wider transition-colors ${
                  active
                    ? "bg-[#542638] text-[#FBF8F4] border border-[#793D53]"
                    : "bg-owl-elevated text-owl-muted border border-owl-border hover:text-owl-text"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* TAB 1: MISSION OVERVIEW */}
      {ui.activeTab === "mission" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 owl-card p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-owl-border pb-2.5">
                <h2 className="font-mono text-[12px] font-semibold uppercase tracking-wider">
                  Delegated Mission Brief
                </h2>
                <span className="font-mono text-[10px] uppercase text-owl-muted">
                  Simulated Assignment
                </span>
              </div>
              <div className="text-[13px] text-owl-text leading-relaxed whitespace-pre-line">
                {DEMO_MISSION.description}
              </div>
            </div>

            <div className="lg:col-span-5 owl-card p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-owl-border pb-2.5">
                <h2 className="font-mono text-[12px] font-semibold uppercase tracking-wider">
                  Multi-Agent Workflow
                </h2>
                <span className="font-mono text-[10px] uppercase text-owl-muted">
                  5 PARTICIPANTS
                </span>
              </div>
              <div className="space-y-2.5">
                {DEMO_AGENTS.map((agent) => (
                  <button
                    key={agent.id}
                    type="button"
                    onClick={() =>
                      setUi((prev) => ({
                        ...prev,
                        activeTab: "agents",
                        selectedAgentId: agent.id,
                      }))
                    }
                    className="w-full text-left p-3 owl-panel hover:border-[#793D53] transition-colors flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-mono text-[12px] font-semibold">
                        {agent.name} <span className="text-owl-muted font-normal">— {agent.role}</span>
                      </div>
                      <div className="text-[12px] text-owl-muted mt-0.5 line-clamp-1">
                        {agent.summary}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-owl-muted shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* FINDINGS + DELIVERABLES PREVIEW */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 owl-card p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-owl-border pb-2.5">
                <h2 className="font-mono text-[12px] font-semibold uppercase tracking-wider">
                  Engineering Findings
                </h2>
                <button
                  type="button"
                  onClick={() => setTab("findings")}
                  className="font-mono text-[11px] text-[#793D53] dark:text-[#B98B99] hover:underline"
                >
                  Inspect all →
                </button>
              </div>
              <div className="space-y-2">
                {DEMO_FINDINGS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() =>
                      setUi((prev) => ({
                        ...prev,
                        activeTab: "findings",
                        selectedFindingId: f.id,
                      }))
                    }
                    className="w-full text-left p-3 owl-panel hover:border-[#793D53] transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] text-owl-muted uppercase">
                        {f.code} · {f.category}
                      </div>
                      <div className="text-[13px] font-semibold truncate">{f.title}</div>
                    </div>
                    <span className={`px-2 py-0.5 rounded border font-mono text-[10px] uppercase shrink-0 ${severityBadgeClass(f.severity)}`}>
                      {f.severity}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 owl-card p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-owl-border pb-2.5">
                <h2 className="font-mono text-[12px] font-semibold uppercase tracking-wider">
                  Deliverables Package (8 Artifacts)
                </h2>
                <button
                  type="button"
                  onClick={() => setTab("deliverables")}
                  className="font-mono text-[11px] text-[#793D53] dark:text-[#B98B99] hover:underline"
                >
                  Open viewer →
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DEMO_ARTIFACTS.map((art) => (
                  <button
                    key={art.filename}
                    type="button"
                    onClick={() => openArtifact(art.filename)}
                    className="text-left p-3 owl-panel hover:border-[#793D53] transition-colors space-y-1"
                  >
                    <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold truncate">
                      <FileText className="w-3.5 h-3.5 text-[#793D53] dark:text-[#B98B99] shrink-0" />
                      <span className="truncate">{art.filename}</span>
                    </div>
                    <div className="text-[11px] text-owl-muted line-clamp-2">{art.summary}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FINDINGS */}
      {ui.activeTab === "findings" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 owl-card p-4 space-y-2.5">
            <div className="flex items-center justify-between pb-2 border-b border-owl-border">
              <h2 className="font-mono text-[12px] font-semibold uppercase tracking-wider">
                Simulated Findings
              </h2>
              <span className="font-mono text-[10px] text-owl-muted">
                {ui.reviewedFindingIds.length}/{DEMO_FINDINGS.length} reviewed
              </span>
            </div>
            {DEMO_FINDINGS.map((f) => {
              const active = f.id === selectedFinding.id;
              const reviewed = ui.reviewedFindingIds.includes(f.id);
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setUi((prev) => ({ ...prev, selectedFindingId: f.id }))}
                  className={`w-full text-left p-3.5 rounded-lg border transition-colors ${
                    active
                      ? "bg-[#542638]/10 border-[#793D53]"
                      : "bg-owl-elevated/40 border-owl-border hover:border-[#793D53]/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase text-owl-muted">
                      {f.code} · {f.category}
                    </span>
                    <span className={`px-2 py-0.5 rounded border font-mono text-[10px] uppercase ${severityBadgeClass(f.severity)}`}>
                      {f.severity}
                    </span>
                  </div>
                  <div className="text-[14px] font-semibold mt-1 flex items-center justify-between gap-2">
                    <span>{f.title}</span>
                    {reviewed && <CheckCircle2 className="w-4 h-4 text-[#648675] shrink-0" />}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 owl-card p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-owl-border pb-4">
              <div>
                <div className="font-mono text-[11px] uppercase text-owl-muted">
                  {selectedFinding.code} · {selectedFinding.category} · SIMULATED FINDING
                </div>
                <h2 className="text-[20px] font-bold mt-1">{selectedFinding.title}</h2>
              </div>
              <div className="flex items-center gap-2">
                <span className={`px-2.5 py-1 rounded border font-mono text-[11px] uppercase ${severityBadgeClass(selectedFinding.severity)}`}>
                  {selectedFinding.severity}
                </span>
                <StatusBadge status={selectedFinding.status} />
              </div>
            </div>

            <div className="space-y-4 text-[14px]">
              <div>
                <h3 className="font-mono text-[11px] font-semibold uppercase text-owl-muted">Description</h3>
                <p className="mt-1 leading-relaxed">{selectedFinding.description}</p>
              </div>
              <div>
                <h3 className="font-mono text-[11px] font-semibold uppercase text-owl-muted">Impact</h3>
                <p className="mt-1 leading-relaxed text-owl-muted">{selectedFinding.impact}</p>
              </div>
              <div>
                <h3 className="font-mono text-[11px] font-semibold uppercase text-owl-muted">Evidence Reference</h3>
                <div className="mt-1 p-2.5 owl-panel font-mono text-[12px]">
                  {selectedFinding.evidenceRef}
                </div>
              </div>
              <div>
                <h3 className="font-mono text-[11px] font-semibold uppercase text-owl-muted">
                  Recommended Remediation
                </h3>
                <ul className="mt-1.5 space-y-1.5">
                  {selectedFinding.proposedRemediation.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-[13px]">
                      <span className="text-[#793D53] dark:text-[#B98B99] font-mono">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-owl-border">
              <button
                type="button"
                onClick={() => toggleReviewedFinding(selectedFinding.id)}
                className="owl-btn-secondary px-3.5 py-2 font-mono text-[11px] uppercase"
              >
                {ui.reviewedFindingIds.includes(selectedFinding.id)
                  ? "Marked Reviewed (Click to Undo)"
                  : "Mark Reviewed in Demo"}
              </button>
              <button
                type="button"
                onClick={() => openArtifact(selectedFinding.relatedArtifact)}
                className="owl-btn-primary px-3.5 py-2 font-mono text-[11px] font-semibold uppercase"
              >
                Open {selectedFinding.relatedArtifact} →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: AGENTS */}
      {ui.activeTab === "agents" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 owl-card p-4 space-y-2">
            <div className="pb-2 border-b border-owl-border flex items-center justify-between">
              <h2 className="font-mono text-[12px] font-semibold uppercase tracking-wider">Participants</h2>
              <span className="font-mono text-[10px] text-[#B58A62] uppercase">SIMULATED ACTIVITY</span>
            </div>
            {DEMO_AGENTS.map((a) => {
              const active = a.id === selectedAgent.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setUi((prev) => ({ ...prev, selectedAgentId: a.id }))}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    active
                      ? "bg-[#542638]/10 border-[#793D53]"
                      : "bg-owl-elevated/40 border-owl-border hover:border-[#793D53]/60"
                  }`}
                >
                  <div className="font-mono text-[12px] font-semibold">{a.name}</div>
                  <div className="text-[12px] text-owl-muted">{a.role}</div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 owl-card p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-owl-border pb-4">
              <div>
                <div className="font-mono text-[10px] uppercase text-[#B58A62]">
                  {selectedAgent.simulationLabel}
                </div>
                <h2 className="text-[20px] font-bold mt-1">
                  {selectedAgent.name} — {selectedAgent.role}
                </h2>
              </div>
              <StatusBadge status={selectedAgent.status} />
            </div>

            <p className="text-[14px] leading-relaxed">{selectedAgent.summary}</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="p-4 owl-panel space-y-2">
                <h3 className="font-mono text-[11px] font-semibold uppercase text-owl-muted">
                  Responsibilities
                </h3>
                <ul className="space-y-1.5 text-[13px]">
                  {selectedAgent.responsibilities.map((r) => (
                    <li key={r} className="flex items-start gap-2">
                      <span className="text-[#793D53] dark:text-[#B98B99] font-mono">•</span>
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="p-4 owl-panel space-y-2">
                <h3 className="font-mono text-[11px] font-semibold uppercase text-owl-muted">
                  Simulated Outputs
                </h3>
                <ul className="space-y-1.5 text-[13px]">
                  {selectedAgent.outputs.map((o) => (
                    <li key={o} className="flex items-start gap-2">
                      <span className="text-[#648675] font-mono">✓</span>
                      <span>{o}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: TIMELINE & TRUST LEDGER */}
      {ui.activeTab === "timeline" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 owl-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-owl-border pb-2.5">
              <h2 className="font-mono text-[12px] font-semibold uppercase tracking-wider">
                Overnight Execution Timeline (10:42 PM – 08:00 AM)
              </h2>
              <span className="font-mono text-[10px] text-owl-muted uppercase">Illustrative Demo</span>
            </div>
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
              {DEMO_TIMELINE.map((ev) => (
                <div key={ev.id} className="p-3 owl-panel space-y-1">
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                    <span className="font-semibold text-[#793D53] dark:text-[#B98B99]">{ev.time}</span>
                    <span className="text-owl-muted uppercase">{ev.actor} · {ev.phase}</span>
                  </div>
                  <div className="text-[13px] font-semibold">{ev.title}</div>
                  <div className="text-[12px] text-owl-muted">{ev.detail}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 owl-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-owl-border pb-2.5">
              <h2 className="font-mono text-[12px] font-semibold uppercase tracking-wider">
                Trust Ledger (Simulated Audit History)
              </h2>
              <span className="font-mono text-[10px] text-[#B58A62] uppercase">SIMULATED</span>
            </div>
            <p className="text-[12px] text-owl-muted">
              Ordered simulated audit timeline for demonstration inspection. Click any event to expand details.
            </p>
            <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
              {DEMO_TRUST_LEDGER.map((rec) => {
                const expanded = ui.expandedLedgerIds.includes(rec.eventId);
                return (
                  <div key={rec.eventId} className="owl-panel overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleLedgerExpand(rec.eventId)}
                      className="w-full p-3 text-left flex items-center justify-between gap-2 hover:bg-owl-elevated/50 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-[11px] font-semibold truncate">
                          {rec.eventId} · {rec.eventType}
                        </div>
                        <div className="font-mono text-[10px] text-owl-muted mt-0.5">
                          {rec.timestamp} · {rec.actor}
                        </div>
                      </div>
                      {expanded ? (
                        <ChevronDown className="w-4 h-4 text-owl-muted shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-owl-muted shrink-0" />
                      )}
                    </button>
                    {expanded && (
                      <div className="px-3 pb-3 pt-2 border-t border-owl-border text-[12px] space-y-1.5">
                        <p>{rec.description}</p>
                        <div className="flex flex-wrap gap-3 font-mono text-[11px] text-owl-muted">
                          <span>Related: {rec.relatedRef}</span>
                          <span>Status: {rec.simulationStatus}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: VALIDATION */}
      {ui.activeTab === "validation" && (
        <div className="space-y-6">
          <div className="p-3.5 rounded-lg bg-[#B58A62]/15 border border-[#B58A62]/40 font-mono text-[12px] text-[#B58A62] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{DEMO_VALIDATION_DETAIL.disclaimer}</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="owl-card p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-owl-border pb-2.5">
                <h2 className="font-mono text-[12px] font-semibold uppercase tracking-wider">
                  Initial Simulated Docker Run (02:27 AM)
                </h2>
                <StatusBadge status="FAILED" />
              </div>
              {DEMO_VALIDATION_DETAIL.initialRun.map((row) => (
                <div key={row.scenario} className="p-3 owl-panel space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] font-semibold">{row.scenario}</span>
                    <StatusBadge status={row.status.includes("FAILED") ? "FAILED" : "PASSED"} />
                  </div>
                  <div className="text-[12px] text-owl-muted">{row.detail}</div>
                </div>
              ))}
            </div>

            <div className="owl-card p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-owl-border pb-2.5">
                <h2 className="font-mono text-[12px] font-semibold uppercase tracking-wider">
                  Simulated Validation Rerun (03:12 AM)
                </h2>
                <StatusBadge status="PASSED" />
              </div>
              {DEMO_VALIDATION_DETAIL.rerun.map((row) => (
                <div key={row.scenario} className="p-3 owl-panel space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] font-semibold">{row.scenario}</span>
                    <StatusBadge status="PASSED" />
                  </div>
                  <div className="text-[12px] text-owl-muted">{row.detail}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="owl-card p-5 space-y-3">
              <h2 className="font-mono text-[12px] font-semibold uppercase tracking-wider border-b border-owl-border pb-2.5">
                Not Executed Against a Real Environment
              </h2>
              <ul className="space-y-2 text-[13px]">
                {DEMO_VALIDATION_DETAIL.notExecuted.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-owl-muted">
                    <span className="font-mono text-[#B58A62]">○</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="owl-card p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-owl-border pb-2.5">
                <h2 className="font-mono text-[12px] font-semibold uppercase tracking-wider">
                  {DEMO_VALIDATION_DETAIL.sonarqubeSimulated.label}
                </h2>
                <span className="font-mono text-[10px] uppercase text-[#B58A62]">SIMULATED</span>
              </div>
              <p className="text-[13px] font-semibold">{DEMO_VALIDATION_DETAIL.sonarqubeSimulated.status}</p>
              <div className="font-mono text-[12px] text-owl-muted">
                Critical: {DEMO_VALIDATION_DETAIL.sonarqubeSimulated.breakdown.critical} · High:{" "}
                {DEMO_VALIDATION_DETAIL.sonarqubeSimulated.breakdown.high} · Medium:{" "}
                {DEMO_VALIDATION_DETAIL.sonarqubeSimulated.breakdown.medium}
              </div>
              <p className="text-[12px] text-owl-muted">{DEMO_VALIDATION_DETAIL.sonarqubeSimulated.note}</p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: DELIVERABLES */}
      {ui.activeTab === "deliverables" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 owl-card p-4 space-y-2">
            <h2 className="font-mono text-[12px] font-semibold uppercase tracking-wider pb-2 border-b border-owl-border">
              Demo Artifacts (8)
            </h2>
            {DEMO_ARTIFACTS.map((art) => {
              const active = art.filename === selectedArtifact.filename;
              return (
                <button
                  key={art.filename}
                  type="button"
                  onClick={() => setUi((prev) => ({ ...prev, selectedArtifactFilename: art.filename }))}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    active
                      ? "bg-[#542638]/10 border-[#793D53]"
                      : "bg-owl-elevated/40 border-owl-border hover:border-[#793D53]/60"
                  }`}
                >
                  <div className="font-mono text-[11px] font-semibold truncate">{art.filename}</div>
                  <div className="text-[11px] text-owl-muted mt-0.5 line-clamp-1">{art.title}</div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 owl-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-owl-border pb-3">
              <div>
                <div className="font-mono text-[10px] uppercase text-owl-muted">
                  {selectedArtifact.author} · Related: {selectedArtifact.related} · SIMULATED ARTIFACT
                </div>
                <h2 className="font-mono text-[16px] font-bold mt-0.5">{selectedArtifact.filename}</h2>
              </div>
              <button
                type="button"
                onClick={() => downloadMarkdown(selectedArtifact.filename, selectedArtifact.content)}
                className="owl-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] uppercase"
              >
                <Download className="w-3.5 h-3.5" />
                Download .md
              </button>
            </div>
            <pre className="p-4 owl-panel font-mono text-[12px] leading-relaxed whitespace-pre-wrap overflow-x-auto max-h-[580px] overflow-y-auto">
              {selectedArtifact.content}
            </pre>
          </div>
        </div>
      )}

      {/* TAB 7: MORNING REPORT */}
      {ui.activeTab === "report" && (
        <div className="space-y-6">
          <div className="owl-card p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-owl-border pb-4">
              <div>
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B58A62]">
                  DEMO ENVIRONMENT · SIMULATED MORNING HANDOFF
                </div>
                <h2 className="text-[22px] font-bold mt-1">
                  Nexus Commerce — Traffic Surge Readiness Report
                </h2>
              </div>
              <button
                type="button"
                onClick={() => downloadMarkdown("MORNING_REPORT.md", morningArtifact.content)}
                className="owl-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-[11px] font-semibold uppercase"
              >
                <Download className="w-3.5 h-3.5" />
                Export MORNING_REPORT.md
              </button>
            </div>

            <div className="space-y-5 text-[14px]">
              <div>
                <h3 className="font-mono text-[12px] font-semibold uppercase tracking-wider text-owl-muted">
                  Executive Summary
                </h3>
                <p className="mt-1.5 leading-relaxed">
                  OWL completed the overnight simulated engineering assessment for <strong>Nexus Commerce</strong>.
                  Five risks were identified across API request validation (Critical), order lookup queries (High),
                  background job retry/recovery boundaries (High), request correlation (Medium), and release
                  verification (Medium). Eight remediation and validation deliverables were prepared for engineering
                  lead review.
                </p>
              </div>

              <div>
                <h3 className="font-mono text-[12px] font-semibold uppercase tracking-wider text-owl-muted">
                  Engineering Findings
                </h3>
                <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {DEMO_FINDINGS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        setUi((prev) => ({
                          ...prev,
                          activeTab: "findings",
                          selectedFindingId: f.id,
                        }))
                      }
                      className="text-left p-3 owl-panel hover:border-[#793D53] transition-colors flex items-center justify-between gap-2"
                    >
                      <span className="text-[13px] font-medium truncate">
                        {f.code}: {f.title}
                      </span>
                      <span className={`px-2 py-0.5 rounded border font-mono text-[10px] uppercase shrink-0 ${severityBadgeClass(f.severity)}`}>
                        {f.severity}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 owl-panel space-y-1.5">
                  <div className="font-mono text-[11px] font-semibold uppercase text-[#648675]">
                    Passed in Simulation
                  </div>
                  <p className="text-[12px] text-owl-muted">
                    5 validation scenarios passed in the 03:12 AM simulated rerun (strict schema rejection, payload size
                    cap, query budget, bounded retries, correlation IDs).
                  </p>
                </div>
                <div className="p-4 owl-panel space-y-1.5">
                  <div className="font-mono text-[11px] font-semibold uppercase text-[#B76C70]">
                    Failed in Simulation
                  </div>
                  <p className="text-[12px] text-owl-muted">
                    2 scenarios failed in the initial 02:27 AM simulated run (unconstrained checkout fields and N+1
                    order lookup queries) prior to remediation proposals.
                  </p>
                </div>
                <div className="p-4 owl-panel space-y-1.5">
                  <div className="font-mono text-[11px] font-semibold uppercase text-[#B58A62]">
                    Not Executed (Real Env)
                  </div>
                  <p className="text-[12px] text-owl-muted">
                    Live PostgreSQL EXPLAIN ANALYZE on production row counts, peak load testing, and live staging
                    rollback drills were not executed.
                  </p>
                </div>
              </div>

              <div>
                <h3 className="font-mono text-[12px] font-semibold uppercase tracking-wider text-owl-muted">
                  Deliverables (Click to Inspect)
                </h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {DEMO_ARTIFACTS.map((art) => (
                    <button
                      key={art.filename}
                      type="button"
                      onClick={() => openArtifact(art.filename)}
                      className="owl-btn-secondary px-3 py-1.5 font-mono text-[11px]"
                    >
                      {art.filename}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="p-4 owl-panel space-y-2">
                  <h3 className="font-mono text-[11px] font-semibold uppercase text-owl-muted">
                    Outstanding Risks
                  </h3>
                  <ul className="space-y-1.5 text-[13px] text-owl-muted">
                    <li>• No live code modifications were applied; changes await human engineering review.</li>
                    <li>• Peak-traffic database lock contention and third-party payment latency remain unverified.</li>
                    <li>• Concurrent index builds must be scheduled during a low-traffic window.</li>
                  </ul>
                </div>
                <div className="p-4 owl-panel space-y-2">
                  <h3 className="font-mono text-[11px] font-semibold uppercase text-owl-muted">
                    Recommended Next Actions
                  </h3>
                  <ol className="space-y-1.5 text-[13px] list-decimal list-inside">
                    <li>Approve P0 API schema hardening and composite index proposals.</li>
                    <li>Run `EXPLAIN (ANALYZE, BUFFERS)` against staging order tables.</li>
                    <li>Implement bounded retries and idempotency keys in fulfillment workers.</li>
                    <li>Execute the pre-release checklist and staging rollback drill.</li>
                  </ol>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

