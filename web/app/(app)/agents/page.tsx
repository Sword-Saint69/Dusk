"use client";

import { useState } from "react";
import Link from "next/link";
import { useWorkspace } from "@/lib/workspace/WorkspaceContext";
import { useWorkspaceAgents } from "@/lib/hooks/useAgents";
import { useToast } from "@/lib/toast/ToastProvider";
import { fmtRelative } from "@/lib/domain/format";
import { TopBar, TopBarSpacer } from "@/components/shell/TopBar";
import { Badge, EmptyState } from "@/components/ui/feedback";
import { Button, IconButton } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/Modal";
import { IconCheck, IconCopy, IconExternal, IconPlus, IconTrash, IconZap } from "@/components/icons";

export default function WorkspaceAgentsPage() {
  const { workspaceId, workspace } = useWorkspace();
  const { agents, runs, addAgent, removeAgent, toggleAgentStatus, updateRun } = useWorkspaceAgents(workspaceId);
  const toast = useToast();

  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState("Software Engineer");
  const [model, setModel] = useState("claude-sonnet-4");
  const [prompt, setPrompt] = useState("");

  const mcpUrl = typeof window !== "undefined" ? `${window.location.origin}/api/mcp` : "/api/mcp";
  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        kairso: {
          url: mcpUrl,
          transport: "http",
        },
      },
    },
    null,
    2,
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addAgent({
      name: name.trim(),
      role: role.trim() || "AI Teammate",
      model,
      capabilities: ["tasks", "specs", "code"],
      systemPrompt: prompt.trim() || "Collaborate on assigned tasks and update status.",
    });
    setCreating(false);
    setName("");
    setPrompt("");
    toast.success("AI teammate added");
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface">
      <TopBar>
        <span className="text-[15px] font-semibold text-ink">
          AI Agents &amp; MCP {workspace?.name ? `· ${workspace.name}` : ""}
        </span>
        <TopBarSpacer />
        <Button size="sm" variant="primary" onClick={() => setCreating(true)}>
          <IconPlus size={13} /> New AI Teammate
        </Button>
      </TopBar>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-6 p-6 max-sm:p-4">
          <section className="rounded-lg border border-line bg-surface-sunken/30 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <IconZap size={15} className="text-accent-ink" />
              <h2 className="text-[14px] font-semibold text-ink">Model Context Protocol (MCP) Endpoint</h2>
              <Badge tone="accent">Live</Badge>
              <Button
                size="sm"
                variant="ghost"
                className="ml-auto"
                onClick={() =>
                  navigator.clipboard
                    .writeText(mcpSnippet)
                    .then(() => toast.success("Copied MCP client config"))
                }
              >
                <IconCopy size={12} /> Copy Config
              </Button>
            </div>
            <p className="mt-1 text-[13px] text-ink-muted">
              Connect Claude Code, Cursor, or Gemini CLI directly to your workspace tasks, feedback, org, and quotes at{" "}
              <code className="rounded bg-surface-sunken px-1.5 py-0.5 font-mono text-[12px] text-ink">{mcpUrl}</code>.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-[15px] font-semibold text-ink">AI Teammates ({agents.length})</h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {agents.map((a) => (
                <div key={a.id} className="flex flex-col gap-2.5 rounded-lg border border-line p-4">
                  <div className="flex items-start gap-2.5">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-[14px] font-bold text-accent-ink">
                      {a.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[14.5px] font-semibold text-ink">{a.name}</span>
                        <Badge tone={a.status === "paused" ? "neutral" : "success"}>{a.status}</Badge>
                      </div>
                      <p className="text-[12.5px] text-ink-muted">
                        {a.role} · <span className="font-mono">{a.model}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" onClick={() => toggleAgentStatus(a.id)}>
                        {a.status === "paused" ? "Resume" : "Pause"}
                      </Button>
                      <IconButton label={`Remove ${a.name}`} size="sm" variant="ghost" onClick={() => removeAgent(a.id)}>
                        <IconTrash size={13} />
                      </IconButton>
                    </div>
                  </div>
                  <p className="text-[13px] text-ink-2">{a.systemPrompt}</p>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="mb-3 text-[15px] font-semibold text-ink">Recent Agent Runs ({runs.length})</h2>
            {runs.length === 0 ? (
              <EmptyState
                title="No agent runs yet"
                description="Open any task and launch an AI teammate from the AI Agent Studio section."
                className="rounded-lg border border-line py-8"
              />
            ) : (
              <ul className="divide-y divide-line rounded-lg border border-line">
                {runs.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-[13.5px]">
                    <Badge tone={r.status === "completed" ? "success" : r.status === "failed" ? "danger" : "accent"}>
                      {r.status}
                    </Badge>
                    <Link href={`/projects/${r.projectId}/tasks?task=${r.taskId}`} className="font-medium text-ink hover:underline">
                      {r.taskCode} · {r.taskTitle}
                    </Link>
                    <span className="text-[12.5px] text-ink-muted">by {r.agentName}</span>
                    <code className="rounded bg-surface-sunken px-1.5 py-0.5 font-mono text-[12px] text-ink-2">
                      {r.branchName}
                    </code>
                    <span className="ml-auto text-[12px] text-ink-faint">{fmtRelative(r.startedAt)}</span>
                    {r.prUrl && (
                      <a
                        href={r.prUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[12.5px] font-medium text-accent-ink hover:underline"
                      >
                        PR <IconExternal size={12} />
                      </a>
                    )}
                    {r.status === "running" && (
                      <Button
                        size="sm"
                        onClick={() =>
                          updateRun(r.id, {
                            status: "completed",
                            finishedAt: new Date().toISOString(),
                            summary: "Completed task implementation and ready for review.",
                          })
                        }
                      >
                        <IconCheck size={12} /> Mark Done
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <Modal open={creating} onClose={() => setCreating(false)} title="Add AI Teammate" width={460}>
        <form onSubmit={handleCreate} className="flex flex-col gap-3">
          <Field label="Agent Name">
            {(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. ReviewerBot" autoFocus />}
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Role">
              {(p) => <Input {...p} value={role} onChange={(e) => setRole(e.target.value)} />}
            </Field>
            <Field label="Model">
              {(p) => (
                <Select {...p} value={model} onChange={(e) => setModel(e.target.value)}>
                  <option value="claude-sonnet-4">claude-sonnet-4</option>
                  <option value="gemini-2.5-pro">gemini-2.5-pro</option>
                  <option value="gpt-4.1">gpt-4.1</option>
                  <option value="local-ollama">local-ollama</option>
                </Select>
              )}
            </Field>
          </div>
          <Field label="Instructions">
            {(p) => <Textarea {...p} rows={3} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Describe how this agent should handle assigned tasks…" />}
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => setCreating(false)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={!name.trim()}>Create Teammate</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
