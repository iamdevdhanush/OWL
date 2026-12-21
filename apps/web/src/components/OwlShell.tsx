"use client";

import React from "react";
import { Check, CircleDot, Clock, XCircle } from "lucide-react";

export function OwlMark({
  className = "w-7 h-7",
  inverted = false,
}: {
  className?: string;
  inverted?: boolean;
}) {
  const cutout = inverted ? "#171416" : "var(--owl-surface)";
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="OWL"
    >
      <path
        d="M5 5L11.5 9.2H20.5L27 5L28 15C28 22.8 22.8 28 16 28.5C9.2 28 4 22.8 4 15L5 5Z"
        fill="currentColor"
      />
      <circle cx="10.8" cy="14.5" r="4.4" fill={cutout} />
      <circle cx="21.2" cy="14.5" r="4.4" fill={cutout} />
      <circle cx="10.8" cy="14.5" r="2.0" fill="#793D53" />
      <circle cx="21.2" cy="14.5" r="2.0" fill="#793D53" />
      <path d="M16 17L18 20L16 22.6L14 20L16 17Z" fill={cutout} />
    </svg>
  );
}

export function OwlWordmark({ className = "h-5 w-auto" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 80 34"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="owl"
    >
      <circle cx="14" cy="20" r="8" stroke="currentColor" strokeWidth="5.4" />
      <path
        d="M29.5 13L32.2 24.2C33.2 28.6 38.8 28.6 40 24.2L42.5 16.5L45 24.2C46.2 28.6 51.8 28.6 52.8 24.2L55.5 13"
        stroke="currentColor"
        strokeWidth="5.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M64.5 6.5V23.8C64.5 27.1 66.8 28.2 70 28.2"
        stroke="currentColor"
        strokeWidth="5.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ServiceIcon({
  service,
  className = "w-3.5 h-3.5",
}: {
  service: "api" | "runner" | "omega" | "tirion" | "sonarqube";
  className?: string;
}) {
  if (service === "runner") {
    return (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className={className} aria-hidden="true">
        <path d="M1.5 8H4L6 3.5L9.5 12.5L11.5 8H14.5" />
      </svg>
    );
  }
  if (service === "omega") {
    return (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className={className} aria-hidden="true">
        <path d="M3 13H6.2V10.8C4.4 9.9 3.4 8.3 3.4 6.4C3.4 3.9 5.4 2.2 8 2.2C10.6 2.2 12.6 3.9 12.6 6.4C12.6 8.3 11.6 9.9 9.8 10.8V13H13" />
      </svg>
    );
  }
  if (service === "tirion") {
    return (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className={className} aria-hidden="true">
        <rect x="1.5" y="2.5" width="13" height="11" rx="2" />
        <path d="M4.5 6L7 8L4.5 10" />
        <path d="M8.5 10H11.5" />
      </svg>
    );
  }
  if (service === "sonarqube") {
    return (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className={className} aria-hidden="true">
        <circle cx="8" cy="8" r="1.4" fill="currentColor" stroke="none" />
        <path d="M4.8 11.2A4.5 4.5 0 0 1 4.8 4.8" />
        <path d="M11.2 4.8A4.5 4.5 0 0 1 11.2 11.2" />
        <path d="M2.6 13.4A7.6 7.6 0 0 1 2.6 2.6" />
        <path d="M13.4 2.6A7.6 7.6 0 0 1 13.4 13.4" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className={className} aria-hidden="true">
      <rect x="2" y="2.5" width="12" height="4.5" rx="1" />
      <rect x="2" y="9" width="12" height="4.5" rx="1" />
      <circle cx="4.5" cy="4.75" r="0.8" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="11.25" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

export const NAV_ITEMS = [
  { id: "overview", label: "Overview" },
  { id: "tasks", label: "Jobs" },
  { id: "repositories", label: "Repositories" },
  { id: "verification", label: "Verification" },
  { id: "reports", label: "Morning Reports" },
  { id: "settings", label: "Settings" },
] as const;

export type ScreenId =
  | "onboarding"
  | "overview"
  | "tasks"
  | "new-task"
  | "live"
  | "repositories"
  | "task-details"
  | "verification"
  | "reports"
  | "settings";

export function StatusBadge({ status }: { status: string }) {
  const s = status.toUpperCase();
  let cls = "bg-owl-elevated text-owl-text border-owl-border";
  if (
    s === "COMPLETED" ||
    s === "VERIFIED" ||
    s.includes("PASSED") ||
    s === "ONLINE" ||
    s === "AVAILABLE" ||
    s === "CONNECTED" ||
    s === "REACHABLE"
  ) {
    cls = "bg-[#648675]/15 text-[#648675] border-[#648675]/40";
  } else if (
    s === "RUNNING" ||
    s === "READY" ||
    s === "INVESTIGATING" ||
    s === "PLANNING" ||
    s === "EXECUTING" ||
    s === "TESTING" ||
    s === "VERIFYING"
  ) {
    cls = "bg-[#793D53]/15 text-[#793D53] dark:text-[#B98B99] border-[#793D53]/40";
  } else if (
    s === "WAITING_FOR_APPROVAL" ||
    s === "AWAITING_APPROVAL" ||
    s === "PARTIALLY_VERIFIED" ||
    s === "PAUSED" ||
    s === "RECOVERING"
  ) {
    cls = "bg-[#B58A62]/15 text-[#B58A62] border-[#B58A62]/40";
  } else if (
    s === "FAILED" ||
    s === "BLOCKED" ||
    s === "INTERRUPTED" ||
    s === "OFFLINE" ||
    s === "UNREACHABLE"
  ) {
    cls = "bg-[#B76C70]/15 text-[#B76C70] border-[#B76C70]/40";
  } else if (s === "NOT_RUN" || s === "NOT RUN" || s === "PENDING" || s === "SKIPPED") {
    cls = "bg-[#8C8199]/12 text-[#8C8199] border-[#8C8199]/35";
  }

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md border font-mono text-[10px] font-medium tracking-wider uppercase transition-colors ${cls}`}
    >
      {status}
    </span>
  );
}

const STAGE_DEFS = [
  { key: "understanding", label: "Understanding", caps: ["investigator"] },
  { key: "planning", label: "Planning", caps: ["planner"] },
  { key: "working", label: "Working", caps: ["coding", "documentation", "security"] },
  { key: "testing", label: "Testing", caps: ["testing"] },
  { key: "verifying", label: "Verifying", caps: ["auditor"] },
  { key: "delivering", label: "Delivering", caps: ["supervisor"] },
] as const;

export function JobTimeline({ steps, taskState }: { steps: Array<{ capability: string; status: string }>; taskState: string }) {
  const getStageStatus = (caps: readonly string[], idx: number) => {
    const matched = steps.filter((s) => caps.includes(s.capability));
    if (matched.length === 0) {
      if (idx === 5 && taskState === "COMPLETED") return "COMPLETED";
      return "NOT_APPLICABLE";
    }
    if (matched.some((s) => s.status === "FAILED")) return "FAILED";
    if (matched.some((s) => s.status === "RUNNING")) return "RUNNING";
    if (matched.every((s) => s.status === "COMPLETED")) return "COMPLETED";
    if (matched.every((s) => s.status === "SKIPPED")) return "SKIPPED";
    return "PENDING";
  };

  return (
    <div className="owl-card p-4">
      <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-owl-muted mb-3">
        Execution Stages
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {STAGE_DEFS.map((stage, idx) => {
          const st = getStageStatus(stage.caps, idx);
          const isDone = st === "COMPLETED";
          const isActive = st === "RUNNING";
          const isFailed = st === "FAILED";
          const isSkipped = st === "SKIPPED" || st === "NOT_APPLICABLE";

          return (
            <div
              key={stage.key}
              className={`p-2.5 rounded-lg border transition-colors ${
                isActive
                  ? "border-[#793D53] bg-[#793D53]/10"
                  : isDone
                  ? "border-[#648675]/40 bg-[#648675]/10"
                  : isFailed
                  ? "border-[#B76C70]/50 bg-[#B76C70]/10"
                  : "border-owl-border bg-owl-bg/60"
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-mono text-[10px] uppercase tracking-wider text-owl-muted">
                  0{idx + 1}
                </span>
                {isDone && <Check className="w-3.5 h-3.5 text-[#648675]" />}
                {isActive && <CircleDot className="w-3.5 h-3.5 text-[#793D53] dark:text-[#B98B99]" />}
                {isFailed && <XCircle className="w-3.5 h-3.5 text-[#B76C70]" />}
                {!isDone && !isActive && !isFailed && (
                  <Clock className={`w-3.5 h-3.5 ${isSkipped ? "text-owl-muted/50" : "text-[#8C8199]"}`} />
                )}
              </div>
              <div className="text-[12px] font-semibold text-owl-text mt-1">{stage.label}</div>
              <div className="font-mono text-[10px] text-owl-muted uppercase mt-0.5">
                {st === "NOT_APPLICABLE" ? "—" : st}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function renderInlineFormatted(text: string): React.ReactNode {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={idx} className="px-1.5 py-0.5 rounded bg-owl-elevated border border-owl-border font-mono text-[11px] text-owl-text">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-owl-text">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function MorningReportView({ markdown, taskId }: { markdown: string; taskId?: string }) {
  const [rawMode, setRawMode] = React.useState(false);

  React.useEffect(() => {
    setRawMode(false);
  }, [taskId]);

  const lines = markdown.split(/\r?\n/);
  let docTitle = "OWL Morning Report";
  const meta: Array<{ key: string; value: string }> = [];
  const sections: Array<{ title: string; items: string[] }> = [];
  let current: { title: string; items: string[] } | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith("# ") && !current && meta.length === 0) {
      docTitle = line.slice(2).trim();
      continue;
    }
    if (line.startsWith("## ")) {
      current = { title: line.slice(3).trim(), items: [] };
      sections.push(current);
      continue;
    }
    if (!current && line.startsWith("- **")) {
      const m = line.match(/^- \*\*(.+?):\*\*\s*(.+)$/);
      if (m) {
        meta.push({ key: m[1].trim(), value: m[2].replace(/`/g, "").trim() });
        continue;
      }
    }
    if (current) {
      current.items.push(line.replace(/^- /, ""));
    }
  }

  return (
    <div className="space-y-5 owl-reveal">
      <div className="owl-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2.5">
          <div className="font-mono text-[10px] font-semibold tracking-widest uppercase text-[#793D53] dark:text-[#B98B99]">
            Morning Report · Engineering Handoff
          </div>
          <h2 className="text-[20px] font-bold tracking-tight text-owl-text">{docTitle}</h2>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {taskId && (
              <span className="px-2 py-0.5 rounded-md bg-owl-elevated border border-owl-border font-mono text-[10px] font-medium">
                JOB #{taskId.slice(0, 8)}
              </span>
            )}
            {meta.map((m) =>
              m.key.toLowerCase().includes("state") || m.key.toLowerCase().includes("status") ? (
                <span key={m.key} className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase">
                  <span className="text-owl-muted font-medium">{m.key}:</span>
                  <StatusBadge status={m.value} />
                </span>
              ) : (
                <span key={m.key} className="px-2 py-0.5 rounded-md bg-owl-elevated border border-owl-border font-mono text-[10px]">
                  <span className="text-owl-muted uppercase">{m.key}: </span>
                  <span className="text-owl-text font-medium">{m.value}</span>
                </span>
              )
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setRawMode((v) => !v)}
          className="owl-btn-secondary px-3 py-1.5 font-mono text-[11px] font-medium uppercase self-start"
        >
          {rawMode ? "Formatted View" : "Raw Markdown"}
        </button>
      </div>

      {rawMode ? (
        <div className="owl-card p-6">
          <pre className="whitespace-pre-wrap text-[12px] leading-relaxed font-mono text-owl-text">{markdown}</pre>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sections.map((sec) => {
            const isWide =
              sec.title.toLowerCase().includes("summary") ||
              sec.title.toLowerCase().includes("investigation") ||
              sec.title.toLowerCase().includes("failures");
            return (
              <div key={sec.title} className={`owl-card p-5 space-y-3 ${isWide ? "md:col-span-2" : ""}`}>
                <div className="flex items-center justify-between border-b border-owl-border pb-2.5">
                  <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-owl-text">
                    {sec.title}
                  </h3>
                  <span className="font-mono text-[10px] text-owl-muted">{sec.items.length} item(s)</span>
                </div>
                <ul className="space-y-2 text-[13px] text-owl-text">
                  {sec.items.map((item, idx) => {
                    const statusMatch = item.match(/\((PENDING|COMPLETED|FAILED|BLOCKED|SKIPPED)\):?$/i);
                    const cleanText = statusMatch ? item.slice(0, statusMatch.index).trim() : item;
                    return (
                      <li
                        key={idx}
                        className="flex items-start justify-between gap-3 p-2.5 rounded-lg bg-owl-bg/60 border border-owl-border"
                      >
                        <span className="leading-relaxed">{renderInlineFormatted(cleanText)}</span>
                        {statusMatch && <StatusBadge status={statusMatch[1].toUpperCase()} />}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
