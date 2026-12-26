"use client";

import { useCallback, useSyncExternalStore } from "react";

export type ProjectViewTab = "tasks" | "board" | "timeline" | "calendar";

export interface SavedView {
  id: string;
  name: string;
  tab: ProjectViewTab;
  queryString: string;
  createdAt: string;
}

const EMPTY: SavedView[] = [];
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

const storageKey = (projectId: string) => `kairso.savedViews.${projectId}`;
const cache = new Map<string, { raw: string | null; parsed: SavedView[] }>();

function readViews(projectId: string): SavedView[] {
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
    const parsed = JSON.parse(raw) as SavedView[];
    cache.set(key, { raw, parsed });
    return parsed;
  } catch {
    return EMPTY;
  }
}

export function useSavedViews(projectId: string) {
  const views = useSyncExternalStore(
    subscribe,
    () => readViews(projectId),
    () => EMPTY,
  );

  const saveView = useCallback(
    (name: string, tab: ProjectViewTab, queryString: string) => {
      const clean = name.trim();
      if (!clean) return;
      const cur = readViews(projectId);
      const next: SavedView[] = [
        ...cur,
        {
          id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          name: clean,
          tab,
          queryString,
          createdAt: new Date().toISOString(),
        },
      ];
      try {
        const raw = JSON.stringify(next);
        const key = storageKey(projectId);
        localStorage.setItem(key, raw);
        cache.set(key, { raw, parsed: next });
      } catch {
        /* ignore */
      }
      notify();
    },
    [projectId],
  );

  const deleteView = useCallback(
    (id: string) => {
      const cur = readViews(projectId);
      const next = cur.filter((v) => v.id !== id);
      try {
        const raw = JSON.stringify(next);
        const key = storageKey(projectId);
        localStorage.setItem(key, raw);
        cache.set(key, { raw, parsed: next });
      } catch {
        /* ignore */
      }
      notify();
    },
    [projectId],
  );

  return { views, saveView, deleteView };
}
