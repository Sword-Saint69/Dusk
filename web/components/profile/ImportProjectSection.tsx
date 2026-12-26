"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  postWorkspaceProjectLabels,
  postWorkspaceProjects,
  postWorkspaceProjectTasks,
} from "@/lib/api/endpoints";
import type { TaskStatus } from "@/lib/api/schema";
import { useWorkspace } from "@/lib/workspace/WorkspaceContext";
import { useToast } from "@/lib/toast/ToastProvider";
import { Button } from "@/components/ui/Button";
import { Alert, Badge } from "@/components/ui/feedback";
import { Field, Input, Textarea } from "@/components/ui/form";

interface ImportedTask {
  title: string;
  description?: string;
  status: TaskStatus;
  priority?: number;
  estimation: number;
  startDate?: string;
  endDate?: string;
}

interface ImportedLabel {
  name: string;
  color: string;
}

interface ParsedProject {
  name: string;
  labels: ImportedLabel[];
  tasks: ImportedTask[];
}

const VALID_STATUSES = new Set<TaskStatus>([
  "backlog",
  "todo",
  "in_progress",
  "review",
  "done",
  "canceled",
]);

function normalizeStatus(raw: unknown): TaskStatus {
  if (typeof raw !== "string") return "todo";
  const s = raw.toLowerCase().trim().replace(/[\s-]+/g, "_");
  if (s === "cancelled") return "canceled";
  if (s === "in_review") return "review";
  if (VALID_STATUSES.has(s as TaskStatus)) return s as TaskStatus;
  return "todo";
}

function parseProjectJson(text: string): ParsedProject[] {
  const data = JSON.parse(text) as unknown;
  const rawList = Array.isArray(data)
    ? data
    : typeof data === "object" && data !== null && Array.isArray((data as { projects?: unknown }).projects)
      ? (data as { projects: unknown[] }).projects
      : [data];

  const projects: ParsedProject[] = [];
  for (const item of rawList) {
    if (typeof item !== "object" || item === null) continue;
    const obj = item as Record<string, unknown>;
    const name = typeof obj.name === "string" ? obj.name.trim() : "";
    if (!name) continue;

    const rawLabels = Array.isArray(obj.labels) ? obj.labels : [];
    const labels: ImportedLabel[] = rawLabels
      .filter((l): l is Record<string, unknown> => typeof l === "object" && l !== null && typeof (l as Record<string, unknown>).name === "string")
      .map((l) => ({
        name: String(l.name).trim(),
        color: typeof l.color === "string" && /^#[0-9a-fA-F]{6}$/.test(l.color) ? l.color : "#6366F1",
      }))
      .filter((l) => l.name.length > 0);

    const rawTasks = Array.isArray(obj.tasks) ? obj.tasks : [];
    const tasks: ImportedTask[] = rawTasks
      .filter((t): t is Record<string, unknown> => typeof t === "object" && t !== null && typeof (t as Record<string, unknown>).title === "string")
      .map((t) => ({
        title: String(t.title).trim(),
        description: typeof t.description === "string" ? t.description : undefined,
        status: normalizeStatus(t.status),
        priority: typeof t.priority === "number" ? t.priority : undefined,
        estimation: typeof t.estimation === "number" && t.estimation >= 0 ? t.estimation : 1,
        startDate: typeof t.startDate === "string" ? t.startDate : undefined,
        endDate: typeof t.endDate === "string" ? t.endDate : undefined,
      }))
      .filter((t) => t.title.length > 0);

    projects.push({ name, labels, tasks });
  }

  if (projects.length === 0) {
    throw new Error('JSON must contain a project object with a non-empty "name" field (or a "projects" array).');
  }
  return projects;
}

const SAMPLE_JSON = JSON.stringify(
  {
    name: "Q1 Product Launch",
    labels: [
      { name: "feature", color: "#4F46E5" },
      { name: "design", color: "#EC4899" },
    ],
    tasks: [
      { title: "Finalize launch checklist", status: "done", priority: 1, estimation: 2 },
      { title: "Prepare release blog post", status: "in_progress", priority: 2, estimation: 3 },
      { title: "Verify production monitoring", status: "todo", priority: 1, estimation: 2 },
    ],
  },
  null,
  2,
);

