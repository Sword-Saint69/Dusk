"use client";

import { useMemo, useState } from "react";
import { useWorkspace } from "@/lib/workspace/WorkspaceContext";
import {
  PLUGIN_CATALOG,
  useWorkspacePlugins,
  type PluginCategory,
  type PluginDefinition,
} from "@/lib/hooks/usePlugins";
import { useToast } from "@/lib/toast/ToastProvider";
import { TopBar, TopBarSpacer } from "@/components/shell/TopBar";
import { Badge } from "@/components/ui/feedback";
import { Button } from "@/components/ui/Button";
import { Field, Input, SearchInput, Switch } from "@/components/ui/form";
import { Modal } from "@/components/ui/Modal";
import { IconCheck, IconSettings, IconZap } from "@/components/icons";

const CATEGORIES: Array<{ id: "all" | PluginCategory; label: string }> = [
  { id: "all", label: "All Plugins" },
  { id: "engineering", label: "Engineering" },
  { id: "communication", label: "Communication" },
  { id: "design", label: "Design" },
  { id: "business", label: "Business" },
];

export default function WorkspacePluginsPage() {
  const { workspaceId, workspace } = useWorkspace();
  const { states, savePlugin } = useWorkspacePlugins(workspaceId);
  const toast = useToast();

  const [cat, setCat] = useState<"all" | PluginCategory>("all");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<PluginDefinition | null>(null);
  const [draftConfig, setDraftConfig] = useState<Record<string, string>>({});
  const [draftEnabled, setDraftEnabled] = useState(true);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return PLUGIN_CATALOG.filter((p) => {
      if (cat !== "all" && p.category !== cat) return false;
      if (needle && !`${p.name} ${p.description}`.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [cat, q]);

  const activeCount = Object.values(states).filter((s) => s.enabled).length;

  const openConfig = (plugin: PluginDefinition) => {
    const cur = states[plugin.id];
    setDraftConfig({ ...(cur?.config ?? {}) });
    setDraftEnabled(cur?.enabled ?? true);
    setEditing(plugin);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    savePlugin(editing.id, { enabled: draftEnabled, config: draftConfig });
    toast.success(`Saved ${editing.name}`);
    setEditing(null);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface">
      <TopBar>
        <span className="text-[15px] font-semibold text-ink">
          Plugins &amp; Integrations {workspace?.name ? `· ${workspace.name}` : ""}
        </span>
        <TopBarSpacer />
        <Badge tone="accent">{activeCount} active</Badge>
      </TopBar>

      <div className="flex h-toolbar shrink-0 items-center gap-3 border-b border-line px-5 max-sm:px-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search plugins…" label="Search plugins" className="w-[220px]" />
        <div className="flex items-center gap-1 overflow-x-auto">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={`h-7 shrink-0 rounded-md px-2.5 text-[13px] font-medium ${
                cat === c.id ? "bg-accent-soft text-accent-ink" : "text-ink-muted hover:bg-hover hover:text-ink"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-6 max-sm:p-4">
        <div className="mx-auto grid max-w-[1100px] grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => {
            const st = states[p.id];
            const enabled = !!st?.enabled;
            return (
              <div key={p.id} className="flex flex-col gap-3 rounded-lg border border-line p-4">
                <div className="flex items-start gap-2.5">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-sunken text-accent-ink">
                    <IconZap size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h2 className="truncate text-[14.5px] font-semibold text-ink">{p.name}</h2>
                    </div>
                    <span className="text-[11.5px] uppercase tracking-wide text-ink-faint">{p.category}</span>
                  </div>
                  <Badge tone={enabled ? "success" : "neutral"}>{enabled ? "Enabled" : "Off"}</Badge>
                </div>

                <p className="flex-1 text-[13px] leading-relaxed text-ink-2">{p.description}</p>

                <div className="flex items-center gap-2 border-t border-line pt-3">
                  <Switch
                    label={`Toggle ${p.name}`}
                    checked={enabled}
                    onChange={(v) => {
                      savePlugin(p.id, { enabled: v, config: st?.config ?? {} });
                      toast.success(`${p.name} ${v ? "enabled" : "disabled"}`);
                    }}
                  />
                  <Button size="sm" variant="ghost" className="ml-auto" onClick={() => openConfig(p)}>
                    <IconSettings size={13} /> Configure
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing ? `Configure ${editing.name}` : ""} width={480}>
        {editing && (
          <form onSubmit={handleSave} className="flex flex-col gap-3.5">
            <p className="text-[13px] text-ink-muted">{editing.description}</p>
            <label className="flex items-center gap-2 text-[13.5px] font-medium text-ink">
              <Switch label="Enable plugin" checked={draftEnabled} onChange={setDraftEnabled} />
              Enable {editing.name}
            </label>
            {editing.fields.map((f) => (
              <Field key={f.key} label={f.label}>
                {(p) => (
                  <Input
                    {...p}
                    type={f.secret ? "password" : "text"}
                    value={draftConfig[f.key] ?? ""}
                    placeholder={f.placeholder}
                    onChange={(e) => setDraftConfig((prev) => ({ ...prev, [f.key]: e.target.value }))}
                  />
                )}
              </Field>
            ))}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" variant="primary">
                <IconCheck size={13} /> Save Configuration
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
