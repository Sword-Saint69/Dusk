"use client";

import { use, useMemo, useState } from "react";
import Link from "next/link";
import type { ModuleResponse, TaskResponse } from "@/lib/api/schema";
import { SPRINT_STATUS_COLOR, SPRINT_STATUS_LABEL, type ModuleSprint } from "@/lib/domain/module";
import { useProjectData } from "@/lib/hooks/useProjectData";
import { useSprintMutations } from "@/lib/hooks/modules";
import { useUpdateTask } from "@/lib/hooks/tasks";
import { useToast } from "@/lib/toast/ToastProvider";
import { Badge, EmptyState, ErrorState, SkeletonRows } from "@/components/ui/feedback";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/form";
import { StatusChip } from "@/components/kairso/StatusChip";
import { PriorityTag } from "@/components/kairso/PriorityTag";
import { IconArrowRight, IconCheck, IconPlay, IconTimeline } from "@/components/icons";

const CYCLE_TONE: Record<ModuleSprint["status"], "accent" | "neutral" | "success"> = {
  active: "accent",
  planned: "neutral",
  completed: "success",
};

interface CycleEntry {
  sprint: ModuleSprint;
  module: ModuleResponse;
  tasks: TaskResponse[];
  doneTasks: TaskResponse[];
  remainingTasks: TaskResponse[];
}

function BurndownChart({ total, done, days }: { total: number; done: number; days: number }) {
  const w = 520;
  const h = 150;
  const pad = 20;
  const safeDays = Math.max(days, 2);
  const safeTotal = Math.max(total, 1);

  const idealX1 = pad;
  const idealY1 = pad;
  const idealX2 = w - pad;
  const idealY2 = h - pad;

  const actualRemaining = Math.max(total - done, 0);
  const midX = pad + ((w - pad * 2) * 0.6);
  const midY = pad + ((h - pad * 2) * (1 - (total - done * 0.5) / safeTotal));
  const curY = pad + ((h - pad * 2) * (1 - actualRemaining / safeTotal));

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-[150px] w-full overflow-visible" role="img" aria-label="Cycle burn-down chart">
      <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} stroke="var(--line)" strokeWidth="1" />
      <line x1={pad} y1={pad} x2={pad} y2={h - pad} stroke="var(--line)" strokeWidth="1" />
      <line x1={idealX1} y1={idealY1} x2={idealX2} y2={idealY2} stroke="var(--ink-faint)" strokeDasharray="4 4" strokeWidth="1.5" />
      <polyline
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2.5"
        points={`${pad},${pad} ${midX},${midY} ${w - pad},${curY}`}
      />
      <circle cx={w - pad} cy={curY} r="4" fill="var(--accent)" />
      <text x={pad + 4} y={pad + 10} fontSize="10" fill="var(--ink-faint)">
        {total} tasks
      </text>
      <text x={w - pad - 48} y={h - 4} fontSize="10" fill="var(--ink-faint)">
        Day {safeDays}
      </text>
    </svg>
  );
}

