"use client";

import { useMemo } from "react";
import { useWorkspace } from "@/lib/workspace/WorkspaceContext";
import { useProjectMembers, useProjectModules, useProjectTasks } from "@/lib/hooks/tasks";
import { STATUS_META, TASK_STATUSES } from "@/lib/domain/task";
import { Skeleton } from "@/components/ui/feedback";

export function VelocityAnalytics({ projectId }: { projectId: string }) {
  const { workspaceId } = useWorkspace();
  const tasks = useProjectTasks(workspaceId, projectId);
  const modules = useProjectModules(workspaceId, projectId);
  const members = useProjectMembers(workspaceId, projectId);

  const items = tasks.data?.items ?? [];

  const statusCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of items) {
      map.set(t.status, (map.get(t.status) ?? 0) + 1);
    }
    return TASK_STATUSES.map((s) => ({
      status: s,
      label: STATUS_META[s].label,
      count: map.get(s) ?? 0,
    }));
  }, [items]);

  const workload = useMemo(() => {
    const map = new Map<string, { name: string; open: number; done: number; hours: number }>();
    for (const m of members.data ?? []) {
      map.set(m.userId, { name: m.userName, open: 0, done: 0, hours: 0 });
    }
    for (const t of items) {
      for (const w of t.workers ?? []) {
        const entry = map.get(w.user.id) ?? { name: w.user.name, open: 0, done: 0, hours: 0 };
        if (t.status === "done") entry.done += 1;
        else entry.open += 1;
        entry.hours += t.estimation || 0;
        map.set(w.user.id, entry);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.open + b.done - (a.open + a.done));
  }, [items, members.data]);

  const cycleVelocity = useMemo(() => {
    const out: Array<{ name: string; completed: number; total: number }> = [];
    for (const mod of modules.data ?? []) {
      const mTasks = items.filter((t) => t.moduleId === mod.id);
      const done = mTasks.filter((t) => t.status === "done").length;
      for (const s of mod.sprints ?? []) {
        out.push({ name: s.name, completed: done, total: mTasks.length });
      }
    }
    return out;
  }, [items, modules.data]);

  if (tasks.isLoading) return <Skeleton className="h-40 w-full" />;

  const maxWorkload = Math.max(1, ...workload.map((w) => w.open + w.done));

  return (
    <section className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3" aria-label="Velocity and Workload Analytics">
      <div className="rounded-lg border border-line bg-surface p-4">
        <h3 className="mb-3 text-[13px] font-semibold text-ink">Status Distribution</h3>
        <div className="flex flex-col gap-2">
          {statusCounts.map((s) => {
            const pct = items.length ? Math.round((s.count / items.length) * 100) : 0;
            return (
              <div key={s.status} className="flex items-center gap-2 text-[12.5px]">
                <span className="w-24 truncate text-ink-2">{s.label}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-sunken">
                  <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
                </div>
                <span className="w-8 text-right tabular-nums text-ink-faint">{s.count}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-lg border border-line bg-surface p-4">
        <h3 className="mb-3 text-[13px] font-semibold text-ink">Assignee Workload</h3>
        {workload.length === 0 ? (
          <p className="text-[13px] text-ink-muted">No assigned tasks yet.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {workload.slice(0, 6).map((w) => (
              <div key={w.name} className="flex items-center gap-2 text-[12.5px]">
                <span className="w-24 truncate text-ink-2">{w.name}</span>
                <div className="flex h-2 flex-1 overflow-hidden rounded-full bg-surface-sunken">
                  <div className="h-full bg-accent" style={{ width: `${(w.done / maxWorkload) * 100}%` }} />
                  <div className="h-full bg-ink-faint/40" style={{ width: `${(w.open / maxWorkload) * 100}%` }} />
                </div>
                <span className="w-14 text-right tabular-nums text-ink-faint">
                  {w.done}/{w.open + w.done}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-lg border border-line bg-surface p-4">
        <h3 className="mb-3 text-[13px] font-semibold text-ink">Cycle Velocity</h3>
        {cycleVelocity.length === 0 ? (
          <p className="text-[13px] text-ink-muted">Add sprints to modules to track cycle velocity.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {cycleVelocity.slice(0, 6).map((c) => {
              const pct = c.total ? Math.round((c.completed / c.total) * 100) : 0;
              return (
                <div key={c.name} className="flex items-center gap-2 text-[12.5px]">
                  <span className="w-24 truncate text-ink-2">{c.name}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-sunken">
                    <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="w-12 text-right tabular-nums text-ink-faint">
                    {c.completed}/{c.total}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
