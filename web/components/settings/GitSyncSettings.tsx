"use client";

import { useEffect, useState } from "react";
import { useWorkspace } from "@/lib/workspace/WorkspaceContext";
import { useGitSyncConfig, type GitSyncConfig } from "@/lib/hooks/useWorkspaceExtras";
import { useToast } from "@/lib/toast/ToastProvider";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/feedback";
import { Field, Input, SegmentedControl, Select, Switch } from "@/components/ui/form";

export function GitSyncSettings() {
  const { workspaceId } = useWorkspace();
  const [config, setConfig] = useGitSyncConfig(workspaceId);
  const [draft, setDraft] = useState<GitSyncConfig>(config);
  const toast = useToast();

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const webhookUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/proxy/v1/workspaces/${workspaceId || "<workspaceId>"}/webhooks/git`
      : `/api/proxy/v1/workspaces/${workspaceId || "<workspaceId>"}/webhooks/git`;

  const copyWebhook = async () => {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      toast.success("Webhook URL copied");
    } catch {
      toast.error("Could not copy URL");
    }
  };

  const save = () => {
    setConfig(draft);
    toast.success("Git sync settings saved");
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-lg border border-line bg-surface p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold">GitHub / GitLab integration</h2>
              <Badge tone={draft.enabled ? "success" : "neutral"}>{draft.enabled ? "Active" : "Disabled"}</Badge>
            </div>
            <p className="mt-1 text-[13px] text-ink-3">
              Link pull requests and commits to Dusk tasks and automate status transitions.
            </p>
          </div>
          <Switch
            checked={draft.enabled}
            onChange={(enabled) => setDraft({ ...draft, enabled })}
            label="Enable Git sync"
          />
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-1 text-[13px] font-medium text-ink-2">Git provider</p>
            <SegmentedControl
              label="Git provider"
              value={draft.provider}
              onChange={(provider) => setDraft({ ...draft, provider })}
              options={[
                { value: "github", label: "GitHub" },
                { value: "gitlab", label: "GitLab" },
              ]}
            />
          </div>

          <Field label="Repository (owner/repo)">
            {(p) => (
              <Input
                {...p}
                value={draft.repo}
                onChange={(e) => setDraft({ ...draft, repo: e.target.value })}
                placeholder="Sword-Saint69/Dusk"
              />
            )}
          </Field>

          <Field label="Default branch">
            {(p) => (
              <Input
                {...p}
                value={draft.defaultBranch}
                onChange={(e) => setDraft({ ...draft, defaultBranch: e.target.value })}
                placeholder="main"
              />
            )}
          </Field>

          <Field label="Task key regex">
            {(p) => (
              <Input
                {...p}
                value={draft.issuePattern}
                onChange={(e) => setDraft({ ...draft, issuePattern: e.target.value })}
                placeholder="DSK-[0-9]+"
              />
            )}
          </Field>
        </div>
      </section>

      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="text-[15px] font-semibold">PR & commit automation</h2>
        <p className="mt-1 mb-4 text-[13px] text-ink-3">
          Automatically update linked Dusk tasks when pull/merge requests change state.
        </p>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="When PR is opened">
            {(p) => (
              <Select
                {...p}
                value={draft.onPrOpen}
                onChange={(e) => setDraft({ ...draft, onPrOpen: e.target.value as GitSyncConfig["onPrOpen"] })}
              >
                <option value="in_review">Move to In Review</option>
                <option value="in_progress">Move to In Progress</option>
                <option value="none">Do nothing</option>
              </Select>
            )}
          </Field>

          <Field label="When PR is merged">
            {(p) => (
              <Select
                {...p}
                value={draft.onPrMerge}
                onChange={(e) => setDraft({ ...draft, onPrMerge: e.target.value as GitSyncConfig["onPrMerge"] })}
              >
                <option value="done">Move to Done</option>
                <option value="in_review">Move to In Review</option>
                <option value="none">Do nothing</option>
              </Select>
            )}
          </Field>

          <Field label="When PR is closed (unmerged)">
            {(p) => (
              <Select
                {...p}
                value={draft.onPrClose}
                onChange={(e) => setDraft({ ...draft, onPrClose: e.target.value as GitSyncConfig["onPrClose"] })}
              >
                <option value="none">Do nothing</option>
                <option value="todo">Move back to Todo</option>
                <option value="cancelled">Move to Cancelled</option>
              </Select>
            )}
          </Field>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
          <div>
            <p className="text-[14px] font-medium">Auto-link commit messages</p>
            <p className="text-[12px] text-ink-3">Attach commits matching the task key regex to task activity.</p>
          </div>
          <Switch
            checked={draft.autoLinkCommits}
            onChange={(autoLinkCommits) => setDraft({ ...draft, autoLinkCommits })}
            label="Auto-link commit messages"
          />
        </div>

        <div className="mt-4 rounded-md border border-line bg-bg p-3">
          <p className="text-[12px] font-medium text-ink-2">Webhook endpoint</p>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <code className="truncate font-mono text-[12px] text-ink-3">{webhookUrl}</code>
            <Button size="sm" variant="ghost" onClick={copyWebhook}>
              Copy
            </Button>
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <Button variant="primary" onClick={save}>
            Save Git sync
          </Button>
        </div>
      </section>
    </div>
  );
}
