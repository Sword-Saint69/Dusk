"use client";

import { useCallback, useSyncExternalStore } from "react";

export type AutomationTrigger =
  | "task_created"
  | "status_changed"
  | "priority_urgent"
  | "overdue";

export type AutomationAction =
  | "set_status"
  | "set_priority"
  | "assign_agent"
  | "tag_label";

export interface AutomationRule {
  id: string;
  name: string;
  enabled: boolean;
  trigger: AutomationTrigger;
  conditionText: string;
  action: AutomationAction;
  actionValue: string;
  runCount: number;
  lastRunAt?: string;
}

const EMPTY: AutomationRule[] = [];
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

const storageKey = (projectId: string) => `kairso.automations.${projectId}`;
const cache = new Map<string, { raw: string | null; parsed: AutomationRule[] }>();

function readRules(projectId: string): AutomationRule[] {
  if (typeof window === "undefined" || !projectId) return EMPTY;
  const key = storageKey(projectId);
  try {
    const raw = localStorage.getItem(key);
    const hit = cache.get(key);
    if (hit && hit.raw === raw) return hit.parsed;
    if (!raw) {
      cache.set(key, { raw: null, parsed: EMPTY });
      return EMPTY;
    }
    const parsed = JSON.parse(raw) as AutomationRule[];
    cache.set(key, { raw, parsed });
    return parsed;
  } catch {
    return EMPTY;
  }
}

function writeRules(projectId: string, rules: AutomationRule[]) {
  try {
    const raw = JSON.stringify(rules);
    const key = storageKey(projectId);
    localStorage.setItem(key, raw);
    cache.set(key, { raw, parsed: rules });
  } catch {
    /* ignore */
  }
  notify();
}

export function useProjectAutomations(projectId: string) {
  const rules = useSyncExternalStore(
    subscribe,
    () => readRules(projectId),
    () => EMPTY,
  );

  const addRule = useCallback(
    (input: Omit<AutomationRule, "id" | "runCount" | "enabled">) => {
      const cur = readRules(projectId);
      const next: AutomationRule[] = [
        ...cur,
        {
          ...input,
          id: `rule_${Date.now().toString(36)}`,
          enabled: true,
          runCount: 0,
        },
      ];
      writeRules(projectId, next);
    },
    [projectId],
  );

  const toggleRule = useCallback(
    (id: string) => {
      const cur = readRules(projectId);
      writeRules(
        projectId,
        cur.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)),
      );
    },
    [projectId],
  );

  const deleteRule = useCallback(
    (id: string) => {
      const cur = readRules(projectId);
      writeRules(
        projectId,
        cur.filter((r) => r.id !== id),
      );
    },
    [projectId],
  );

  const recordRun = useCallback(
    (id: string, matches: number) => {
      const cur = readRules(projectId);
      writeRules(
        projectId,
        cur.map((r) =>
          r.id === id
            ? { ...r, runCount: r.runCount + matches, lastRunAt: new Date().toISOString() }
            : r,
        ),
      );
    },
    [projectId],
  );

  return { rules, addRule, toggleRule, deleteRule, recordRun };
}
