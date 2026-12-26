import type { TaskResponse } from "../api/schema";
import { isOverdue } from "./task";

/**
 * Lightweight JQL-style query evaluator supporting:
 *   - status = todo | status:in_progress | status in (todo, in_review)
 *   - priority = p0 | priority >= high | priority:urgent
 *   - label:bug | worker:none | worker = alex | overdue:true | est > 4
 *   - AND / OR combinators + free-text fallback terms
 */
export function isQuerySyntax(q: string): boolean {
  return /(?:^|\s)(?:status|priority|label|worker|assignee|overdue|est|estimation|type)\s*(?::|=|!=|>=|<=|>|<|\bin\b)/i.test(q);
}

const PRIORITY_ALIASES: Record<string, number> = {
  p3: 1,
  low: 1,
  "1": 1,
  p2: 2,
  medium: 2,
  normal: 2,
  "2": 2,
  p1: 3,
  high: 3,
  "3": 3,
  p0: 4,
  urgent: 4,
  critical: 4,
  "4": 4,
};

function tokenizeClauses(raw: string): Array<{ op: "AND" | "OR"; expr: string }> {
  const parts = raw.trim().split(/\s+(AND|OR)\s+/i);
  const out: Array<{ op: "AND" | "OR"; expr: string }> = [];
  let nextOp: "AND" | "OR" = "AND";
  for (const part of parts) {
    const up = part.toUpperCase();
    if (up === "AND" || up === "OR") {
      nextOp = up;
      continue;
    }
    if (part.trim()) {
      out.push({ op: nextOp, expr: part.trim() });
      nextOp = "AND";
    }
  }
  return out;
}

function evalExpr(t: TaskResponse, expr: string): boolean {
  // Handle `field in (a, b, c)`
  const inMatch = expr.match(/^(\w+)\s+in\s*\(([^)]+)\)$/i);
  if (inMatch) {
    const field = inMatch[1].toLowerCase();
    const vals = inMatch[2].split(",").map((s) => s.trim().replace(/^["']|["']$/g, "").toLowerCase());
    return vals.some((v) => evalComparison(t, field, "=", v));
  }

  // Handle `field op value` or `field:value`
  const cmpMatch = expr.match(/^(\w+)\s*(:|!=|>=|<=|=|>|<)\s*(.+)$/);
  if (cmpMatch) {
    const field = cmpMatch[1].toLowerCase();
    const op = cmpMatch[2] === ":" ? "=" : cmpMatch[2];
    const val = cmpMatch[3].trim().replace(/^["']|["']$/g, "").toLowerCase();
    return evalComparison(t, field, op, val);
  }

  // Free text fallback
  const needle = expr.replace(/^["']|["']$/g, "").toLowerCase();
  return `${t.title} ${t.code}`.toLowerCase().includes(needle);
}

function evalComparison(t: TaskResponse, field: string, op: string, val: string): boolean {
  if (field === "status") {
    const norm = val.replace(/\s+/g, "_");
    const match = t.status.toLowerCase() === norm;
    return op === "!=" ? !match : match;
  }
  if (field === "priority") {
    const target = PRIORITY_ALIASES[val] ?? Number(val);
    if (Number.isNaN(target)) return false;
    switch (op) {
      case "=": return t.priority === target;
      case "!=": return t.priority !== target;
      case ">": return t.priority > target;
      case ">=": return t.priority >= target;
      case "<": return t.priority < target;
      case "<=": return t.priority <= target;
      default: return false;
    }
  }
  if (field === "label") {
    const has = (t.labels ?? []).some((l) => l.name.toLowerCase().includes(val));
    return op === "!=" ? !has : has;
  }
  if (field === "worker" || field === "assignee") {
    const workers = t.workers ?? [];
    if (val === "none" || val === "unassigned") {
      return op === "!=" ? workers.length > 0 : workers.length === 0;
    }
    const has = workers.some((w) => w.user.name.toLowerCase().includes(val));
    return op === "!=" ? !has : has;
  }
  if (field === "overdue") {
    const ov = isOverdue(t);
    const want = val === "true" || val === "yes" || val === "1";
    return op === "!=" ? ov !== want : ov === want;
  }
  if (field === "est" || field === "estimation") {
    const num = Number(val);
    if (Number.isNaN(num)) return false;
    switch (op) {
      case "=": return t.estimation === num;
      case "!=": return t.estimation !== num;
      case ">": return t.estimation > num;
      case ">=": return t.estimation >= num;
      case "<": return t.estimation < num;
      case "<=": return t.estimation <= num;
      default: return false;
    }
  }
  return `${t.title} ${t.code}`.toLowerCase().includes(val);
}

export function matchQuery(t: TaskResponse, rawQuery: string): boolean {
  const q = rawQuery.trim();
  if (!q) return true;
  if (!isQuerySyntax(q)) {
    return `${t.title} ${t.code}`.toLowerCase().includes(q.toLowerCase());
  }
  const clauses = tokenizeClauses(q);
  if (clauses.length === 0) return true;
  let acc = evalExpr(t, clauses[0].expr);
  for (let i = 1; i < clauses.length; i++) {
    const res = evalExpr(t, clauses[i].expr);
    acc = clauses[i].op === "OR" ? acc || res : acc && res;
  }
  return acc;
}
