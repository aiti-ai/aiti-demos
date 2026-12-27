/**
 * aiti-testagent-native mock: broker status, sessions/processes tables and the
 * attach/detach/watch/subscribe actions used by the panel.
 */
import type { MockRequest } from "./http";
import { json } from "./http";
import { loadRecordedBody } from "./replay-tables";

interface SessionRow {
  session_id: string;
  pid: number;
  arch: string;
  alive: boolean;
  capabilities: { memory: boolean; registers: boolean; hooks: boolean; eject: boolean };
}

interface ProcRow {
  pid: number;
  name: string;
  arch: string;
  injected: boolean;
}

let sessions: SessionRow[] | null = null;
let procs: ProcRow[] | null = null;
const subscriptions = new Map<string, string>();
let subSeq = 1;

async function ensureData(): Promise<void> {
  if (sessions) return;
  const recordedSessions = await loadRecordedBody("GET /api/extensions/aiti-testagent-native/sessions");
  const recordedProcs = await loadRecordedBody("GET /api/extensions/aiti-testagent-native/processes");
  sessions = Array.isArray(recordedSessions?.sessions) ? (recordedSessions!.sessions as SessionRow[]) : [];
  procs = Array.isArray(recordedProcs?.procs) ? (recordedProcs!.procs as ProcRow[]) : [];
}

export async function testagentNativeRoute(request: MockRequest): Promise<Response | null> {
  const action = request.segments[3] || "";
  const method = request.method;
  await ensureData();
  if (action === "health" && method === "GET") {
    return json({ ok: true, broker: "127.0.0.1:8766", arch: "x64", admin: true });
  }
  if (action === "sessions" && method === "GET") {
    return json({ ok: true, sessions });
  }
  if (action === "processes" && method === "GET") {
    const q = String(request.query("query") || "").toLowerCase();
    const rows = (procs || []).filter((p) => !q || p.name.toLowerCase().includes(q) || String(p.pid).includes(q));
    return json({ ok: true, procs: rows });
  }
  if (action === "attach" && method === "POST") {
    const body = await request.json<{ pid?: number }>().catch(() => ({} as { pid?: number }));
    const pid = Number(body.pid);
    const proc = (procs || []).find((p) => p.pid === pid);
    if (!proc) return json({ ok: false, error: "process not found" }, 404);
    proc.injected = true;
    const sid = `ta-${Math.random().toString(16).slice(2, 8)}`;
    sessions!.push({ session_id: sid, pid, arch: proc.arch || "x64", alive: true, capabilities: { memory: true, registers: true, hooks: true, eject: true } });
    return json({ ok: true, session_id: sid, pid });
  }
  if (action === "detach" && method === "POST") {
    const body = await request.json<{ session_id?: string }>().catch(() => ({} as { session_id?: string }));
    const sid = String(body.session_id || "");
    const row = sessions!.find((s) => s.session_id === sid);
    if (!row) return json({ ok: false, error: "session not found" }, 404);
    sessions = sessions!.filter((s) => s.session_id !== sid);
    const proc = (procs || []).find((p) => p.pid === row.pid);
    if (proc) proc.injected = sessions!.some((s) => s.pid === row.pid);
    for (const [sub, target] of [...subscriptions]) if (target === sid) subscriptions.delete(sub);
    return json({ ok: true });
  }
  if (action === "watch" && method === "POST") {
    const body = await request.json<{ session_id?: string }>().catch(() => ({} as { session_id?: string }));
    if (!body.session_id) return json({ ok: false, error: "session_id/module/func_glob 必填" }, 400);
    return json({ ok: true, watched: true, session_id: body.session_id });
  }
  if (action === "subscribe" && method === "POST") {
    const body = await request.json<{ session_id?: string }>().catch(() => ({} as { session_id?: string }));
    if (!body.session_id) return json({ ok: false, error: "session_id 必填" }, 400);
    const sub_id = `sub-${subSeq++}`;
    subscriptions.set(sub_id, String(body.session_id));
    return json({ ok: true, sub_id });
  }
  if (action === "events" && method === "POST") {
    const body = await request.json<{ sub_id?: string }>().catch(() => ({} as { sub_id?: string }));
    if (!body.sub_id) return json({ ok: false, error: "sub_id 必填" }, 400);
    if (!subscriptions.has(String(body.sub_id))) return json({ ok: false, error: "unknown sub_id" }, 404);
    return json({ ok: true, events: [] });
  }
  if (action === "rpc" && method === "POST") {
    return json({ ok: true, result: null });
  }
  return null;
}
