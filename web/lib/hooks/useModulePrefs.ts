"use client";

import { useCallback, useSyncExternalStore } from "react";

export type WorkspaceModuleKey =
  | "inbox"
  | "myTasks"
  | "threads"
  | "calendar"
  | "initiatives"
  | "files"
  | "quotes"
  | "org"
  | "payroll"
  | "analytics";

export type ProjectTabKey = "modules" | "resources" | "feedback" | "code" | "stats";

export interface ModulePrefs {
  workspace: Record<WorkspaceModuleKey, boolean>;
  project: Record<ProjectTabKey, boolean>;
}

const DEFAULT_PREFS: ModulePrefs = {
  workspace: {
    inbox: true,
    myTasks: true,
    threads: true,
    calendar: true,
    initiatives: true,
    files: true,
    quotes: true,
    org: true,
    payroll: true,
    analytics: true,
  },
  project: {
    modules: true,
    resources: true,
    feedback: true,
    code: true,
    stats: true,
  },
};

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

const storageKey = (workspaceId: string) => `kairso.modules.${workspaceId || "default"}`;
const cache = new Map<string, { raw: string | null; parsed: ModulePrefs }>();

function readPrefs(workspaceId: string): ModulePrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  const key = storageKey(workspaceId);
  try {
    const raw = localStorage.getItem(key);
    const hit = cache.get(key);
    if (hit && hit.raw === raw) return hit.parsed;
    if (!raw) {
      cache.set(key, { raw: null, parsed: DEFAULT_PREFS });
      return DEFAULT_PREFS;
    }
    const parsedRaw = JSON.parse(raw) as Partial<ModulePrefs>;
    const parsed: ModulePrefs = {
      workspace: { ...DEFAULT_PREFS.workspace, ...(parsedRaw.workspace ?? {}) },
      project: { ...DEFAULT_PREFS.project, ...(parsedRaw.project ?? {}) },
    };
    cache.set(key, { raw, parsed });
    return parsed;
  } catch {
    return DEFAULT_PREFS;
  }
}

export function useModulePrefs(workspaceId: string) {
  const prefs = useSyncExternalStore(
    subscribe,
    () => readPrefs(workspaceId),
    () => DEFAULT_PREFS,
  );

  const setWorkspaceModule = useCallback(
    (mod: WorkspaceModuleKey, enabled: boolean) => {
      const cur = readPrefs(workspaceId);
      const next: ModulePrefs = {
        ...cur,
        workspace: { ...cur.workspace, [mod]: enabled },
      };
      try {
        const raw = JSON.stringify(next);
        const key = storageKey(workspaceId);
        localStorage.setItem(key, raw);
        cache.set(key, { raw, parsed: next });
      } catch {
        /* ignore storage errors */
      }
      notify();
    },
    [workspaceId],
  );

  const setProjectTab = useCallback(
    (tab: ProjectTabKey, enabled: boolean) => {
      const cur = readPrefs(workspaceId);
      const next: ModulePrefs = {
        ...cur,
        project: { ...cur.project, [tab]: enabled },
      };
      try {
        const raw = JSON.stringify(next);
        const key = storageKey(workspaceId);
        localStorage.setItem(key, raw);
        cache.set(key, { raw, parsed: next });
      } catch {
        /* ignore storage errors */
      }
      notify();
    },
    [workspaceId],
  );

  const resetModules = useCallback(() => {
    try {
      const key = storageKey(workspaceId);
      localStorage.removeItem(key);
      cache.delete(key);
    } catch {
      /* ignore */
    }
    notify();
  }, [workspaceId]);

  return { prefs, setWorkspaceModule, setProjectTab, resetModules };
}
