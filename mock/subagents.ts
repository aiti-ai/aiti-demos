/**
 * aiti-subagents mock: agent definitions, fleet status/run details, concurrency
 * config and launch availability for the subagent panel/sidebar section.
 */
import type { MockRequest } from "./http";
import { json } from "./http";
import { loadRecordedBody } from "./replay-tables";

interface AgentDef {
  name: string;
  description: string;
  model?: string;
  tools?: string[];
  excludeTools?: string[];
  runner?: Record<string, unknown>;
  isUserDefined?: boolean;
  systemPrompt?: string;
}

const agents: AgentDef[] = [
  {
    name: "code-reviewer", description: "Review diffs for correctness and risky changes",
    model: "demo/demo-large", tools: ["read", "bash"], excludeTools: ["write"], isUserDefined: false,
    systemPrompt: "You review code changes and report concrete risks.",
  },
  {
    name: "doc-writer", description: "Draft concise bilingual documentation updates",
    model: "demo/demo-large", tools: ["read", "write"], excludeTools: ["bash"], isUserDefined: true,
    systemPrompt: "You update docs with clear bilingual headings.",
  },
];

const config = {
  maxConcurrent: 2,
  maxDepth: 2,
  capacitySlotMs: false as number | false,
  defaultTimeoutMs: 600000,
};

const runs = [
  {
    id: "run-demo-01", agent: "code-reviewer", task: "Review the Video Studio mock diff", status: "running",
    state: "running", turns: 3, tokens: 18400, model: "demo/demo-large", cwd: "/Users/demo/code/pi-web",
    startedAt: Date.now() - 92_000, durationMs: 92_000, engine: "fork", sessionFile: "/Users/demo/.pi/agent/sessions/demo-subagent.jsonl",
    parentSessionFile: "/Users/demo/.pi/agent/sessions/demo-welcome.jsonl", parentTitle: "Welcome to Pi Web",
  },
  {
    id: "run-demo-02", agent: "doc-writer", task: "Draft release notes for v0.25", status: "completed",
    state: "complete", turns: 5, tokens: 23100, model: "demo/demo-large", cwd: "/Users/demo/code/pi-web",
    startedAt: Date.now() - 3600_000, durationMs: 42_000, engine: "fork", sessionFile: "/Users/demo/.pi/agent/sessions/demo-docs.jsonl",
    parentSessionFile: "/Users/demo/.pi/agent/sessions/demo-welcome.jsonl", parentTitle: "Welcome to Pi Web",
  },
];

function publicAgent(agent: AgentDef) {
  const copy = { ...agent };
  delete copy.systemPrompt;
  return copy;
}

