"use client";

import { useAppearanceConfig, type AppearanceConfig } from "@/lib/hooks/useWorkspaceExtras";
import { useToast } from "@/lib/toast/ToastProvider";
import { Field, SegmentedControl, Select, Switch } from "@/components/ui/form";

const SHORTCUTS = [
  { keys: "g then i", action: "Go to Inbox" },
  { keys: "g then t", action: "Go to My Tasks" },
  { keys: "g then c", action: "Go to Calendar" },
  { keys: "g then s", action: "Open Settings" },
  { keys: "c", action: "Create new task" },
  { keys: "?", action: "Show keyboard shortcuts" },
];

export function AppearanceSettings() {
  const [cfg, setCfg] = useAppearanceConfig();
  const toast = useToast();

  const update = (patch: Partial<AppearanceConfig>, message?: string) => {
    setCfg({ ...cfg, ...patch });
    if (message) toast.success(message);
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="text-[15px] font-semibold">Interface density & motion</h2>
        <p className="mt-1 mb-4 text-[13px] text-ink-3">
          Tailor spacing and animations for this browser.
        </p>

        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[14px] font-medium">UI density</p>
              <p className="text-[12px] text-ink-3">Compact mode tightens list rows and panel padding.</p>
            </div>
            <SegmentedControl
              label="UI density"
              value={cfg.density}
              onChange={(density) => update({ density }, `Density set to ${density}`)}
              options={[
                { value: "comfortable", label: "Comfortable" },
                { value: "compact", label: "Compact" },
              ]}
            />
          </div>

          <div className="flex items-center justify-between border-t border-line pt-4">
            <div>
              <p className="text-[14px] font-medium">Reduced motion</p>
              <p className="text-[12px] text-ink-3">Disable UI transitions and decorative animations.</p>
            </div>
            <Switch
              checked={cfg.reducedMotion}
              onChange={(reducedMotion) => update({ reducedMotion }, reducedMotion ? "Reduced motion enabled" : "Reduced motion disabled")}
              label="Reduced motion"
            />
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="text-[15px] font-semibold">Power-user keyboard controls</h2>
        <p className="mt-1 mb-4 text-[13px] text-ink-3">
          Customize Quick Find and Vim-style navigation.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Quick Find shortcut">
            {(p) => (
              <Select
                {...p}
                value={cfg.quickFindKey}
                onChange={(e) => update({ quickFindKey: e.target.value as AppearanceConfig["quickFindKey"] }, "Shortcut updated")}
              >
                <option value="mod+k">Cmd / Ctrl + K</option>
                <option value="mod+p">Cmd / Ctrl + P</option>
                <option value="slash">/ (Forward slash)</option>
              </Select>
            )}
          </Field>

          <div className="flex items-center justify-between rounded-md border border-line px-3.5 py-2.5">
            <div>
              <p className="text-[14px] font-medium">Vim navigation</p>
              <p className="text-[12px] text-ink-3">Use j/k and g-chords in lists</p>
            </div>
            <Switch
              checked={cfg.vimNav}
              onChange={(vimNav) => update({ vimNav }, vimNav ? "Vim navigation enabled" : "Vim navigation disabled")}
              label="Vim navigation"
            />
          </div>
        </div>

        <div className="mt-5 border-t border-line pt-4">
          <p className="mb-2.5 text-[13px] font-semibold text-ink-2">Shortcut reference</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {SHORTCUTS.map((s) => (
              <div key={s.keys} className="flex items-center justify-between rounded-md border border-line bg-bg px-3 py-2 text-[13px]">
                <span className="text-ink-2">{s.action}</span>
                <kbd className="rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink-2">
                  {s.keys}
                </kbd>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
