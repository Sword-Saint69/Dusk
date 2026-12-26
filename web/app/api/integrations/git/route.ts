import { NextResponse } from "next/server";

type Provider = "github" | "gitlab";

interface GitBridgeBody {
  action: "listIssues" | "createIssue" | "closeIssue" | "listPulls" | "mergePull";
  provider?: Provider;
  repo: string;
  token?: string;
  baseUrl?: string;
  issueNumber?: number;
  pullNumber?: number;
  mergeMethod?: "merge" | "squash" | "rebase";
  title?: string;
  body?: string;
}

function ghHeaders(token?: string): Record<string, string> {
  const h: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "Kairso-Platform",
    "Content-Type": "application/json",
  };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

function glHeaders(token?: string): Record<string, string> {
  const h: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) h["PRIVATE-TOKEN"] = token;
  return h;
}

export async function POST(req: Request) {
  try {
    const payload = (await req.json()) as GitBridgeBody;
    const provider: Provider = payload.provider === "gitlab" ? "gitlab" : "github";
    const repo = (payload.repo || "").trim().replace(/^https?:\/\/[^/]+\//, "").replace(/\.git$/, "");
    if (!repo || !repo.includes("/")) {
      return NextResponse.json({ error: "Repository must be in owner/repo format" }, { status: 400 });
    }

    if (provider === "github") {
      const api = (payload.baseUrl || "https://api.github.com").replace(/\/$/, "");
      const headers = ghHeaders(payload.token);

      if (payload.action === "listIssues") {
        const res = await fetch(`${api}/repos/${repo}/issues?state=open&per_page=30`, { headers });
        const data = await res.json();
        if (!res.ok) return NextResponse.json({ error: data.message || "GitHub error" }, { status: res.status });
        const issues = (Array.isArray(data) ? data : []).filter((i: { pull_request?: unknown }) => !i.pull_request);
        return NextResponse.json({ items: issues });
      }

      if (payload.action === "listPulls") {
        const res = await fetch(`${api}/repos/${repo}/pulls?state=open&per_page=30`, { headers });
        const data = await res.json();
        if (!res.ok) return NextResponse.json({ error: data.message || "GitHub error" }, { status: res.status });
        return NextResponse.json({ items: Array.isArray(data) ? data : [] });
      }

      if (payload.action === "createIssue") {
        if (!payload.token) return NextResponse.json({ error: "GitHub token required" }, { status: 401 });
        const res = await fetch(`${api}/repos/${repo}/issues`, {
          method: "POST",
          headers,
          body: JSON.stringify({ title: payload.title, body: payload.body ?? "" }),
        });
        const data = await res.json();
        if (!res.ok) return NextResponse.json({ error: data.message || "Failed to create issue" }, { status: res.status });
        return NextResponse.json({ item: data });
      }

      if (payload.action === "closeIssue") {
        if (!payload.token) return NextResponse.json({ error: "GitHub token required" }, { status: 401 });
        const res = await fetch(`${api}/repos/${repo}/issues/${payload.issueNumber}`, {
          method: "PATCH",
          headers,
          body: JSON.stringify({ state: "closed" }),
        });
        const data = await res.json();
        if (!res.ok) return NextResponse.json({ error: data.message || "Failed to close issue" }, { status: res.status });
        return NextResponse.json({ item: data });
      }

      if (payload.action === "mergePull") {
        if (!payload.token) return NextResponse.json({ error: "GitHub token required" }, { status: 401 });
        const res = await fetch(`${api}/repos/${repo}/pulls/${payload.pullNumber}/merge`, {
          method: "PUT",
          headers,
          body: JSON.stringify({ merge_method: payload.mergeMethod ?? "squash" }),
        });
        const data = await res.json();
        if (!res.ok) return NextResponse.json({ error: data.message || "Failed to merge PR" }, { status: res.status });
        return NextResponse.json({ merged: true, result: data });
      }
    }

    // GitLab v4 support
    const glApi = (payload.baseUrl || "https://gitlab.com/api/v4").replace(/\/$/, "");
    const encRepo = encodeURIComponent(repo);
    const headers = glHeaders(payload.token);

    if (payload.action === "listIssues") {
      const res = await fetch(`${glApi}/projects/${encRepo}/issues?state=opened&per_page=30`, { headers });
      const data = await res.json();
      if (!res.ok) return NextResponse.json({ error: data.message || "GitLab error" }, { status: res.status });
      return NextResponse.json({
        items: (Array.isArray(data) ? data : []).map((i: Record<string, unknown>) => ({
          id: i.id,
          number: i.iid,
          title: i.title,
          body: i.description,
          html_url: i.web_url,
          state: i.state,
          user: i.author,
          created_at: i.created_at,
        })),
      });
    }

    if (payload.action === "listPulls") {
      const res = await fetch(`${glApi}/projects/${encRepo}/merge_requests?state=opened&per_page=30`, { headers });
      const data = await res.json();
      if (!res.ok) return NextResponse.json({ error: data.message || "GitLab error" }, { status: res.status });
      return NextResponse.json({
        items: (Array.isArray(data) ? data : []).map((m: Record<string, unknown>) => ({
          id: m.id,
          number: m.iid,
          title: m.title,
          html_url: m.web_url,
          state: m.state,
          user: m.author,
          head: { ref: m.source_branch },
          base: { ref: m.target_branch },
          created_at: m.created_at,
        })),
      });
    }

    if (payload.action === "createIssue") {
      if (!payload.token) return NextResponse.json({ error: "GitLab token required" }, { status: 401 });
      const res = await fetch(`${glApi}/projects/${encRepo}/issues`, {
        method: "POST",
        headers,
        body: JSON.stringify({ title: payload.title, description: payload.body ?? "" }),
      });
      const data = await res.json();
      if (!res.ok) return NextResponse.json({ error: data.message || "Failed to create issue" }, { status: res.status });
      return NextResponse.json({ item: data });
    }

    if (payload.action === "closeIssue") {
      if (!payload.token) return NextResponse.json({ error: "GitLab token required" }, { status: 401 });
      const res = await fetch(`${glApi}/projects/${encRepo}/issues/${payload.issueNumber}`, {
        method: "PUT",
        headers,
        body: JSON.stringify({ state_event: "close" }),
      });
      const data = await res.json();
      if (!res.ok) return NextResponse.json({ error: data.message || "Failed to close issue" }, { status: res.status });
      return NextResponse.json({ item: data });
    }

    if (payload.action === "mergePull") {
      if (!payload.token) return NextResponse.json({ error: "GitLab token required" }, { status: 401 });
      const res = await fetch(`${glApi}/projects/${encRepo}/merge_requests/${payload.pullNumber}/merge`, {
        method: "PUT",
        headers,
        body: JSON.stringify({ squash: payload.mergeMethod === "squash" }),
      });
      const data = await res.json();
      if (!res.ok) return NextResponse.json({ error: data.message || "Failed to merge MR" }, { status: res.status });
      return NextResponse.json({ merged: true, result: data });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Integration request failed" },
      { status: 500 },
    );
  }
}
