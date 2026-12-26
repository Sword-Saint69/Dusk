"use client";

import { useCallback, useSyncExternalStore } from "react";

export type CustomFieldType = "text" | "number" | "select" | "date" | "checkbox" | "url";

export interface CustomFieldDef {
  id: string;
  name: string;
  type: CustomFieldType;
  options?: string[];
}

export interface ProjectCustomSchema {
  itemTypes: string[];
  fields: CustomFieldDef[];
}

export interface TaskCustomData {
  itemType: string;
  values: Record<string, string | number | boolean>;
}

const DEFAULT_SCHEMA: ProjectCustomSchema = {
  itemTypes: ["Task", "Bug", "Story", "Epic", "Request"],
  fields: [],
};

const DEFAULT_TASK_DATA: TaskCustomData = {
  itemType: "Task",
  values: {},
};

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

const schemaKey = (projectId: string) => `kairso.customSchema.${projectId}`;
const taskKey = (taskId: string) => `kairso.customTask.${taskId}`;

const schemaCache = new Map<string, { raw: string | null; parsed: ProjectCustomSchema }>();
const taskCache = new Map<string, { raw: string | null; parsed: TaskCustomData }>();

function readSchema(projectId: string): ProjectCustomSchema {
  if (typeof window === "undefined" || !projectId) return DEFAULT_SCHEMA;
  const key = schemaKey(projectId);
  try {
    const raw = localStorage.getItem(key);
    const hit = schemaCache.get(key);
    if (hit && hit.raw === raw) return hit.parsed;
    if (!raw) {
      schemaCache.set(key, { raw: null, parsed: DEFAULT_SCHEMA });
      return DEFAULT_SCHEMA;
    }
    const parsed = JSON.parse(raw) as Partial<ProjectCustomSchema>;
    const full: ProjectCustomSchema = {
      itemTypes: parsed.itemTypes?.length ? parsed.itemTypes : DEFAULT_SCHEMA.itemTypes,
      fields: parsed.fields ?? [],
    };
    schemaCache.set(key, { raw, parsed: full });
    return full;
  } catch {
    return DEFAULT_SCHEMA;
  }
}

function readTaskData(taskId: string): TaskCustomData {
  if (typeof window === "undefined" || !taskId) return DEFAULT_TASK_DATA;
  const key = taskKey(taskId);
  try {
    const raw = localStorage.getItem(key);
    const hit = taskCache.get(key);
    if (hit && hit.raw === raw) return hit.parsed;
    if (!raw) {
      taskCache.set(key, { raw: null, parsed: DEFAULT_TASK_DATA });
      return DEFAULT_TASK_DATA;
    }
    const parsed = JSON.parse(raw) as Partial<TaskCustomData>;
    const full: TaskCustomData = {
      itemType: parsed.itemType || "Task",
      values: parsed.values ?? {},
    };
    taskCache.set(key, { raw, parsed: full });
    return full;
  } catch {
    return DEFAULT_TASK_DATA;
  }
}

export function useProjectCustomSchema(projectId: string) {
  const schema = useSyncExternalStore(
    subscribe,
    () => readSchema(projectId),
    () => DEFAULT_SCHEMA,
  );

  const saveSchema = useCallback(
    (next: ProjectCustomSchema) => {
      try {
        const raw = JSON.stringify(next);
        const key = schemaKey(projectId);
        localStorage.setItem(key, raw);
        schemaCache.set(key, { raw, parsed: next });
      } catch {
        /* ignore */
      }
      notify();
    },
    [projectId],
  );

  const addItemType = useCallback(
    (name: string) => {
      const clean = name.trim();
      if (!clean) return;
      const cur = readSchema(projectId);
      if (cur.itemTypes.includes(clean)) return;
      saveSchema({ ...cur, itemTypes: [...cur.itemTypes, clean] });
    },
    [projectId, saveSchema],
  );

  const removeItemType = useCallback(
    (name: string) => {
      const cur = readSchema(projectId);
      if (cur.itemTypes.length <= 1) return;
      saveSchema({ ...cur, itemTypes: cur.itemTypes.filter((t) => t !== name) });
    },
    [projectId, saveSchema],
  );

  const addField = useCallback(
    (field: Omit<CustomFieldDef, "id">) => {
      const cur = readSchema(projectId);
      const id = `cf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      saveSchema({ ...cur, fields: [...cur.fields, { ...field, id }] });
    },
    [projectId, saveSchema],
  );

  const removeField = useCallback(
    (id: string) => {
      const cur = readSchema(projectId);
      saveSchema({ ...cur, fields: cur.fields.filter((f) => f.id !== id) });
    },
    [projectId, saveSchema],
  );

  return { schema, addItemType, removeItemType, addField, removeField };
}

export function useTaskCustomData(taskId: string) {
  const data = useSyncExternalStore(
    subscribe,
    () => readTaskData(taskId),
    () => DEFAULT_TASK_DATA,
  );

  const setItemType = useCallback(
    (itemType: string) => {
      const cur = readTaskData(taskId);
      const next: TaskCustomData = { ...cur, itemType };
      try {
        const raw = JSON.stringify(next);
        const key = taskKey(taskId);
        localStorage.setItem(key, raw);
        taskCache.set(key, { raw, parsed: next });
      } catch {
        /* ignore */
      }
      notify();
    },
    [taskId],
  );

  const setFieldValue = useCallback(
    (fieldId: string, value: string | number | boolean) => {
      const cur = readTaskData(taskId);
      const next: TaskCustomData = {
        ...cur,
        values: { ...cur.values, [fieldId]: value },
      };
      try {
        const raw = JSON.stringify(next);
        const key = taskKey(taskId);
        localStorage.setItem(key, raw);
        taskCache.set(key, { raw, parsed: next });
      } catch {
        /* ignore */
      }
      notify();
    },
    [taskId],
  );

  return { data, setItemType, setFieldValue };
}