export function ImportProjectSection() {
  const { workspaceId } = useWorkspace();
  const qc = useQueryClient();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [rawJson, setRawJson] = useState("");
  const [nameOverride, setNameOverride] = useState("");
  const [parsed, setParsed] = useState<ParsedProject[] | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [createdProjects, setCreatedProjects] = useState<Array<{ id: string; name: string; tasks: number }>>([]);

  const loadJson = (text: string) => {
    setRawJson(text);
    setCreatedProjects([]);
    if (!text.trim()) {
      setParsed(null);
      setParseError(null);
      return;
    }
    try {
      const result = parseProjectJson(text);
      setParsed(result);
      setParseError(null);
      if (result.length === 1) setNameOverride(result[0].name);
      else setNameOverride("");
    } catch (err) {
      setParsed(null);
      setParseError(err instanceof Error ? err.message : "Invalid JSON");
    }
  };

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    const text = await file.text();
    loadJson(text);
  };

  const handleImport = async () => {
    if (!workspaceId || !parsed || parsed.length === 0) return;
    setImporting(true);
    setCreatedProjects([]);
    const imported: Array<{ id: string; name: string; tasks: number }> = [];

    try {
      for (const proj of parsed) {
        const finalName = parsed.length === 1 && nameOverride.trim() ? nameOverride.trim() : proj.name;
        setProgress(`Creating project "${finalName}"…`);
        const created = await postWorkspaceProjects(workspaceId, { name: finalName });

        for (const label of proj.labels) {
          await postWorkspaceProjectLabels(workspaceId, created.id, {
            name: label.name,
            color: label.color,
          }).catch(() => {});
        }

        let doneTasks = 0;
        for (const task of proj.tasks) {
          doneTasks += 1;
          setProgress(`Importing "${finalName}": task ${doneTasks}/${proj.tasks.length}…`);
          await postWorkspaceProjectTasks(workspaceId, created.id, {
            title: task.title,
            description: task.description,
            status: task.status,
            priority: task.priority,
            estimation: task.estimation,
            startDate: task.startDate,
            endDate: task.endDate,
            archived: false,
          });
        }

        imported.push({ id: created.id, name: created.name, tasks: doneTasks });
      }

      setCreatedProjects(imported);
      await qc.invalidateQueries();
      toast.success(`Imported ${imported.length} project${imported.length > 1 ? "s" : ""}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import failed");
    } finally {
      setImporting(false);
      setProgress(null);
    }
  };

  if (!workspaceId) {
    return (
      <Alert tone="info">
        Select or create a workspace first to import a project from JSON.
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-lg border border-line bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-semibold">Import project from JSON</h3>
            <p className="mt-1 text-[13px] text-ink-3">
              Upload a <code className="font-mono text-[12px]">.json</code> file or paste JSON to create a project with labels and tasks.
            </p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => loadJson(SAMPLE_JSON)}>
              Load example
            </Button>
            <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>
              Choose .json file
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </div>
        </div>

        <div className="mt-4">
          <Field label="Project JSON" error={parseError}>
            {(p) => (
              <Textarea
                {...p}
                rows={10}
                value={rawJson}
                onChange={(e) => loadJson(e.target.value)}
                placeholder='{ "name": "My Project", "tasks": [{ "title": "First task", "status": "todo" }] }'
                className="font-mono text-[12px]"
              />
            )}
          </Field>
        </div>
      </section>

      {parsed && (
        <section className="rounded-lg border border-line bg-surface p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h3 className="text-[15px] font-semibold">Preview</h3>
              <Badge tone="neutral">
                {parsed.length} project{parsed.length > 1 ? "s" : ""} ·{" "}
                {parsed.reduce((acc, p) => acc + p.tasks.length, 0)} tasks
              </Badge>
            </div>
            <Button variant="primary" onClick={handleImport} disabled={importing}>
              {importing ? progress ?? "Importing…" : "Import project"}
            </Button>
          </div>

          {parsed.length === 1 && (
            <div className="mb-4 max-w-sm">
              <Field label="Project name">
                {(p) => (
                  <Input
                    {...p}
                    value={nameOverride}
                    onChange={(e) => setNameOverride(e.target.value)}
                  />
                )}
              </Field>
            </div>
          )}

          <div className="flex flex-col gap-3">
            {parsed.map((proj, idx) => (
              <div key={`${proj.name}-${idx}`} className="rounded-md border border-line bg-bg p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[14px] font-semibold">
                    {parsed.length === 1 && nameOverride.trim() ? nameOverride.trim() : proj.name}
                  </p>
                  <div className="flex gap-1.5">
                    {proj.labels.length > 0 && <Badge tone="neutral">{proj.labels.length} labels</Badge>}
                    <Badge tone="neutral">{proj.tasks.length} tasks</Badge>
                  </div>
                </div>
                {proj.tasks.length > 0 && (
                  <ul className="mt-2.5 divide-y divide-line border-t border-line pt-1">
                    {proj.tasks.slice(0, 8).map((task, tIdx) => (
                      <li key={tIdx} className="flex items-center justify-between gap-2 py-1.5 text-[13px]">
                        <span className="truncate">{task.title}</span>
                        <Badge tone="neutral">{task.status}</Badge>
                      </li>
                    ))}
                    {proj.tasks.length > 8 && (
                      <li className="pt-1.5 text-[12px] text-ink-3">
                        +{proj.tasks.length - 8} more tasks…
                      </li>
                    )}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {createdProjects.length > 0 && (
        <Alert tone="info">
          <div className="flex flex-col gap-1">
            <span className="font-medium">Import complete!</span>
            {createdProjects.map((cp) => (
              <div key={cp.id} className="flex items-center gap-2 text-[13px]">
                <span>
                  {cp.name} ({cp.tasks} tasks)
                </span>
                <Link href={`/projects/${cp.id}`} className="font-medium text-accent-ink hover:underline">
                  Open project →
                </Link>
              </div>
            ))}
          </div>
        </Alert>
      )}
    </div>
  );
}
