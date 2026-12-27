/**
 * aiti-ai-schedule mock: seeded plan list from the recorded capture plus
 * in-memory CRUD, run history, config and cc-connect selector proxies.
 */
import type { MockRequest } from "./http";
import { json } from "./http";
import { loadRecordedBody } from "./replay-tables";
import { allSessions, ensureSessions } from "./sessions/store";

interface SchedulePlan {
  key: string;
  kind: "ai" | "hook";
  id: string;
  name: string;
  enabled: boolean;
  schedule: unknown;
  rawSchedule?: unknown;
  mode: string;
  prompt?: string;
  cwd?: string;
  model?: string;
  backend?: string;
  detach?: boolean;
  fireAndForget?: boolean;
  createdBy?: string;
  autoApprove?: boolean;
  maxRuns?: number;
  dailyCap?: number;
  timezone?: string;
  todayCount?: number;
  notify?: boolean;
  memory?: string;
  attachmentCount?: number;
  selfEvolve?: boolean;
  lastSelfEditAt?: number;
  lastSelfEditNote?: string;
  cc?: unknown;
  mailTo?: string | null;
  sendOn?: string;
  trigger?: unknown;
  nextRunAt?: number;
  lastRunAt?: number | null;
  runCount?: number;
  running?: boolean;
  triggerEnabled?: boolean;
  done?: boolean;
  [key: string]: unknown;
}

interface ScheduleRun {
  id: string;
  targetId: string;
  kind: "ai" | "hook";
  name: string;
  at: string;
  mode?: string;
  status: "ok" | "error" | "missed" | "skipped";
  ms?: number;
  text?: string;
  error?: string;
  sessionId?: string | null;
  model?: string | null;
}

let statePromise: Promise<{ plans: SchedulePlan[]; runs: ScheduleRun[]; config: Record<string, unknown>; active: boolean }> | null = null;
let seq = 1;

async function ensureState() {
  if (!statePromise) {
    statePromise = (async () => {
      const recorded = await loadRecordedBody("GET /api/extensions/aiti-ai-schedule/plans");
      const plans = (Array.isArray(recorded?.plans) ? recorded!.plans : []) as SchedulePlan[];
      if (!plans.some((p) => p.kind === "ai")) {
        plans.unshift({
          key: "plan:p-demo1", kind: "ai", id: "p-demo1", name: "每日项目日报", enabled: true,
          schedule: "每天 09:00", rawSchedule: "0 9 * * *", mode: "auto",
          prompt: "汇总当前仓库昨天的提交与未关闭工作项，生成一份给团队的日报。",
          cwd: "/Users/demo/code/pi-web", model: "demo/demo-large", backend: "pi",
          createdBy: "user", autoApprove: true, maxRuns: undefined, dailyCap: 3, timezone: "Asia/Shanghai",
          todayCount: 0, notify: true, memory: "输出保持简洁，先列结论再列细节。", attachmentCount: 0,
          selfEvolve: true, cc: null, mailTo: null, sendOn: "all", trigger: null,
          nextRunAt: Date.now() + 3600_000, lastRunAt: Date.now() - 86400_000, runCount: 2,
          running: false, triggerEnabled: true, done: false,
        });
      }
      const recordedConfig = await loadRecordedBody("GET /api/extensions/aiti-ai-schedule/config");
      const config = (recordedConfig?.config && typeof recordedConfig.config === "object" ? recordedConfig.config : {}) as Record<string, unknown>;
      const runs: ScheduleRun[] = [
        {
          id: "run-demo-1", targetId: "plan:p-demo1", kind: "ai", name: "每日项目日报", at: new Date(Date.now() - 86400_000).toISOString(),
          mode: "auto", status: "ok", ms: 8420, text: "已生成日报并写入 docs/daily/2026-12-26.md", sessionId: "demo-files", model: "demo/demo-large",
        },
        {
          id: "run-demo-2", targetId: "plan:p-demo1", kind: "ai", name: "每日项目日报", at: new Date(Date.now() - 2 * 86400_000).toISOString(),
          mode: "auto", status: "error", ms: 2140, error: "model quota exceeded (demo)", sessionId: null, model: "demo/demo-large",
        },
      ];
      return { plans, runs, config, active: true };
    })();
  }
  return statePromise;
}

function publicPlan(plan: SchedulePlan) {
  const copy = { ...plan };
  delete copy.images;
  delete copy.files;
  return copy;
}

