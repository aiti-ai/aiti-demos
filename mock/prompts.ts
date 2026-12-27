/**
 * aiti-prompts mock: in-memory prompt library (groups + prompts + usage),
 * session extraction and import/export endpoints for the prompts panel.
 */
import type { MockRequest } from "./http";
import { json } from "./http";
import { allSessions, ensureSessionBuilt, ensureSessions } from "./sessions/store";

interface PromptGroup {
  id: string;
  name: string;
  parentId: string | null;
  sort: number;
  createdAt: number;
}

interface PromptItem {
  id: string;
  name: string;
  text: string;
  groupId: string | null;
  tags: string[];
  source: string;
  suggest: boolean;
  quiet?: boolean;
  createdAt: number;
  lastUsedAt?: number;
  useCount: number;
}

const NOW = Date.UTC(2026, 11, 26, 12);

const groups: PromptGroup[] = [
  { id: "g-review", name: "审核", parentId: null, sort: 0, createdAt: NOW },
  { id: "g-release", name: "发布", parentId: null, sort: 1, createdAt: NOW },
];

const prompts: PromptItem[] = [
  {
    id: "p-review-diff", name: "审核最近一次提交", text: "审核最近一次提交的 diff，标出有风险的改动并给出建议。",
    groupId: "g-review", tags: ["git", "review"], source: "manual", suggest: true, createdAt: NOW, useCount: 4, lastUsedAt: NOW,
  },
  {
    id: "p-test", name: "跑改动包的测试", text: "跑改动包的测试并报告失败项。",
    groupId: null, tags: ["test"], source: "input", suggest: true, createdAt: NOW - 3600_000, useCount: 2,
  },
  {
    id: "p-release-notes", name: "起草发布说明", text: "从提交历史草拟中英双语 release notes。",
    groupId: "g-release", tags: ["release"], source: "manual", suggest: true, createdAt: NOW - 7200_000, useCount: 1,
  },
];

let seq = 1;

function firstLine(text: string): string {
  return String(text || "").split(/\r?\n/).find((l) => l.trim())?.trim().slice(0, 40) || "未命名";
}

function suggest(q: string, limit: number) {
  const lq = q.trim().toLowerCase();
  let rows = prompts.filter((p) => p.suggest !== false);
  if (lq) rows = rows.filter((p) => p.name.toLowerCase().includes(lq) || p.text.toLowerCase().includes(lq) || p.tags.some((t) => t.toLowerCase().includes(lq)));
  else rows = rows.filter((p) => !p.quiet);
  rows.sort((a, b) => (b.useCount || 0) - (a.useCount || 0) || a.name.localeCompare(b.name));
  return rows.slice(0, Math.max(1, Math.min(limit || 6, 20))).map((p) => ({
    id: p.id, kind: "prompt", name: p.name, text: p.text, groupId: p.groupId,
    useCount: p.useCount, lastUsedAt: p.lastUsedAt ?? null, source: p.source, quiet: p.quiet === true,
  }));
}

