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
import { MorningReportView, NAV_ITEMS, OwlMark, ScreenId, ServiceIcon, StatusBadge } from "@/components/OwlShell";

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
          branch: composerBranch.trim() || "main",
          permission_level: composerPerm,
          max_duration_seconds: composerMaxDuration,
          require_approval_before_modify: composerRequireApproval,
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
      <div className="min-h-screen flex flex-col">
        <div className="bg-[#111111] text-[#D4D4CE] px-6 py-1.5 font-mono text-[11px] tracking-wider uppercase flex items-center justify-between border-b border-[#111111]">
          <div className="flex items-center gap-5 overflow-x-auto whitespace-nowrap">
            <span className="inline-flex items-center gap-1.5 text-[#4ADE80]">
              <ServiceIcon service="runner" className="w-3.5 h-3.5" />
              <span>OWL TERMINAL READY</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ServiceIcon service="omega" className="w-3.5 h-3.5 text-[#F23D00]" />
              <span>OMEGA: {(health?.diagnostics?.omega_runtime || "checking").toUpperCase()}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ServiceIcon service="tirion" className="w-3.5 h-3.5 text-[#F23D00]" />
              <span>TIRION: {(health?.diagnostics?.tirion_cli || "checking").toUpperCase()}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ServiceIcon service="sonarqube" className="w-3.5 h-3.5 text-[#F23D00]" />
              <span>SONARQUBE: {(health?.diagnostics?.sonarqube_server || "checking").toUpperCase()}</span>
            </span>
          </div>
          <span className="hidden sm:inline text-[#F23D00] font-bold">OWL // OVERNIGHT ENGINEERING</span>
        </div>

        <div className="flex-1 flex flex-col justify-center items-center px-6 py-12">
          <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-3.5 px-3.5 py-2.5 bg-[#111111] text-[#FBFBF8] border-[1.5px] border-[#111111]">
                <OwlMark className="w-8 h-8 text-[#FBFBF8]" />
                <div>
                  <div className="font-mono text-[16px] font-black tracking-[0.2em] leading-none">OWL</div>
                  <div className="font-mono text-[9px] text-[#A3A39E] tracking-[0.18em] mt-1">OVERNIGHT ENGINEERING</div>
                </div>
              </div>

              <div className="tactical-card p-7 space-y-4">
                <div className="font-mono text-[11px] font-bold tracking-widest text-[#15803D] uppercase">
                  ● OVERNIGHT AUTONOMOUS ENGINEERING AGENT
                </div>
                <h1 className="text-[36px] md:text-[42px] leading-[1.02] font-black tracking-tight uppercase text-[#111111]">
                  GIVE OWL THE NIGHT. <span className="text-[#F23D00]">GET THE WORK BY MORNING.</span>
                </h1>
                <p className="text-[14px] leading-relaxed text-[#5E5E58]">
                  An autonomous engineering agent that investigates, executes, verifies and reports while you&apos;re away.
                </p>
              </div>

              <div className="tactical-card p-5 space-y-3">
                <div className="font-mono text-[11px] font-bold tracking-widest uppercase text-[#111111]">
                  SYSTEM READINESS // LIVE DIAGNOSTICS
                </div>
                <div className="grid grid-cols-2 gap-3 text-[12px]">
                  <div className="flex justify-between items-center p-2 bg-[#F2F1EC] border border-[#111111]">
                    <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase">
                      <ServiceIcon service="api" className="w-3.5 h-3.5 text-[#111111]" />
                      API Control
                    </span>
                    <StatusBadge status={health ? "online" : "offline"} />
                  </div>
                  <div className="flex justify-between items-center p-2 bg-[#F2F1EC] border border-[#111111]">
                    <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase">
                      <ServiceIcon service="omega" className="w-3.5 h-3.5 text-[#F23D00]" />
                      Omega Runtime
                    </span>
                    <StatusBadge status={health?.diagnostics?.omega_runtime || "unknown"} />
                  </div>
                  <div className="flex justify-between items-center p-2 bg-[#F2F1EC] border border-[#111111]">
                    <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase">
                      <ServiceIcon service="tirion" className="w-3.5 h-3.5 text-[#F23D00]" />
                      Tirion CLI
                    </span>
                    <StatusBadge status={health?.diagnostics?.tirion_cli || "unknown"} />
                  </div>
                  <div className="flex justify-between items-center p-2 bg-[#F2F1EC] border border-[#111111]">
                    <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase">
                      <ServiceIcon service="sonarqube" className="w-3.5 h-3.5 text-[#F23D00]" />
                      SonarQube
                    </span>
                    <StatusBadge status={health?.diagnostics?.sonarqube_server || "unknown"} />
                  </div>
                </div>
              </div>

              <button
                onClick={enterDemoMode}
                className="tactical-btn inline-flex items-center gap-2 px-4 py-2.5 bg-[#FBFBF8] font-mono text-[12px] font-bold uppercase tracking-wider text-[#111111]"
              >
                [ EXPLORE DEMO MODE ]
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="md:col-span-5 tactical-card p-6 space-y-5">
              <div className="flex items-center justify-between border-b-[1.5px] border-[#111111] pb-3">
                <h2 className="font-mono text-[15px] font-bold uppercase tracking-wider">
                  {authMode === "register" ? "CREATE OPERATOR" : "OPERATOR SIGN IN"}
                </h2>
                <button
                  type="button"
                  onClick={() => setAuthMode(authMode === "register" ? "login" : "register")}
                  className="font-mono text-[11px] font-bold uppercase text-[#F23D00] hover:underline"
                >
                  {authMode === "register" ? "SIGN IN →" : "REGISTER →"}
                </button>
              </div>
              <form onSubmit={handleAuth} className="space-y-4">
                {authMode === "register" && (
                  <div>
                    <label htmlFor="auth-name" className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#5E5E58] mb-1">
                      Name
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ada Lovelace"
                      className="w-full px-3 py-2 text-[14px] bg-[#F2F1EC] border-[1.5px] border-[#111111] focus:outline-none focus:bg-white"
                    />
                  </div>
                )}
                <div>
                  <label htmlFor="auth-email" className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#5E5E58] mb-1">
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="developer@company.com"
                    className="w-full px-3 py-2 text-[14px] bg-[#F2F1EC] border-[1.5px] border-[#111111] focus:outline-none focus:bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="auth-password" className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#5E5E58] mb-1">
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
                    className="w-full px-3 py-2 text-[14px] bg-[#F2F1EC] border-[1.5px] border-[#111111] focus:outline-none focus:bg-white"
                  />
                </div>
                {authError && <p className="font-mono text-[12px] text-[#DC2626]">{authError}</p>}
                <button
                  type="submit"
                  className="tactical-btn w-full py-2.5 px-4 bg-[#F23D00] text-white font-mono text-[13px] font-bold uppercase tracking-wider"
                >
                  {authMode === "register" ? "INITIALIZE WORKSPACE →" : "SIGN IN →"}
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

  // -------------------------------------------------------------------------
  const verifiedCount = tasks.filter((t) => t.verification_status === "VERIFIED").length;
  const verifiedRate = tasks.length > 0 ? `${Math.round((verifiedCount / tasks.length) * 100)}%` : "0%";
  const pendingApprovalCount = approvals.filter((a) => a.status === "PENDING").length;

  return (
    <div className="min-h-screen flex flex-col">
      {demoMode && (
        <div className="bg-[#FEF3C7] border-b-[1.5px] border-[#111111] px-6 py-2 font-mono text-[11px] font-bold text-[#92400E] flex items-center justify-between">
          <span>{DEMO_BANNER_TEXT}</span>
          <button onClick={handleLogout} className="underline uppercase">
            Exit Demo
          </button>
        </div>
      )}

      {/* TOP TELEMETRY TICKER */}
      <div className="bg-[#111111] text-[#D4D4CE] px-6 py-1.5 font-mono text-[11px] tracking-wider uppercase flex items-center justify-between border-b border-[#111111]">
        <div className="flex items-center gap-5 overflow-x-auto whitespace-nowrap">
          <span
            title={`Runner: ${health?.diagnostics?.runner || "offline"}`}
            className={`inline-flex items-center gap-1.5 ${health?.diagnostics?.runner === "online" ? "text-[#4ADE80]" : "text-[#F87171]"}`}
          >
            <ServiceIcon service="runner" className="w-3.5 h-3.5" />
            <span>RUNNER: {(health?.diagnostics?.runner || "offline").toUpperCase()}</span>
          </span>
          <span
            title={`Omega: ${health?.diagnostics?.omega_runtime || "unknown"}`}
            className="inline-flex items-center gap-1.5"
          >
            <ServiceIcon
              service="omega"
              className={`w-3.5 h-3.5 ${health?.diagnostics?.omega_runtime === "available" ? "text-[#4ADE80]" : "text-[#F23D00]"}`}
            />
            <span>OMEGA: {(health?.diagnostics?.omega_runtime || "unknown").toUpperCase()}</span>
          </span>
          <span
            title={`Tirion: ${health?.diagnostics?.tirion_cli || "unknown"}`}
            className="inline-flex items-center gap-1.5"
          >
            <ServiceIcon
              service="tirion"
              className={`w-3.5 h-3.5 ${health?.diagnostics?.tirion_cli === "available" ? "text-[#4ADE80]" : "text-[#F23D00]"}`}
            />
            <span>TIRION: {(health?.diagnostics?.tirion_cli || "unknown").toUpperCase()}</span>
          </span>
          <span
            title={`SonarQube: ${health?.diagnostics?.sonarqube_server || "unknown"}`}
            className="inline-flex items-center gap-1.5"
          >
            <ServiceIcon
              service="sonarqube"
              className={`w-3.5 h-3.5 ${health?.diagnostics?.sonarqube_server === "reachable" ? "text-[#4ADE80]" : "text-[#F23D00]"}`}
            />
            <span>SONARQUBE: {(health?.diagnostics?.sonarqube_server || "unknown").toUpperCase()}</span>
          </span>
        </div>
        <div className="hidden md:flex items-center gap-4 text-[10px]">
          <span className="text-[#A3A39E]">{user?.email}</span>
          <button onClick={handleLogout} className="text-white hover:text-[#F23D00] font-bold">
            [ SIGN OUT ]
          </button>
        </div>
      </div>

      {/* MAIN TACTICAL HEADER */}
      <header className="bg-[#FBFBF8] border-b-[1.5px] border-[#111111] px-6 py-3 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <button onClick={() => setScreen("overview")} className="flex items-center gap-3 text-left group">
            <div className="w-10 h-10 bg-[#111111] text-[#FBFBF8] flex items-center justify-center border-[1.5px] border-[#111111] transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5">
              <OwlMark className="w-6 h-6 text-[#FBFBF8]" />
            </div>
            <div>
              <div className="font-mono font-black text-[16px] tracking-[0.18em] leading-none text-[#111111]">OWL</div>
              <div className="font-mono text-[9px] text-[#5E5E58] tracking-[0.16em] mt-1">OVERNIGHT ENGINEERING</div>
            </div>
          </button>

          <nav className="flex flex-wrap items-center gap-1.5">
            {NAV_ITEMS.map((item) => {
              const active = screen === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setScreen(item.id)}
                  className={`px-3 py-1.5 border-[1.5px] border-[#111111] font-mono text-[11px] font-bold tracking-wider transition-all flex items-center gap-1.5 ${
                    active
                      ? "bg-[#111111] text-white shadow-[2px_2px_0px_#F23D00]"
                      : "bg-[#FBFBF8] text-[#111111] hover:bg-[#EAE8E1]"
                  }`}
                >
                  {item.label}
                  {item.id === "tasks" && pendingApprovalCount > 0 && (
                    <span className="px-1.5 py-0.2 bg-[#F23D00] text-white text-[10px] font-bold">
                      {pendingApprovalCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-7">
        {statusMessage && (
          <div className="mb-6 px-4 py-2.5 bg-[#FBFBF8] border-[1.5px] border-[#111111] shadow-[3px_3px_0px_#111111] font-mono text-[12px] flex justify-between items-center">
            <span>{statusMessage}</span>
            <button onClick={() => setStatusMessage("")} className="font-bold text-[#F23D00] uppercase">
              [ DISMISS ]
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
          <div className="space-y-6">
            {/* MAIN DASHBOARD HEADER */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <div className="font-mono text-[10px] font-bold tracking-widest uppercase text-[#5E5E58]">
                  OWL / OVERNIGHT ENGINEERING
                </div>
                <h1 className="text-[28px] md:text-[36px] leading-[1.05] font-black tracking-tight text-[#111111]">
                  What should OWL work on tonight?
                </h1>
                <p className="text-[14px] text-[#5E5E58]">
                  Assign an engineering task. OWL will investigate, execute and report back with evidence.
                </p>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px] shrink-0">
                <span className="px-2.5 py-1 bg-[#FBFBF8] border border-[#111111] font-bold uppercase">
                  {repos.length} REPO{repos.length === 1 ? "" : "S"} CONNECTED
                </span>
              </div>
            </div>

            {/* CREATE OVERNIGHT JOB */}
            <form onSubmit={handleCreateTask} className="tactical-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <label htmlFor="composer-prompt" className="font-mono text-[11px] font-bold tracking-widest uppercase text-[#111111]">
                  CREATE OVERNIGHT JOB
                </label>
                {repos.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setScreen("repositories")}
                    className="font-mono text-[11px] font-bold uppercase text-[#F23D00] hover:underline"
                  >
                    + CONNECT REPOSITORY FIRST →
                  </button>
                )}
              </div>
              <textarea
                id="composer-prompt"
                rows={3}
                value={composerPrompt}
                onChange={(e) => setComposerPrompt(e.target.value)}
                placeholder="Investigate my repository, identify critical bugs, fix safe issues, run relevant tests and prepare a morning report."
                className="w-full resize-none bg-[#F2F1EC] border-[1.5px] border-[#111111] px-3.5 py-2.5 text-[14px] placeholder:text-[#5E5E58] focus:outline-none focus:bg-white"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Select repository"
                    value={composerRepoId}
                    onChange={(e) => setComposerRepoId(e.target.value)}
                    className="px-3 py-1.5 font-mono text-[11px] font-bold bg-[#F2F1EC] border-[1.5px] border-[#111111]"
                  >
                    <option value="">SELECT REPOSITORY...</option>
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
                    className="w-28 px-2.5 py-1.5 font-mono text-[11px] font-bold bg-[#F2F1EC] border-[1.5px] border-[#111111]"
                  />
                  <select
                    aria-label="Permission tier"
                    value={composerPerm}
                    onChange={(e) => setComposerPerm(e.target.value)}
                    className="px-3 py-1.5 font-mono text-[11px] font-bold bg-[#F2F1EC] border-[1.5px] border-[#111111]"
                  >
                    <option value="read_only">READ-ONLY (INVESTIGATE &amp; REPORT)</option>
                    <option value="branch_modify">BRANCH MODIFY (ISOLATED BRANCH)</option>
                    <option value="pr_create">PULL REQUEST (BRANCH + PR)</option>
                  </select>
                  <select
                    aria-label="Max runtime budget"
                    value={composerMaxDuration}
                    onChange={(e) => setComposerMaxDuration(Number(e.target.value))}
                    className="px-3 py-1.5 font-mono text-[11px] font-bold bg-[#F2F1EC] border-[1.5px] border-[#111111]"
                  >
                    <option value={1800}>MAX 30M</option>
                    <option value={7200}>MAX 2H</option>
                    <option value={21600}>MAX 6H (OVERNIGHT)</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase bg-[#F2F1EC] border border-[#111111] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={composerRequireApproval}
                      onChange={(e) => setComposerRequireApproval(e.target.checked)}
                    />
                    APPROVAL GATE
                  </label>
                </div>
                <button
                  type="submit"
                  className="tactical-btn px-5 py-2 bg-[#F23D00] text-white font-mono text-[12px] font-bold uppercase tracking-wider"
                >
                  CREATE OVERNIGHT JOB →
                </button>
              </div>
            </form>

            {/* JOB OVERVIEW (REAL DB COUNTS ONLY) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { label: "ACTIVE JOBS", tag: "IN PROGRESS", val: String(activeJobs.length), accent: false },
                { label: "COMPLETED JOBS", tag: `${verifiedCount} VERIFIED`, val: String(completedJobs.length), accent: true },
                { label: "REQUIRING ATTENTION", tag: "APPROVALS / ERRORS", val: String(attentionJobs.length + pendingApprovalCount), accent: false },
              ].map((kpi) => (
                <div key={kpi.label} className={`${kpi.accent ? "tactical-card-accent" : "tactical-card"} p-5 flex flex-col justify-between min-h-[112px]`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold tracking-wider uppercase">{kpi.label}</span>
                    <span className={`px-1.5 py-0.5 border font-mono text-[9px] font-bold uppercase tracking-wider ${kpi.accent ? "border-white/70" : "border-[#111111]"}`}>
                      {kpi.tag}
                    </span>
                  </div>
                  <div className="font-mono text-[36px] font-black leading-none mt-3 tabular-nums">{kpi.val}</div>
                </div>
              ))}
            </div>

            {/* ACTIVE / RECENT JOBS & RECENT MORNING REPORTS */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-3">
                <div className="flex items-center justify-between font-mono text-[11px] font-bold tracking-wider uppercase text-[#5E5E58]">
                  <span>OVERNIGHT JOBS ({tasks.length})</span>
                  <button onClick={() => setScreen("tasks")} className="text-[#F23D00] hover:underline">
                    VIEW ALL JOBS →
                  </button>
                </div>

                {tasks.length === 0 ? (
                  <div className="tactical-card p-6 space-y-3">
                    <p className="text-[14px] font-medium text-[#111111]">
                      No overnight jobs yet. Give OWL its first task.
                    </p>
                    {repos.length === 0 && (
                      <button
                        onClick={() => setScreen("repositories")}
                        className="tactical-btn px-4 py-2 bg-[#111111] text-white font-mono text-[11px] font-bold uppercase"
                      >
                        + CONNECT REPOSITORY →
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {tasks.slice(0, 4).map((t) => (
                      <div key={t.id} className="tactical-card p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-bold uppercase">
                          <span className="text-[#5E5E58]">
                            JOB #{String(t.id).slice(0, 8)} · {t.repository_name} · AGENT: {(t.current_agent || "supervisor").toUpperCase()}
                          </span>
                          <StatusBadge status={t.state} />
                        </div>
                        <h3 className="text-[15px] font-extrabold text-[#111111] leading-snug">{t.title}</h3>
                        <div className="font-mono text-[10px] text-[#5E5E58] flex flex-wrap gap-4">
                          <span>HEARTBEAT: {t.last_heartbeat_at ? new Date(t.last_heartbeat_at).toLocaleTimeString() : "—"}</span>
                          {t.working_branch && <span>BRANCH: {t.working_branch}</span>}
                          <span>VERIFICATION: {t.verification_status}</span>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-[#D5D3CB] font-mono text-[11px] font-bold uppercase">
                          <button onClick={() => openTask(t.id, "live")} className="text-[#111111] hover:text-[#F23D00]">
                            [ MONITOR JOB ↗ ]
                          </button>
                          <button onClick={() => openTask(t.id, "reports")} className="text-[#5E5E58] hover:text-[#111111]">
                            MORNING REPORT
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 space-y-3">
                <div className="flex items-center justify-between font-mono text-[11px] font-bold tracking-wider uppercase text-[#5E5E58]">
                  <span>RECENT MORNING REPORTS</span>
                  <button onClick={() => setScreen("reports")} className="text-[#F23D00] hover:underline">
                    ALL REPORTS →
                  </button>
                </div>

                {recentReports.length === 0 ? (
                  <div className="tactical-card p-6">
                    <p className="text-[14px] text-[#5E5E58]">
                      Your morning reports will appear here once a job finishes.
                    </p>
                  </div>
                ) : (
                  <div className="tactical-card divide-y-[1.5px] divide-[#111111]">
                    {recentReports.slice(0, 4).map((t) => (
                      <div key={t.id} className="p-4 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-bold uppercase text-[#5E5E58]">
                            #{String(t.id).slice(0, 8)} · {t.repository_name}
                          </span>
                          <StatusBadge status={t.verification_status} />
                        </div>
                        <div className="text-[13px] font-bold text-[#111111] line-clamp-1">{t.title}</div>
                        <p className="text-[12px] text-[#5E5E58] line-clamp-2">{t.result_summary || t.prompt}</p>
                        <button
                          onClick={() => openTask(t.id, "reports")}
                          className="font-mono text-[11px] font-bold uppercase text-[#F23D00] hover:underline pt-1"
                        >
                          OPEN MORNING REPORT →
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
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="font-mono text-[22px] font-black uppercase tracking-tight">OVERNIGHT JOBS</h1>
              <input
                type="text"
                value={taskSearch}
                onChange={(e) => setTaskSearch(e.target.value)}
                placeholder="SEARCH JOBS OR REPOSITORIES..."
                className="px-3 py-1.5 font-mono text-[12px] bg-[#FBFBF8] border-[1.5px] border-[#111111] w-72 focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {["ALL", "RUNNING", "WAITING_FOR_APPROVAL", "COMPLETED", "FAILED"].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setTaskFilter(tab)}
                  className={`px-3 py-1.5 border-[1.5px] border-[#111111] font-mono text-[11px] font-bold uppercase ${
                    taskFilter === tab ? "bg-[#F23D00] text-white" : "bg-[#FBFBF8] text-[#111111] hover:bg-[#EAE8E1]"
                  }`}
                >
                  {tab.replaceAll("_", " ")}
                </button>
              ))}
            </div>
            <div className="tactical-card divide-y-[1.5px] divide-[#111111]">
              {filteredTasks.map((t) => (
                <div key={t.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0">
                    <button
                      onClick={() => openTask(t.id, "task-details")}
                      className="text-[15px] font-extrabold uppercase hover:text-[#F23D00] text-left"
                    >
                      {t.title}
                    </button>
                    <p className="font-mono text-[11px] text-[#5E5E58] mt-1">
                      #{String(t.id).slice(0, 8)} · {t.repository_name} · AGENT: {(t.current_agent || "supervisor").toUpperCase()} · {t.result_summary || t.category}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={t.verification_status} />
                    <StatusBadge status={t.state} />
                    <button
                      onClick={() => openTask(t.id, "live")}
                      className="tactical-btn px-3 py-1 bg-[#FBFBF8] font-mono text-[11px] font-bold uppercase"
                    >
                      MONITOR ↗
                    </button>
                  </div>
                </div>
              ))}
              {filteredTasks.length === 0 && (
                <div className="p-8 text-center text-[13px] text-[#5E5E58]">
                  No overnight jobs yet. Give OWL its first task.
                </div>
              )}
            </div>
          </div>
        )}

        {/* SCREEN 4: NEW TASK UNDERSTANDING */}
        {screen === "new-task" && selectedTask && (
          <div className="max-w-3xl mx-auto tactical-card p-6 space-y-5">
            <div className="flex items-center justify-between border-b-[1.5px] border-[#111111] pb-3">
              <h1 className="font-mono text-[18px] font-black uppercase">WHAT OWL UNDERSTOOD</h1>
              <StatusBadge status={selectedTask.risk_level} />
            </div>
            <div className="space-y-4 text-[14px]">
              <div>
                <span className="font-mono text-[11px] font-bold uppercase text-[#5E5E58] block">Objective</span>
                <p className="font-bold mt-1">{selectedTask.understanding?.objective || selectedTask.prompt}</p>
              </div>
              <div>
                <span className="font-mono text-[11px] font-bold uppercase text-[#5E5E58] block">Scope</span>
                <p className="mt-1">{selectedTask.understanding?.scope}</p>
              </div>
              <div>
                <span className="font-mono text-[11px] font-bold uppercase text-[#5E5E58] block">Required Capabilities</span>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {(selectedTask.selected_capabilities || []).map((c: string) => (
                    <span key={c} className="px-2.5 py-0.5 bg-[#EAE8E1] border border-[#111111] font-mono text-[11px] font-bold uppercase">
                      {c}
                    </span>
                  ))}
                </div>
              </div>
              {selectedTask.understanding?.clarification_needed && (
                <div className="p-3 bg-[#FEF3C7] border-[1.5px] border-[#B45309] text-[13px] text-[#92400E]">
                  {selectedTask.understanding.clarification_needed}
                </div>
              )}
            </div>
            <div className="flex items-center gap-3 pt-4 border-t-[1.5px] border-[#111111]">
              <button
                onClick={() => controlTask("start")}
                className="tactical-btn px-5 py-2 bg-[#F23D00] text-white font-mono text-[12px] font-bold uppercase"
              >
                START TASK →
              </button>
              <button
                onClick={() => controlTask("cancel")}
                className="tactical-btn px-4 py-2 bg-[#FBFBF8] font-mono text-[12px] font-bold uppercase"
              >
                CANCEL
              </button>
            </div>
          </div>
        )}

        {/* SCREEN 5: LIVE WORKSPACE */}
        {screen === "live" && selectedTask && (
          <div className="space-y-4">
            <div className="tactical-card p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase text-[#5E5E58]">
                  JOB #{String(selectedTask.id).slice(0, 8)} // {selectedTask.repository_name} · {selectedTask.branch} · AGENT: {(selectedTask.current_agent || "supervisor").toUpperCase()}
                </div>
                <h1 className="text-[20px] font-black uppercase tracking-tight mt-0.5">{selectedTask.title}</h1>
                <div className="font-mono text-[10px] text-[#5E5E58] mt-1 flex flex-wrap gap-4">
                  <span>STARTED: {selectedTask.started_at ? new Date(selectedTask.started_at).toLocaleTimeString() : "—"}</span>
                  <span>LAST HEARTBEAT: {selectedTask.last_heartbeat_at ? new Date(selectedTask.last_heartbeat_at).toLocaleTimeString() : "—"}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={selectedTask.state} />
                {selectedTask.state === "PLANNING" && (
                  <button onClick={() => controlTask("start")} className="tactical-btn px-3 py-1.5 bg-[#F23D00] text-white font-mono text-[11px] font-bold uppercase">
                    START
                  </button>
                )}
                {selectedTask.state === "RUNNING" && (
                  <button onClick={() => controlTask("pause")} className="tactical-btn px-3 py-1.5 bg-[#FBFBF8] font-mono text-[11px] font-bold uppercase">
                    PAUSE
                  </button>
                )}
                {selectedTask.state === "PAUSED" && (
                  <button onClick={() => controlTask("resume")} className="tactical-btn px-3 py-1.5 bg-[#F23D00] text-white font-mono text-[11px] font-bold uppercase">
                    RESUME
                  </button>
                )}
                <button onClick={() => openTask(selectedTask.id, "task-details")} className="tactical-btn px-3 py-1.5 bg-[#111111] text-white font-mono text-[11px] font-bold uppercase">
                  DIFF &amp; LEDGER ↗
                </button>
              </div>
            </div>

            {(selectedTask.state === "WAITING_FOR_APPROVAL" || selectedTask.state === "AWAITING_APPROVAL") && (
              <div className="p-3 bg-[#FEF3C7] border-[1.5px] border-[#B45309] font-mono text-[12px] text-[#92400E]">
                OWL needs your approval before continuing this operation.
              </div>
            )}
            {(selectedTask.state === "FAILED" || selectedTask.state === "BLOCKED" || selectedTask.state === "INTERRUPTED") && (
              <div className="p-3 bg-[#FEE2E2] border-[1.5px] border-[#DC2626] font-mono text-[12px] text-[#991B1B]">
                Execution stopped. Review the failure details and resume when ready.
              </div>
            )}
            {selectedTask.state === "COMPLETED" && (
              <div className="p-3 bg-[#DCFCE7] border-[1.5px] border-[#15803D] font-mono text-[12px] text-[#14532D]">
                Execution completed. Review the changes and verification evidence.
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-3 tactical-card p-4 space-y-3">
                <h2 className="font-mono text-[12px] font-black uppercase tracking-wider border-b border-[#111111] pb-2">WORKFLOW</h2>
                <div className="space-y-2.5">
                  {(selectedTask.steps || []).map((s: AnyObj) => (
                    <div key={s.id} className="p-2.5 bg-[#F2F1EC] border border-[#111111] text-[12px]">
                      <div className="flex justify-between items-center gap-2">
                        <span className="font-mono font-bold uppercase">{s.step_order}. {s.capability}</span>
                        <StatusBadge status={s.status} />
                      </div>
                      <p className="text-[#5E5E58] mt-1">{s.title}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6 tactical-card p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-[#111111] pb-2">
                  <h2 className="font-mono text-[12px] font-black uppercase tracking-wider">AGENT ACTIVITY &amp; TRUST LEDGER</h2>
                  {!demoMode && (
                    <button onClick={() => openTask(selectedTask.id, "live")} className="font-mono text-[11px] font-bold uppercase text-[#5E5E58] hover:text-[#111111] flex items-center gap-1">
                      <RefreshCw className="w-3 h-3" /> REFRESH
                    </button>
                  )}
                </div>
                <div className="space-y-2 max-h-[460px] overflow-y-auto">
                  {taskEvents.map((ev) => (
                    <div key={ev.id} className="p-2.5 border border-[#111111] bg-[#F2F1EC] text-[12px]">
                      <div className="flex justify-between font-mono text-[#5E5E58] text-[10px] uppercase">
                        <span className="font-bold text-[#111111]">{ev.capability} · {ev.event_type}</span>
                        <span>{new Date(ev.created_at).toLocaleTimeString()}</span>
                      </div>
                      <p className="mt-1 text-[#111111]">{ev.message}</p>
                    </div>
                  ))}
                  {taskEvents.length === 0 && (
                    <p className="font-mono text-[12px] text-[#5E5E58] py-6 text-center">WAITING FOR RUNNER EVENTS...</p>
                  )}
                </div>
              </div>

              <div className="lg:col-span-3 tactical-card p-4 space-y-4 text-[12px]">
                <h2 className="font-mono text-[12px] font-black uppercase tracking-wider border-b border-[#111111] pb-2">TASK CONTEXT</h2>
                <div className="space-y-2.5 font-mono text-[11px]">
                  <div className="flex justify-between"><span className="text-[#5E5E58]">PERMISSION</span><span className="font-bold uppercase">{selectedTask.permission_level}</span></div>
                  <div className="flex justify-between items-center"><span className="text-[#5E5E58]">VERIFICATION</span><StatusBadge status={selectedTask.verification_status} /></div>
                  <div className="flex justify-between"><span className="text-[#5E5E58]">BRANCH</span><span className="truncate max-w-[130px] font-bold">{selectedTask.working_branch}</span></div>
                  <div className="flex justify-between"><span className="text-[#5E5E58]">FILES CHANGED</span><span className="font-bold">{(selectedTask.file_changes || []).length}</span></div>
                </div>
                {(selectedTask.approvals || []).filter((a: AnyObj) => a.status === "PENDING").length > 0 && (
                  <div className="pt-3 border-t-[1.5px] border-[#111111] space-y-2">
                    <div className="font-mono text-[11px] font-bold uppercase text-[#B45309]">PENDING APPROVAL</div>
                    {(selectedTask.approvals || [])
                      .filter((a: AnyObj) => a.status === "PENDING")
                      .map((a: AnyObj) => (
                        <div key={a.id} className="p-2.5 bg-[#FEF3C7] border-[1.5px] border-[#111111] space-y-2">
                          <div className="font-mono font-bold uppercase">{a.action_type}</div>
                          <p className="text-[#5E5E58]">{a.description}</p>
                          <div className="flex gap-2">
                            <button
                              onClick={() => decideApproval(a.id, "APPROVED")}
                              className="tactical-btn px-2.5 py-1 bg-[#15803D] text-white font-mono text-[10px] font-bold uppercase"
                            >
                              APPROVE
                            </button>
                            <button
                              onClick={() => decideApproval(a.id, "REJECTED")}
                              className="tactical-btn px-2.5 py-1 bg-[#DC2626] text-white font-mono text-[10px] font-bold uppercase"
                            >
                              REJECT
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
            <h1 className="font-mono text-[22px] font-black uppercase tracking-tight">REPOSITORIES</h1>
            <form onSubmit={handleConnectRepo} className="tactical-card p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div>
                <label htmlFor="repo-name" className="block font-mono text-[11px] font-bold uppercase text-[#5E5E58] mb-1">Repository Name</label>
                <input id="repo-name" required value={newRepoName} onChange={(e) => setNewRepoName(e.target.value)} placeholder="sample-repo" className="w-full px-3 py-1.5 text-[13px] bg-[#F2F1EC] border-[1.5px] border-[#111111]" />
              </div>
              <div>
                <label htmlFor="repo-local-path" className="block font-mono text-[11px] font-bold uppercase text-[#5E5E58] mb-1">Local Path</label>
                <input id="repo-local-path" required value={newRepoPath} onChange={(e) => setNewRepoPath(e.target.value)} placeholder="D:\OWL\packages\sample-repo" className="w-full px-3 py-1.5 text-[13px] bg-[#F2F1EC] border-[1.5px] border-[#111111]" />
              </div>
              <div>
                <label htmlFor="repo-permission" className="block font-mono text-[11px] font-bold uppercase text-[#5E5E58] mb-1">Permission Level</label>
                <select id="repo-permission" value={newRepoPerm} onChange={(e) => setNewRepoPerm(e.target.value)} className="w-full px-3 py-1.5 text-[13px] bg-[#F2F1EC] border-[1.5px] border-[#111111]">
                  <option value="read_only">read_only</option>
                  <option value="branch_modify">branch_modify</option>
                  <option value="pr_create">pr_create</option>
                </select>
              </div>
              <button type="submit" className="tactical-btn px-4 py-2 bg-[#F23D00] text-white font-mono text-[12px] font-bold uppercase">
                CONNECT REPOSITORY →
              </button>
            </form>

            <div className="tactical-card divide-y-[1.5px] divide-[#111111]">
              {repos.map((r) => (
                <div key={r.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-mono text-[14px] font-bold uppercase">{r.owner_name}/{r.name}</div>
                    <div className="font-mono text-[11px] text-[#5E5E58] mt-0.5">{r.local_path || r.remote_url} · BRANCH: {r.default_branch}</div>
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
            <div className="tactical-card p-5 flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-[20px] font-black uppercase tracking-tight">{selectedTask.title}</h1>
              <div className="flex gap-2">
                <StatusBadge status={selectedTask.verification_status} />
                <StatusBadge status={selectedTask.state} />
              </div>
            </div>
            <div className="tactical-card p-5 space-y-4">
              <h2 className="font-mono text-[14px] font-black uppercase tracking-wider">TRUST LEDGER &amp; CHECKPOINTS</h2>
              <p className="font-mono text-[12px] text-[#5E5E58]">
                CHECKPOINTS RECORDED: {(selectedTask.checkpoints || []).length} · FILES CHANGED: {(selectedTask.file_changes || []).length}
              </p>
              {(selectedTask.file_changes || []).map((fc: AnyObj) => (
                <div key={fc.id} className="p-3 bg-[#111111] text-[#E5E5E0] border border-[#111111] text-[12px]">
                  <div className="font-mono font-bold text-[#F23D00]">{fc.file_path} ({fc.change_type})</div>
                  <pre className="mt-2 overflow-x-auto font-mono text-[11px] leading-relaxed">{fc.diff_text}</pre>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SCREEN 8: VERIFICATION */}
        {screen === "verification" && (
          <div className="space-y-6">
            <h1 className="font-mono text-[22px] font-black uppercase tracking-tight">VERIFICATION RECEIPTS</h1>
            {!verification ? (
              <div className="tactical-card p-6 font-mono text-[12px] text-[#5E5E58]">
                SELECT A TASK FROM TASKS TO INSPECT ITS TEST &amp; SONARQUBE VERIFICATION.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="tactical-card p-5 space-y-3">
                  <div className="flex justify-between items-center border-b border-[#111111] pb-2">
                    <h2 className="font-mono text-[14px] font-black uppercase">TEST SUITES</h2>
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
                    <div key={t.id} className="p-3 bg-[#F2F1EC] border border-[#111111] text-[13px] space-y-1">
                      <div className="font-mono font-bold">{t.framework} (`{t.command}`)</div>
                      <div className="font-mono text-[11px] text-[#5E5E58]">
                        PASSED: {t.passed} · FAILED: {t.failed} · SKIPPED: {t.skipped} · EXIT: {t.exit_code}
                      </div>
                    </div>
                  ))}
                  {(verification.tests || []).length === 0 && <p className="font-mono text-[12px] text-[#5E5E58]">NO TEST RUNS RECORDED (NOT RUN).</p>}
                </div>

                <div className="tactical-card p-5 space-y-3">
                  <div className="flex justify-between items-center border-b border-[#111111] pb-2">
                    <h2 className="font-mono text-[14px] font-black uppercase">SONARQUBE ANALYSIS</h2>
                    <StatusBadge
                      status={
                        !(verification.sonarqube || []).length
                          ? "NOT RUN"
                          : (verification.sonarqube || [])[0].status
                      }
                    />
                  </div>
                  {(verification.sonarqube || []).map((s: AnyObj) => (
                    <div key={s.id} className="p-3 bg-[#F2F1EC] border border-[#111111] text-[13px] space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="font-mono font-bold">{s.project_key}</span>
                        <StatusBadge status={s.status} />
                      </div>
                      <div className="font-mono text-[11px] text-[#5E5E58]">
                        GATE: {s.quality_gate_status} · BUGS: {s.bugs} · VULNS: {s.vulnerabilities} · SMELLS: {s.code_smells}
                      </div>
                    </div>
                  ))}
                  {(verification.sonarqube || []).length === 0 && <p className="font-mono text-[12px] text-[#5E5E58]">NO SONARQUBE SCANS RECORDED.</p>}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SCREEN 9: MORNING REPORT */}
        {screen === "reports" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="font-mono text-[22px] font-black uppercase tracking-tight">MORNING REPORT</h1>
              <div className="flex flex-wrap items-center gap-2">
                {tasks.length > 0 && (
                  <select
                    aria-label="Select job report"
                    value={report?.task_id || selectedTask?.id || ""}
                    onChange={(e) => {
                      if (e.target.value) openTask(e.target.value, "reports");
                    }}
                    className="px-3 py-1.5 font-mono text-[11px] font-bold bg-[#FBFBF8] border-[1.5px] border-[#111111]"
                  >
                    <option value="">SELECT OVERNIGHT JOB...</option>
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
                    className="tactical-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FBFBF8] font-mono text-[11px] font-bold uppercase"
                  >
                    <Download className="w-3.5 h-3.5" /> DOWNLOAD MARKDOWN
                  </button>
                )}
              </div>
            </div>
            {report?.markdown ? (
              <MorningReportView markdown={report.markdown} taskId={report.task_id} />
            ) : (
              <div className="tactical-card p-6">
                <p className="text-[14px] text-[#5E5E58]">Your morning reports will appear here once a job finishes.</p>
              </div>
            )}
          </div>
        )}

        {/* SCREEN 10: SETTINGS */}
        {screen === "settings" && (
          <div className="space-y-6 max-w-3xl">
            <h1 className="font-mono text-[22px] font-black uppercase tracking-tight">SETTINGS</h1>
            <form onSubmit={handleSaveProvider} className="tactical-card p-5 space-y-4">
              <h2 className="font-mono text-[14px] font-black uppercase">AI MODEL PROVIDER</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <select aria-label="AI Provider" value={providerName} onChange={(e) => setProviderName(e.target.value)} className="px-3 py-1.5 font-mono text-[12px] bg-[#F2F1EC] border-[1.5px] border-[#111111]">
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic</option>
                  <option value="ollama">Ollama (Local)</option>
                </select>
                <input aria-label="Model ID" value={modelId} onChange={(e) => setModelId(e.target.value)} placeholder="gpt-4o-mini" className="px-3 py-1.5 font-mono text-[12px] bg-[#F2F1EC] border-[1.5px] border-[#111111]" />
                <input aria-label="Provider API Key" type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="API Key (encrypted at rest)" className="px-3 py-1.5 font-mono text-[12px] bg-[#F2F1EC] border-[1.5px] border-[#111111]" />
              </div>
              <button type="submit" className="tactical-btn px-4 py-2 bg-[#F23D00] text-white font-mono text-[12px] font-bold uppercase">
                SAVE PROVIDER →
              </button>
            </form>

            <div className="tactical-card p-5 space-y-2.5 font-mono text-[12px]">
              <h2 className="text-[14px] font-black uppercase mb-2">INTEGRATIONS HEALTH</h2>
              <div className="flex justify-between items-center"><span>OMEGA RUNTIME</span><StatusBadge status={health?.diagnostics?.omega_runtime || "unknown"} /></div>
              <div className="flex justify-between items-center"><span>TIRION CLI</span><StatusBadge status={health?.diagnostics?.tirion_cli || "unknown"} /></div>
              <div className="flex justify-between items-center"><span>SONARQUBE SERVER</span><StatusBadge status={health?.diagnostics?.sonarqube_server || "unknown"} /></div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

