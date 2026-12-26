"use client";

import { use, useState } from "react";
import type { TaskStatus } from "@/lib/api/schema";
import { matchQuery } from "@/lib/domain/queryLang";
import { priorityToApi } from "@/lib/domain/task";
import { useProjectData } from "@/lib/hooks/useProjectData";
import { useUpdateTask } from "@/lib/hooks/tasks";
import { useWorkspaceAgents } from "@/lib/hooks/useAgents";
import {
  useProjectAutomations,
  type AutomationAction,
  type AutomationRule,
  type AutomationTrigger,
} from "@/lib/hooks/useAutomations";
import { useToast } from "@/lib/toast/ToastProvider";
import { Badge, EmptyState } from "@/components/ui/feedback";
import { Button, IconButton } from "@/components/ui/Button";
import { Field, Input, Select, Switch } from "@/components/ui/form";
import { Modal } from "@/components/ui/Modal";
import { IconPlay, IconPlus, IconTrash, IconZap } from "@/components/icons";

const TRIGGER_LABEL: Record<AutomationTrigger, string> = {
  task_created: "When task is created",
  status_changed: "When status changes",
  priority_urgent: "When priority is Urgent",
  overdue: "When task is overdue",
};

const ACTION_LABEL: Record<AutomationAction, string> = {
  set_status: "Set status to",
  set_priority: "Set priority to",
  assign_agent: "Assign AI teammate",
  tag_label: "Notify / Log",
};

export default function ProjectAutomationsPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  const d = useProjectData(projectId);
  const { rules, addRule, toggleRule, deleteRule, recordRun } = useProjectAutomations(projectId);
  const { agents, assignAgentToTask } = useWorkspaceAgents(d.workspaceId);
  const updateTask = useUpdateTask();
  const toast = useToast();

  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [trigger, setTrigger] = useState<AutomationTrigger>("task_created");
  const [conditionText, setConditionText] = useState("status:todo");
  const [action, setAction] = useState<AutomationAction>("assign_agent");
  const [actionValue, setActionValue] = useState(agents[0]?.id ?? "agent-coder");

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addRule({
      name: name.trim(),
      trigger,
      conditionText: conditionText.trim(),
      action,
      actionValue: actionValue.trim(),
    });
    setCreating(false);
    setName("");
    toast.success("Automation rule created");
  };

  const runRuleNow = async (rule: AutomationRule) => {
    const tasks = d.tasks.data?.items ?? [];
    const matched = tasks.filter((t) => !t.archived && (!rule.conditionText || matchQuery(t, rule.conditionText)));
    if (matched.length === 0) {
      recordRun(rule.id, 0);
      toast.info("No matching tasks found");
      return;
    }
    try {
      if (rule.action === "set_status") {
        await Promise.all(
          matched.map((t) => updateTask.mutateAsync({ id: t.id, patch: { status: rule.actionValue as TaskStatus } })),
        );
      } else if (rule.action === "set_priority") {
        const lvl = Number(rule.actionValue) as 0 | 1 | 2 | 3;
        await Promise.all(
          matched.map((t) => updateTask.mutateAsync({ id: t.id, patch: { priority: priorityToApi(lvl) } })),
        );
      } else if (rule.action === "assign_agent") {
        matched.forEach((t) => assignAgentToTask(t.id, rule.actionValue));
      }
      recordRun(rule.id, matched.length);
      toast.success(`Executed "${rule.name}" on ${matched.length} task(s)`);
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface">
      <div className="flex h-toolbar shrink-0 items-center gap-3 border-b border-line px-5 max-sm:px-4">
        <IconZap size={15} className="text-ink-muted" />
        <span className="text-[14px] font-semibold text-ink">Automation Rules</span>
        <span className="rounded-full bg-surface-sunken px-2 py-0.5 tabular-nums text-[12px] text-ink-muted">
          {rules.length} rules
        </span>
        <span className="flex-1" />
        <Button size="sm" variant="primary" onClick={() => setCreating(true)}>
          <IconPlus size={13} /> New Rule
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-6 max-sm:p-4">
        {rules.length === 0 ? (
          <EmptyState
            icon={<IconZap size={28} />}
            title="No automation rules yet"
            description="Create event-driven rules using JQL conditions to auto-assign AI teammates, update statuses, or escalate priorities."
            action={
              <Button size="sm" variant="primary" onClick={() => setCreating(true)}>
                <IconPlus size={13} /> Create First Rule
              </Button>
            }
          />
        ) : (
          <ul className="mx-auto flex max-w-[900px] flex-col gap-3">
            {rules.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-line p-4">
                <Switch label={`Enable ${r.name}`} checked={r.enabled} onChange={() => toggleRule(r.id)} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[14.5px] font-semibold text-ink">{r.name}</span>
                    <Badge tone={r.enabled ? "success" : "neutral"}>{r.enabled ? "Active" : "Paused"}</Badge>
                  </div>
                  <p className="mt-0.5 text-[13px] text-ink-muted">
                    {TRIGGER_LABEL[r.trigger]} · If{" "}
                    <code className="rounded bg-surface-sunken px-1 py-0.5 font-mono text-[12px] text-ink">
                      {r.conditionText || "any"}
                    </code>{" "}
                    → {ACTION_LABEL[r.action]} <strong>{r.actionValue}</strong>
                  </p>
                </div>
                <span className="tabular-nums text-[12px] text-ink-faint">{r.runCount} runs</span>
                <Button size="sm" onClick={() => runRuleNow(r)} loading={updateTask.isPending}>
                  <IconPlay size={12} /> Run Now
                </Button>
                <IconButton label={`Delete rule ${r.name}`} size="sm" variant="ghost" onClick={() => deleteRule(r.id)}>
                  <IconTrash size={13} />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Modal open={creating} onClose={() => setCreating(false)} title="New Automation Rule" width={500}>
        <form onSubmit={handleCreate} className="flex flex-col gap-3">
          <Field label="Rule Name">
            {(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Auto-assign urgent bugs to DevBot" autoFocus />}
          </Field>
          <Field label="Trigger">
            {(p) => (
              <Select {...p} value={trigger} onChange={(e) => setTrigger(e.target.value as AutomationTrigger)}>
                {Object.entries(TRIGGER_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Condition (JQL syntax)">
            {(p) => <Input {...p} value={conditionText} onChange={(e) => setConditionText(e.target.value)} placeholder="e.g. status:todo AND priority>=high" />}
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Action">
              {(p) => (
                <Select {...p} value={action} onChange={(e) => setAction(e.target.value as AutomationAction)}>
                  <option value="assign_agent">Assign AI teammate</option>
                  <option value="set_status">Set status</option>
                  <option value="set_priority">Set priority (0=P0..3=P3)</option>
                </Select>
              )}
            </Field>
            <Field label="Value">
              {(p) =>
                action === "assign_agent" ? (
                  <Select {...p} value={actionValue} onChange={(e) => setActionValue(e.target.value)}>
                    {agents.map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </Select>
                ) : action === "set_status" ? (
                  <Select {...p} value={actionValue} onChange={(e) => setActionValue(e.target.value)}>
                    <option value="todo">Todo</option>
                    <option value="in_progress">In Progress</option>
                    <option value="in_review">In Review</option>
                    <option value="done">Done</option>
                  </Select>
                ) : (
                  <Input {...p} value={actionValue} onChange={(e) => setActionValue(e.target.value)} placeholder="0, 1, 2, or 3" />
                )
              }
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => setCreating(false)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={!name.trim()}>Save Rule</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