export async function promptsRoute(request: MockRequest): Promise<Response | null> {
  const p = request.segments.slice(3);
  const method = request.method;

  if (p[0] === "prompts" && !p[1] && method === "GET") {
    return json({ ok: true, prompts, groups });
  }
  if (p[0] === "prompts" && p[1] === "suggest" && method === "GET") {
    return json({ ok: true, q: request.query("q") || "", results: suggest(request.query("q") || "", Number(request.query("limit")) || 6) });
  }
  if (p[0] === "prompts" && !p[1] && method === "POST") {
    const body = await request.json<Record<string, unknown>>().catch(() => ({} as Record<string, unknown>));
    const text = String(body.text || "").trim();
    if (!text) return json({ ok: false, error: "缺少 text" }, 400);
    const item: PromptItem = {
      id: `p-${seq++}`, name: String(body.name || firstLine(text)).slice(0, 100), text,
      groupId: body.groupId ? String(body.groupId) : null,
      tags: Array.isArray(body.tags) ? body.tags.map(String) : [],
      source: String(body.source || "manual"), suggest: body.suggest === undefined ? body.source !== "session" : body.suggest === true,
      quiet: body.quiet === true, createdAt: Date.now(), useCount: 0,
    };
    prompts.unshift(item);
    return json({ ok: true, prompt: item }, 201);
  }
  if (p[0] === "prompts" && p[1] === "touch" && p[2] && method === "POST") {
    const item = prompts.find((row) => row.id === p[2]);
    if (item) { item.useCount += 1; item.lastUsedAt = Date.now(); }
    return json({ ok: true });
  }
  if (p[0] === "prompts" && p[1] && p[2] === "touch" && method === "POST") {
    const item = prompts.find((row) => row.id === p[1]);
    if (item) { item.useCount += 1; item.lastUsedAt = Date.now(); }
    return json({ ok: true });
  }
  if (p[0] === "prompts" && p[1] && !p[2] && method === "PUT") {
    const item = prompts.find((row) => row.id === p[1]);
    if (!item) return json({ ok: false, error: "unknown prompt" }, 404);
    const body = await request.json<Record<string, unknown>>().catch(() => ({} as Record<string, unknown>));
    if (body.name !== undefined) item.name = String(body.name);
    if (body.text !== undefined) item.text = String(body.text);
    if (body.groupId !== undefined) item.groupId = body.groupId ? String(body.groupId) : null;
    if (Array.isArray(body.tags)) item.tags = body.tags.map(String);
    if (body.suggest !== undefined) item.suggest = body.suggest === true || body.suggest === "true";
    return json({ ok: true, prompt: item });
  }
  if (p[0] === "prompts" && p[1] && !p[2] && method === "DELETE") {
    const idx = prompts.findIndex((row) => row.id === p[1]);
    if (idx >= 0) prompts.splice(idx, 1);
    return json({ ok: idx >= 0 });
  }
  if (p[0] === "groups" && !p[1] && method === "POST") {
    const body = await request.json<{ name?: string; parentId?: string | null }>().catch(() => ({} as { name?: string; parentId?: string | null }));
    if (!body.name) return json({ ok: false, error: "缺少 name" }, 400);
    const group: PromptGroup = { id: `g-${seq++}`, name: String(body.name), parentId: body.parentId || null, sort: groups.length, createdAt: Date.now() };
    groups.push(group);
    return json({ ok: true, group }, 201);
  }
  if (p[0] === "groups" && p[1] && method === "PUT") {
    const group = groups.find((g) => g.id === p[1]);
    if (!group) return json({ ok: false, error: "unknown group" }, 404);
    const body = await request.json<{ name?: string; parentId?: string | null }>().catch(() => ({} as { name?: string; parentId?: string | null }));
    if (body.name !== undefined) group.name = String(body.name);
    if (body.parentId !== undefined) group.parentId = body.parentId || null;
    return json({ ok: true, group });
  }
  if (p[0] === "groups" && p[1] && method === "DELETE") {
    const removed = new Set<string>([p[1]]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const g of groups) if (g.parentId && removed.has(g.parentId) && !removed.has(g.id)) { removed.add(g.id); changed = true; }
    }
    for (let i = groups.length - 1; i >= 0; i -= 1) if (removed.has(groups[i].id)) groups.splice(i, 1);
    for (const item of prompts) if (item.groupId && removed.has(item.groupId)) item.groupId = null;
    return json({ ok: true });
  }
  if (p[0] === "sessions" && !p[1] && method === "GET") {
    await ensureSessions();
    return json({ ok: true, sessions: allSessions().filter((s) => !s.transient).map((s) => ({ id: s.id, name: s.name || s.id, firstMessage: s.name || "", cwd: s.cwd, running: false })) });
  }
  if (p[0] === "sessions" && p[1] && p[2] === "messages" && method === "GET") {
    await ensureSessions();
    await ensureSessionBuilt(p[1]);
    const session = allSessions().find((s) => s.id === p[1]);
    if (!session) return json({ ok: false, error: "unknown session" }, 404);
    const messages: Array<{ entryId: string; text: string; ts?: number; preview: string }> = [];
    for (const entry of session.entries) {
      if (entry.type !== "message" || entry.message.role !== "user") continue;
      const content = entry.message.content;
      const text = typeof content === "string" ? content : Array.isArray(content) ? content.map((b: { type?: string; text?: string }) => (b?.type === "text" ? b.text ?? "" : "")).join("") : "";
      if (text.trim()) messages.push({ entryId: entry.id, text: text.trim(), ts: Date.parse(entry.timestamp || "") || Date.now(), preview: firstLine(text) });
    }
    return json({ ok: true, messages });
  }
  if (p[0] === "extract" && method === "POST") {
    return json({ ok: true, added: [], skipped: 0 });
  }
  if (p[0] === "import" && method === "POST") {
    const body = await request.json<{ data?: { groups?: unknown[]; prompts?: unknown[] }; mode?: string }>().catch(() => ({} as { data?: { groups?: unknown[]; prompts?: unknown[] }; mode?: string }));
    const data = body.data || {};
    if (body.mode === "replace") {
      groups.splice(0, groups.length);
      prompts.splice(0, prompts.length);
    }
    let addedPrompts = 0;
    let addedGroups = 0;
    for (const raw of Array.isArray(data.groups) ? data.groups : []) {
      const g = raw as Partial<PromptGroup>;
      if (!g?.name) continue;
      groups.push({ id: g.id || `g-${seq++}`, name: String(g.name), parentId: g.parentId || null, sort: Number(g.sort) || 0, createdAt: Date.now() });
      addedGroups += 1;
    }
    for (const raw of Array.isArray(data.prompts) ? data.prompts : []) {
      const it = raw as Partial<PromptItem>;
      if (!it?.text) continue;
      prompts.push({
        id: it.id || `p-${seq++}`, name: String(it.name || firstLine(it.text)), text: String(it.text),
        groupId: it.groupId || null, tags: Array.isArray(it.tags) ? it.tags.map(String) : [],
        source: String(it.source || "manual"), suggest: it.suggest !== false, createdAt: Date.now(), useCount: 0,
      });
      addedPrompts += 1;
    }
    return json({ ok: true, addedPrompts, addedGroups, promptCount: prompts.length, groupCount: groups.length });
  }
  if (p[0] === "diag" && method === "GET") {
    return json({ ok: true, promptCount: prompts.length, groupCount: groups.length, configDir: "/Users/demo/.pi/web/data/aiti-prompts/config" });
  }
  return null;
}
