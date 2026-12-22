"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  Download,
  Moon,
  RefreshCw,
  Sun,
} from "lucide-react";
import { API_BASE, apiFetch, getStoredToken, setStoredToken } from "@/lib/api";
import { DEMO_BANNER_TEXT, DEMO_REPO, DEMO_TASK, DEMO_TRUST_LEDGER, DEMO_VERIFICATION } from "@/lib/demoData";
import { DEMO_ARTIFACTS } from "@/lib/demoArtifacts";
import {
  JobTimeline,
  MorningReportView,
  NAV_ITEMS,
  OwlMark,
  OwlWordmark,
  ScreenId,
  ServiceIcon,
  StatusBadge,
} from "@/components/OwlShell";

type AnyObj = Record<string, any>;

function formatLocalTime(iso?: string | null): string {
  if (!iso) return "—";
  const normalized = /([zZ]|[+-]\d{2}:\d{2})$/.test(iso) ? iso : `${iso}Z`;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleTimeString();
}

function formatDuration(startIso?: string | null, endIso?: string | null): string {
  if (!startIso) return "—";
  const norm = (s: string) => (/([zZ]|[+-]\d{2}:\d{2})$/.test(s) ? s : `${s}Z`);
  const start = new Date(norm(startIso)).getTime();
  const end = endIso ? new Date(norm(endIso)).getTime() : Date.now();
  if (Number.isNaN(start) || Number.isNaN(end)) return "—";
  const sec = Math.max(0, Math.round((end - start) / 1000));
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  return min < 60 ? `${min}m ${rem}s` : `${Math.floor(min / 60)}h ${min % 60}m`;
}

