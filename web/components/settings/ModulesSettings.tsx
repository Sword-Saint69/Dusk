"use client";

import { useWorkspace } from "@/lib/workspace/WorkspaceContext";
import {
  useModulePrefs,
  type ProjectTabKey,
  type WorkspaceModuleKey,
} from "@/lib/hooks/useModulePrefs";
import { useWorkspaceLanding, type LandingRoute } from "@/lib/hooks/useWorkspaceExtras";
import { useToast } from "@/lib/toast/ToastProvider";
import { Button } from "@/components/ui/Button";
import { Field, Select, Switch } from "@/components/ui/form";

const WORKSPACE_MODULES: Array<{ key: WorkspaceModuleKey; label: string; desc: string }> = [
  { key: "inbox", label: "Inbox", desc: "Mentions, notifications, and review requests" },
  { key: "myTasks", label: "My Tasks", desc: "Personal task list across all projects" },
  { key: "threads", label: "Threads", desc: "Workspace-wide discussions and updates" },
  { key: "calendar", label: "Calendar", desc: "Team timeline, shifts, and schedule" },
  { key: "initiatives", label: "Initiatives", desc: "High-level goals and cross-project milestones" },
  { key: "files", label: "Files", desc: "Shared workspace folders and documents" },
  { key: "quotes", label: "Quotes", desc: "Client quotes, PDFs, and Excel exports" },
  { key: "org", label: "Organization", desc: "Org chart and office seating map" },
  { key: "payroll", label: "Payroll", desc: "Salaries, pay runs, and attendance sync" },
  { key: "analytics", label: "Analytics", desc: "Velocity, KPI, and workload dashboards" },
];

const PROJECT_TABS: Array<{ key: ProjectTabKey; label: string }> = [
  { key: "modules", label: "Modules" },
  { key: "resources", label: "Resources" },
  { key: "feedback", label: "Feedback" },
  { key: "code", label: "Code" },
  { key: "stats", label: "Stats" },
];

const LANDING_OPTIONS: Array<{ value: LandingRoute; label: string }> = [
  { value: "/inbox", label: "Inbox" },
  { value: "/my-tasks", label: "My Tasks" },
  { value: "/calendar", label: "Calendar" },
  { value: "/initiatives", label: "Initiatives" },
  { value: "/analytics", label: "Analytics" },
];

export function ModulesSettings() {
  const { workspaceId } = useWorkspace();
  const { prefs, setWorkspaceModule, setProjectTab, resetModules } = useModulePrefs(workspaceId);
  const [landing, setLanding] = useWorkspaceLanding(workspaceId);
  const toast = useToast();

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-lg border border-line bg-surface p-5">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[15px] font-semibold">Default landing page</h2>
            <p className="mt-1 text-[13px] text-ink-3">Choose where you land when opening this workspace.</p>
          </div>
          <div className="w-48 shrink-0">
            <Field label="Landing route">
              {(p) => (
                <Select
                  {...p}
                  value={landing}
                  onChange={(e) => {
                    setLanding(e.target.value as LandingRoute);
                    toast.success("Default landing page updated");
                  }}
                >
                  {LANDING_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-line bg-surface p-5">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-[15px] font-semibold">Workspace modules</h2>
            <p className="mt-1 text-[13px] text-ink-3">
              Hide modules your team does not use to keep the sidebar focused.
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              resetModules();
              toast.success("Module visibility reset to defaults");
            }}
          >
            Reset defaults
          </Button>
        </div>

        <div className="divide-y divide-line">
          {WORKSPACE_MODULES.map((m) => (
            <div key={m.key} className="flex items-center justify-between gap-4 py-3">
              <div>
                <p className="text-[14px] font-medium">{m.label}</p>
                <p className="text-[12px] text-ink-3">{m.desc}</p>
              </div>
              <Switch
                checked={prefs.workspace[m.key]}
                onChange={(v) => setWorkspaceModule(m.key, v)}
                label={`Toggle ${m.label}`}
              />
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="text-[15px] font-semibold">Project tabs</h2>
        <p className="mt-1 mb-3 text-[13px] text-ink-3">Control which secondary tabs appear inside projects.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {PROJECT_TABS.map((tab) => (
            <div key={tab.key} className="flex items-center justify-between rounded-md border border-line px-3 py-2.5">
              <span className="text-[13px] font-medium">{tab.label}</span>
              <Switch
                checked={prefs.project[tab.key]}
                onChange={(v) => setProjectTab(tab.key, v)}
                label={`Toggle ${tab.label} tab`}
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
