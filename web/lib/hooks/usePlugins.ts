"use client";

import { useCallback, useSyncExternalStore } from "react";

export type PluginCategory = "engineering" | "communication" | "design" | "business";

export interface PluginDefinition {
  id: string;
  name: string;
  category: PluginCategory;
  description: string;
  fields: Array<{ key: string; label: string; placeholder: string; secret?: boolean }>;
}

export interface PluginState {
  enabled: boolean;
  config: Record<string, string>;
  updatedAt?: string;
}

export const PLUGIN_CATALOG: PluginDefinition[] = [
  {
    id: "github",
    name: "GitHub Issues & PR Merge",
    category: "engineering",
    description: "Two-way GitHub issue sync, import issues to tasks, and review/merge Pull Requests inside Kairso.",
    fields: [
      { key: "repo", label: "Default Repository (owner/repo)", placeholder: "alexcao194/kairso" },
      { key: "token", label: "Personal Access Token (repo scope)", placeholder: "ghp_…", secret: true },
    ],
  },
  {
    id: "gitlab",
    name: "GitLab Issues & MR Merge",
    category: "engineering",
    description: "Sync GitLab issues and merge Merge Requests directly from the project Code tab.",
    fields: [
      { key: "repo", label: "Project Path (group/project)", placeholder: "my-org/backend" },
      { key: "token", label: "Private Access Token (api scope)", placeholder: "glpat-…", secret: true },
    ],
  },
  {
    id: "sentry",
    name: "Sentry Error Tracking",
    category: "engineering",
    description: "Turn production error spikes into Triage items with stack traces and release tags.",
    fields: [
      { key: "org", label: "Sentry Organization Slug", placeholder: "acme-corp" },
      { key: "token", label: "Auth Token", placeholder: "sntrys_…", secret: true },
    ],
  },
  {
    id: "slack",
    name: "Slack / Discord Notifications",
    category: "communication",
    description: "Post interactive task updates, triage alerts, and cycle summaries to channels.",
    fields: [
      { key: "webhookUrl", label: "Incoming Webhook URL", placeholder: "https://hooks.slack.com/services/…", secret: true },
      { key: "channel", label: "Default Channel", placeholder: "#engineering" },
    ],
  },
  {
    id: "email_triage",
    name: "Email-to-Triage Gateway",
    category: "communication",
    description: "Route support@ emails directly into project Triage queues with SLA tracking.",
    fields: [
      { key: "address", label: "Support Email Address", placeholder: "support@company.com" },
    ],
  },
  {
    id: "figma",
    name: "Figma Design Embeds",
    category: "design",
    description: "Embed live Figma frames in Pages & Tasks and sync Ready-for-Dev handoff status.",
    fields: [
      { key: "token", label: "Figma Personal Access Token", placeholder: "figd_…", secret: true },
    ],
  },
  {
    id: "stripe",
    name: "Stripe Quote Billing",
    category: "business",
    description: "Generate Stripe payment links from Kairso Quotes and auto-mark quotes paid.",
    fields: [
      { key: "apiKey", label: "Stripe Secret Key", placeholder: "sk_live_…", secret: true },
    ],
  },
  {
    id: "custom_webhook",
    name: "Custom Webhook Extension",
    category: "engineering",
    description: "Trigger external serverless functions or custom plugins on workspace events.",
    fields: [
      { key: "url", label: "Endpoint URL", placeholder: "https://api.example.com/kairso-hook" },
      { key: "secret", label: "Signing Secret", placeholder: "whsec_…", secret: true },
    ],
  },
];

const EMPTY: Record<string, PluginState> = {};
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

const storageKey = (ws: string) => `kairso.plugins.${ws || "default"}`;
const cache = new Map<string, { raw: string | null; parsed: Record<string, PluginState> }>();

function readPlugins(ws: string): Record<string, PluginState> {
  if (typeof window === "undefined") return EMPTY;
  const key = storageKey(ws);
  try {
    const raw = localStorage.getItem(key);
    const hit = cache.get(key);
    if (hit && hit.raw === raw) return hit.parsed;
    if (!raw) {
      cache.set(key, { raw: null, parsed: EMPTY });
      return EMPTY;
    }
    const parsed = JSON.parse(raw) as Record<string, PluginState>;
    cache.set(key, { raw, parsed });
    return parsed;
  } catch {
    return EMPTY;
  }
}

export function useWorkspacePlugins(workspaceId: string) {
  const states = useSyncExternalStore(
    subscribe,
    () => readPlugins(workspaceId),
    () => EMPTY,
  );

  const savePlugin = useCallback(
    (pluginId: string, nextState: PluginState) => {
      const cur = readPlugins(workspaceId);
      const next = {
        ...cur,
        [pluginId]: { ...nextState, updatedAt: new Date().toISOString() },
      };
      try {
        const raw = JSON.stringify(next);
        const key = storageKey(workspaceId);
        localStorage.setItem(key, raw);
        cache.set(key, { raw, parsed: next });
      } catch {
        /* ignore */
      }
      notify();
    },
    [workspaceId],
  );

  return { states, savePlugin };
}