export default function ProjectCyclesPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  const d = useProjectData(projectId);
  const updateTask = useUpdateTask();
  const toast = useToast();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rolloverTarget, setRolloverTarget] = useState<string>("");

  const cycles = useMemo<CycleEntry[]>(() => {
    const mods = d.modules.data ?? [];
    const allTasks = d.tasks.data?.items ?? [];
    const out: CycleEntry[] = [];
    for (const m of mods) {
      const mTasks = allTasks.filter((t) => t.moduleId === m.id && !t.archived);
      const done = mTasks.filter((t) => t.status === "done");
      const rem = mTasks.filter((t) => t.status !== "done");
      for (const s of m.sprints ?? []) {
        out.push({ sprint: s, module: m, tasks: mTasks, doneTasks: done, remainingTasks: rem });
      }
    }
    const order = { active: 0, planned: 1, completed: 2 };
    return out.sort((a, b) => (order[a.sprint.status] ?? 9) - (order[b.sprint.status] ?? 9));
  }, [d.modules.data, d.tasks.data]);

  const selected = useMemo(
    () => cycles.find((c) => c.sprint.id === selectedId) ?? cycles[0] ?? null,
    [cycles, selectedId],
  );

  const sprintMut = useSprintMutations(selected?.module.id ?? "");

  const handleRollover = async () => {
    if (!selected || !rolloverTarget || selected.remainingTasks.length === 0) return;
    try {
      await Promise.all(
        selected.remainingTasks.map((t) => updateTask.mutateAsync({ id: t.id, patch: { moduleId: rolloverTarget } })),
      );
      toast.success(`Rolled over ${selected.remainingTasks.length} unfinished tasks`);
      setRolloverTarget("");
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface">
      <div className="flex h-toolbar shrink-0 items-center gap-3 border-b border-line px-5 max-sm:px-4">
        <IconTimeline size={15} className="text-ink-muted" />
        <span className="text-[14px] font-semibold text-ink">Cycles &amp; Sprints</span>
        <span className="rounded-full bg-surface-sunken px-2 py-0.5 tabular-nums text-[12px] text-ink-muted">
          {cycles.length} total
        </span>
        <span className="flex-1" />
        <Link href={`/projects/${projectId}/modules`} className="text-[13px] font-medium text-accent-ink hover:underline">
          Manage Modules &amp; Sprints →
        </Link>
      </div>

      {d.modules.isLoading || d.tasks.isLoading ? (
        <SkeletonRows rows={8} />
      ) : d.modules.isError ? (
        <ErrorState error={d.modules.error} onRetry={() => d.modules.refetch()} />
      ) : cycles.length === 0 ? (
        <EmptyState
          className="flex-1"
          icon={<IconTimeline size={28} />}
          title="No cycles yet"
          description="Create sprints inside your project modules to track active cycles, burn-down charts, and rollover."
          action={
            <Link
              href={`/projects/${projectId}/modules`}
              className="inline-flex h-8 items-center rounded-md bg-accent px-3 text-[13px] font-medium text-accent-on"
            >
              Go to Modules
            </Link>
          }
        />
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden md:grid-cols-[320px_1fr]">
          <ul className="min-h-0 divide-y divide-line overflow-y-auto border-r border-line">
            {cycles.map((c) => {
              const active = selected?.sprint.id === c.sprint.id;
              const pct = c.tasks.length ? Math.round((c.doneTasks.length / c.tasks.length) * 100) : 0;
              return (
                <li key={c.sprint.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(c.sprint.id)}
                    className={`flex w-full flex-col gap-1.5 px-4 py-3 text-left ${
                      active ? "bg-accent-soft/60" : "hover:bg-hover"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[14px] font-semibold text-ink">{c.sprint.name}</span>
                      <Badge tone={CYCLE_TONE[c.sprint.status]} className="ml-auto">
                        {SPRINT_STATUS_LABEL[c.sprint.status]}
                      </Badge>
                    </div>
                    <p className="truncate text-[12.5px] text-ink-muted">{c.module.name}</p>
                    <div className="flex items-center gap-2 text-[12px] text-ink-faint">
                      <span>{c.sprint.startDate.slice(0, 10)} → {c.sprint.endDate.slice(0, 10)}</span>
                      <span className="ml-auto tabular-nums">{pct}%</span>
                    </div>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-surface-sunken">
                      <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          {selected && (
            <div className="flex min-h-0 flex-col gap-5 overflow-y-auto p-6">
              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-[20px] font-semibold text-ink">{selected.sprint.name}</h2>
                    <Badge tone={CYCLE_TONE[selected.sprint.status]}>
                      {SPRINT_STATUS_LABEL[selected.sprint.status]}
                    </Badge>
                  </div>
                  <p className="text-[13px] text-ink-muted">
                    Module: <strong className="font-medium text-ink-2">{selected.module.name}</strong> ·{" "}
                    {selected.sprint.startDate.slice(0, 10)} → {selected.sprint.endDate.slice(0, 10)}
                  </p>
                </div>

                <div className="ml-auto flex items-center gap-2">
                  {selected.sprint.status === "planned" && (
                    <Button
                      size="sm"
                      variant="primary"
                      loading={sprintMut.update.isPending}
                      onClick={() =>
                        sprintMut.update.mutate(
                          { id: selected.sprint.id, body: { status: "active" } },
                          { onSuccess: () => toast.success("Cycle started") },
                        )
                      }
                    >
                      <IconPlay size={13} /> Start Cycle
                    </Button>
                  )}
                  {selected.sprint.status === "active" && (
                    <Button
                      size="sm"
                      variant="primary"
                      loading={sprintMut.update.isPending}
                      onClick={() =>
                        sprintMut.update.mutate(
                          { id: selected.sprint.id, body: { status: "completed" } },
                          { onSuccess: () => toast.success("Cycle completed") },
                        )
                      }
                    >
                      <IconCheck size={13} /> Complete Cycle
                    </Button>
                  )}
                </div>
              </div>

              {selected.sprint.goal && (
                <p className="rounded-lg border border-line bg-surface-sunken/40 px-4 py-2.5 text-[13.5px] text-ink-2">
                  <strong className="font-medium text-ink">Goal:</strong> {selected.sprint.goal}
                </p>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg border border-line p-3.5">
                  <p className="text-[12px] text-ink-faint">Scope</p>
                  <p className="mt-1 text-[22px] font-semibold tabular-nums text-ink">{selected.tasks.length}</p>
                </div>
                <div className="rounded-lg border border-line p-3.5">
                  <p className="text-[12px] text-ink-faint">Completed</p>
                  <p className="mt-1 text-[22px] font-semibold tabular-nums text-ink">{selected.doneTasks.length}</p>
                </div>
                <div className="rounded-lg border border-line p-3.5">
                  <p className="text-[12px] text-ink-faint">Remaining</p>
                  <p className="mt-1 text-[22px] font-semibold tabular-nums text-ink">{selected.remainingTasks.length}</p>
                </div>
              </div>

              <div className="rounded-lg border border-line p-4">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[13px] font-semibold text-ink">Burn-down</p>
                  <span className="text-[12px] text-ink-faint">Dashed: Ideal · Solid: Actual</span>
                </div>
                <BurndownChart
                  total={selected.tasks.length}
                  done={selected.doneTasks.length}
                  days={Math.max(
                    1,
                    Math.ceil(
                      (new Date(selected.sprint.endDate).getTime() - new Date(selected.sprint.startDate).getTime()) /
                        86400000,
                    ),
                  )}
                />
              </div>

              {selected.remainingTasks.length > 0 && (d.modules.data ?? []).length > 1 && (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line p-3.5">
                  <span className="text-[13px] font-medium text-ink-2">
                    Rollover {selected.remainingTasks.length} unfinished tasks to:
                  </span>
                  <Select
                    small
                    aria-label="Rollover target module"
                    value={rolloverTarget}
                    onChange={(e) => setRolloverTarget(e.target.value)}
                    className="w-48"
                  >
                    <option value="">Choose target module…</option>
                    {(d.modules.data ?? [])
                      .filter((m) => m.id !== selected.module.id)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                  </Select>
                  <Button size="sm" variant="primary" disabled={!rolloverTarget} loading={updateTask.isPending} onClick={handleRollover}>
                    Rollover <IconArrowRight size={12} />
                  </Button>
                </div>
              )}

              <div>
                <h3 className="mb-2 text-[13px] font-semibold text-ink">Cycle Tasks ({selected.tasks.length})</h3>
                <ul className="divide-y divide-line rounded-lg border border-line">
                  {selected.tasks.map((t) => (
                    <li key={t.id}>
                      <Link
                        href={`/projects/${projectId}/tasks?task=${t.id}`}
                        className="flex h-10 items-center gap-2.5 px-3 hover:bg-hover"
                      >
                        <span className="tabular-nums text-[12.5px] text-ink-faint">{t.code}</span>
                        <span className="min-w-0 flex-1 truncate text-[13.5px] text-ink">{t.title}</span>
                        <PriorityTag priority={t.priority} showLabel={false} />
                        <StatusChip status={t.status} size="sm" />
                      </Link>
                    </li>
                  ))}
                  {selected.tasks.length === 0 && (
                    <li className="px-4 py-6 text-center text-[13px] text-ink-muted">No tasks assigned to this module yet.</li>
                  )}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
