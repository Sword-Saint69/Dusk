"use client";

import { Modal } from "@/components/ui/Modal";

const SECTIONS: Array<{ title: string; items: Array<{ keys: string[]; label: string }> }> = [
  {
    title: "Global",
    items: [
      { keys: ["⌘", "K"], label: "Open Command Palette" },
      { keys: ["C"], label: "Create new task" },
      { keys: ["F"], label: "Toggle Focus Mode (collapse sidebar)" },
      { keys: ["T"], label: "Toggle Light / Dark theme" },
      { keys: ["?"], label: "Show keyboard shortcuts" },
    ],
  },
  {
    title: "Quick Navigation (G then key)",
    items: [
      { keys: ["G", "H"], label: "Go to Overview" },
      { keys: ["G", "I"], label: "Go to Inbox" },
      { keys: ["G", "M"], label: "Go to My Tasks" },
      { keys: ["G", "C"], label: "Go to Calendar" },
      { keys: ["G", "S"], label: "Go to Settings" },
    ],
  },
  {
    title: "Task Lists & Detail",
    items: [
      { keys: ["J"], label: "Next task" },
      { keys: ["K"], label: "Previous task" },
      { keys: ["Esc"], label: "Close panel / dialog" },
    ],
  },
];

export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Keyboard Shortcuts" width={500}>
      <div className="flex flex-col gap-5 py-1">
        {SECTIONS.map((sec) => (
          <div key={sec.title} className="flex flex-col gap-2">
            <h3 className="text-[12px] font-semibold uppercase tracking-wide text-ink-faint">{sec.title}</h3>
            <ul className="flex flex-col divide-y divide-line">
              {sec.items.map((item) => (
                <li key={item.label} className="flex items-center justify-between py-2 text-[14px]">
                  <span className="text-ink-2">{item.label}</span>
                  <span className="flex items-center gap-1">
                    {item.keys.map((k) => (
                      <kbd
                        key={k}
                        className="inline-flex min-w-6 items-center justify-center rounded border border-line bg-surface-sunken px-1.5 py-0.5 font-mono text-[12px] font-medium text-ink"
                      >
                        {k}
                      </kbd>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Modal>
  );
}
