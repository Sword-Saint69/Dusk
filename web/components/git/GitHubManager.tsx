"use client";

import { useEffect, useState } from "react";
import { useGitConnection } from "@/lib/hooks/git";
import { useWorkspacePlugins } from "@/lib/hooks/usePlugins";
import { useCreateTask } from "@/lib/hooks/tasks";
import { priorityToApi } from "@/lib/domain/task";
import { useToast } from "@/lib/toast/ToastProvider";
import { Badge, EmptyState, Skeleton } from "@/components/ui/feedback";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/form";
import { IconCheck, IconClose, IconExternal, IconGitBranch, IconGitMerge, IconPlus, IconRefresh } from "@/components/icons";

interface RemoteIssue {
  id: number;
  number: number;
  title: string;
  body?: string;
  html_url: string;
  state: string;
  user?: { login?: string; username?: string; name?: string };
}

interface RemotePull {
  id: number;
  number: number;
  title: string;
  html_url: string;
  state: string;
  user?: { login?: string; username?: string; name?: string };
  head?: { ref?: string };
  base?: { ref?: string };
}

export function GitHubManager({ workspaceId, projectId }: { workspaceId: string; projectId: string }) {
  const conn = useGitConnection(workspaceId, projectId);
  const { states: pluginStates, savePlugin } = useWorkspacePlugins(workspaceId);
  const createTask = useCreateTask(workspaceId, projectId);
  const toast = useToast();

  const [provider, setProvider] = useState<"github" | "gitlab">("github");
  const [repo, setRepo] = useState("");
  const [token, setToken] = useState("");
  const [tab, setTab] = useState<"pulls" | "issues">("pulls");
  const [mergeMethod, setMergeMethod] = useState<"squash" | "merge" | "rebase">("squash");

  const [loading, setLoading] = useState(false);
  const [pulls, setPulls] = useState<RemotePull[]>([]);
  const [issues, setIssues] = useState<RemoteIssue[]>([]);
  const [newIssueTitle, setNewIssueTitle] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    const p: "github" | "gitlab" = conn.data?.provider === "gitlab" ? "gitlab" : "github";
    setProvider(p);
    const saved = pluginStates[p]?.config;
    setRepo(conn.data?.repoPath || saved?.repo || "");
    setToken(saved?.token || "");
  }, [conn.data?.provider, conn.data?.repoPath, pluginStates]);

  const callBridge = async (body: Record<string, unknown>) => {
    const res = await fetch("/api/integrations/git", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider, repo, token: token || undefined, ...body }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Request failed");
    return data;
  };

  const refreshAll = async () => {
    if (!repo.trim()) {
      toast.error("Enter a repository (owner/repo)");
      return;
    }
    setLoading(true);
    try {
      const [pData, iData] = await Promise.all([
        callBridge({ action: "listPulls" }),
        callBridge({ action: "listIssues" }),
      ]);
      setPulls(pData.items ?? []);
      setIssues(iData.items ?? []);
      savePlugin(provider, { enabled: true, config: { repo: repo.trim(), token } });
    } catch (e) {
      toast.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleMerge = async (pullNumber: number) => {
    setBusyId(pullNumber);
    try {
      await callBridge({ action: "mergePull", pullNumber, mergeMethod });
      toast.success(`Merged #${pullNumber} (${mergeMethod})`);
      setPulls((prev) => prev.filter((p) => p.number !== pullNumber));
    } catch (e) {
      toast.error(e);
    } finally {
      setBusyId(null);
    }
  };

  const handleImportIssue = async (issue: RemoteIssue) => {
    setBusyId(issue.number);
    try {
      const t = await createTask.mutateAsync({
        body: {
          title: `[#${issue.number}] ${issue.title}`,
          description: `${issue.body ?? ""}\n\n---\nSynced from ${provider} issue: ${issue.html_url}`,
          status: "todo",
          priority: priorityToApi(2),
        },
      });
      toast.success(`Imported #${issue.number} as ${t.code}`);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusyId(null);
    }
  };

  const handleCloseIssue = async (issueNumber: number) => {
    setBusyId(issueNumber);
    try {
      await callBridge({ action: "closeIssue", issueNumber });
      toast.success(`Closed remote issue #${issueNumber}`);
      setIssues((prev) => prev.filter((i) => i.number !== issueNumber));
    } catch (e) {
      toast.error(e);
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIssueTitle.trim()) return;
    setLoading(true);
    try {
      const data = await callBridge({ action: "createIssue", title: newIssueTitle.trim() });
      setNewIssueTitle("");
      if (data.item) setIssues((prev) => [data.item, ...prev]);
      toast.success("Created remote issue");
    } catch (err) {
      toast.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mb-6 rounded-lg border border-line bg-surface p-4" aria-label="GitHub and GitLab Issues and PR Manager">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <IconGitBranch size={15} className="text-accent-ink" />
        <h2 className="text-[15px] font-semibold text-ink">Repository Issues &amp; PR Merge</h2>
        <Badge tone="accent">{provider === "gitlab" ? "GitLab" : "GitHub"}</Badge>

        <div className="ml-auto flex items-center gap-1 rounded-md bg-surface-sunken p-0.5">
          <button
            type="button"
            onClick={() => setTab("pulls")}
            className={`rounded px-2.5 py-1 text-[12.5px] font-medium ${tab === "pulls" ? "bg-surface text-ink shadow-xs" : "text-ink-muted"}`}
          >
            Pull Requests ({pulls.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("issues")}
            className={`rounded px-2.5 py-1 text-[12.5px] font-medium ${tab === "issues" ? "bg-surface text-ink shadow-xs" : "text-ink-muted"}`}
          >
            Issues ({issues.length})
          </button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Select small aria-label="Git provider" value={provider} onChange={(e) => setProvider(e.target.value as "github" | "gitlab")} className="w-28">
          <option value="github">GitHub</option>
          <option value="gitlab">GitLab</option>
        </Select>
        <Input
          small
          value={repo}
          onChange={(e) => setRepo(e.target.value)}
          placeholder="owner/repo (e.g. alexcao194/kairso)"
          aria-label="Repository path"
          className="min-w-[200px] flex-1"
        />
        <Input
          small
          type="password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="Access token (optional for public read, required to merge/close)"
          aria-label="Git access token"
          className="min-w-[200px] flex-1"
        />
        <Button size="sm" variant="primary" onClick={refreshAll} loading={loading}>
          <IconRefresh size={12} /> Sync Repo
        </Button>
      </div>

      {loading && pulls.length === 0 && issues.length === 0 ? (
        <Skeleton className="h-24 w-full" />
      ) : tab === "pulls" ? (
        <div>
          <div className="mb-2 flex items-center justify-end gap-2">
            <span className="text-[12px] text-ink-faint">Merge method:</span>
            <Select small aria-label="Merge method" value={mergeMethod} onChange={(e) => setMergeMethod(e.target.value as "squash" | "merge" | "rebase")} className="w-28">
              <option value="squash">Squash</option>
              <option value="merge">Merge</option>
              <option value="rebase">Rebase</option>
            </Select>
          </div>
          {pulls.length === 0 ? (
            <EmptyState title="No open pull requests loaded" description="Enter owner/repo and click Sync Repo to view and merge PRs." className="py-6" />
          ) : (
            <ul className="divide-y divide-line rounded-md border border-line">
              {pulls.map((pr) => (
                <li key={pr.id} className="flex flex-wrap items-center gap-2.5 px-3 py-2.5 text-[13.5px]">
                  <IconGitMerge size={14} className="shrink-0 text-accent-ink" />
                  <span className="font-mono text-[12.5px] text-ink-faint">#{pr.number}</span>
                  <a href={pr.html_url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-medium text-ink hover:underline">
                    {pr.title}
                  </a>
                  {pr.head?.ref && (
                    <code className="rounded bg-surface-sunken px-1.5 py-0.5 font-mono text-[11.5px] text-ink-muted">
                      {pr.head.ref} → {pr.base?.ref ?? "main"}
                    </code>
                  )}
                  <Button size="sm" variant="primary" loading={busyId === pr.number} onClick={() => handleMerge(pr.number)}>
                    <IconCheck size={12} /> Merge
                  </Button>
                  <a href={pr.html_url} target="_blank" rel="noreferrer" aria-label="Open PR" className="text-ink-faint hover:text-ink">
                    <IconExternal size={13} />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <form onSubmit={handleCreateIssue} className="flex items-center gap-2">
            <Input
              small
              value={newIssueTitle}
              onChange={(e) => setNewIssueTitle(e.target.value)}
              placeholder={`Create new ${provider} issue…`}
              aria-label="New remote issue title"
              className="flex-1"
            />
            <Button size="sm" type="submit" disabled={!newIssueTitle.trim() || !repo.trim()}>
              <IconPlus size={12} /> Create Issue
            </Button>
          </form>
          {issues.length === 0 ? (
            <EmptyState title="No open issues loaded" description="Click Sync Repo to pull open issues and import or close them." className="py-6" />
          ) : (
            <ul className="divide-y divide-line rounded-md border border-line">
              {issues.map((iss) => (
                <li key={iss.id} className="flex flex-wrap items-center gap-2.5 px-3 py-2.5 text-[13.5px]">
                  <span className="font-mono text-[12.5px] text-ink-faint">#{iss.number}</span>
                  <a href={iss.html_url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-medium text-ink hover:underline">
                    {iss.title}
                  </a>
                  <Button size="sm" loading={busyId === iss.number} onClick={() => handleImportIssue(iss)}>
                    <IconPlus size={12} /> Import to Dusk
                  </Button>
                  <Button size="sm" variant="ghost" loading={busyId === iss.number} onClick={() => handleCloseIssue(iss.number)}>
                    <IconClose size={12} /> Close
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
