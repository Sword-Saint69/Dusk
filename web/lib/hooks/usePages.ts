"use client";

import { useCallback, useSyncExternalStore } from "react";

export interface PageRevision {
  id: string;
  title: string;
  content: string;
  savedAt: string;
  savedBy: string;
}

export interface KnowledgePage {
  id: string;
  parentId?: string;
  projectId?: string;
  title: string;
  content: string;
  updatedAt: string;
  updatedBy: string;
  revisions: PageRevision[];
}

const DEFAULT_PAGES: KnowledgePage[] = [
  {
    id: "page-welcome",
    title: "Workspace Handbook",
    content:
      "# Workspace Handbook\n\nWelcome to **Pages** — your collaborative knowledge base.\n\n## Action Items\n- [ ] Review Q1 sprint priorities with the team\n- [ ] Connect GitHub repository in Project Settings\n- [ ] Configure AI teammates in AI Agents & MCP\n\n> Tip: Use the **Convert Action Items** panel to turn any `- [ ]` checklist line into a tracked project task in one click.",
    updatedAt: "2026-01-01T00:00:00Z",
    updatedBy: "System",
    revisions: [],
  },
];

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

const storageKey = (ws: string) => `kairso.pages.${ws || "default"}`;
const cache = new Map<string, { raw: string | null; parsed: KnowledgePage[] }>();

function readPages(ws: string): KnowledgePage[] {
  if (typeof window === "undefined") return DEFAULT_PAGES;
  const key = storageKey(ws);
  try {
    const raw = localStorage.getItem(key);
    const hit = cache.get(key);
    if (hit && hit.raw === raw) return hit.parsed;
    if (!raw) {
      cache.set(key, { raw: null, parsed: DEFAULT_PAGES });
      return DEFAULT_PAGES;
    }
    const parsed = JSON.parse(raw) as KnowledgePage[];
    cache.set(key, { raw, parsed });
    return parsed;
  } catch {
    return DEFAULT_PAGES;
  }
}

function writePages(ws: string, pages: KnowledgePage[]) {
  try {
    const raw = JSON.stringify(pages);
    const key = storageKey(ws);
    localStorage.setItem(key, raw);
    cache.set(key, { raw, parsed: pages });
  } catch {
    /* ignore */
  }
  notify();
}

export function extractActionItems(markdown: string): string[] {
  return markdown
    .split(/\r?\n/)
    .map((line) => line.match(/^\s*[-*]\s*\[\s\]\s+(.+)$/))
    .filter((m): m is RegExpMatchArray => m !== null)
    .map((m) => m[1].trim())
    .filter(Boolean);
}

export function useWorkspacePages(workspaceId: string) {
  const pages = useSyncExternalStore(
    subscribe,
    () => readPages(workspaceId),
    () => DEFAULT_PAGES,
  );

  const addPage = useCallback(
    (input: { title: string; parentId?: string; projectId?: string; author: string }) => {
      const cur = readPages(workspaceId);
      const id = `page_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const nextPage: KnowledgePage = {
        id,
        parentId: input.parentId,
        projectId: input.projectId,
        title: input.title.trim() || "Untitled Page",
        content: `# ${input.title.trim() || "Untitled Page"}\n\n`,
        updatedAt: new Date().toISOString(),
        updatedBy: input.author,
        revisions: [],
      };
      writePages(workspaceId, [...cur, nextPage]);
      return nextPage;
    },
    [workspaceId],
  );

  const updatePage = useCallback(
    (id: string, patch: { title?: string; content?: string; projectId?: string; author: string }) => {
      const cur = readPages(workspaceId);
      const now = new Date().toISOString();
      writePages(
        workspaceId,
        cur.map((p) => {
          if (p.id !== id) return p;
          const rev: PageRevision = {
            id: `rev_${Date.now().toString(36)}`,
            title: p.title,
            content: p.content,
            savedAt: p.updatedAt,
            savedBy: p.updatedBy,
          };
          return {
            ...p,
            title: patch.title ?? p.title,
            content: patch.content ?? p.content,
            projectId: patch.projectId !== undefined ? patch.projectId : p.projectId,
            updatedAt: now,
            updatedBy: patch.author,
            revisions: [rev, ...p.revisions].slice(0, 15),
          };
        }),
      );
    },
    [workspaceId],
  );

  const deletePage = useCallback(
    (id: string) => {
      const cur = readPages(workspaceId);
      writePages(
        workspaceId,
        cur.filter((p) => p.id !== id && p.parentId !== id),
      );
    },
    [workspaceId],
  );

  return { pages, addPage, updatePage, deletePage };
}
