"use client";

import React from "react";

export function OwlMark({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-label="OWL"
    >
      <path d="M5 7l2.5 2h9L19 7v8a7 7 0 0 1-14 0V7z" />
      <circle cx="9.25" cy="12" r="1.5" />
      <circle cx="14.75" cy="12" r="1.5" />
      <path d="M11 15l1 1.5 1-1.5" />
    </svg>
  );
}

export const NAV_ITEMS = [
  { id: "overview", label: "Overview" },
  { id: "tasks", label: "Tasks" },
  { id: "repositories", label: "Repositories" },
  { id: "verification", label: "Verification" },
  { id: "reports", label: "Reports" },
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
  let cls = "bg-owl-secondary text-owl-muted border-owl-border";
  if (s === "COMPLETED" || s === "VERIFIED" || s.includes("PASSED") || s === "ONLINE" || s === "AVAILABLE" || s === "CONNECTED" || s === "REACHABLE") {
    cls = "bg-[#EEF6F1] text-owl-success border-[#CFE5D8]";
  } else if (s === "RUNNING" || s === "READY" || s === "PLANNING" || s === "VERIFYING") {
    cls = "bg-[#FBF3EF] text-owl-accent border-[#EED3C7]";
  } else if (s === "WAITING_FOR_APPROVAL" || s === "PARTIALLY_VERIFIED" || s === "PAUSED" || s === "RECOVERING") {
    cls = "bg-[#FBF6EC] text-owl-warning border-[#EEDDBB]";
  } else if (s === "FAILED" || s === "BLOCKED" || s === "OFFLINE" || s === "UNREACHABLE") {
    cls = "bg-[#FBF0F0] text-owl-error border-[#EED0CF]";
  }

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${cls}`}>
      {status}
    </span>
  );
}

