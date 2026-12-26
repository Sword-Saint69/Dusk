"use client";

import { use, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FEEDBACK_STATUS_LABEL,
  FEEDBACK_STATUS_TONE,
  FEEDBACK_TYPE_LABEL,
  FEEDBACK_TYPE_TONE,
} from "@/lib/domain/feedback";
import { fmtRelative } from "@/lib/domain/format";
import { PRIORITY_META, priorityLevel, priorityToApi } from "@/lib/domain/task";
import { useFeedbackMutations, useProjectFeedbacks } from "@/lib/hooks/feedback";
import { useCreateTask, useProjectModules } from "@/lib/hooks/tasks";
import { useWorkspace } from "@/lib/workspace/WorkspaceContext";
import { useToast } from "@/lib/toast/ToastProvider";
import { Badge, EmptyState, ErrorState, SkeletonRows } from "@/components/ui/feedback";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/Modal";
import { IconCheck, IconClose, IconClock, IconInbox, IconPlus, IconArrowRight } from "@/components/icons";

export default function ProjectTriagePage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  const { workspaceId } = useWorkspace();
  const router = useRouter();
  const toast = useToast();

  const [filter, setFilter] = useState<"queue" | "all">("queue");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newType, setNewType] = useState<"bug" | "feature" | "improvement">("bug");
  const [newPriority, setNewPriority] = useState(2);
  const [targetModuleId, setTargetModuleId] = useState("");

  const list = useProjectFeedbacks(workspaceId, projectId, {});
  const modules = useProjectModules(workspaceId, projectId);
  const fm = useFeedbackMutations(workspaceId, projectId);
  const createTask = useCreateTask(workspaceId, projectId);

  const allItems = list.data?.items ?? [];
  const items = useMemo(
    () =>
      filter === "queue"
        ? allItems.filter((f) => f.status === "pending" || f.status === "discussing")
        : allItems,
    [allItems, filter],
  );

  const selected = useMemo(
    () => items.find((f) => f.id === selectedId) ?? items[0] ?? null,
    [items, selectedId],
  );

  const pendingCount = useMemo(
    () => allItems.filter((f) => f.status === "pending" || f.status === "discussing").length,
    [allItems],
  );

  const handleAccept = async () => {
    if (!selected) return;
    try {
      const task = await createTask.mutateAsync({
        body: {
          title: selected.featureName || selected.content.slice(0, 80),
          description: `${selected.content}\n\n---\n*Triaged from ${selected.code} (${selected.submitterName})*`,
          status: "todo",
          priority: selected.priority || priorityToApi(2),
          moduleId: targetModuleId || undefined,
        },
      });
      await fm.link.mutateAsync({ id: selected.id, taskId: task.id });
      await fm.setStatus.mutateAsync({ id: selected.id, status: "acknowledged" });
      toast.success(`Accepted into backlog as ${task.code}`);
    } catch (e) {
      toast.error(e);
    }
  };

  const handleStatus = async (status: "discussing" | "canceled") => {
    if (!selected) return;
    try {
      await fm.setStatus.mutateAsync({ id: selected.id, status });
      toast.success(status === "discussing" ? "Snoozed to Discussing" : "Declined");
    } catch (e) {
      toast.error(e);
    }
  };

  const handleCreateIntake = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;
    try {
      await fm.create.mutateAsync({
        featureName: newTitle.trim(),
        content: newContent.trim(),
        feedbackType: newType,
        priority: priorityToApi(newPriority as 0 | 1 | 2 | 3),
        submitterName: "Internal Triage",
        submitterCompany: "",
      });
      setCreating(false);
      setNewTitle("");
      setNewContent("");
      toast.success("Added to triage queue");
    } catch (err) {
      toast.error(err);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface">
      <div className="flex h-toolbar shrink-0 items-center gap-3 border-b border-line px-5 max-sm:px-4">
        <div className="flex items-center gap-2">
          <IconInbox size={15} className="text-ink-muted" />
          <span className="text-[14px] font-semibold text-ink">Triage Queue</span>
          <span className="rounded-full bg-surface-sunken px-2 py-0.5 tabular-nums text-[12px] text-ink-muted">
            {pendingCount} waiting
          </span>
        </div>

        <div className="ml-2 flex items-center gap-1 rounded-md bg-surface-sunken p-0.5">
          <button
            type="button"
            onClick={() => setFilter("queue")}
            className={`rounded px-2.5 py-1 text-[12.5px] font-medium ${
              filter === "queue" ? "bg-surface text-ink shadow-xs" : "text-ink-muted hover:text-ink"
            }`}
          >
            Needs Triage ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`rounded px-2.5 py-1 text-[12.5px] font-medium ${
              filter === "all" ? "bg-surface text-ink shadow-xs" : "text-ink-muted hover:text-ink"
            }`}
          >
            All Intake ({allItems.length})
          </button>
        </div>

        <span className="flex-1" />
        <Button size="sm" variant="primary" onClick={() => setCreating(true)}>
          <IconPlus size={13} /> New Intake
        </Button>
      </div>

      {list.isLoading ? (
        <SkeletonRows rows={8} />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          className="flex-1"
          icon={<IconInbox size={28} />}
          title="Triage queue is clear"
          description="Incoming bug reports, feature requests, and client feedback will appear here for review."
          action={
            <Button size="sm" variant="primary" onClick={() => setCreating(true)}>
              <IconPlus size={13} /> Add Intake Item
            </Button>
          }
        />
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden md:grid-cols-[360px_1fr]">
          <ul className="min-h-0 divide-y divide-line overflow-y-auto border-r border-line">
            {items.map((item) => {
              const active = selected?.id === item.id;
              const pLvl = priorityLevel(item.priority);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`flex w-full flex-col gap-1.5 px-4 py-3 text-left transition-colors ${
                      active ? "bg-accent-soft/60" : "hover:bg-hover"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums text-[12px] font-medium text-ink-faint">{item.code}</span>
                      <Badge tone={FEEDBACK_TYPE_TONE[item.feedbackType]}>{FEEDBACK_TYPE_LABEL[item.feedbackType]}</Badge>
                      <span className="ml-auto text-[11.5px] text-ink-faint">{fmtRelative(item.createdAt)}</span>
                    </div>
                    <p className="line-clamp-1 text-[14px] font-medium text-ink">{item.featureName || item.content}</p>
                    <div className="flex items-center gap-2 text-[12px] text-ink-muted">
                      <span>{item.submitterName}</span>
                      <span>·</span>
                      <span>{pLvl !== null ? PRIORITY_META[pLvl].tag : "—"}</span>
                      <span className="ml-auto">
                        <Badge tone={FEEDBACK_STATUS_TONE[item.status]}>{FEEDBACK_STATUS_LABEL[item.status]}</Badge>
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          {selected && (
            <div className="flex min-h-0 flex-col overflow-y-auto p-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="tabular-nums text-[13px] font-semibold text-ink-faint">{selected.code}</span>
                <Badge tone={FEEDBACK_TYPE_TONE[selected.feedbackType]}>{FEEDBACK_TYPE_LABEL[selected.feedbackType]}</Badge>
                <Badge tone={FEEDBACK_STATUS_TONE[selected.status]}>{FEEDBACK_STATUS_LABEL[selected.status]}</Badge>
                <span className="ml-auto text-[12.5px] text-ink-faint">
                  Submitted by <strong className="font-medium text-ink-2">{selected.submitterName}</strong> · {fmtRelative(selected.createdAt)}
                </span>
              </div>

              <h2 className="mt-3 text-[20px] font-semibold text-ink">{selected.featureName || "Untitled intake"}</h2>

              <div className="mt-4 rounded-lg border border-line bg-surface-sunken/40 p-4 text-[14px] leading-relaxed text-ink-2 whitespace-pre-wrap">
                {selected.content}
              </div>

              <div className="mt-6 flex flex-col gap-3 rounded-lg border border-line p-4">
                <p className="text-[13px] font-semibold text-ink">Triage Actions</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    small
                    aria-label="Target module"
                    value={targetModuleId}
                    onChange={(e) => setTargetModuleId(e.target.value)}
                    className="w-44"
                  >
                    <option value="">No module</option>
                    {(modules.data ?? []).map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </Select>

                  <Button
                    size="sm"
                    variant="primary"
                    loading={createTask.isPending || fm.link.isPending}
                    onClick={handleAccept}
                  >
                    <IconCheck size={13} /> Accept &amp; Create Task
                  </Button>

                  <Button
                    size="sm"
                    loading={fm.setStatus.isPending}
                    onClick={() => handleStatus("discussing")}
                  >
                    <IconClock size={13} /> Snooze / Discuss
                  </Button>

                  <Button
                    size="sm"
                    variant="danger"
                    loading={fm.setStatus.isPending}
                    onClick={() => handleStatus("canceled")}
                  >
                    <IconClose size={13} /> Decline
                  </Button>

                  <Button
                    size="sm"
                    variant="ghost"
                    className="ml-auto"
                    onClick={() => router.push(`/projects/${projectId}/feedback`)}
                  >
                    Open Feedback Settings <IconArrowRight size={12} />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="New Intake Item" width={480}>
        <form onSubmit={handleCreateIntake} className="flex flex-col gap-3">
          <Field label="Title">
            {(p) => <Input {...p} value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Short summary of request or bug…" autoFocus />}
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Type">
              {(p) => (
                <Select {...p} value={newType} onChange={(e) => setNewType(e.target.value as "bug" | "feature" | "improvement")}>
                  <option value="bug">Bug</option>
                  <option value="feature">Feature</option>
                  <option value="improvement">Improvement</option>
                </Select>
              )}
            </Field>
            <Field label="Priority">
              {(p) => (
                <Select {...p} value={String(newPriority)} onChange={(e) => setNewPriority(Number(e.target.value))}>
                  <option value="0">P0 · Urgent</option>
                  <option value="1">P1 · High</option>
                  <option value="2">P2 · Medium</option>
                  <option value="3">P3 · Low</option>
                </Select>
              )}
            </Field>
          </div>
          <Field label="Details">
            {(p) => <Textarea {...p} rows={4} value={newContent} onChange={(e) => setNewContent(e.target.value)} placeholder="Describe the issue, reproduction steps, or request…" />}
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => setCreating(false)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={fm.create.isPending} disabled={!newTitle.trim() || !newContent.trim()}>
              Submit to Queue
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
