"use client";

import { useEffect, useState } from "react";
import { useWorkspace } from "@/lib/workspace/WorkspaceContext";
import {
  useHolidayWorkweek,
  type HolidayWorkweekConfig,
  type WeekdayKey,
} from "@/lib/hooks/useWorkspaceExtras";
import { useToast } from "@/lib/toast/ToastProvider";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/feedback";
import { Field, Input, SegmentedControl, Select } from "@/components/ui/form";

const WEEKDAYS: Array<{ key: WeekdayKey; label: string }> = [
  { key: "mon", label: "Mon" },
  { key: "tue", label: "Tue" },
  { key: "wed", label: "Wed" },
  { key: "thu", label: "Thu" },
  { key: "fri", label: "Fri" },
  { key: "sat", label: "Sat" },
  { key: "sun", label: "Sun" },
];

const COUNTRY_HOLIDAYS: Record<HolidayWorkweekConfig["country"], Array<{ date: string; name: string }>> = {
  none: [],
  US: [
    { date: "Jan 1", name: "New Year's Day" },
    { date: "May (last Mon)", name: "Memorial Day" },
    { date: "Jul 4", name: "Independence Day" },
    { date: "Sep (1st Mon)", name: "Labor Day" },
    { date: "Nov (4th Thu)", name: "Thanksgiving" },
    { date: "Dec 25", name: "Christmas Day" },
  ],
  VN: [
    { date: "Jan 1", name: "New Year's Day" },
    { date: "Lunar Jan 1–5", name: "Tet Holiday" },
    { date: "Apr 30", name: "Reunification Day" },
    { date: "May 1", name: "International Workers' Day" },
    { date: "Sep 2", name: "National Day" },
  ],
  UK: [
    { date: "Jan 1", name: "New Year's Day" },
    { date: "May (last Mon)", name: "Spring Bank Holiday" },
    { date: "Aug (last Mon)", name: "Summer Bank Holiday" },
    { date: "Dec 25", name: "Christmas Day" },
    { date: "Dec 26", name: "Boxing Day" },
  ],
  DE: [
    { date: "Jan 1", name: "Neujahr" },
    { date: "May 1", name: "Tag der Arbeit" },
    { date: "Oct 3", name: "Tag der Deutschen Einheit" },
    { date: "Dec 25–26", name: "Weihnachten" },
  ],
  JP: [
    { date: "Jan 1", name: "New Year's Day" },
    { date: "May 3–5", name: "Golden Week" },
    { date: "Nov 3", name: "Culture Day" },
  ],
  IN: [
    { date: "Jan 26", name: "Republic Day" },
    { date: "Aug 15", name: "Independence Day" },
    { date: "Oct 2", name: "Gandhi Jayanti" },
    { date: "Dec 25", name: "Christmas Day" },
  ],
  SG: [
    { date: "Jan 1", name: "New Year's Day" },
    { date: "May 1", name: "Labour Day" },
    { date: "Aug 9", name: "National Day" },
    { date: "Dec 25", name: "Christmas Day" },
  ],
};