function scheduleText(raw: unknown): string {
  if (Array.isArray(raw)) return raw.map(scheduleText).join(" · ");
  const s = String(raw ?? "");
  if (/^\d+\s*\*\s*\*\s*\*\s*\*$/.test(s)) return `cron ${s}`;
  return s || "未设置";
}

export async function aiScheduleRoute(request: MockRequest): Promise<Response | null> {
  const st = await ensureState();
  const p = request.segments.slice(3);
  const method = request.method;

  if (p[0] === "plans" && !p[1]) {
    if (method === "GET") return json({ ok: true, plans: st.plans.map(publicPlan) });
    if (method === "POST") {
      const body = await request.json<Record<string, unknown>>().catch(() => ({} as Record<string, unknown>));
      const name = String(body.name || "").trim();
      const prompt = String(body.prompt || "").trim();
      if (!name) return json({ ok: false, error: "缺少名称 name" }, 400);
      if (!prompt) return json({ ok: false, error: "缺少提示词 prompt" }, 400);
      if (!body.schedule && !body.trigger) return json({ ok: false, error: "缺少调度 schedule 或事件触发 trigger" }, 400);
      const id = `p_${(seq++).toString(36)}${Date.now().toString(36).slice(-3)}`;
      const plan: SchedulePlan = {
        key: `plan:${id}`, kind: "ai", id, name: name.slice(0, 100),
        enabled: body.enabled !== false, schedule: body.schedule, rawSchedule: body.rawSchedule ?? body.schedule,
        mode: ["session", "invokeAI", "auto"].includes(String(body.mode)) ? String(body.mode) : "auto",
        prompt, cwd: body.cwd ? String(body.cwd) : undefined, model: body.model ? String(body.model) : undefined,
        backend: body.backend ? String(body.backend) : undefined, detach: body.detach === true,
        fireAndForget: body.fireAndForget === true, createdBy: body.createdBy === "agent" ? "agent" : "user",
        autoApprove: body.autoApprove === true, maxRuns: body.maxRuns ? Number(body.maxRuns) : undefined,
        dailyCap: body.dailyCap ? Number(body.dailyCap) : undefined, timezone: body.timezone ? String(body.timezone) : undefined,
        todayCount: 0, notify: body.notify === true, memory: typeof body.memory === "string" ? body.memory : "",
        attachmentCount: Array.isArray(body.images) ? body.images.length : 0, selfEvolve: body.selfEvolve !== false,
        cc: body.cc && typeof body.cc === "object" ? body.cc : null, mailTo: typeof body.mailTo === "string" ? body.mailTo : null,
        sendOn: String(body.sendOn || "all"), trigger: body.trigger ?? null,
        nextRunAt: Date.now() + 3600_000, lastRunAt: null, runCount: 0, running: false, triggerEnabled: true, done: false,
      };
      st.plans.push(plan);
      return json({ ok: true, plan: publicPlan(plan) });
    }
  }
  if (p[0] === "plans" && p[1] === "validate" && method === "POST") {
    const body = await request.json<Record<string, unknown>>().catch(() => ({} as Record<string, unknown>));
    const sched = body.schedule;
    const empty = sched === undefined || sched === null || sched === "" || (Array.isArray(sched) && !sched.length);
    if (empty && !body.trigger) return json({ ok: false, error: "调度不能为空" }, 400);
    if (typeof sched === "string" && sched.trim().startsWith("cron ")) {
      const expr = sched.trim().slice(5).trim();
      if (expr.split(/\s+/).length !== 5) return json({ ok: false, error: "cron 表达式应为 5 段" }, 400);
    }
    return json({ ok: true });
  }
  if (p[0] === "plans" && p[1]) {
    const id = p[1];
    const plan = st.plans.find((row) => row.kind === "ai" && row.id === id);
    if (p[2] === "history" && method === "GET") {
      return json({ ok: true, entries: plan ? [{ at: Date.now() - 86400_000, by: "user", field: "prompt", before: "旧提示词", after: plan.prompt }] : [] });
    }
    if (!plan && p[2] !== "run") return json({ ok: false, error: `plan not found: ${id}` }, 404);
    if (method === "PUT" && plan && !p[2]) {
      const body = await request.json<Record<string, unknown>>().catch(() => ({} as Record<string, unknown>));
      Object.assign(plan, {
        ...(body.name !== undefined ? { name: String(body.name).slice(0, 100) } : {}),
        ...(body.prompt !== undefined ? { prompt: String(body.prompt) } : {}),
        ...(body.schedule !== undefined ? { schedule: body.schedule, rawSchedule: body.rawSchedule ?? body.schedule } : {}),
        ...(body.mode !== undefined ? { mode: String(body.mode) } : {}),
        ...(body.enabled !== undefined ? { enabled: body.enabled !== false } : {}),
        ...(body.autoApprove !== undefined ? { autoApprove: body.autoApprove === true } : {}),
        ...(body.memory !== undefined ? { memory: String(body.memory) } : {}),
        ...(body.mailTo !== undefined ? { mailTo: body.mailTo ? String(body.mailTo) : null } : {}),
        ...(body.cc !== undefined ? { cc: body.cc } : {}),
        ...(body.notify !== undefined ? { notify: body.notify === true } : {}),
      });
      return json({ ok: true, plan: publicPlan(plan) });
    }
    if (method === "DELETE" && plan && !p[2]) {
      st.plans = st.plans.filter((row) => row !== plan);
      return json({ ok: true });
    }
    if (method === "POST" && p[2] === "run") {
      if (plan) {
        plan.runCount = (plan.runCount || 0) + 1;
        plan.lastRunAt = Date.now();
        st.runs.unshift({
          id: `run-${Date.now().toString(36)}`, targetId: `plan:${plan.id}`, kind: "ai", name: plan.name,
          at: new Date().toISOString(), mode: plan.mode, status: "ok", ms: 5120, text: "Demo run completed (simulated).", sessionId: "demo-welcome",
        });
      }
      return json({ ok: true, status: "started" });
    }
    if (method === "POST" && plan && (p[2] === "enable" || p[2] === "disable" || p[2] === "approve")) {
      if (p[2] === "disable") plan.enabled = false;
      if (p[2] === "enable") plan.enabled = true;
      if (p[2] === "approve") { plan.enabled = true; plan.autoApprove = true; }
      return json({ ok: true, plan: publicPlan(plan) });
    }
  }
  if (p[0] === "runs" && method === "GET") {
    const limit = Math.max(1, Math.min(500, Number(request.query("limit")) || 50));
    const targetId = request.query("targetId");
    const runs = st.runs.filter((r) => !targetId || r.targetId === targetId || r.targetId === `plan:${targetId.replace(/^plan:/, "")}`).slice(0, limit);
    return json({ ok: true, runs });
  }
  if (p[0] === "sessions" && method === "GET") {
    await ensureSessions();
    const limit = Math.max(1, Math.min(1000, Number(request.query("limit")) || 200));
    const sessions = allSessions().filter((s) => !s.transient).slice(0, limit).map((s, i) => ({
      sessionId: s.id, targetId: "plan:p-demo1", name: s.name || s.id, at: new Date(Date.now() - i * 3600_000).toISOString(),
      status: "ok", mode: "auto",
    }));
    return json({ ok: true, sessions });
  }
  if (p[0] === "config") {
    if (method === "GET") return json({ ok: true, config: st.config, envEnabled: true, active: st.active });
    const body = await request.json<Record<string, unknown>>().catch(() => ({} as Record<string, unknown>));
    st.config = { ...st.config, ...(body && typeof body === "object" ? body : {}) };
    st.active = true;
    return json({ ok: true, config: st.config, active: st.active });
  }
  if (p[0] === "cc" && method === "GET") {
    if (p[1] === "projects") return json({ ok: true, projects: ["demo-docs", "pi-web"] });
    if (p[1] === "sessions") return json({ ok: true, sessions: [{ platform: "wechat", user_name: "Demo", chat_name: "Ops group", session_key: "demo-key" }] });
    return json({ ok: false, error: "not found" }, 404);
  }
  if (p[0] === "schedules" && method === "GET") {
    if (p[1] === "log") return json({ ok: true, runs: st.runs.filter((r) => r.kind === "hook") });
    return json({ ok: true, active: st.active, tasks: st.plans.filter((x) => x.kind === "hook") });
  }
  if (p[0] === "schedules" && p[2] === "run" && method === "POST") {
    return json({ ok: true, id: p[1], status: "started" });
  }
  if (p[0] === "self") {
    return json({ ok: true, token: "demo", plan: null, runs: [], edits: [], message: "static demo" });
  }
  if (p[0] === "webhook" && method === "POST") {
    return json({ ok: true, fired: false, reason: "static demo webhook" });
  }
  return null;
}

void scheduleText;
