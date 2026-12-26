"use client";

import { use, useMemo, useState } from "react";
import type { TaskResponse } from "@/lib/api/schema";
import { localDateKey } from "@/lib/domain/task";
import { useProjectData } from "@/lib/hooks/useProjectData";
import { useDialogs } from "@/components/dialogs/DialogProvider";
import { ProjectToolbar } from "@/components/project/ProjectToolbar";
import { StatusChip } from "@/components/kairso/StatusChip";
import { PriorityTag } from "@/components/kairso/PriorityTag";
import { Button, IconButton } from "@/components/ui/Button";
import { ErrorState, SkeletonRows } from "@/components/ui/feedback";
import { IconChevronLeft, IconChevronRight, IconPlus } from "@/components/icons";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function buildMonthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const startOffset = (first.getDay() + 6) % 7; // Monday = 0
  const start = new Date(year, month, 1 - startOffset);
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

export default function ProjectCalendarPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  const d = useProjectData(projectId);
  const { openCreateTask } = useDialogs();
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const total = useMemo(() => d.filtered.reduce((n, t) => n + t.estimation, 0), [d.filtered]);
  const days = useMemo(() => buildMonthGrid(cursor.year, cursor.month), [cursor.year, cursor.month]);
  const todayKey = localDateKey(new Date());

  const tasksByDay = useMemo(() => {
    const map = new Map<string, TaskResponse[]>();
    for (const t of d.filtered) {
      const iso = t.endDate ?? t.startDate;
      if (!iso) continue;
      const key = localDateKey(new Date(iso));
      const list = map.get(key) ?? [];
      list.push(t);
      map.set(key, list);
    }
    return map;
  }, [d.filtered]);

  const unscheduled = useMemo(() => d.filtered.filter((t) => !t.endDate && !t.startDate), [d.filtered]);

  const monthLabel = new Date(cursor.year, cursor.month, 1).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

  const shiftMonth = (delta: number) =>
    setCursor((c) => {
      const dt = new Date(c.year, c.month + delta, 1);
      return { year: dt.getFullYear(), month: dt.getMonth() };
    });

  return (
    <>
      <ProjectToolbar
        view={d.view}
        setParams={d.setParams}
        columns={d.columns}
        setColumns={d.setColumns}
        members={d.members.data ?? []}
        labels={d.labels.data ?? []}
        modules={d.modules.data ?? []}
        count={d.filtered.length}
        totalEstimation={total}
        showColumns={false}
        showGroup={false}
      />

      {d.tasks.isLoading ? (
        <SkeletonRows rows={8} height={48} />
      ) : d.tasks.isError ? (
        <ErrorState error={d.tasks.error} onRetry={() => d.tasks.refetch()} />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-surface">
          <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line px-5 max-sm:px-4">
            <IconButton label="Previous month" variant="ghost" size="sm" onClick={() => shiftMonth(-1)}>
              <IconChevronLeft size={14} />
            </IconButton>
            <span className="min-w-[140px] text-center text-[14px] font-semibold text-ink">{monthLabel}</span>
            <IconButton label="Next month" variant="ghost" size="sm" onClick={() => shiftMonth(1)}>
              <IconChevronRight size={14} />
            </IconButton>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                const now = new Date();
                setCursor({ year: now.getFullYear(), month: now.getMonth() });
              }}
            >
              Today
            </Button>
            <span className="ml-auto text-[12.5px] text-ink-faint">
              {unscheduled.length > 0 ? `${unscheduled.length} unscheduled` : "All tasks scheduled"}
            </span>
          </div>

          <div className="grid shrink-0 grid-cols-7 border-b border-line bg-surface-sunken">
            {WEEKDAYS.map((w) => (
              <div key={w} className="px-2.5 py-1.5 text-[12px] font-medium text-ink-faint">
                {w}
              </div>
            ))}
          </div>

          <div className="grid min-h-0 flex-1 grid-cols-7 grid-rows-6 overflow-y-auto">
            {days.map((day) => {
              const key = localDateKey(day);
              const inMonth = day.getMonth() === cursor.month;
              const isToday = key === todayKey;
              const items = tasksByDay.get(key) ?? [];
              return (
                <div
                  key={key}
                  className={`group flex min-h-[104px] flex-col gap-1 border-b border-r border-line p-1.5 ${
                    inMonth ? "bg-surface" : "bg-surface-sunken/50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex size-6 items-center justify-center rounded-full text-[12px] tabular-nums ${
                        isToday
                          ? "bg-accent font-semibold text-accent-on"
                          : inMonth
                            ? "font-medium text-ink-2"
                            : "text-ink-disabled"
                      }`}
                    >
                      {day.getDate()}
                    </span>
                    <button
                      type="button"
                      aria-label={`Add task on ${key}`}
                      onClick={() => openCreateTask({ projectId })}
                      className="rounded p-0.5 text-ink-faint opacity-0 hover:bg-hover hover:text-ink focus:opacity-100 group-hover:opacity-100"
                    >
                      <IconPlus size={12} />
                    </button>
                  </div>

                  <div className="flex flex-col gap-1 overflow-y-auto">
                    {items.slice(0, 3).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => d.setParams({ task: t.id })}
                        className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-left text-[12px] hover:bg-hover ${
                          d.taskId === t.id ? "bg-accent-soft text-accent-ink" : "bg-surface-sunken text-ink"
                        }`}
                      >
                        <PriorityTag priority={t.priority} showLabel={false} />
                        <span className="min-w-0 flex-1 truncate">{t.title}</span>
                        <StatusChip status={t.status} size="sm" />
                      </button>
                    ))}
                    {items.length > 3 && (
                      <span className="px-1.5 text-[11px] font-medium text-ink-faint">+{items.length - 3} more</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
