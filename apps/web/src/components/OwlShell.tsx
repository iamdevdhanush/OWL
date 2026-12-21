"use client";

import React from "react";

export function OwlMark({
  className = "w-7 h-7",
  inverted = false,
}: {
  className?: string;
  inverted?: boolean;
}) {
  const cutout = inverted ? "#111111" : "#FBFBF8";
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="OWL"
    >
      {/* Owl head & feathered ear tufts with rounded body */}
      <path
        d="M5 5L11.5 9.2H20.5L27 5L28 15C28 22.8 22.8 28 16 28.5C9.2 28 4 22.8 4 15L5 5Z"
        fill="currentColor"
      />
      {/* Large round owl eyes */}
      <circle cx="10.8" cy="14.5" r="4.4" fill={cutout} />
      <circle cx="21.2" cy="14.5" r="4.4" fill={cutout} />
      {/* Signal Orange optical pupils */}
      <circle cx="10.8" cy="14.5" r="2.0" fill="#F23D00" />
      <circle cx="21.2" cy="14.5" r="2.0" fill="#F23D00" />
      {/* Central owl beak */}
      <path d="M16 17L18 20L16 22.6L14 20L16 17Z" fill={cutout} />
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
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" className={className} aria-hidden="true">
        <path d="M1.5 8H4L6 3.5L9.5 12.5L11.5 8H14.5" />
      </svg>
    );
  }
  if (service === "omega") {
    return (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" className={className} aria-hidden="true">
        <path d="M3 13H6.2V10.8C4.4 9.9 3.4 8.3 3.4 6.4C3.4 3.9 5.4 2.2 8 2.2C10.6 2.2 12.6 3.9 12.6 6.4C12.6 8.3 11.6 9.9 9.8 10.8V13H13" />
      </svg>
    );
  }
  if (service === "tirion") {
    return (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" className={className} aria-hidden="true">
        <rect x="1.5" y="2.5" width="13" height="11" />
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
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" className={className} aria-hidden="true">
      <rect x="2" y="2.5" width="12" height="4.5" />
      <rect x="2" y="9" width="12" height="4.5" />
      <circle cx="4.5" cy="4.75" r="0.8" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="11.25" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

export const NAV_ITEMS = [
  { id: "overview", label: "OVERVIEW" },
  { id: "tasks", label: "JOBS" },
  { id: "repositories", label: "REPOSITORIES" },
  { id: "verification", label: "VERIFICATION" },
  { id: "reports", label: "MORNING REPORTS" },
  { id: "settings", label: "SETTINGS" },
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
  let cls = "bg-[#EAE8E1] text-[#111111] border-[#111111]";
  if (
    s === "COMPLETED" ||
    s === "VERIFIED" ||
    s.includes("PASSED") ||
    s === "ONLINE" ||
    s === "AVAILABLE" ||
    s === "CONNECTED" ||
    s === "REACHABLE"
  ) {
    cls = "bg-[#DCFCE7] text-[#14532D] border-[#15803D]";
  } else if (
    s === "RUNNING" ||
    s === "READY" ||
    s === "INVESTIGATING" ||
    s === "PLANNING" ||
    s === "EXECUTING" ||
    s === "TESTING" ||
    s === "VERIFYING"
  ) {
    cls = "bg-[#FFEDD5] text-[#9A3412] border-[#F23D00]";
  } else if (
    s === "WAITING_FOR_APPROVAL" ||
    s === "AWAITING_APPROVAL" ||
    s === "PARTIALLY_VERIFIED" ||
    s === "PAUSED" ||
    s === "RECOVERING"
  ) {
    cls = "bg-[#FEF3C7] text-[#92400E] border-[#B45309]";
  } else if (
    s === "FAILED" ||
    s === "BLOCKED" ||
    s === "INTERRUPTED" ||
    s === "OFFLINE" ||
    s === "UNREACHABLE"
  ) {
    cls = "bg-[#FEE2E2] text-[#991B1B] border-[#DC2626]";
  }

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 border font-mono text-[10px] font-bold tracking-wider uppercase ${cls}`}
    >
      {status}
    </span>
  );
}

function renderInlineFormatted(text: string): React.ReactNode {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={idx} className="px-1.5 py-0.5 bg-[#EAE8E1] border border-[#D5D3CB] font-mono text-[11px] text-[#111111]">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-bold text-[#111111]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function MorningReportView({ markdown, taskId }: { markdown: string; taskId?: string }) {
  const [rawMode, setRawMode] = React.useState(false);

  const lines = markdown.split(/\r?\n/);
  let docTitle = "OWL MORNING REPORT";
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
    <div className="space-y-4">
      <div className="tactical-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="font-mono text-[10px] font-bold tracking-widest uppercase text-[#F23D00]">
            MORNING REPORT // ENGINEERING HANDOFF
          </div>
          <h2 className="text-[20px] font-black tracking-tight text-[#111111] uppercase">{docTitle}</h2>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {taskId && (
              <span className="px-2 py-0.5 bg-[#F2F1EC] border border-[#111111] font-mono text-[10px] font-bold">
                JOB #{taskId.slice(0, 8)}
              </span>
            )}
            {meta.map((m) =>
              m.key.toLowerCase().includes("state") || m.key.toLowerCase().includes("status") ? (
                <span key={m.key} className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase">
                  <span className="text-[#5E5E58] font-bold">{m.key}:</span>
                  <StatusBadge status={m.value} />
                </span>
              ) : (
                <span key={m.key} className="px-2 py-0.5 bg-[#F2F1EC] border border-[#111111] font-mono text-[10px]">
                  <span className="text-[#5E5E58] font-bold uppercase">{m.key}: </span>
                  <span className="text-[#111111] font-bold">{m.value}</span>
                </span>
              )
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setRawMode((v) => !v)}
          className="tactical-btn px-3 py-1.5 bg-[#F2F1EC] font-mono text-[10px] font-bold uppercase self-start"
        >
          {rawMode ? "VIEW FORMATTED REPORT" : "VIEW RAW MARKDOWN"}
        </button>
      </div>

      {rawMode ? (
        <div className="tactical-card p-6">
          <pre className="whitespace-pre-wrap text-[12px] leading-relaxed font-mono text-[#111111]">{markdown}</pre>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sections.map((sec) => {
            const isWide =
              sec.title.toLowerCase().includes("summary") || sec.title.toLowerCase().includes("outstanding");
            return (
              <div key={sec.title} className={`tactical-card p-5 space-y-3 ${isWide ? "md:col-span-2" : ""}`}>
                <div className="flex items-center justify-between border-b border-[#D5D3CB] pb-2">
                  <h3 className="font-mono text-[12px] font-black uppercase tracking-wider text-[#111111]">
                    {sec.title}
                  </h3>
                  <span className="font-mono text-[10px] text-[#5E5E58]">{sec.items.length} ITEM(S)</span>
                </div>
                <ul className="space-y-2 text-[13px] text-[#111111]">
                  {sec.items.map((item, idx) => {
                    const statusMatch = item.match(/\((PENDING|COMPLETED|FAILED|BLOCKED|SKIPPED)\):?$/i);
                    const cleanText = statusMatch ? item.slice(0, statusMatch.index).trim() : item;
                    return (
                      <li
                        key={idx}
                        className="flex items-start justify-between gap-3 p-2 bg-[#F2F1EC] border border-[#D5D3CB]"
                      >
                        <span className="leading-snug">{renderInlineFormatted(cleanText)}</span>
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
