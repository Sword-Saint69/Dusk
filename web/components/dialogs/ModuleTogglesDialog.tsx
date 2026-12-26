"use client";

import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useWorkspace } from "@/lib/workspace/WorkspaceContext";
import {
  useModulePrefs,
  type ProjectTabKey,
  type WorkspaceModuleKey,
} from "@/lib/hooks/useModulePrefs";
import { useT } from "@/lib/i18n";

export function ModuleTogglesDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { workspaceId, workspace } = useWorkspace();
  const { prefs, setWorkspaceModule, setProjectTab, resetModules } = useModulePrefs(workspaceId);
  const tr = useT();

  const workspaceModules: Array<{ key: WorkspaceModuleKey; label: string }> = [
    { key: "inbox", label: tr.sidebar.inbox },
    { key: "myTasks", label: tr.sidebar.myTasks },
    { key: "threads", label: tr.sidebar.threads },
    { key: "calendar", label: tr.sidebar.calendar },
    { key: "initiatives", label: tr.sidebar.initiatives },
    { key: "files", label: tr.sidebar.files },
    { key: "quotes", label: tr.quotes.title },
    { key: "org", label: tr.org.nav },
    { key: "payroll", label: tr.payroll.title },
    { key: "analytics", label: tr.sidebar.analytics },
  ];

  const projectTabs: Array<{ key: ProjectTabKey; label: string }> = [
    { key: "modules", label: tr.sidebar.tabs.modules },
    { key: "resources", label: tr.sidebar.tabs.resources },
    { key: "feedback", label: tr.sidebar.tabs.feedback },
    { key: "code", label: tr.sidebar.tabs.code },
    { key: "stats", label: tr.sidebar.tabs.stats },
  ];

  return (
    <Modal open={open} onClose={onClose} title={`Customize Modules${workspace?.name ? ` — ${workspace.name}` : ""}`} width={480}>
      <div className="flex flex-col gap-5 py-1">
        <p className="text-[13px] text-ink-muted">
          Choose which modules appear in your sidebar and project navigation for this workspace.
        </p>

        <div className="flex flex-col gap-2">
          <h3 className="text-[12px] font-semibold uppercase tracking-wide text-ink-faint">Workspace Sidebar</h3>
          <div className="grid grid-cols-2 gap-1.5">
            {workspaceModules.map((m) => {
              const checked = prefs.workspace[m.key];
              return (
                <label
                  key={m.key}
                  className="flex cursor-pointer items-center gap-2.5 rounded-md border border-line px-3 py-2 text-[14px] hover:bg-hover"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => setWorkspaceModule(m.key, e.target.checked)}
                    className="size-4 accent-accent"
                  />
                  <span className="truncate text-ink">{m.label}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="text-[12px] font-semibold uppercase tracking-wide text-ink-faint">Project Sub-Tabs</h3>
          <div className="grid grid-cols-2 gap-1.5">
            {projectTabs.map((t) => {
              const checked = prefs.project[t.key];
              return (
                <label
                  key={t.key}
                  className="flex cursor-pointer items-center gap-2.5 rounded-md border border-line px-3 py-2 text-[14px] hover:bg-hover"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => setProjectTab(t.key, e.target.checked)}
                    className="size-4 accent-accent"
                  />
                  <span className="truncate text-ink">{t.label}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-line pt-3">
          <Button size="sm" variant="ghost" onClick={resetModules}>
            Reset to defaults
          </Button>
          <Button size="sm" variant="primary" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </Modal>
  );
}