export default function OwlApp() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [screen, setScreen] = useState<ScreenId>("onboarding");
  const [demoMode, setDemoMode] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AnyObj | null>(null);

  const [health, setHealth] = useState<AnyObj | null>(null);
  const [repos, setRepos] = useState<AnyObj[]>([]);
  const [tasks, setTasks] = useState<AnyObj[]>([]);
  const [approvals, setApprovals] = useState<AnyObj[]>([]);
  const [selectedTask, setSelectedTask] = useState<AnyObj | null>(null);
  const [taskEvents, setTaskEvents] = useState<AnyObj[]>([]);
  const [verification, setVerification] = useState<AnyObj | null>(null);
  const [report, setReport] = useState<AnyObj | null>(null);

  // Forms & filters
  const [authMode, setAuthMode] = useState<"login" | "register">("register");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");

  const [composerPrompt, setComposerPrompt] = useState("");
  const [composerRepoId, setComposerRepoId] = useState("");
  const [composerBranch, setComposerBranch] = useState("main");
  const [composerPerm, setComposerPerm] = useState("read_only");
  const [composerMaxDuration, setComposerMaxDuration] = useState(21600);
  const [composerRequireApproval, setComposerRequireApproval] = useState(true);
  const [taskFilter, setTaskFilter] = useState("ALL");
  const [taskSearch, setTaskSearch] = useState("");

  const [newRepoName, setNewRepoName] = useState("");
  const [newRepoPath, setNewRepoPath] = useState("");
  const [newRepoPerm, setNewRepoPerm] = useState("read_only");

  const [providerName, setProviderName] = useState("openai");
  const [modelId, setModelId] = useState("gpt-4o-mini");
  const [apiKey, setApiKey] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [busyAction, setBusyAction] = useState(false);

  useEffect(() => {
    const saved = typeof window !== "undefined" ? localStorage.getItem("owl_theme") : null;
    const initial = saved === "dark" ? "dark" : "light";
    setTheme(initial);
    document.documentElement.classList.toggle("dark", initial === "dark");
  }, []);

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    if (typeof window !== "undefined") {
      localStorage.setItem("owl_theme", next);
    }
    document.documentElement.classList.toggle("dark", next === "dark");
  }

  useEffect(() => {
    const t = getStoredToken();
    const demoActive = typeof window !== "undefined" ? localStorage.getItem("owl_demo_active") === "1" : false;
    if (t) {
      setToken(t);
      setScreen("overview");
    } else if (demoActive) {
      enterDemoMode();
    }
    loadHealth().catch((err) => {
      setStatusMessage(err instanceof Error ? err.message : "Failed to load system health.");
    });
  }, []);

  useEffect(() => {
    if (token && !demoMode) {
      refreshAll().catch((err) => {
        setStatusMessage(err instanceof Error ? err.message : "Failed to refresh workspace.");
      });
    }
  }, [token, demoMode]);

  useEffect(() => {
    if (demoMode || !token || screen !== "live" || !selectedTask?.id) return;
    if (["COMPLETED", "FAILED", "CANCELLED"].includes(selectedTask.state)) return;

    const controller = new AbortController();
    const streamEvents = async () => {
      try {
        const res = await fetch(`${API_BASE}/tasks/${selectedTask.id}/stream`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";
          for (const line of lines) {
            if (line.startsWith("data:")) {
              try {
                const parsed = JSON.parse(line.slice(5).trim());
                if (parsed.id) {
                  setTaskEvents((prev) => (prev.some((e) => e.id === parsed.id) ? prev : [...prev, parsed]));
                } else if (parsed.state) {
                  await openTask(selectedTask.id, "live");
                }
              } catch {
                // ignore malformed chunk
              }
            }
          }
        }
      } catch (err) {
        if (!(err instanceof DOMException && err.name === "AbortError")) {
          setStatusMessage(err instanceof Error ? err.message : "Live event stream disconnected.");
        }
      }
    };

    streamEvents().catch((err) => {
      setStatusMessage(err instanceof Error ? err.message : "Live event stream error.");
    });

    return () => controller.abort();
  }, [screen, selectedTask?.id, selectedTask?.state, token, demoMode]);

  async function loadHealth() {
    try {
      const h = await apiFetch<AnyObj>("/health");
      setHealth(h);
    } catch {
      setHealth(null);
    }
  }

  async function refreshAll() {
    try {
      const [meRes, repoRes, taskRes, appRes] = await Promise.all([
        apiFetch<AnyObj>("/auth/me"),
        apiFetch<AnyObj[]>("/repositories"),
        apiFetch<AnyObj[]>("/tasks"),
        apiFetch<AnyObj[]>("/approvals"),
      ]);
      setUser(meRes);
      setRepos(repoRes);
      setTasks(taskRes);
      setApprovals(appRes);
      if (repoRes.length > 0 && !composerRepoId) {
        setComposerRepoId(repoRes[0].id);
      }
      await loadHealth();
    } catch {
      // Token may be invalid
    }
  }

  function getDemoEvents() {
    return DEMO_TRUST_LEDGER.map((rec, idx) => ({
      id: rec.eventId,
      event_type: rec.eventType,
      capability: rec.actor.toLowerCase().split(" ")[0],
      message: `${rec.description} (${rec.relatedRef})`,
      created_at: new Date(Date.UTC(2026, 11, 20, 22, 42 + idx * 15)).toISOString(),
    }));
  }

  function getDemoReport() {
    const mr = DEMO_ARTIFACTS.find((a) => a.filename === "MORNING_REPORT.md") || DEMO_ARTIFACTS[DEMO_ARTIFACTS.length - 1];
    return { task_id: DEMO_TASK.id, markdown: mr.content };
  }

  function enterDemoMode() {
    if (typeof window !== "undefined") {
      localStorage.setItem("owl_demo_active", "1");
    }
    setDemoMode(true);
    setUser({ email: "demo@nexus-commerce.owl.local", name: "Nexus Commerce" });
    setRepos([DEMO_REPO]);
    setTasks([DEMO_TASK]);
    setComposerRepoId(DEMO_REPO.id);
    setSelectedTask(DEMO_TASK);
    setTaskEvents(getDemoEvents());
    setVerification(DEMO_VERIFICATION);
    setReport(getDemoReport());
    setScreen("overview");
  }

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    try {
      const endpoint = authMode === "register" ? "/auth/register" : "/auth/login";
      const body = authMode === "register" ? { email, name, password } : { email, password };
      const res = await apiFetch<AnyObj>(endpoint, { method: "POST", body: JSON.stringify(body) });
      setStoredToken(res.access_token);
      setToken(res.access_token);
      if (typeof window !== "undefined") {
        localStorage.removeItem("owl_demo_active");
      }
      setDemoMode(false);
      setUser(res.user);
      setScreen("overview");
    } catch (err: any) {
      setAuthError(err.message);
    }
  }

  function handleLogout() {
    setStoredToken(null);
    setToken(null);
    if (typeof window !== "undefined") {
      localStorage.removeItem("owl_demo_active");
    }
    setDemoMode(false);
    setUser(null);
    setScreen("onboarding");
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!composerPrompt.trim() || !composerRepoId || busyAction) return;
    if (demoMode) {
      setStatusMessage("Demo Mode is read-only. Sign in to execute real tasks.");
      return;
    }
    setBusyAction(true);
    try {
      const created = await apiFetch<AnyObj>("/tasks", {
        method: "POST",
        body: JSON.stringify({
          repository_id: composerRepoId,
          prompt: composerPrompt,
          branch: composerBranch.trim() || "main",
          permission_level: composerPerm,
          max_duration_seconds: composerMaxDuration,
          require_approval_before_modify: composerRequireApproval,
        }),
      });
      setComposerPrompt("");
      setSelectedTask(created);
      setTaskEvents([]);
      setScreen("new-task");
      refreshAll().catch(() => {});
    } catch (err: any) {
      setStatusMessage(err.message);
    } finally {
      setBusyAction(false);
    }
  }

  async function openTask(taskId: string, targetScreen: ScreenId = "live") {
    if (demoMode) {
      setSelectedTask(DEMO_TASK);
      setVerification(DEMO_VERIFICATION);
      setTaskEvents(getDemoEvents());
      setReport(getDemoReport());
      setScreen(targetScreen);
      return;
    }
    const [detail, events, ver, rep] = await Promise.all([
      apiFetch<AnyObj>(`/tasks/${taskId}`),
      apiFetch<AnyObj[]>(`/tasks/${taskId}/events`),
      apiFetch<AnyObj>(`/tasks/${taskId}/verification`),
      apiFetch<AnyObj>(`/tasks/${taskId}/report`),
    ]);
    setSelectedTask(detail);
    setTaskEvents(events);
    setVerification(ver);
    setReport(rep);
    setScreen(targetScreen);
  }

  async function controlTask(action: "start" | "pause" | "resume" | "cancel") {
    if (!selectedTask || demoMode || busyAction) return;
    setBusyAction(true);
    try {
      await apiFetch(`/tasks/${selectedTask.id}/${action}`, { method: "POST" });
      const [detail, events] = await Promise.all([
        apiFetch<AnyObj>(`/tasks/${selectedTask.id}`),
        apiFetch<AnyObj[]>(`/tasks/${selectedTask.id}/events`),
      ]);
      setSelectedTask(detail);
      setTaskEvents(events);
      setScreen("live");
      refreshAll().catch(() => {});
    } catch (err: any) {
      const msg = String(err?.message || "");
      if (action === "start" && msg.includes("Cannot start task from state")) {
        setStatusMessage("");
        await openTask(selectedTask.id, "live");
        refreshAll().catch(() => {});
      } else {
        setStatusMessage(msg);
      }
    } finally {
      setBusyAction(false);
    }
  }

  async function decideApproval(approvalId: string, decision: "APPROVED" | "REJECTED") {
    if (demoMode) return;
    await apiFetch(`/approvals/${approvalId}/decide`, {
      method: "POST",
      body: JSON.stringify({ decision, note: `Decided in UI: ${decision}` }),
    });
    if (selectedTask) {
      await openTask(selectedTask.id, "live");
    }
    await refreshAll();
  }

  async function handleConnectRepo(e: React.FormEvent) {
    e.preventDefault();
    if (demoMode) return;
    try {
      await apiFetch("/repositories", {
        method: "POST",
        body: JSON.stringify({
          name: newRepoName,
          owner_name: "local",
          source_type: "local",
          local_path: newRepoPath,
          permission_level: newRepoPerm,
        }),
      });
      setNewRepoName("");
      setNewRepoPath("");
      await refreshAll();
      setStatusMessage("Repository connected.");
    } catch (err: any) {
      setStatusMessage(err.message);
    }
  }

  async function handleSaveProvider(e: React.FormEvent) {
    e.preventDefault();
    if (demoMode) return;
    try {
      await apiFetch("/providers", {
        method: "POST",
        body: JSON.stringify({
          provider_name: providerName,
          model_id: modelId,
          api_key: apiKey,
          is_default: true,
        }),
      });
      setApiKey("");
      setStatusMessage("Provider configuration saved securely.");
    } catch (err: any) {
      setStatusMessage(err.message);
    }
  }

  // -------------------------------------------------------------------------
  // SCREEN 1: ONBOARDING
  // -------------------------------------------------------------------------
  if (screen === "onboarding") {
    return (
      <div className="min-h-screen flex flex-col bg-owl-bg text-owl-text">
        <header className="border-b border-owl-border bg-owl-surface/80 backdrop-blur-sm px-6 py-3.5">
          <div className="max-w-5xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <OwlMark className="w-6 h-6 text-owl-text" />
              <OwlWordmark className="h-[22px] w-auto text-owl-text" />
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden sm:inline-flex items-center gap-1.5 font-mono text-[11px] text-owl-muted">
                <ServiceIcon service="runner" className="w-3.5 h-3.5 text-[#648675]" />
                {health ? "Control Plane Online" : "Connecting..."}
              </span>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="owl-btn-secondary p-2"
              >
                {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </header>

        <div className="flex-1 flex flex-col justify-center items-center px-6 py-12">
          <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-12 gap-8 items-start owl-reveal">
            <div className="md:col-span-7 space-y-6">
              <div className="owl-card p-8 space-y-4">
                <div className="font-mono text-[11px] font-medium tracking-widest uppercase text-[#793D53] dark:text-[#B98B99]">
                  Autonomous Engineering Agent
                </div>
                <h1 className="text-[32px] md:text-[38px] leading-[1.1] font-bold tracking-tight text-owl-text">
                  Give OWL the night.{" "}
                  <span className="text-[#542638] dark:text-[#B98B99]">Wake up to what matters.</span>
                </h1>
                <p className="text-[15px] leading-relaxed text-owl-muted">
                  Your autonomous digital worker. Ready when you are. Assign a repository task with clear boundaries,
                  and return to verified changes and an evidence-backed morning report.
                </p>
              </div>

              <div className="owl-card p-5 space-y-3">
                <div className="font-mono text-[10px] font-semibold tracking-widest uppercase text-owl-muted">
                  System Readiness
                </div>
                <div className="grid grid-cols-2 gap-3 text-[12px]">
                  <div className="flex justify-between items-center p-2.5 owl-panel">
                    <span className="inline-flex items-center gap-2 font-mono text-[11px]">
                      <ServiceIcon service="api" className="w-3.5 h-3.5 text-owl-muted" />
                      API Control
                    </span>
                    <StatusBadge status={health ? "online" : "offline"} />
                  </div>
                  <div className="flex justify-between items-center p-2.5 owl-panel">
                    <span className="inline-flex items-center gap-2 font-mono text-[11px]">
                      <ServiceIcon service="omega" className="w-3.5 h-3.5 text-[#793D53] dark:text-[#B98B99]" />
                      Omega Runtime
                    </span>
                    <StatusBadge status={health?.diagnostics?.omega_runtime || "unknown"} />
                  </div>
                  <div className="flex justify-between items-center p-2.5 owl-panel">
                    <span className="inline-flex items-center gap-2 font-mono text-[11px]">
                      <ServiceIcon service="tirion" className="w-3.5 h-3.5 text-[#793D53] dark:text-[#B98B99]" />
                      Tirion CLI
                    </span>
                    <StatusBadge status={health?.diagnostics?.tirion_cli || "unknown"} />
                  </div>
                  <div className="flex justify-between items-center p-2.5 owl-panel">
                    <span className="inline-flex items-center gap-2 font-mono text-[11px]">
                      <ServiceIcon service="sonarqube" className="w-3.5 h-3.5 text-[#793D53] dark:text-[#B98B99]" />
                      SonarQube
                    </span>
                    <StatusBadge status={health?.diagnostics?.sonarqube_server || "unknown"} />
                  </div>
                </div>
              </div>

              <button
                onClick={enterDemoMode}
                className="owl-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 font-mono text-[12px] font-medium uppercase tracking-wider"
              >
                Explore Demo Mode
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="md:col-span-5 owl-card p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-owl-border pb-3">
                <h2 className="font-mono text-[13px] font-semibold uppercase tracking-wider">
                  {authMode === "register" ? "Create Workspace" : "Operator Sign In"}
                </h2>
                <button
                  type="button"
                  onClick={() => setAuthMode(authMode === "register" ? "login" : "register")}
                  className="font-mono text-[11px] font-medium uppercase text-[#542638] dark:text-[#B98B99] hover:underline"
                >
                  {authMode === "register" ? "Sign in →" : "Register →"}
                </button>
              </div>
              <form onSubmit={handleAuth} className="space-y-4">
                {authMode === "register" && (
                  <div>
                    <label htmlFor="auth-name" className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-owl-muted mb-1.5">
                      Name
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ada Lovelace"
                      className="owl-input w-full px-3 py-2 text-[14px]"
                    />
                  </div>
                )}
                <div>
                  <label htmlFor="auth-email" className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-owl-muted mb-1.5">
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="developer@company.com"
                    className="owl-input w-full px-3 py-2 text-[14px]"
                  />
                </div>
                <div>
                  <label htmlFor="auth-password" className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-owl-muted mb-1.5">
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="owl-input w-full px-3 py-2 text-[14px]"
                  />
                </div>
                {authError && <p className="font-mono text-[12px] text-[#B76C70]">{authError}</p>}
                <button
                  type="submit"
                  className="owl-btn-primary w-full py-2.5 px-4 font-mono text-[12px] font-semibold uppercase tracking-wider"
                >
                  {authMode === "register" ? "Initialize Workspace →" : "Sign In →"}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const filteredTasks = tasks.filter((t) => {
    const matchState = taskFilter === "ALL" || t.state === taskFilter;
    const matchSearch =
      !taskSearch.trim() ||
      t.title.toLowerCase().includes(taskSearch.toLowerCase()) ||
      t.repository_name.toLowerCase().includes(taskSearch.toLowerCase());
    return matchState && matchSearch;
  });

  const verifiedCount = tasks.filter((t) => t.verification_status === "VERIFIED").length;
  const pendingApprovalCount = approvals.filter((a) => a.status === "PENDING").length;

  return (
    <div className="min-h-screen flex flex-col bg-owl-bg text-owl-text">
      {/* UNIFIED EDITORIAL HEADER */}
      <header className="bg-owl-surface/95 backdrop-blur-sm border-b border-owl-border px-6 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <button
            onClick={() => setScreen("overview")}
            className="flex items-center gap-2.5 py-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#793D53] rounded"
          >
            <OwlMark className="w-6 h-6 text-owl-text shrink-0" />
            <OwlWordmark className="h-[22px] w-auto text-owl-text" />
          </button>

          <nav className="flex flex-wrap items-center gap-5">
            {NAV_ITEMS.map((item) => {
              const active = screen === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setScreen(item.id)}
                  className={`py-3.5 border-b-2 font-mono text-[11px] font-medium tracking-wider uppercase transition-colors flex items-center gap-1.5 ${
                    active
                      ? "border-[#542638] dark:border-[#B98B99] text-owl-text"
                      : "border-transparent text-owl-muted hover:text-owl-text"
                  }`}
                >
                  {item.label}
                  {item.id === "tasks" && pendingApprovalCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-[#542638] text-[#FBF8F4] text-[10px] font-semibold">
                      {pendingApprovalCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 font-mono text-[10px] py-2">
            {demoMode ? (
              <span
                title="Running offline with seeded Nexus Commerce data (no backend execution)"
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#B58A62]/40 bg-[#B58A62]/15 text-[#B58A62] font-medium uppercase"
              >
                DEMO MODE
              </span>
            ) : (
              <span
                title={`Runner: ${health?.diagnostics?.runner || "offline"}`}
                className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-owl-border bg-owl-bg font-medium uppercase ${
                  health?.diagnostics?.runner === "online" ? "text-[#648675]" : "text-[#B76C70]"
                }`}
              >
                <ServiceIcon service="runner" className="w-3 h-3" />
                {(health?.diagnostics?.runner || "offline").toUpperCase()}
              </span>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="owl-btn-secondary p-1.5"
            >
              {theme === "light" ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            </button>
            <button onClick={handleLogout} className="text-owl-muted hover:text-owl-text font-medium uppercase pl-1">
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8">
        {statusMessage && (
          <div className="mb-6 px-4 py-3 owl-card font-mono text-[12px] flex justify-between items-center owl-reveal">
            <span>{statusMessage}</span>
            <button onClick={() => setStatusMessage("")} className="font-semibold text-[#793D53] dark:text-[#B98B99] uppercase">
              Dismiss
            </button>
          </div>
        )}

        {/* SCREEN 2: OVERVIEW */}
        {screen === "overview" && (() => {
          const activeJobs = tasks.filter((t) =>
            ["CREATED", "UNDERSTANDING", "INVESTIGATING", "PLANNING", "READY", "RUNNING", "EXECUTING", "TESTING", "VERIFYING", "RECOVERING"].includes(t.state)
          );
          const completedJobs = tasks.filter((t) => t.state === "COMPLETED");
          const attentionJobs = tasks.filter((t) =>
            ["WAITING_FOR_APPROVAL", "AWAITING_APPROVAL", "FAILED", "BLOCKED", "INTERRUPTED"].includes(t.state)
          );
          const recentReports = tasks.filter((t) =>
            ["COMPLETED", "PARTIALLY_COMPLETED", "FAILED", "BLOCKED", "INTERRUPTED"].includes(t.state)
          );

          return (
            <div className="space-y-8 owl-reveal">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-2">
                  <div className="font-mono text-[10px] font-semibold tracking-widest uppercase text-[#793D53] dark:text-[#B98B99]">
                    {activeJobs.length > 0 ? `${activeJobs.length} active task(s)` : "Ready"} · {repos.length} repository connected
                  </div>
                  <h1 className="text-[28px] md:text-[34px] leading-[1.1] font-bold tracking-tight text-owl-text">
                    What needs to get done?
                  </h1>
                  <p className="text-[14px] text-owl-muted max-w-2xl">
                    Give OWL a task and a deadline. It plans, executes and works independently while you&apos;re away.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setScreen("repositories")}
                  className="owl-btn-secondary px-3.5 py-2 font-mono text-[11px] font-medium uppercase shrink-0 self-start md:self-auto"
                >
                  Manage Repositories ({repos.length})
                </button>
              </div>

              {/* TASK COMPOSER */}
              <form onSubmit={handleCreateTask} className="owl-beam-wrap">
                <div className="owl-beam-inner p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <label htmlFor="composer-prompt" className="font-mono text-[11px] font-semibold tracking-widest uppercase text-owl-muted">
                    New Autonomous Task
                  </label>
                  {repos.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setScreen("repositories")}
                      className="font-mono text-[11px] font-semibold uppercase text-[#542638] dark:text-[#B98B99] hover:underline"
                    >
                      + Connect repository first →
                    </button>
                  )}
                </div>
                <textarea
                  id="composer-prompt"
                  rows={3}
                  value={composerPrompt}
                  onChange={(e) => setComposerPrompt(e.target.value)}
                  placeholder="Investigate this repository, fix safe high-priority issues, run tests, and prepare a morning report."
                  className="w-full resize-none px-4 py-3 text-[14px] bg-[#FBF8F4] text-[#171416] placeholder:text-[#7A6F75] border border-[#DED5D4] rounded-lg transition-colors focus:outline-none focus:border-[#793D53] focus:ring-2 focus:ring-[#793D53]/25"
                />
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Select repository"
                      value={composerRepoId}
                      onChange={(e) => setComposerRepoId(e.target.value)}
                      className="owl-input px-3 py-2 font-mono text-[11px] font-medium"
                    >
                      <option value="">Select repository...</option>
                      {repos.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.permission_level})
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      aria-label="Workspace or base branch"
                      value={composerBranch}
                      onChange={(e) => setComposerBranch(e.target.value)}
                      placeholder="main"
                      className="owl-input w-24 px-2.5 py-2 font-mono text-[11px] font-medium"
                    />
                    <select
                      aria-label="Permission tier"
                      value={composerPerm}
                      onChange={(e) => setComposerPerm(e.target.value)}
                      className="owl-input px-3 py-2 font-mono text-[11px] font-medium"
                    >
                      <option value="read_only">Read-only (Investigate &amp; report)</option>
                      <option value="branch_modify">Branch modify (Isolated branch)</option>
                      <option value="pr_create">Pull request (Branch + PR)</option>
                    </select>
                    <select
                      aria-label="Deadline runtime budget"
                      value={composerMaxDuration}
                      onChange={(e) => setComposerMaxDuration(Number(e.target.value))}
                      className="owl-input px-3 py-2 font-mono text-[11px] font-medium"
                    >
                      <option value={1800}>Deadline: 30m</option>
                      <option value={7200}>Deadline: 2h</option>
                      <option value={21600}>Deadline: 6h (Overnight)</option>
                    </select>
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-owl-border bg-owl-bg font-mono text-[10px] font-medium uppercase cursor-pointer">
                      <input
                        type="checkbox"
                        checked={composerRequireApproval}
                        onChange={(e) => setComposerRequireApproval(e.target.checked)}
                        className="accent-[#542638]"
                      />
                      Approval gate
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={busyAction}
                    className="owl-btn-primary px-5 py-2.5 font-mono text-[12px] font-semibold uppercase tracking-wider disabled:opacity-60"
                  >
                    {busyAction ? "Creating..." : "Start a task →"}
                  </button>
                </div>
                </div>
              </form>

              {/* REAL DATABASE COUNTS */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { label: "Active Jobs", tag: "In progress", val: String(activeJobs.length), cls: "text-owl-text" },
                  { label: "Completed Jobs", tag: `${verifiedCount} verified`, val: String(completedJobs.length), cls: "text-[#648675]" },
                  { label: "Requiring Attention", tag: "Approvals / errors", val: String(attentionJobs.length + pendingApprovalCount), cls: attentionJobs.length + pendingApprovalCount > 0 ? "text-[#B58A62]" : "text-owl-text" },
                ].map((kpi) => (
                  <div key={kpi.label} className="owl-card p-5 flex flex-col justify-between min-h-[108px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-medium tracking-wider uppercase text-owl-muted">{kpi.label}</span>
                      <span className="px-2 py-0.5 rounded bg-owl-elevated border border-owl-border font-mono text-[9px] uppercase text-owl-muted">
                        {kpi.tag}
                      </span>
                    </div>
                    <div className={`font-mono text-[32px] font-bold leading-none mt-3 tabular-nums ${kpi.cls}`}>{kpi.val}</div>
                  </div>
                ))}
              </div>

              {/* ACTIVE / RECENT JOBS & MORNING REPORTS */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex items-center justify-between font-mono text-[11px] font-medium tracking-wider uppercase text-owl-muted">
                    <span>Recent Jobs ({tasks.length})</span>
                    <button onClick={() => setScreen("tasks")} className="text-[#542638] dark:text-[#B98B99] hover:underline">
                      View all →
                    </button>
                  </div>

                  {tasks.length === 0 ? (
                    <div className="owl-card p-6 space-y-3">
                      <p className="text-[14px] text-owl-muted">No tasks yet. Give OWL its first assignment above.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {tasks.slice(0, 4).map((t) => (
                        <div key={t.id} className="owl-card p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase">
                            <span className="text-owl-muted">
                              #{String(t.id).slice(0, 8)} · {t.repository_name} · {(t.current_agent || "supervisor").toUpperCase()}
                            </span>
                            <StatusBadge status={t.state} />
                          </div>
                          <h3 className="text-[15px] font-semibold text-owl-text leading-snug">{t.title}</h3>
                          <div className="font-mono text-[10px] text-owl-muted flex flex-wrap gap-4">
                            <span>Heartbeat: {formatLocalTime(t.last_heartbeat_at)}</span>
                            {t.working_branch && <span>Branch: {t.working_branch}</span>}
                            <span>Verification: {t.verification_status}</span>
                          </div>
                          <div className="flex items-center justify-between pt-2.5 border-t border-owl-border font-mono text-[11px] font-medium uppercase">
                            <button onClick={() => openTask(t.id, "live")} className="text-[#542638] dark:text-[#B98B99] hover:underline">
                              Inspect Job →
                            </button>
                            <button onClick={() => openTask(t.id, "reports")} className="text-owl-muted hover:text-owl-text">
                              Morning Report
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 space-y-3">
                  <div className="flex items-center justify-between font-mono text-[11px] font-medium tracking-wider uppercase text-owl-muted">
                    <span>Morning Reports</span>
                    <button onClick={() => setScreen("reports")} className="text-[#542638] dark:text-[#B98B99] hover:underline">
                      All reports →
                    </button>
                  </div>

                  {recentReports.length === 0 ? (
                    <div className="owl-card p-6">
                      <p className="text-[14px] text-owl-muted">Your morning reports will appear here once a job finishes.</p>
                    </div>
                  ) : (
                    <div className="owl-card divide-y divide-owl-border">
                      {recentReports.slice(0, 4).map((t) => (
                        <div key={t.id} className="p-4 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] uppercase text-owl-muted">
                              #{String(t.id).slice(0, 8)} · {t.repository_name}
                            </span>
                            <StatusBadge status={t.verification_status} />
                          </div>
                          <div className="text-[13px] font-semibold text-owl-text line-clamp-1">{t.title}</div>
                          <p className="text-[12px] text-owl-muted line-clamp-2">{t.result_summary || t.prompt}</p>
                          <button
                            onClick={() => openTask(t.id, "reports")}
                            className="font-mono text-[11px] font-medium uppercase text-[#542638] dark:text-[#B98B99] hover:underline pt-1"
                          >
                            Read Report →
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* SCREEN 3: JOBS */}
        {screen === "tasks" && (
          <div className="space-y-5 owl-reveal">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="text-[22px] font-bold tracking-tight">Jobs</h1>
              <input
                type="text"
                value={taskSearch}
                onChange={(e) => setTaskSearch(e.target.value)}
                placeholder="Search jobs or repositories..."
                className="owl-input px-3.5 py-2 font-mono text-[12px] w-72"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {["ALL", "RUNNING", "WAITING_FOR_APPROVAL", "COMPLETED", "FAILED"].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setTaskFilter(tab)}
                  className={`px-3 py-1.5 rounded-lg border font-mono text-[11px] font-medium uppercase transition-colors ${
                    taskFilter === tab
                      ? "bg-[#542638] text-[#FBF8F4] border-[#542638]"
                      : "bg-owl-surface text-owl-text border-owl-border hover:bg-owl-elevated"
                  }`}
                >
                  {tab.replaceAll("_", " ")}
                </button>
              ))}
            </div>
            <div className="owl-card divide-y divide-owl-border">
              {filteredTasks.map((t) => (
                <div key={t.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0">
                    <button
                      onClick={() => openTask(t.id, "live")}
                      className="text-[15px] font-semibold hover:text-[#542638] dark:hover:text-[#B98B99] text-left"
                    >
                      {t.title}
                    </button>
                    <p className="font-mono text-[11px] text-owl-muted mt-1">
                      #{String(t.id).slice(0, 8)} · {t.repository_name} · {(t.current_agent || "supervisor").toUpperCase()} · {t.result_summary || t.category}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={t.verification_status} />
                    <StatusBadge status={t.state} />
                    <button onClick={() => openTask(t.id, "live")} className="owl-btn-secondary px-3 py-1.5 font-mono text-[11px] uppercase">
                      Monitor →
                    </button>
                  </div>
                </div>
              ))}
              {filteredTasks.length === 0 && (
                <div className="p-8 text-center text-[13px] text-owl-muted">
                  No jobs match the selected filter.
                </div>
              )}
            </div>
          </div>
        )}

        {/* SCREEN 4: NEW TASK UNDERSTANDING */}
        {screen === "new-task" && selectedTask && (
          <div className="max-w-3xl mx-auto owl-card p-6 space-y-5 owl-reveal">
            <div className="flex items-center justify-between border-b border-owl-border pb-3">
              <h1 className="text-[18px] font-bold">Task Plan</h1>
              <StatusBadge status={selectedTask.risk_level} />
            </div>
            <div className="space-y-4 text-[14px]">
              <div>
                <span className="font-mono text-[10px] font-semibold uppercase text-owl-muted block">Objective</span>
                <p className="font-semibold mt-1">{selectedTask.understanding?.objective || selectedTask.prompt}</p>
              </div>
              <div>
                <span className="font-mono text-[10px] font-semibold uppercase text-owl-muted block">Scope</span>
                <p className="mt-1 text-owl-muted">{selectedTask.understanding?.scope}</p>
              </div>
              <div>
                <span className="font-mono text-[10px] font-semibold uppercase text-owl-muted block">Capabilities</span>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {(selectedTask.selected_capabilities || []).map((c: string) => (
                    <span key={c} className="px-2.5 py-1 rounded-md bg-owl-elevated border border-owl-border font-mono text-[11px] uppercase">
                      {c}
                    </span>
                  ))}
                </div>
              </div>
              {selectedTask.understanding?.clarification_needed && (
                <div className="p-3 rounded-lg bg-[#B58A62]/15 border border-[#B58A62]/40 text-[13px] text-[#B58A62]">
                  {selectedTask.understanding.clarification_needed}
                </div>
              )}
            </div>
            <div className="flex items-center gap-3 pt-4 border-t border-owl-border">
              <button
                onClick={() => controlTask("start")}
                disabled={busyAction}
                className="owl-btn-primary px-5 py-2 font-mono text-[12px] font-semibold uppercase disabled:opacity-60"
              >
                {busyAction ? "Starting..." : "Confirm & Start →"}
              </button>
              <button
                onClick={() => controlTask("cancel")}
                disabled={busyAction}
                className="owl-btn-secondary px-4 py-2 font-mono text-[12px] uppercase disabled:opacity-60"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* SCREEN 5: ACTIVE JOB MONITORING */}
        {screen === "live" && selectedTask && (
          <div className="space-y-5 owl-reveal">
            <div className="owl-card p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[10px] font-medium uppercase text-owl-muted">
                  JOB #{String(selectedTask.id).slice(0, 8)} · {selectedTask.repository_name} · {selectedTask.branch} · AGENT: {(selectedTask.current_agent || "supervisor").toUpperCase()}
                </div>
                <h1 className="text-[19px] md:text-[21px] font-bold tracking-tight mt-1 leading-snug break-words">
                  {selectedTask.prompt || selectedTask.title}
                </h1>
                <div className="font-mono text-[10px] text-owl-muted mt-1.5 flex flex-wrap gap-4">
                  <span>Started: {formatLocalTime(selectedTask.started_at)}</span>
                  <span>Elapsed: {formatDuration(selectedTask.started_at, selectedTask.completed_at)}</span>
                  <span>Deadline: {Math.round((selectedTask.max_duration_seconds || 21600) / 60)}m</span>
                  <span>Heartbeat: {formatLocalTime(selectedTask.last_heartbeat_at)}</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={selectedTask.state} />
                {selectedTask.state === "PLANNING" && (
                  <button onClick={() => controlTask("start")} className="owl-btn-primary px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase">
                    Start
                  </button>
                )}
                {selectedTask.state === "RUNNING" && (
                  <button onClick={() => controlTask("pause")} className="owl-btn-secondary px-3.5 py-1.5 font-mono text-[11px] uppercase">
                    Pause
                  </button>
                )}
                {selectedTask.state === "PAUSED" && (
                  <button onClick={() => controlTask("resume")} className="owl-btn-primary px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase">
                    Resume
                  </button>
                )}
                <button onClick={() => openTask(selectedTask.id, "task-details")} className="owl-btn-secondary px-3.5 py-1.5 font-mono text-[11px] uppercase">
                  Diff &amp; Ledger
                </button>
                <button onClick={() => openTask(selectedTask.id, "reports")} className="owl-btn-primary px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase">
                  Morning Report
                </button>
              </div>
            </div>

            <JobTimeline steps={selectedTask.steps || []} taskState={selectedTask.state} />

            {(selectedTask.state === "WAITING_FOR_APPROVAL" || selectedTask.state === "AWAITING_APPROVAL") && (
              <div className="p-3.5 rounded-lg bg-[#B58A62]/15 border border-[#B58A62]/40 font-mono text-[12px] text-[#B58A62]">
                OWL needs your approval before continuing this operation.
              </div>
            )}
            {(selectedTask.state === "FAILED" || selectedTask.state === "BLOCKED" || selectedTask.state === "INTERRUPTED") && (
              <div className="p-3.5 rounded-lg bg-[#B76C70]/15 border border-[#B76C70]/40 font-mono text-[12px] text-[#B76C70]">
                Execution stopped. Review the failure details and resume when ready.
              </div>
            )}
            {selectedTask.state === "COMPLETED" && (
              <div className="p-3.5 rounded-lg bg-[#648675]/15 border border-[#648675]/40 font-mono text-[12px] text-[#648675]">
                Execution completed. Review the changes and verification evidence.
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-3 owl-card p-4 space-y-3">
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-owl-muted border-b border-owl-border pb-2">
                  Workflow Steps
                </h2>
                <div className="space-y-2">
                  {(selectedTask.steps || []).map((s: AnyObj) => (
                    <div key={s.id} className="p-2.5 owl-panel text-[12px]">
                      <div className="flex justify-between items-center gap-2">
                        <span className="font-mono font-semibold uppercase text-[11px]">{s.step_order}. {s.capability}</span>
                        <StatusBadge status={s.status} />
                      </div>
                      <p className="text-owl-muted mt-1">{s.title}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6 owl-card p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-owl-border pb-2">
                  <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-owl-muted">
                    Execution Timeline &amp; Trust Ledger
                  </h2>
                  {!demoMode && (
                    <button onClick={() => openTask(selectedTask.id, "live")} className="font-mono text-[10px] uppercase text-owl-muted hover:text-owl-text flex items-center gap-1">
                      <RefreshCw className="w-3 h-3" /> Refresh
                    </button>
                  )}
                </div>
                <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
                  {taskEvents.map((ev) => (
                    <div key={ev.id} className="p-3 owl-panel text-[12px]">
                      <div className="flex justify-between font-mono text-owl-muted text-[10px] uppercase">
                        <span className="font-semibold text-owl-text">{ev.capability} · {ev.event_type}</span>
                        <span>{formatLocalTime(ev.created_at)}</span>
                      </div>
                      <p className="mt-1 text-owl-text leading-relaxed">{ev.message}</p>
                    </div>
                  ))}
                  {taskEvents.length === 0 && (
                    <p className="font-mono text-[12px] text-owl-muted py-6 text-center">Waiting for execution events...</p>
                  )}
                </div>
              </div>

              <div className="lg:col-span-3 owl-card p-4 space-y-4 text-[12px]">
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-owl-muted border-b border-owl-border pb-2">
                  Task Context
                </h2>
                <div className="space-y-2.5 font-mono text-[11px]">
                  <div className="flex justify-between"><span className="text-owl-muted">Permission</span><span className="font-semibold uppercase">{selectedTask.permission_level}</span></div>
                  <div className="flex justify-between items-center"><span className="text-owl-muted">Verification</span><StatusBadge status={selectedTask.verification_status} /></div>
                  <div className="flex justify-between"><span className="text-owl-muted">Branch</span><span className="truncate max-w-[130px] font-semibold">{selectedTask.working_branch || selectedTask.branch}</span></div>
                  <div className="flex justify-between"><span className="text-owl-muted">Files Changed</span><span className="font-semibold">{(selectedTask.file_changes || []).length}</span></div>
                </div>
                {(selectedTask.approvals || []).filter((a: AnyObj) => a.status === "PENDING").length > 0 && (
                  <div className="pt-3 border-t border-owl-border space-y-2.5">
                    <div className="font-mono text-[10px] font-semibold uppercase text-[#B58A62]">Pending Approval</div>
                    {(selectedTask.approvals || [])
                      .filter((a: AnyObj) => a.status === "PENDING")
                      .map((a: AnyObj) => (
                        <div key={a.id} className="p-3 rounded-lg bg-[#B58A62]/15 border border-[#B58A62]/40 space-y-2">
                          <div className="font-mono font-semibold uppercase text-[11px]">{a.action_type}</div>
                          <p className="text-owl-muted text-[12px]">{a.description}</p>
                          <div className="flex gap-2">
                            <button
                              onClick={() => decideApproval(a.id, "APPROVED")}
                              className="px-2.5 py-1 rounded bg-[#648675] text-[#FBF8F4] font-mono text-[10px] font-semibold uppercase"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => decideApproval(a.id, "REJECTED")}
                              className="px-2.5 py-1 rounded bg-[#B76C70] text-[#FBF8F4] font-mono text-[10px] font-semibold uppercase"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* SCREEN 6: REPOSITORIES */}
        {screen === "repositories" && (
          <div className="space-y-6 owl-reveal">
            <h1 className="text-[22px] font-bold tracking-tight">Repositories</h1>
            <form onSubmit={handleConnectRepo} className="owl-card p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div>
                <label htmlFor="repo-name" className="block font-mono text-[10px] font-semibold uppercase text-owl-muted mb-1">Repository Name</label>
                <input id="repo-name" required value={newRepoName} onChange={(e) => setNewRepoName(e.target.value)} placeholder="sample-repo" className="owl-input w-full px-3 py-2 text-[13px]" />
              </div>
              <div>
                <label htmlFor="repo-local-path" className="block font-mono text-[10px] font-semibold uppercase text-owl-muted mb-1">Local Path</label>
                <input id="repo-local-path" required value={newRepoPath} onChange={(e) => setNewRepoPath(e.target.value)} placeholder="D:\OWL\packages\sample-repo" className="owl-input w-full px-3 py-2 text-[13px]" />
              </div>
              <div>
                <label htmlFor="repo-permission" className="block font-mono text-[10px] font-semibold uppercase text-owl-muted mb-1">Permission Level</label>
                <select id="repo-permission" value={newRepoPerm} onChange={(e) => setNewRepoPerm(e.target.value)} className="owl-input w-full px-3 py-2 text-[13px]">
                  <option value="read_only">read_only</option>
                  <option value="branch_modify">branch_modify</option>
                  <option value="pr_create">pr_create</option>
                </select>
              </div>
              <button type="submit" className="owl-btn-primary px-4 py-2 font-mono text-[11px] font-semibold uppercase">
                Connect Repository →
              </button>
            </form>

            <div className="owl-card divide-y divide-owl-border">
              {repos.map((r) => (
                <div key={r.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-mono text-[14px] font-semibold">{r.owner_name}/{r.name}</div>
                    <div className="font-mono text-[11px] text-owl-muted mt-0.5">{r.local_path || r.remote_url} · Branch: {r.default_branch}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={r.permission_level} />
                    <StatusBadge status={r.connection_status} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SCREEN 7: TASK DETAILS */}
        {screen === "task-details" && selectedTask && (
          <div className="space-y-6 owl-reveal">
            <div className="owl-card p-5 flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-[19px] md:text-[21px] font-bold tracking-tight leading-snug break-words flex-1 min-w-0">
                {selectedTask.prompt || selectedTask.title}
              </h1>
              <div className="flex gap-2">
                <StatusBadge status={selectedTask.verification_status} />
                <StatusBadge status={selectedTask.state} />
              </div>
            </div>
            <div className="owl-card p-5 space-y-4">
              <h2 className="font-mono text-[12px] font-semibold uppercase tracking-wider text-owl-muted">Trust Ledger &amp; Diffs</h2>
              <p className="font-mono text-[12px] text-owl-muted">
                Checkpoints recorded: {(selectedTask.checkpoints || []).length} · Files changed: {(selectedTask.file_changes || []).length}
              </p>
              {(selectedTask.file_changes || []).map((fc: AnyObj) => (
                <div key={fc.id} className="p-4 rounded-lg bg-[#171416] text-[#F4F0EB] border border-owl-border text-[12px]">
                  <div className="font-mono font-semibold text-[#B98B99]">{fc.file_path} ({fc.change_type})</div>
                  <pre className="mt-2 overflow-x-auto font-mono text-[11px] leading-relaxed">{fc.diff_text}</pre>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SCREEN 8: VERIFICATION */}
        {screen === "verification" && (
          <div className="space-y-6 owl-reveal">
            <h1 className="text-[22px] font-bold tracking-tight">Verification Evidence</h1>
            {!verification ? (
              <div className="owl-card p-6 font-mono text-[12px] text-owl-muted">
                Select a job to inspect its test and SonarQube verification evidence.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="owl-card p-5 space-y-3">
                  <div className="flex justify-between items-center border-b border-owl-border pb-2.5">
                    <h2 className="font-mono text-[12px] font-semibold uppercase tracking-wider">Test Suites</h2>
                    <StatusBadge
                      status={
                        !(verification.tests || []).length
                          ? "NOT RUN"
                          : (verification.tests || []).some((t: AnyObj) => t.failed > 0 || (t.exit_code !== null && t.exit_code !== 0))
                          ? "FAILED"
                          : "PASSED"
                      }
                    />
                  </div>
                  {(verification.tests || []).map((t: AnyObj) => (
                    <div key={t.id} className="p-3 owl-panel text-[13px] space-y-1">
                      <div className="font-mono font-semibold">{t.framework} (`{t.command}`)</div>
                      <div className="font-mono text-[11px] text-owl-muted">
                        Passed: {t.passed} · Failed: {t.failed} · Skipped: {t.skipped} · Exit: {t.exit_code}
                      </div>
                    </div>
                  ))}
                  {(verification.tests || []).length === 0 && <p className="font-mono text-[12px] text-owl-muted">No test runs recorded (NOT RUN).</p>}
                </div>

                <div className="owl-card p-5 space-y-3">
                  <div className="flex justify-between items-center border-b border-owl-border pb-2.5">
                    <h2 className="font-mono text-[12px] font-semibold uppercase tracking-wider">SonarQube Analysis</h2>
                    <StatusBadge
                      status={
                        !(verification.sonarqube || []).length
                          ? "NOT RUN"
                          : (verification.sonarqube || [])[0].status
                      }
                    />
                  </div>
                  {(verification.sonarqube || []).map((s: AnyObj) => (
                    <div key={s.id} className="p-3 owl-panel text-[13px] space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="font-mono font-semibold">{s.project_key}</span>
                        <StatusBadge status={s.status} />
                      </div>
                      <div className="font-mono text-[11px] text-owl-muted">
                        Gate: {s.quality_gate_status} · Bugs: {s.bugs} · Vulns: {s.vulnerabilities} · Smells: {s.code_smells}
                      </div>
                    </div>
                  ))}
                  {(verification.sonarqube || []).length === 0 && <p className="font-mono text-[12px] text-owl-muted">No SonarQube scans recorded (NOT RUN).</p>}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SCREEN 9: MORNING REPORT */}
        {screen === "reports" && (
          <div className="space-y-6 owl-reveal">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-[22px] font-bold tracking-tight">Morning Reports</h1>
              <div className="flex flex-wrap items-center gap-2">
                {tasks.length > 0 && (
                  <select
                    aria-label="Select job report"
                    value={report?.task_id || selectedTask?.id || ""}
                    onChange={(e) => {
                      if (e.target.value) openTask(e.target.value, "reports");
                    }}
                    className="owl-input px-3 py-1.5 font-mono text-[11px] font-medium"
                  >
                    <option value="">Select job...</option>
                    {tasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        #{t.id.slice(0, 8)} — {t.title} ({t.state})
                      </option>
                    ))}
                  </select>
                )}
                {report?.markdown && (
                  <button
                    onClick={() => {
                      const blob = new Blob([report.markdown], { type: "text/markdown" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `owl-report-${report.task_id}.md`;
                      a.click();
                    }}
                    className="owl-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] font-medium uppercase"
                  >
                    <Download className="w-3.5 h-3.5" /> Export Markdown
                  </button>
                )}
              </div>
            </div>
            {report?.markdown ? (
              <MorningReportView markdown={report.markdown} taskId={report.task_id} />
            ) : (
              <div className="owl-card p-6">
                <p className="text-[14px] text-owl-muted">Your morning reports will appear here once a job finishes.</p>
              </div>
            )}
          </div>
        )}

        {/* SCREEN 10: SETTINGS */}
        {screen === "settings" && (
          <div className="space-y-6 max-w-3xl owl-reveal">
            <h1 className="text-[22px] font-bold tracking-tight">Settings</h1>
            <form onSubmit={handleSaveProvider} className="owl-card p-5 space-y-4">
              <h2 className="font-mono text-[12px] font-semibold uppercase tracking-wider text-owl-muted">AI Model Provider</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <select aria-label="AI Provider" value={providerName} onChange={(e) => setProviderName(e.target.value)} className="owl-input px-3 py-2 font-mono text-[12px]">
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic</option>
                  <option value="ollama">Ollama (Local)</option>
                </select>
                <input aria-label="Model ID" value={modelId} onChange={(e) => setModelId(e.target.value)} placeholder="gpt-4o-mini" className="owl-input px-3 py-2 font-mono text-[12px]" />
                <input aria-label="Provider API Key" type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="API Key (encrypted at rest)" className="owl-input px-3 py-2 font-mono text-[12px]" />
              </div>
              <button type="submit" className="owl-btn-primary px-4 py-2 font-mono text-[11px] font-semibold uppercase">
                Save Provider →
              </button>
            </form>

            <div className="owl-card p-5 space-y-2.5 font-mono text-[12px]">
              <h2 className="text-[12px] font-semibold uppercase tracking-wider text-owl-muted mb-2">Integrations Health</h2>
              <div className="flex justify-between items-center"><span>Omega Runtime</span><StatusBadge status={health?.diagnostics?.omega_runtime || "unknown"} /></div>
              <div className="flex justify-between items-center"><span>Tirion CLI</span><StatusBadge status={health?.diagnostics?.tirion_cli || "unknown"} /></div>
              <div className="flex justify-between items-center"><span>SonarQube Server</span><StatusBadge status={health?.diagnostics?.sonarqube_server || "unknown"} /></div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
