"use client";

import { useCallback, useEffect, useState } from "react";

export type LandingRoute = "/inbox" | "/my-tasks" | "/calendar" | "/initiatives" | "/analytics";

export interface RetentionConfig {
  attachmentDays: "never" | "90" | "180" | "365";
  auditDays: "90" | "365" | "730" | "forever";
  autoArchiveDays: "never" | "30" | "90" | "180";
}

export interface GitSyncConfig {
  enabled: boolean;
  provider: "github" | "gitlab";
  repo: string;
  defaultBranch: string;
  issuePattern: string;
  onPrOpen: "in_review" | "in_progress" | "none";
  onPrMerge: "done" | "in_review" | "none";
  onPrClose: "todo" | "cancelled" | "none";
  autoLinkCommits: boolean;
}

export type WeekdayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export interface CustomHoliday {
  id: string;
  date: string;
  name: string;
}

export interface HolidayWorkweekConfig {
  weekStart: "mon" | "sun";
  workdays: Record<WeekdayKey, boolean>;
  country: "none" | "US" | "VN" | "UK" | "DE" | "JP" | "IN" | "SG";
  customHolidays: CustomHoliday[];
}

export interface AppearanceConfig {
  density: "comfortable" | "compact";
  reducedMotion: boolean;
  vimNav: boolean;
  quickFindKey: "mod+k" | "mod+p" | "slash";
}

export const DEFAULT_RETENTION: RetentionConfig = {
  attachmentDays: "never",
  auditDays: "365",
  autoArchiveDays: "never",
};

export const DEFAULT_GIT_SYNC: GitSyncConfig = {
  enabled: false,
  provider: "github",
  repo: "",
  defaultBranch: "main",
  issuePattern: "DSK-[0-9]+",
  onPrOpen: "in_review",
  onPrMerge: "done",
  onPrClose: "none",
  autoLinkCommits: true,
};

export const DEFAULT_HOLIDAY_WORKWEEK: HolidayWorkweekConfig = {
  weekStart: "mon",
  workdays: { mon: true, tue: true, wed: true, thu: true, fri: true, sat: false, sun: false },
  country: "US",
  customHolidays: [],
};

export const DEFAULT_APPEARANCE: AppearanceConfig = {
  density: "comfortable",
  reducedMotion: false,
  vimNav: false,
  quickFindKey: "mod+k",
};

function useStoredJson<T>(key: string, fallback: T): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(fallback);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<T>;
        setValue(typeof fallback === "object" && fallback !== null ? { ...fallback, ...parsed } : (parsed as T));
      } else {
        setValue(fallback);
      }
    } catch {
      setValue(fallback);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const update = useCallback(
    (next: T) => {
      setValue(next);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* ignore quota errors */
      }
    },
    [key],
  );

  return [value, update];
}

export function useWorkspaceLanding(workspaceId: string) {
  return useStoredJson<LandingRoute>(`dusk.landing.${workspaceId || "default"}`, "/inbox");
}

export function useRetentionConfig(workspaceId: string) {
  return useStoredJson<RetentionConfig>(`dusk.retention.${workspaceId || "default"}`, DEFAULT_RETENTION);
}

export function useGitSyncConfig(workspaceId: string) {
  return useStoredJson<GitSyncConfig>(`dusk.gitsync.${workspaceId || "default"}`, DEFAULT_GIT_SYNC);
}

export function useHolidayWorkweek(workspaceId: string) {
  return useStoredJson<HolidayWorkweekConfig>(`dusk.holidays.${workspaceId || "default"}`, DEFAULT_HOLIDAY_WORKWEEK);
}

export function applyAppearanceToDom(cfg: AppearanceConfig) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (cfg.density === "compact") root.setAttribute("data-density", "compact");
  else root.removeAttribute("data-density");
  if (cfg.reducedMotion) root.setAttribute("data-motion", "reduced");
  else root.removeAttribute("data-motion");
}

export function useAppearanceConfig() {
  const [cfg, setCfg] = useStoredJson<AppearanceConfig>("dusk.appearance", DEFAULT_APPEARANCE);

  useEffect(() => {
    applyAppearanceToDom(cfg);
  }, [cfg]);

  const update = useCallback(
    (next: AppearanceConfig) => {
      applyAppearanceToDom(next);
      setCfg(next);
    },
    [setCfg],
  );

  return [cfg, update] as const;
}
