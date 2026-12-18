"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  FolderGit2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Settings as SettingsIcon,
  Shield,
  Square,
  Terminal,
} from "lucide-react";
import { API_BASE, apiFetch, getStoredToken, setStoredToken } from "@/lib/api";
import { DEMO_BANNER_TEXT, DEMO_REPO, DEMO_TASK, DEMO_VERIFICATION } from "@/lib/demoData";
import { NAV_ITEMS, OwlMark, ScreenId, StatusBadge } from "@/components/OwlShell";

type AnyObj = Record<string, any>;

export default function OwlApp() {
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
  const [composerPerm, setComposerPerm] = useState("read_only");
  const [taskFilter, setTaskFilter] = useState("ALL");
  const [taskSearch, setTaskSearch] = useState("");

  const [newRepoName, setNewRepoName] = useState("");
  const [newRepoPath, setNewRepoPath] = useState("");
  const [newRepoPerm, setNewRepoPerm] = useState("read_only");

  const [providerName, setProviderName] = useState("openai");
  const [modelId, setModelId] = useState("gpt-4o-mini");
  const [apiKey, setApiKey] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  useEffect(() => {
    const t = getStoredToken();
    if (t) {
      setToken(t);
      setScreen("overview");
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

  function enterDemoMode() {
    setDemoMode(true);
    setUser({ email: "demo@owl.local", name: "Demo Developer" });
    setRepos([DEMO_REPO]);
    setTasks([DEMO_TASK]);
    setComposerRepoId(DEMO_REPO.id);
    setSelectedTask(DEMO_TASK);
    setVerification(DEMO_VERIFICATION);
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
    setDemoMode(false);
    setUser(null);
    setScreen("onboarding");
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!composerPrompt.trim() || !composerRepoId) return;
    if (demoMode) {
      setStatusMessage("Demo Mode is read-only. Sign in to execute real tasks.");
      return;
    }
    try {
      const created = await apiFetch<AnyObj>("/tasks", {
        method: "POST",
        body: JSON.stringify({
          repository_id: composerRepoId,
          prompt: composerPrompt,
          permission_level: composerPerm,
        }),
      });
      setComposerPrompt("");
      await refreshAll();
      await openTask(created.id, "new-task");
    } catch (err: any) {
      setStatusMessage(err.message);
    }
  }

  async function openTask(taskId: string, targetScreen: ScreenId = "live") {
    if (demoMode) {
      setSelectedTask(DEMO_TASK);
      setVerification(DEMO_VERIFICATION);
      setTaskEvents([
        { id: "e1", event_type: "task_created", capability: "planner", message: "[DEMO] Planned 5-step workflow", created_at: DEMO_TASK.created_at },
        { id: "e2", event_type: "step_completed", capability: "testing", message: "[DEMO] pytest: 4 passed, 0 failed", created_at: DEMO_TASK.created_at },
      ]);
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
    if (!selectedTask || demoMode) return;
    await apiFetch(`/tasks/${selectedTask.id}/${action}`, { method: "POST" });
    await openTask(selectedTask.id, "live");
    await refreshAll();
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
      <div className="min-h-screen bg-owl-bg flex flex-col justify-center items-center px-6 py-12">
        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          <div className="space-y-6 pt-4">
            <div className="flex items-center gap-2.5 text-owl-text">
              <OwlMark className="w-7 h-7 text-owl-accent" />
              <span className="text-lg font-semibold tracking-tight">OWL</span>
            </div>
            <div className="space-y-3">
              <h1 className="text-[30px] leading-tight font-semibold tracking-tight text-owl-text">
                Your development team doesn&apos;t clock out.
              </h1>
              <p className="text-[15px] leading-relaxed text-owl-muted">
                Delegate development work. Track execution. Verify every result.
              </p>
            </div>
            <div className="bg-owl-surface border border-owl-border rounded-lg p-5 space-y-3">
              <div className="text-[13px] font-medium text-owl-text">System Readiness</div>
              <div className="grid grid-cols-2 gap-2 text-[12px]">
                <div className="flex justify-between">
                  <span className="text-owl-muted">API Control Plane</span>
                  <StatusBadge status={health ? "online" : "offline"} />
                </div>
                <div className="flex justify-between">
                  <span className="text-owl-muted">Omega Runtime</span>
                  <StatusBadge status={health?.diagnostics?.omega_runtime || "unknown"} />
                </div>
                <div className="flex justify-between">
                  <span className="text-owl-muted">Tirion CLI</span>
                  <StatusBadge status={health?.diagnostics?.tirion_cli || "unknown"} />
                </div>
                <div className="flex justify-between">
                  <span className="text-owl-muted">SonarQube</span>
                  <StatusBadge status={health?.diagnostics?.sonarqube_server || "unknown"} />
                </div>
              </div>
            </div>
            <button
              onClick={enterDemoMode}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-owl-border bg-owl-surface text-[13px] font-medium text-owl-text hover:bg-owl-secondary transition-colors"
            >
              Explore demo
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-owl-surface border border-owl-border rounded-lg p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-owl-border pb-3">
              <h2 className="text-[17px] font-semibold">
                {authMode === "register" ? "Get started" : "Sign in"}
              </h2>
              <button
                type="button"
                onClick={() => setAuthMode(authMode === "register" ? "login" : "register")}
                className="text-[12px] text-owl-accent hover:underline"
              >
                {authMode === "register" ? "Already have an account?" : "Create account"}
              </button>
            </div>
            <form onSubmit={handleAuth} className="space-y-4">
              {authMode === "register" && (
                <div>
                  <label htmlFor="auth-name" className="block text-[12px] font-medium text-owl-muted mb-1">Name</label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ada Lovelace"
                    className="w-full px-3 py-2 text-[14px] bg-owl-bg border border-owl-border rounded-md focus:outline-none focus:border-owl-accent"
                  />
                </div>
              )}
              <div>
                <label htmlFor="auth-email" className="block text-[12px] font-medium text-owl-muted mb-1">Email</label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="developer@company.com"
                  className="w-full px-3 py-2 text-[14px] bg-owl-bg border border-owl-border rounded-md focus:outline-none focus:border-owl-accent"
                />
              </div>
              <div>
                <label htmlFor="auth-password" className="block text-[12px] font-medium text-owl-muted mb-1">Password</label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full px-3 py-2 text-[14px] bg-owl-bg border border-owl-border rounded-md focus:outline-none focus:border-owl-accent"
                />
              </div>
              {authError && <p className="text-[12px] text-owl-error">{authError}</p>}
              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-md bg-owl-accent text-white text-[14px] font-medium hover:opacity-95 transition-opacity"
              >
                {authMode === "register" ? "Get started" : "Sign in"}
              </button>
            </form>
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

  // -------------------------------------------------------------------------
  // AUTHENTICATED / DEMO SHELL
  // -------------------------------------------------------------------------
  return (
    <div className="min-h-screen bg-owl-bg flex flex-col">
      {demoMode && (
        <div className="bg-[#FBF6EC] border-b border-[#EEDDBB] px-6 py-2 text-[12px] text-owl-warning flex items-center justify-between">
          <span>{DEMO_BANNER_TEXT}</span>
          <button onClick={handleLogout} className="underline font-medium">
            Exit Demo
          </button>
        </div>
      )}

      <header className="bg-owl-surface border-b border-owl-border px-6 h-14 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-8">
          <button onClick={() => setScreen("overview")} className="flex items-center gap-2 text-owl-text">
            <OwlMark className="w-5 h-5 text-owl-accent" />
            <span className="font-semibold text-[15px] tracking-tight">OWL</span>
          </button>
          <nav className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const active = screen === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setScreen(item.id)}
                  className={`px-3 py-1.5 rounded-md text-[13px] font-medium transition-colors ${
                    active ? "bg-owl-secondary text-owl-text" : "text-owl-muted hover:text-owl-text"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
        <div className="flex items-center gap-4 text-[12px]">
          <div className="flex items-center gap-1.5">
            <span className="text-owl-muted">Runner:</span>
            <StatusBadge status={health?.diagnostics?.runner || "offline"} />
          </div>
          <span className="text-owl-muted hidden sm:inline">{user?.email}</span>
          <button onClick={handleLogout} className="text-owl-muted hover:text-owl-text">
            Sign out
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8">
        {statusMessage && (
          <div className="mb-6 px-4 py-2.5 bg-owl-surface border border-owl-border rounded-md text-[13px] flex justify-between items-center">
            <span>{statusMessage}</span>
            <button onClick={() => setStatusMessage("")} className="text-owl-muted text-[12px]">
              Dismiss
            </button>
          </div>
        )}

        {/* SCREEN 2: MAIN DASHBOARD */}
        {screen === "overview" && (
          <div className="space-y-8">
            <div>
              <h1 className="text-[28px] font-semibold tracking-tight">Good morning.</h1>
              <p className="text-[14px] text-owl-muted mt-1">
                Here&apos;s what your development team has been working on.
              </p>
            </div>

            <form onSubmit={handleCreateTask} className="bg-owl-surface border border-owl-border rounded-lg p-5 space-y-4">
              <textarea
                rows={3}
                value={composerPrompt}
                onChange={(e) => setComposerPrompt(e.target.value)}
                placeholder="What would you like OWL to take care of?"
                className="w-full resize-none bg-transparent text-[15px] placeholder:text-owl-muted focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-owl-border">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={composerRepoId}
                    onChange={(e) => setComposerRepoId(e.target.value)}
                    className="px-2.5 py-1.5 text-[12px] bg-owl-bg border border-owl-border rounded-md"
                  >
                    <option value="">Select repository...</option>
                    {repos.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.permission_level})
                      </option>
                    ))}
                  </select>
                  <select
                    value={composerPerm}
                    onChange={(e) => setComposerPerm(e.target.value)}
                    className="px-2.5 py-1.5 text-[12px] bg-owl-bg border border-owl-border rounded-md"
                  >
                    <option value="read_only">Read-only</option>
                    <option value="branch_modify">Branch modify</option>
                    <option value="pr_create">Pull request</option>
                  </select>
                  {["Investigate failing tests.", "Review my repository.", "Improve documentation."].map((ex) => (
                    <button
                      type="button"
                      key={ex}
                      onClick={() => setComposerPrompt(ex)}
                      className="px-2.5 py-1 text-[11px] bg-owl-secondary text-owl-muted hover:text-owl-text rounded"
                    >
                      {ex}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-md bg-owl-accent text-white text-[13px] font-medium hover:opacity-95"
                >
                  Assign to OWL
                </button>
              </div>
            </form>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-owl-surface border border-owl-border rounded-lg p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-[16px] font-semibold">Active & Recent Tasks</h2>
                  <button onClick={() => setScreen("tasks")} className="text-[12px] text-owl-accent hover:underline">
                    View all
                  </button>
                </div>
                {tasks.length === 0 ? (
                  <p className="text-[13px] text-owl-muted py-6">No tasks yet. Connect a repository and assign a task above.</p>
                ) : (
                  <div className="divide-y divide-owl-border">
                    {tasks.slice(0, 5).map((t) => (
                      <div key={t.id} className="py-3 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <button
                            onClick={() => openTask(t.id, "live")}
                            className="text-[14px] font-medium text-owl-text hover:text-owl-accent truncate block text-left"
                          >
                            {t.title}
                          </button>
                          <div className="text-[12px] text-owl-muted mt-0.5">
                            {t.repository_name} · {(t.selected_capabilities || []).join(", ")}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <StatusBadge status={t.verification_status} />
                          <StatusBadge status={t.state} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-owl-surface border border-owl-border rounded-lg p-5 space-y-3">
                <h2 className="text-[16px] font-semibold">System Readiness</h2>
                <div className="space-y-2.5 text-[13px]">
                  {[
                    ["Runner", health?.diagnostics?.runner || "offline"],
                    ["Omega Runtime", health?.diagnostics?.omega_runtime || "unknown"],
                    ["Tirion CLI", health?.diagnostics?.tirion_cli || "unknown"],
                    ["SonarQube", health?.diagnostics?.sonarqube_server || "unknown"],
                    ["Model Provider", health?.diagnostics?.model_provider || "unknown"],
                  ].map(([label, st]) => (
                    <div key={label} className="flex items-center justify-between">
                      <span className="text-owl-muted">{label}</span>
                      <StatusBadge status={st} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SCREEN 3: TASKS */}
        {screen === "tasks" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="text-[24px] font-semibold">Tasks</h1>
              <input
                type="text"
                value={taskSearch}
                onChange={(e) => setTaskSearch(e.target.value)}
                placeholder="Search tasks or repositories..."
                className="px-3 py-1.5 text-[13px] bg-owl-surface border border-owl-border rounded-md w-64"
              />
            </div>
            <div className="flex gap-2 border-b border-owl-border pb-2">
              {["ALL", "RUNNING", "WAITING_FOR_APPROVAL", "COMPLETED", "FAILED"].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setTaskFilter(tab)}
                  className={`px-3 py-1 rounded text-[12px] font-medium ${
                    taskFilter === tab ? "bg-owl-accent text-white" : "text-owl-muted hover:text-owl-text"
                  }`}
                >
                  {tab.replaceAll("_", " ")}
                </button>
              ))}
            </div>
            <div className="bg-owl-surface border border-owl-border rounded-lg divide-y divide-owl-border">
              {filteredTasks.map((t) => (
                <div key={t.id} className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <button
                      onClick={() => openTask(t.id, "task-details")}
                      className="text-[14px] font-medium hover:text-owl-accent text-left"
                    >
                      {t.title}
                    </button>
                    <p className="text-[12px] text-owl-muted mt-0.5">
                      {t.repository_name} · {t.result_summary || t.category}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={t.verification_status} />
                    <StatusBadge status={t.state} />
                    <button
                      onClick={() => openTask(t.id, "live")}
                      className="px-2.5 py-1 text-[12px] border border-owl-border rounded hover:bg-owl-secondary"
                    >
                      Workspace
                    </button>
                  </div>
                </div>
              ))}
              {filteredTasks.length === 0 && (
                <div className="p-8 text-center text-[13px] text-owl-muted">No matching tasks found.</div>
              )}
            </div>
          </div>
        )}

        {/* SCREEN 4: NEW TASK UNDERSTANDING */}
        {screen === "new-task" && selectedTask && (
          <div className="max-w-3xl mx-auto bg-owl-surface border border-owl-border rounded-lg p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h1 className="text-[20px] font-semibold">What OWL understood</h1>
              <StatusBadge status={selectedTask.risk_level} />
            </div>
            <div className="space-y-3 text-[14px]">
              <div>
                <span className="text-[12px] text-owl-muted block">Objective</span>
                <p className="font-medium">{selectedTask.understanding?.objective || selectedTask.prompt}</p>
              </div>
              <div>
                <span className="text-[12px] text-owl-muted block">Scope</span>
                <p>{selectedTask.understanding?.scope}</p>
              </div>
              <div>
                <span className="text-[12px] text-owl-muted block">Required capabilities</span>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {(selectedTask.selected_capabilities || []).map((c: string) => (
                    <span key={c} className="px-2 py-0.5 bg-owl-secondary rounded text-[12px]">
                      {c}
                    </span>
                  ))}
                </div>
              </div>
              {selectedTask.understanding?.clarification_needed && (
                <div className="p-3 bg-[#FBF6EC] border border-[#EEDDBB] rounded text-[13px] text-owl-warning">
                  {selectedTask.understanding.clarification_needed}
                </div>
              )}
            </div>
            <div className="flex items-center gap-3 pt-4 border-t border-owl-border">
              <button
                onClick={() => controlTask("start")}
                className="px-4 py-2 rounded-md bg-owl-accent text-white text-[13px] font-medium"
              >
                Start task
              </button>
              <button
                onClick={() => controlTask("cancel")}
                className="px-4 py-2 rounded-md border border-owl-border text-[13px]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* SCREEN 5: LIVE WORKSPACE */}
        {screen === "live" && selectedTask && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-[20px] font-semibold">{selectedTask.title}</h1>
                <p className="text-[12px] text-owl-muted">{selectedTask.repository_name} · {selectedTask.branch}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={selectedTask.state} />
                {selectedTask.state === "PLANNING" && (
                  <button onClick={() => controlTask("start")} className="px-3 py-1.5 bg-owl-accent text-white rounded text-[12px]">
                    Start
                  </button>
                )}
                {selectedTask.state === "RUNNING" && (
                  <button onClick={() => controlTask("pause")} className="px-3 py-1.5 border border-owl-border rounded text-[12px]">
                    Pause
                  </button>
                )}
                {selectedTask.state === "PAUSED" && (
                  <button onClick={() => controlTask("resume")} className="px-3 py-1.5 bg-owl-accent text-white rounded text-[12px]">
                    Resume
                  </button>
                )}
                <button onClick={() => openTask(selectedTask.id, "task-details")} className="px-3 py-1.5 border border-owl-border rounded text-[12px]">
                  Full Details
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left: Workflow Plan */}
              <div className="lg:col-span-3 bg-owl-surface border border-owl-border rounded-lg p-4 space-y-3">
                <h2 className="text-[13px] font-semibold">Workflow</h2>
                <div className="space-y-2.5">
                  {(selectedTask.steps || []).map((s: AnyObj) => (
                    <div key={s.id} className="p-2 rounded bg-owl-bg border border-owl-border text-[12px]">
                      <div className="flex justify-between items-center gap-2">
                        <span className="font-medium">{s.step_order}. {s.capability}</span>
                        <StatusBadge status={s.status} />
                      </div>
                      <p className="text-owl-muted mt-1">{s.title}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Center: Agent Activity & Live Event Stream */}
              <div className="lg:col-span-6 bg-owl-surface border border-owl-border rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-[13px] font-semibold">Agent Activity & Trust Ledger Stream</h2>
                  {!demoMode && (
                    <button onClick={() => openTask(selectedTask.id, "live")} className="text-[12px] text-owl-muted hover:text-owl-text flex items-center gap-1">
                      <RefreshCw className="w-3 h-3" /> Refresh
                    </button>
                  )}
                </div>
                <div className="space-y-2 max-h-[460px] overflow-y-auto">
                  {taskEvents.map((ev) => (
                    <div key={ev.id} className="p-2.5 rounded border border-owl-border bg-owl-bg text-[12px]">
                      <div className="flex justify-between text-owl-muted text-[11px]">
                        <span className="font-medium text-owl-text">{ev.capability} · {ev.event_type}</span>
                        <span>{new Date(ev.created_at).toLocaleTimeString()}</span>
                      </div>
                      <p className="mt-1 text-owl-text">{ev.message}</p>
                    </div>
                  ))}
                  {taskEvents.length === 0 && (
                    <p className="text-[13px] text-owl-muted py-6 text-center">Waiting for runner events...</p>
                  )}
                </div>
              </div>

              {/* Right: Task Context & Approvals */}
              <div className="lg:col-span-3 bg-owl-surface border border-owl-border rounded-lg p-4 space-y-4 text-[12px]">
                <h2 className="text-[13px] font-semibold">Task Context</h2>
                <div className="space-y-2">
                  <div className="flex justify-between"><span className="text-owl-muted">Permission</span><span>{selectedTask.permission_level}</span></div>
                  <div className="flex justify-between"><span className="text-owl-muted">Verification</span><StatusBadge status={selectedTask.verification_status} /></div>
                  <div className="flex justify-between"><span className="text-owl-muted">Working branch</span><span className="truncate max-w-[130px]">{selectedTask.working_branch}</span></div>
                  <div className="flex justify-between"><span className="text-owl-muted">Files changed</span><span>{(selectedTask.file_changes || []).length}</span></div>
                </div>
                {(selectedTask.approvals || []).filter((a: AnyObj) => a.status === "PENDING").length > 0 && (
                  <div className="pt-3 border-t border-owl-border space-y-2">
                    <div className="font-semibold text-owl-warning">Pending Approval</div>
                    {(selectedTask.approvals || [])
                      .filter((a: AnyObj) => a.status === "PENDING")
                      .map((a: AnyObj) => (
                        <div key={a.id} className="p-2.5 rounded bg-[#FBF6EC] border border-[#EEDDBB] space-y-2">
                          <div className="font-medium">{a.action_type}</div>
                          <p className="text-owl-muted">{a.description}</p>
                          <div className="flex gap-2">
                            <button
                              onClick={() => decideApproval(a.id, "APPROVED")}
                              className="px-2.5 py-1 rounded bg-owl-success text-white text-[11px] font-medium"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => decideApproval(a.id, "REJECTED")}
                              className="px-2.5 py-1 rounded bg-owl-error text-white text-[11px] font-medium"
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
          <div className="space-y-6">
            <h1 className="text-[24px] font-semibold">Repositories</h1>
            <form onSubmit={handleConnectRepo} className="bg-owl-surface border border-owl-border rounded-lg p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div>
                <label htmlFor="repo-name" className="block text-[12px] text-owl-muted mb-1">Repository Name</label>
                <input id="repo-name" required value={newRepoName} onChange={(e) => setNewRepoName(e.target.value)} placeholder="sample-repo" className="w-full px-3 py-1.5 text-[13px] bg-owl-bg border border-owl-border rounded-md" />
              </div>
              <div>
                <label htmlFor="repo-local-path" className="block text-[12px] text-owl-muted mb-1">Local Path</label>
                <input id="repo-local-path" required value={newRepoPath} onChange={(e) => setNewRepoPath(e.target.value)} placeholder="D:\OWL\packages\sample-repo" className="w-full px-3 py-1.5 text-[13px] bg-owl-bg border border-owl-border rounded-md" />
              </div>
              <div>
                <label htmlFor="repo-permission" className="block text-[12px] text-owl-muted mb-1">Permission Level</label>
                <select id="repo-permission" value={newRepoPerm} onChange={(e) => setNewRepoPerm(e.target.value)} className="w-full px-3 py-1.5 text-[13px] bg-owl-bg border border-owl-border rounded-md">
                  <option value="read_only">read_only</option>
                  <option value="branch_modify">branch_modify</option>
                  <option value="pr_create">pr_create</option>
                </select>
              </div>
              <button type="submit" className="px-4 py-1.5 bg-owl-accent text-white rounded-md text-[13px] font-medium">
                Connect Repository
              </button>
            </form>

            <div className="bg-owl-surface border border-owl-border rounded-lg divide-y divide-owl-border">
              {repos.map((r) => (
                <div key={r.id} className="p-4 flex items-center justify-between">
                  <div>
                    <div className="text-[14px] font-medium">{r.owner_name}/{r.name}</div>
                    <div className="text-[12px] text-owl-muted">{r.local_path || r.remote_url} · Branch: {r.default_branch}</div>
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
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h1 className="text-[22px] font-semibold">{selectedTask.title}</h1>
              <div className="flex gap-2">
                <StatusBadge status={selectedTask.verification_status} />
                <StatusBadge status={selectedTask.state} />
              </div>
            </div>
            <div className="bg-owl-surface border border-owl-border rounded-lg p-5 space-y-4">
              <h2 className="text-[15px] font-semibold">Trust Ledger & Checkpoints</h2>
              <p className="text-[13px] text-owl-muted">
                Checkpoints recorded: {(selectedTask.checkpoints || []).length} · Files changed: {(selectedTask.file_changes || []).length}
              </p>
              {(selectedTask.file_changes || []).map((fc: AnyObj) => (
                <div key={fc.id} className="p-3 bg-owl-bg border border-owl-border rounded text-[12px]">
                  <div className="font-medium">{fc.file_path} ({fc.change_type})</div>
                  <pre className="mt-2 overflow-x-auto text-[11px]">{fc.diff_text}</pre>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SCREEN 8: VERIFICATION */}
        {screen === "verification" && (
          <div className="space-y-6">
            <h1 className="text-[24px] font-semibold">Verification</h1>
            {!verification ? (
              <p className="text-[13px] text-owl-muted">Select a task from Tasks to inspect its test & SonarQube verification.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-owl-surface border border-owl-border rounded-lg p-5 space-y-3">
                  <div className="flex justify-between items-center">
                    <h2 className="text-[16px] font-semibold">Test Suites</h2>
                    <StatusBadge status={verification.verification_status} />
                  </div>
                  {(verification.tests || []).map((t: AnyObj) => (
                    <div key={t.id} className="p-3 bg-owl-bg border border-owl-border rounded text-[13px] space-y-1">
                      <div className="font-medium">{t.framework} (`{t.command}`)</div>
                      <div className="text-[12px] text-owl-muted">
                        Passed: {t.passed} · Failed: {t.failed} · Skipped: {t.skipped} · Exit: {t.exit_code}
                      </div>
                    </div>
                  ))}
                  {(verification.tests || []).length === 0 && <p className="text-[13px] text-owl-muted">No test runs recorded.</p>}
                </div>

                <div className="bg-owl-surface border border-owl-border rounded-lg p-5 space-y-3">
                  <h2 className="text-[16px] font-semibold">SonarQube Analysis</h2>
                  {(verification.sonarqube || []).map((s: AnyObj) => (
                    <div key={s.id} className="p-3 bg-owl-bg border border-owl-border rounded text-[13px] space-y-1">
                      <div className="flex justify-between">
                        <span className="font-medium">{s.project_key}</span>
                        <StatusBadge status={s.status} />
                      </div>
                      <div className="text-[12px] text-owl-muted">
                        Gate: {s.quality_gate_status} · Bugs: {s.bugs} · Vulnerabilities: {s.vulnerabilities} · Smells: {s.code_smells}
                      </div>
                    </div>
                  ))}
                  {(verification.sonarqube || []).length === 0 && <p className="text-[13px] text-owl-muted">No SonarQube scans recorded.</p>}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SCREEN 9: MORNING REPORT */}
        {screen === "reports" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h1 className="text-[24px] font-semibold">Morning Report</h1>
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
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-owl-border bg-owl-surface rounded text-[12px]"
                >
                  <Download className="w-3.5 h-3.5" /> Download Markdown
                </button>
              )}
            </div>
            <div className="bg-owl-surface border border-owl-border rounded-lg p-6">
              {report?.markdown ? (
                <pre className="whitespace-pre-wrap text-[13px] leading-relaxed font-sans">{report.markdown}</pre>
              ) : (
                <p className="text-[13px] text-owl-muted">Open a task to load its evidence-backed Morning Report.</p>
              )}
            </div>
          </div>
        )}

        {/* SCREEN 10: SETTINGS */}
        {screen === "settings" && (
          <div className="space-y-6 max-w-3xl">
            <h1 className="text-[24px] font-semibold">Settings</h1>
            <form onSubmit={handleSaveProvider} className="bg-owl-surface border border-owl-border rounded-lg p-5 space-y-4">
              <h2 className="text-[16px] font-semibold">AI Model Provider</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <select value={providerName} onChange={(e) => setProviderName(e.target.value)} className="px-3 py-1.5 text-[13px] bg-owl-bg border border-owl-border rounded">
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic</option>
                  <option value="ollama">Ollama (Local)</option>
                </select>
                <input value={modelId} onChange={(e) => setModelId(e.target.value)} placeholder="gpt-4o-mini" className="px-3 py-1.5 text-[13px] bg-owl-bg border border-owl-border rounded" />
                <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="API Key (encrypted at rest)" className="px-3 py-1.5 text-[13px] bg-owl-bg border border-owl-border rounded" />
              </div>
              <button type="submit" className="px-4 py-1.5 bg-owl-accent text-white rounded text-[13px] font-medium">
                Save Provider
              </button>
            </form>

            <div className="bg-owl-surface border border-owl-border rounded-lg p-5 space-y-2 text-[13px]">
              <h2 className="text-[16px] font-semibold mb-2">Integrations Health</h2>
              <div className="flex justify-between"><span>Omega Runtime</span><StatusBadge status={health?.diagnostics?.omega_runtime || "unknown"} /></div>
              <div className="flex justify-between"><span>Tirion CLI</span><StatusBadge status={health?.diagnostics?.tirion_cli || "unknown"} /></div>
              <div className="flex justify-between"><span>SonarQube Server</span><StatusBadge status={health?.diagnostics?.sonarqube_server || "unknown"} /></div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

