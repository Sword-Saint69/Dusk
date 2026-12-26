"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth/AuthContext";
import { useWorkspace } from "@/lib/workspace/WorkspaceContext";
import { useCreateTask } from "@/lib/hooks/tasks";
import { extractActionItems, useWorkspacePages } from "@/lib/hooks/usePages";
import { priorityToApi } from "@/lib/domain/task";
import { fmtRelative } from "@/lib/domain/format";
import { useToast } from "@/lib/toast/ToastProvider";
import { TopBar, TopBarSpacer } from "@/components/shell/TopBar";
import { Badge, EmptyState } from "@/components/ui/feedback";
import { Button, IconButton } from "@/components/ui/Button";
import { Input, SearchInput, Select } from "@/components/ui/form";
import { MarkdownEditor } from "@/components/ui/MarkdownEditor";
import { MarkdownView } from "@/components/ui/MarkdownView";
import { IconCheck, IconClock, IconEdit, IconFile, IconPlus, IconTrash } from "@/components/icons";

export default function WorkspacePagesPage() {
  const { user } = useAuth();
  const { workspaceId, workspace, projects } = useWorkspace();
  const { pages, addPage, updatePage, deletePage } = useWorkspacePages(workspaceId);
  const toast = useToast();

  const [selectedId, setSelectedId] = useState<string>(pages[0]?.id ?? "");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftContent, setDraftContent] = useState("");
  const [targetProjectId, setTargetProjectId] = useState(projects[0]?.id ?? "");

  const createTask = useCreateTask(workspaceId, targetProjectId || projects[0]?.id || "");

  useEffect(() => {
    if (!targetProjectId && projects[0]?.id) setTargetProjectId(projects[0].id);
  }, [projects, targetProjectId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return pages;
    return pages.filter((p) => p.title.toLowerCase().includes(q) || p.content.toLowerCase().includes(q));
  }, [pages, search]);

  const selected = useMemo(
    () => pages.find((p) => p.id === selectedId) ?? filtered[0] ?? null,
    [pages, filtered, selectedId],
  );

  const startEdit = () => {
    if (!selected) return;
    setDraftTitle(selected.title);
    setDraftContent(selected.content);
    setEditing(true);
    setShowHistory(false);
  };

  const saveEdit = () => {
    if (!selected) return;
    updatePage(selected.id, {
      title: draftTitle.trim() || "Untitled Page",
      content: draftContent,
      author: user?.name || "Member",
    });
    setEditing(false);
    toast.success("Page saved");
  };

  const actionItems = useMemo(() => (selected ? extractActionItems(selected.content) : []), [selected]);

  const convertToTask = async (title: string) => {
    const pid = targetProjectId || projects[0]?.id;
    if (!pid) {
      toast.error("Create a project first to convert action items into tasks");
      return;
    }
    try {
      const t = await createTask.mutateAsync({
        body: {
          title,
          description: selected ? `From page **${selected.title}**` : undefined,
          status: "todo",
          priority: priorityToApi(2),
        },
      });
      toast.success(`Created task ${t.code}`);
    } catch (e) {
      toast.error(e);
    }
  };

  const roots = filtered.filter((p) => !p.parentId);
  const childrenOf = (pid: string) => filtered.filter((p) => p.parentId === pid);

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface">
      <TopBar>
        <span className="text-[15px] font-semibold text-ink">
          Pages &amp; Docs {workspace?.name ? `· ${workspace.name}` : ""}
        </span>
        <TopBarSpacer />
        <Button
          size="sm"
          variant="primary"
          onClick={() => {
            const p = addPage({ title: "New Page", author: user?.name || "Member" });
            setSelectedId(p.id);
            setDraftTitle(p.title);
            setDraftContent(p.content);
            setEditing(true);
          }}
        >
          <IconPlus size={13} /> New Page
        </Button>
      </TopBar>

      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden md:grid-cols-[260px_1fr]">
        <aside className="flex min-h-0 flex-col border-r border-line bg-surface-sunken/20">
          <div className="border-b border-line p-2.5">
            <SearchInput value={search} onChange={setSearch} placeholder="Search pages…" label="Search pages" />
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto p-2">
            {roots.map((p) => {
              const kids = childrenOf(p.id);
              const active = selected?.id === p.id;
              return (
                <li key={p.id} className="mb-0.5">
                  <div className={`group flex items-center gap-1 rounded-md px-2 py-1.5 ${active ? "bg-accent-soft text-accent-ink" : "hover:bg-hover"}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(p.id);
                        setEditing(false);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left text-[13.5px] font-medium"
                    >
                      <IconFile size={13} className="shrink-0 opacity-70" />
                      <span className="truncate">{p.title}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Add sub-page under ${p.title}`}
                      onClick={() => {
                        const sub = addPage({ title: "Sub-page", parentId: p.id, author: user?.name || "Member" });
                        setSelectedId(sub.id);
                        setDraftTitle(sub.title);
                        setDraftContent(sub.content);
                        setEditing(true);
                      }}
                      className="rounded p-0.5 text-ink-faint opacity-0 hover:text-ink focus:opacity-100 group-hover:opacity-100"
                    >
                      <IconPlus size={12} />
                    </button>
                  </div>
                  {kids.length > 0 && (
                    <ul className="ml-4 mt-0.5 flex flex-col gap-0.5 border-l border-line pl-2">
                      {kids.map((k) => (
                        <li key={k.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedId(k.id);
                              setEditing(false);
                            }}
                            className={`flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-left text-[13px] ${
                              selected?.id === k.id ? "bg-accent-soft font-medium text-accent-ink" : "text-ink-2 hover:bg-hover"
                            }`}
                          >
                            <span className="truncate">{k.title}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </aside>

        {!selected ? (
          <EmptyState
            className="flex-1"
            icon={<IconFile size={28} />}
            title="No page selected"
            description="Select a page from the sidebar or create a new one."
          />
        ) : (
          <div className="flex min-h-0 flex-col overflow-y-auto p-6 max-sm:p-4">
            <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-line pb-3">
              {editing ? (
                <Input
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  aria-label="Page title"
                  className="min-w-[240px] flex-1 text-[18px] font-semibold"
                />
              ) : (
                <h1 className="text-[20px] font-semibold text-ink">{selected.title}</h1>
              )}
              <span className="ml-auto text-[12px] text-ink-faint">
                Updated {fmtRelative(selected.updatedAt)} by {selected.updatedBy}
              </span>
              {!editing ? (
                <>
                  <Button size="sm" variant="ghost" onClick={() => setShowHistory((h) => !h)}>
                    <IconClock size={13} /> History ({selected.revisions.length})
                  </Button>
                  <Button size="sm" variant="primary" onClick={startEdit}>
                    <IconEdit size={13} /> Edit
                  </Button>
                  {pages.length > 1 && (
                    <IconButton
                      label="Delete page"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        deletePage(selected.id);
                        toast.success("Page deleted");
                      }}
                    >
                      <IconTrash size={13} />
                    </IconButton>
                  )}
                </>
              ) : (
                <>
                  <Button size="sm" onClick={() => setEditing(false)}>Cancel</Button>
                  <Button size="sm" variant="primary" onClick={saveEdit}>Save</Button>
                </>
              )}
            </div>

            {showHistory && (
              <div className="mb-4 rounded-lg border border-line bg-surface-sunken/30 p-3.5">
                <p className="mb-2 text-[13px] font-semibold text-ink">Revision History</p>
                {selected.revisions.length === 0 ? (
                  <p className="text-[12.5px] text-ink-muted">No previous revisions yet.</p>
                ) : (
                  <ul className="flex flex-col gap-1.5">
                    {selected.revisions.map((r) => (
                      <li key={r.id} className="flex items-center gap-2 text-[12.5px]">
                        <span className="font-medium text-ink">{r.title}</span>
                        <span className="text-ink-faint">
                          · {fmtRelative(r.savedAt)} by {r.savedBy}
                        </span>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="ml-auto"
                          onClick={() => {
                            updatePage(selected.id, {
                              title: r.title,
                              content: r.content,
                              author: user?.name || "Member",
                            });
                            setShowHistory(false);
                            toast.success("Restored revision");
                          }}
                        >
                          Restore
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {editing ? (
              <MarkdownEditor
                label="Page content"
                height={420}
                value={draftContent}
                onChange={setDraftContent}
                onSubmit={saveEdit}
              />
            ) : (
              <div className="prose-sm max-w-[820px]">
                <MarkdownView source={selected.content} />
              </div>
            )}

            {actionItems.length > 0 && !editing && (
              <section className="mt-8 max-w-[820px] rounded-lg border border-line p-4">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="text-[13.5px] font-semibold text-ink">
                    Action Items Detected ({actionItems.length})
                  </span>
                  <Badge tone="accent">Docs → Tasks</Badge>
                  {projects.length > 0 && (
                    <Select
                      small
                      aria-label="Target project"
                      value={targetProjectId}
                      onChange={(e) => setTargetProjectId(e.target.value)}
                      className="ml-auto w-48"
                    >
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </Select>
                  )}
                </div>
                <ul className="flex flex-col divide-y divide-line">
                  {actionItems.map((item, i) => (
                    <li key={i} className="flex items-center gap-3 py-2 text-[13.5px]">
                      <span className="min-w-0 flex-1 text-ink-2">{item}</span>
                      <Button
                        size="sm"
                        loading={createTask.isPending}
                        onClick={() => convertToTask(item)}
                      >
                        <IconCheck size={12} /> Convert to Task
                      </Button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