export async function subagentsRoute(request: MockRequest): Promise<Response | null> {
  const p = request.segments.slice(3);
  const method = request.method;

  if (p[0] === "fleet" && p[1] === "status") {
    return json({ running: runs.filter((r) => r.status === "running"), recent: runs.filter((r) => r.status !== "running"), agentCount: agents.length, runCount: runs.length });
  }
  if (p[0] === "fleet" && p[1] === "events") {
    return json({ ok: true, events: "sse" });
  }
  if (p[0] === "fleet" && p[1] === "probe") {
    return json({ providers: ["pi-web-rpc"], job: null });
  }
  if (p[0] === "fleet" && p[1] === "bridge" && method === "POST") {
    const body = await request.json<{ id?: string; action?: string }>().catch(() => ({} as { id?: string; action?: string }));
    const run = runs.find((r) => r.id === body.id);
    if (run && body.action === "abort") { run.status = "failed"; run.state = "failed"; }
    return json({ ok: true, action: body.action || "abort" });
  }
  if (p[0] === "fleet" && p[1] === "run" && p[2]) {
    const run = runs.find((r) => r.id === p[2]);
    if (!run) return json({ ok: false, error: "not found" }, 404);
    return json({
      ...run,
      pid: 4821, pidAlive: run.status === "running", steps: [
        { name: "plan", status: "done" }, { name: "review", status: run.status === "running" ? "running" : "done" },
      ],
      usage: { inputTokens: 12000, outputTokens: 6400, totalTokens: run.tokens },
      totalTokens: run.tokens, totalCost: { costUsd: 0.042 },
      report: `# Subagent run ${run.id}\n\nTask: ${run.task}\n`,
      output: "Review complete: no blocking issues found. One suggestion: keep the fetch fallback explicit.",
    });
  }
  if (p[0] === "runs") {
    if (p[1]) {
      const run = runs.find((r) => r.id === p[1]);
      return run ? json(run) : json({ ok: false, error: "not found" }, 404);
    }
    return json(runs);
  }
  if (p[0] === "launch" && p[1] === "available") {
    return json({ available: true, command: "subagent-launch" });
  }
  if (p[0] === "config") {
    if (method === "GET") {
      return json({
        path: "/Users/demo/.pi/agent/extensions/subagent/config.json", readable: true, error: null,
        config, defaults: { maxConcurrent: null, maxDepth: null, capacitySlotMs: false, defaultTimeoutMs: null },
        meta: [
          { key: "maxConcurrent", type: "number" }, { key: "maxDepth", type: "number" },
          { key: "capacitySlotMs", type: "capacitySlotMs" }, { key: "defaultTimeoutMs", type: "number" },
        ],
      });
    }
    const body = await request.json<{ config?: Record<string, unknown> }>().catch(() => ({} as { config?: Record<string, unknown> }));
    const next = body?.config && typeof body.config === "object" ? body.config : body as Record<string, unknown>;
    for (const [key, value] of Object.entries(next || {})) {
      if (key === "maxConcurrent" || key === "maxDepth" || key === "defaultTimeoutMs") {
        const n = Number(value);
        if (Number.isFinite(n)) (config as Record<string, unknown>)[key] = n;
      } else if (key === "capacitySlotMs") {
        config.capacitySlotMs = value === false || value === "" ? false : Math.max(0, Number(value) || 0);
      }
    }
    return json({ ok: true, path: "/Users/demo/.pi/agent/extensions/subagent/config.json", config });
  }
  if (p[0] === "agents" && p[1] === "backends" && method === "GET") {
    const recorded = await loadRecordedBody("GET /api/extensions/aiti-subagents/agents/backends");
    return json(recorded ?? [{ key: "pi", label: "pi（内置 RPC 会话）", source: "local" }]);
  }
  if (p[0] === "agents" && p[1] === "takeover" && method === "POST") {
    const body = await request.json<{ name?: string }>().catch(() => ({ name: "" }));
    return json({ ok: true, backend: "claude", file: `/Users/demo/.pi/agent/agents/${body.name || "agent"}.md` });
  }
  if (p[0] === "agents") {
    if (!p[1] && method === "GET") return json(agents.map(publicAgent));
    if (p[1] && method === "GET") {
      const agent = agents.find((a) => a.name === p[1]);
      return agent ? json(agent) : json({ ok: false, error: `not found: ${p[1]}` }, 404);
    }
    if (p[1] && method === "DELETE") {
      const idx = agents.findIndex((a) => a.name === p[1] && a.isUserDefined);
      if (idx < 0) return json({ ok: false, error: "非用户自定义（内置 agent 不可删除）" }, 400);
      agents.splice(idx, 1);
      return json({ ok: true });
    }
    if (method === "POST" || method === "PUT") {
      const body = await request.json<Record<string, unknown>>().catch(() => ({} as Record<string, unknown>));
      const name = String(body.name || "").trim();
      if (!/^[A-Za-z0-9_-]+$/.test(name)) return json({ ok: false, error: "agent 名仅允许字母数字_-" }, 400);
      const existing = agents.find((a) => a.name === name);
      const next: AgentDef = {
        name,
        description: String(body.description || existing?.description || ""),
        model: body.model ? String(body.model) : existing?.model,
        tools: Array.isArray(body.tools) ? body.tools.map(String) : existing?.tools,
        excludeTools: Array.isArray(body.excludeTools) ? body.excludeTools.map(String) : existing?.excludeTools,
        runner: typeof body.runner === "object" && body.runner ? body.runner as Record<string, unknown> : existing?.runner,
        isUserDefined: true,
        systemPrompt: typeof body.systemPrompt === "string" ? body.systemPrompt : existing?.systemPrompt,
      };
      if (existing) Object.assign(existing, next);
      else agents.push(next);
      return json({ ok: true, file: `/Users/demo/.pi/agent/agents/${name}.md` });
    }
  }
  if (p[0] === "doctor") {
    return json({ ok: true, checks: [{ name: "engine", ok: true, detail: "pi-subagents available (static demo)" }] });
  }
  return null;
}