export function HolidayWorkweekSettings() {
  const { workspaceId } = useWorkspace();
  const [config, setConfig] = useHolidayWorkweek(workspaceId);
  const [draft, setDraft] = useState<HolidayWorkweekConfig>(config);
  const [newDate, setNewDate] = useState("");
  const [newName, setNewName] = useState("");
  const toast = useToast();

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const applyPreset = (preset: "mon-fri" | "sun-thu" | "mon-sat") => {
    if (preset === "mon-fri") {
      setDraft({ ...draft, weekStart: "mon", workdays: { mon: true, tue: true, wed: true, thu: true, fri: true, sat: false, sun: false } });
    } else if (preset === "sun-thu") {
      setDraft({ ...draft, weekStart: "sun", workdays: { mon: true, tue: true, wed: true, thu: true, fri: false, sat: false, sun: true } });
    } else {
      setDraft({ ...draft, weekStart: "mon", workdays: { mon: true, tue: true, wed: true, thu: true, fri: true, sat: true, sun: false } });
    }
  };

  const addHoliday = () => {
    if (!newDate || !newName.trim()) return;
    const next = {
      ...draft,
      customHolidays: [
        ...draft.customHolidays,
        { id: `${Date.now()}`, date: newDate, name: newName.trim() },
      ],
    };
    setDraft(next);
    setConfig(next);
    setNewDate("");
    setNewName("");
    toast.success("Custom holiday added");
  };

  const removeHoliday = (id: string) => {
    const next = { ...draft, customHolidays: draft.customHolidays.filter((h) => h.id !== id) };
    setDraft(next);
    setConfig(next);
  };

  const save = () => {
    setConfig(draft);
    toast.success("Holiday & workweek settings saved");
  };

  const activeCount = Object.values(draft.workdays).filter(Boolean).length;
  const presetHolidays = COUNTRY_HOLIDAYS[draft.country];

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-lg border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold">Workweek</h2>
              <Badge tone="neutral">{activeCount} workdays/week</Badge>
            </div>
            <p className="mt-1 text-[13px] text-ink-3">
              Configure working days and week start for attendance, shifts, and sprint capacity.
            </p>
          </div>
          <div className="flex gap-1.5">
            <Button size="sm" variant="ghost" onClick={() => applyPreset("mon-fri")}>Mon–Fri</Button>
            <Button size="sm" variant="ghost" onClick={() => applyPreset("sun-thu")}>Sun–Thu</Button>
            <Button size="sm" variant="ghost" onClick={() => applyPreset("mon-sat")}>Mon–Sat</Button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {WEEKDAYS.map((d) => {
            const on = draft.workdays[d.key];
            return (
              <button
                key={d.key}
                type="button"
                onClick={() => setDraft({ ...draft, workdays: { ...draft.workdays, [d.key]: !on } })}
                className={`h-9 rounded-md border px-3.5 text-[13px] font-medium transition-colors ${
                  on
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-line bg-bg text-ink-3 hover:bg-hover"
                }`}
              >
                {d.label}
              </button>
            );
          })}
        </div>

        <div className="mt-4 max-w-xs">
          <p className="mb-1 text-[13px] font-medium text-ink-2">Week starts on</p>
          <SegmentedControl
            label="Week starts on"
            value={draft.weekStart}
            onChange={(weekStart) => setDraft({ ...draft, weekStart })}
            options={[
              { value: "mon", label: "Monday" },
              { value: "sun", label: "Sunday" },
            ]}
          />
        </div>
      </section>

      <section className="rounded-lg border border-line bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-[15px] font-semibold">Public holiday calendar</h2>
            <p className="mt-1 text-[13px] text-ink-3">Select a regional holiday pack to mark non-working days.</p>
          </div>
          <div className="w-52">
            <Select
              value={draft.country}
              onChange={(e) => setDraft({ ...draft, country: e.target.value as HolidayWorkweekConfig["country"] })}
            >
              <option value="US">United States (US)</option>
              <option value="VN">Vietnam (VN)</option>
              <option value="UK">United Kingdom (UK)</option>
              <option value="DE">Germany (DE)</option>
              <option value="JP">Japan (JP)</option>
              <option value="IN">India (IN)</option>
              <option value="SG">Singapore (SG)</option>
              <option value="none">None</option>
            </Select>
          </div>
        </div>

        {presetHolidays.length > 0 && (
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {presetHolidays.map((h) => (
              <div key={`${h.date}-${h.name}`} className="flex items-center justify-between rounded-md border border-line px-3 py-2 text-[13px]">
                <span className="font-medium">{h.name}</span>
                <span className="text-ink-3">{h.date}</span>
              </div>
            ))}
          </div>
        )}

        <div className="mt-5 border-t border-line pt-4">
          <h3 className="text-[14px] font-semibold">Custom company holidays</h3>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <div className="w-40">
              <Field label="Date">
                {(p) => <Input {...p} type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} />}
              </Field>
            </div>
            <div className="min-w-[200px] flex-1">
              <Field label="Holiday name">
                {(p) => <Input {...p} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Company offsite" />}
              </Field>
            </div>
            <Button variant="secondary" onClick={addHoliday} disabled={!newDate || !newName.trim()}>
              Add holiday
            </Button>
          </div>

          {draft.customHolidays.length > 0 && (
            <div className="mt-3 divide-y divide-line rounded-md border border-line">
              {draft.customHolidays.map((h) => (
                <div key={h.id} className="flex items-center justify-between px-3 py-2 text-[13px]">
                  <div>
                    <span className="font-medium">{h.name}</span>
                    <span className="ml-2 text-ink-3">{h.date}</span>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => removeHoliday(h.id)}>
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 flex justify-end">
          <Button variant="primary" onClick={save}>
            Save schedule
          </Button>
        </div>
      </section>
    </div>
  );
}
