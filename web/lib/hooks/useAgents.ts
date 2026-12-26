"use client";

import { useCallback, useSyncExternalStore } from "react";

export interface AgentProfile {
  id: string;
  name: string;
  role: string;
  model: string;
  capabilities: string[];
  systemPrompt: string;
  status: "idle" | "working" | "paused";
  createdAt: string;
}

export interface AgentRun {
  id: string;
  taskId: string;
  taskCode: string;
  taskTitle: string;
  projectId: string;
  agentId: string;
  agentName: string;
  branchName: string;
  prUrl?: string;
  status: "queued" | "running" | "completed" | "failed";
  summary: string;
  startedAt: string;
  finishedAt?: string;
}

const DEFAULT_AGENTS: AgentProfile[] = [
  {
    id: "agent-coder",
    name: "DevBot",
    role: "Full-Stack Engineer",
    model: "claude-sonnet-4",
    capabilities: ["code", "tests", "pr"],
    systemPrompt: "Implement assigned tasks cleanly, write unit tests, and open a PR linked to the task code.",
    status: "idle",
    createdAt: "2026-01-01T00:00:00Z",
  },
  {
    id: "agent-spec",
    name: "SpecWriter",
    role: "Product & BDD Spec Author",
    model: "gemini-2.5-pro",
    capabilities: ["specs", "triage", "subtasks"],
    systemPrompt: "Break down high-level tasks into acceptance criteria and actionable sub-issues.",
    status: "idle",
    createdAt: "2026-01-01T00:00:00Z",
  },
];

const EMPTY_RUNS: AgentRun[] = [];
const EMPTY_ASSIGN: Record<string, string> = {};

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

const agentsKey = (ws: string) => `kairso.agents.${ws || "default"}`;
const runsKey = (ws: string) => `kairso.agentRuns.${ws || "default"}`;
const assignKey = (ws: string) => `kairso.agentAssign.${ws || "default"}`;

const cache = new Map<string, { raw: string | null; parsed: unknown }>();

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    const hit = cache.get(key);
    if (hit && hit.raw === raw) return hit.parsed as T;
    if (!raw) {
      cache.set(key, { raw: null, parsed: fallback });
      return fallback;
    }
    const parsed = JSON.parse(raw) as T;
    cache.set(key, { raw, parsed });
    return parsed;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, val: T) {
  try {
    const raw = JSON.stringify(val);
    localStorage.setItem(key, raw);
    cache.set(key, { raw, parsed: val });
  } catch {
    /* ignore */
  }
  notify();
}

export function useWorkspaceAgents(workspaceId: string) {
  const agents = useSyncExternalStore(
    subscribe,
    () => readJson<AgentProfile[]>(agentsKey(workspaceId), DEFAULT_AGENTS),
    () => DEFAULT_AGENTS,
  );
  const runs = useSyncExternalStore(
    subscribe,
    () => readJson<AgentRun[]>(runsKey(workspaceId), EMPTY_RUNS),
    () => EMPTY_RUNS,
  );
  const assignments = useSyncExternalStore(
    subscribe,
    () => readJson<Record<string, string>>(assignKey(workspaceId), EMPTY_ASSIGN),
    () => EMPTY_ASSIGN,
  );

  const addAgent = useCallback(
    (input: Omit<AgentProfile, "id" | "status" | "createdAt">) => {
      const cur = readJson<AgentProfile[]>(agentsKey(workspaceId), DEFAULT_AGENTS);
      const next: AgentProfile[] = [
        ...cur,
        {
          ...input,
          id: `agent_${Date.now().toString(36)}`,
          status: "idle",
          createdAt: new Date().toISOString(),
        },
      ];
      writeJson(agentsKey(workspaceId), next);
    },
    [workspaceId],
  );

  const removeAgent = useCallback(
    (id: string) => {
      const cur = readJson<AgentProfile[]>(agentsKey(workspaceId), DEFAULT_AGENTS);
      writeJson(
        agentsKey(workspaceId),
        cur.filter((a) => a.id !== id),
      );
    },
    [workspaceId],
  );

  const toggleAgentStatus = useCallback(
    (id: string) => {
      const cur = readJson<AgentProfile[]>(agentsKey(workspaceId), DEFAULT_AGENTS);
      writeJson(
        agentsKey(workspaceId),
        cur.map((a) =>
          a.id === id ? { ...a, status: a.status === "paused" ? "idle" : "paused" } : a,
        ),
      );
    },
    [workspaceId],
  );

  const assignAgentToTask = useCallback(
    (taskId: string, agentId: string | null) => {
      const cur = readJson<Record<string, string>>(assignKey(workspaceId), EMPTY_ASSIGN);
      const next = { ...cur };
      if (!agentId) delete next[taskId];
      else next[taskId] = agentId;
      writeJson(assignKey(workspaceId), next);
    },
    [workspaceId],
  );

  const launchAgentRun = useCallback(
    (input: {
      taskId: string;
      taskCode: string;
      taskTitle: string;
      projectId: string;
      agentId: string;
      branchName: string;
    }) => {
      const curAgents = readJson<AgentProfile[]>(agentsKey(workspaceId), DEFAULT_AGENTS);
      const agent = curAgents.find((a) => a.id === input.agentId);
      const curRuns = readJson<AgentRun[]>(runsKey(workspaceId), EMPTY_RUNS);
      const run: AgentRun = {
        id: `run_${Date.now().toString(36)}`,
        taskId: input.taskId,
        taskCode: input.taskCode,
        taskTitle: input.taskTitle,
        projectId: input.projectId,
        agentId: input.agentId,
        agentName: agent?.name ?? "Agent",
        branchName: input.branchName,
        status: "running",
        summary: `Initialized workspace context for ${input.taskCode} on branch ${input.branchName}.`,
        startedAt: new Date().toISOString(),
      };
      writeJson(runsKey(workspaceId), [run, ...curRuns]);
      assignAgentToTask(input.taskId, input.agentId);
      return run;
    },
    [workspaceId, assignAgentToTask],
  );

  const updateRun = useCallback(
    (runId: string, patch: Partial<Pick<AgentRun, "status" | "prUrl" | "summary" | "finishedAt">>) => {
      const curRuns = readJson<AgentRun[]>(runsKey(workspaceId), EMPTY_RUNS);
      writeJson(
        runsKey(workspaceId),
        curRuns.map((r) => (r.id === runId ? { ...r, ...patch } : r)),
      );
    },
    [workspaceId],
  );

  return {
    agents,
    runs,
    assignments,
    addAgent,
    removeAgent,
    toggleAgentStatus,
    assignAgentToTask,
    launchAgentRun,
    updateRun,
  };
}
