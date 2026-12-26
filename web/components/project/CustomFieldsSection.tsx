"use client";

import { useState } from "react";
import { useProjectCustomSchema, type CustomFieldType } from "@/lib/hooks/useCustomFields";
import { Button, IconButton } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/form";
import { IconPlus, IconTrash } from "@/components/icons";

export function CustomFieldsSection({ projectId, canManage }: { projectId: string; canManage: boolean }) {
  const { schema, addItemType, removeItemType, addField, removeField } = useProjectCustomSchema(projectId);
  const [newType, setNewType] = useState("");
  const [fieldName, setFieldName] = useState("");
  const [fieldType, setFieldType] = useState<CustomFieldType>("text");
  const [fieldOptions, setFieldOptions] = useState("");

  return (
    <section aria-labelledby="ps-custom" className="bleed">
      <h2 id="ps-custom" className="border-b border-line px-4 py-3 text-[15px] font-semibold">
        Item Types &amp; Custom Fields
      </h2>

      <div className="flex flex-col gap-5 p-4">
        <div>
          <p className="mb-2 text-[13px] font-medium text-ink-2">Item Types</p>
          <div className="flex flex-wrap gap-1.5">
            {schema.itemTypes.map((it) => (
              <span key={it} className="inline-flex h-7 items-center gap-1.5 rounded-md bg-surface-sunken px-2.5 text-[13px] text-ink">
                {it}
                {canManage && schema.itemTypes.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove item type ${it}`}
                    onClick={() => removeItemType(it)}
                    className="text-ink-faint hover:text-danger"
                  >
                    ×
                  </button>
                )}
              </span>
            ))}
          </div>
          {canManage && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newType.trim()) return;
                addItemType(newType);
                setNewType("");
              }}
              className="mt-2.5 flex items-center gap-2"
            >
              <Input
                small
                value={newType}
                onChange={(e) => setNewType(e.target.value)}
                placeholder="Add item type (e.g. Incident, Spike)…"
                aria-label="New item type"
                className="max-w-[260px]"
              />
              <Button size="sm" type="submit" disabled={!newType.trim()}>
                <IconPlus size={12} /> Add Type
              </Button>
            </form>
          )}
        </div>

        <div className="border-t border-line pt-4">
          <p className="mb-2 text-[13px] font-medium text-ink-2">Custom Fields ({schema.fields.length})</p>
          {schema.fields.length === 0 ? (
            <p className="text-[13px] text-ink-muted">No custom fields defined for this project yet.</p>
          ) : (
            <ul className="mb-3 flex flex-col divide-y divide-line rounded-md border border-line">
              {schema.fields.map((f) => (
                <li key={f.id} className="flex items-center gap-3 px-3 py-2 text-[13.5px]">
                  <span className="font-medium text-ink">{f.name}</span>
                  <span className="rounded bg-surface-sunken px-1.5 py-0.5 text-[11px] uppercase text-ink-faint">{f.type}</span>
                  {f.options?.length ? (
                    <span className="truncate text-[12px] text-ink-muted">{f.options.join(", ")}</span>
                  ) : null}
                  {canManage && (
                    <IconButton
                      label={`Delete field ${f.name}`}
                      size="sm"
                      variant="ghost"
                      className="ml-auto"
                      onClick={() => removeField(f.id)}
                    >
                      <IconTrash size={13} />
                    </IconButton>
                  )}
                </li>
              ))}
            </ul>
          )}

          {canManage && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!fieldName.trim()) return;
                const opts =
                  fieldType === "select"
                    ? fieldOptions
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean)
                    : undefined;
                addField({ name: fieldName.trim(), type: fieldType, options: opts });
                setFieldName("");
                setFieldOptions("");
              }}
              className="flex flex-wrap items-end gap-2"
            >
              <Field label="Field name" className="min-w-[160px] flex-1">
                {(p) => <Input {...p} small value={fieldName} onChange={(e) => setFieldName(e.target.value)} placeholder="e.g. Environment, Story Points" />}
              </Field>
              <Field label="Type" className="w-32">
                {(p) => (
                  <Select {...p} small value={fieldType} onChange={(e) => setFieldType(e.target.value as CustomFieldType)}>
                    <option value="text">Text</option>
                    <option value="number">Number</option>
                    <option value="select">Select</option>
                    <option value="date">Date</option>
                    <option value="checkbox">Checkbox</option>
                    <option value="url">URL</option>
                  </Select>
                )}
              </Field>
              {fieldType === "select" && (
                <Field label="Options (comma-separated)" className="min-w-[180px] flex-1">
                  {(p) => <Input {...p} small value={fieldOptions} onChange={(e) => setFieldOptions(e.target.value)} placeholder="prod, staging, dev" />}
                </Field>
              )}
              <Button size="sm" variant="primary" type="submit" disabled={!fieldName.trim()}>
                <IconPlus size={12} /> Add Field
              </Button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
