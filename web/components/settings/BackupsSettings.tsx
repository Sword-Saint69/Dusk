"use client";

import { useState } from "react";
import { getWorkspaceMembers, getWorkspaceProjects, getWorkspaceWebhooks } from "@/lib/api/endpoints";
import { useWorkspace } from "@/lib/workspace/WorkspaceContext";
import { useRetentionConfig, type RetentionConfig } from "@/lib/hooks/useWorkspaceExtras";
import { useToast } from "@/lib/toast/ToastProvider";
import { Button } from "@/components/ui/Button";
import { Alert, Badge } from "@/components/ui/feedback";
import { Field, Select } from "@/components/ui/form";

export function BackupsSettings() {
  const { workspace, workspaceId, can } = useWorkspace();
  const [retention, setRetention] = useRetentionConfig(workspaceId);
  const [draft, setDraft] = useState<RetentionConfig>(retention);
  const [exporting, setExporting] = useState(false);
  const [lastExport, setLastExport] = useState<string | null>(null);
  const toast = useToast();

  const handleExportJson = async () => {
    if (!workspaceId) return;
    setExporting(true);
    try {
      const [projects, members, webhooks] = await Promise.all([
        getWorkspaceProjects(workspaceId).catch(() => null),
        getWorkspaceMembers(workspaceId).catch(() => null),
        can("webhooks.manage") ? getWorkspaceWebhooks(workspaceId).catch(() => []) : Promise.resolve([]),
      ]);

      const payload = {
        exportedAt: new Date().toISOString(),
        workspace,
        projects: projects?.items ?? [],
        members: members?.items ?? [],
        webhooks,
        retentionPolicy: retention,
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const slug = (workspace?.name ?? "workspace").toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const date = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `dusk-backup-${slug}-${date}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setLastExport(new Date().toLocaleTimeString());
      toast.success("Workspace backup downloaded");
    } catch {
      toast.error("Failed to export workspace backup");
    } finally {
      setExporting(false);
    }
  };

  const saveRetention = () => {
    setRetention(draft);
    toast.success("Retention policy saved");
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-lg border border-line bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold">Workspace export</h2>
              {lastExport && <Badge tone="success">Exported at {lastExport}</Badge>}
            </div>
            <p className="mt-1 max-w-xl text-[13px] text-ink-3">
              Download a portable JSON snapshot of workspace metadata, projects, members, and webhook configuration.
            </p>
          </div>
          <Button variant="primary" onClick={handleExportJson} disabled={exporting || !workspaceId}>
            {exporting ? "Exporting…" : "Download JSON backup"}
          </Button>
        </div>
      </section>

      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="text-[15px] font-semibold">Data retention policies</h2>
        <p className="mt-1 mb-4 text-[13px] text-ink-3">
          Define lifecycle windows for uploaded files, audit entries, and completed tasks.
        </p>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Attachment retention">
            {(p) => (
              <Select
                {...p}
                value={draft.attachmentDays}
                onChange={(e) => setDraft({ ...draft, attachmentDays: e.target.value as RetentionConfig["attachmentDays"] })}
              >
                <option value="never">Keep forever</option>
                <option value="90">Purge after 90 days</option>
                <option value="180">Purge after 180 days</option>
                <option value="365">Purge after 1 year</option>
              </Select>
            )}
          </Field>

          <Field label="Audit log retention">
            {(p) => (
              <Select
                {...p}
                value={draft.auditDays}
                onChange={(e) => setDraft({ ...draft, auditDays: e.target.value as RetentionConfig["auditDays"] })}
              >
                <option value="90">90 days</option>
                <option value="365">1 year</option>
                <option value="730">2 years</option>
                <option value="forever">Forever</option>
              </Select>
            )}
          </Field>

          <Field label="Auto-archive done tasks">
            {(p) => (
              <Select
                {...p}
                value={draft.autoArchiveDays}
                onChange={(e) => setDraft({ ...draft, autoArchiveDays: e.target.value as RetentionConfig["autoArchiveDays"] })}
              >
                <option value="never">Never</option>
                <option value="30">After 30 days</option>
                <option value="90">After 90 days</option>
                <option value="180">After 180 days</option>
              </Select>
            )}
          </Field>
        </div>

        <Alert tone="info" className="mt-4">
          Retention preferences are stored for this workspace and applied when scheduled cleanup jobs run.
        </Alert>

        <div className="mt-4 flex justify-end">
          <Button variant="primary" onClick={saveRetention}>
            Save retention policy
          </Button>
        </div>
      </section>
    </div>
  );
}
