/**
 * session-manager mock: the sidebar takeover lists sessions through this
 * extension's API. Build the payload from the demo session store so the
 * sidebar always shows the full tutorial set (the recorded capture only ever
 * contained the recording instance's three sessions).
 *
 * Wire shape = the extension's v2 compact encoding (fmt: 2): cwd/projectRoot
 * become indexes into `cwds`, ISO timestamps become epoch-ms (ct/mt).
 */
import type { MockRequest } from "./http";
import { error, json } from "./http";
import { allSessions, ensureSessions, sessionListVersion } from "./sessions/store";
import { runningRowAgent, runningSnapshot } from "./running";
import { mutateTagData, readTagData, replaceTagData } from "./session-tags";
import { publishBusFrame } from "./event-bus";

function buildPayload() {
  const cwds: string[] = [];
  const idx = new Map<string, number>();
  const enumOf = (v: string | undefined): number | undefined => {
    if (!v) return undefined;
    let i = idx.get(v);
    if (i === undefined) {
      i = cwds.length;
      cwds.push(v);
      idx.set(v, i);
    }
    return i;
  };
  const rows = allSessions().map((session) => {
    const entries = session.entries;
    const messages = entries.filter((e) => (e as { type?: string }).type === "message");
    const first = messages[0] as { message?: { content?: Array<{ type: string; text?: string }> } } | undefined;
    const last = messages[messages.length - 1] as { message?: { role?: string; content?: Array<{ type: string; text?: string }>; provider?: string; model?: string } } | undefined;
    const textOf = (m: typeof first) => {
      const content = m?.message?.content;
      if (typeof content === "string") return content;
      const block = Array.isArray(content) ? content.find((b) => b.type === "text") : null;
      return (block as { text?: string } | undefined)?.text ?? "";
    };
    // Timestamps come from the session entries so relative times ("10 minutes
    // ago") match each tutorial script's authored schedule.
    const times = entries
      .map((e) => Date.parse((e as { timestamp?: string }).timestamp ?? ""))
      .filter((t) => Number.isFinite(t));
    const createdMs = times[0] ?? Date.now() - 3600_000;
    const modifiedMs = times[times.length - 1] ?? createdMs;
    const row: Record<string, unknown> = {
      id: session.id,
      messageCount: messages.length,
      firstMessage: textOf(first).slice(0, 200),
      lastMessage: textOf(last).slice(0, 200),
      name: session.name,
      lastRole: last?.message?.role ?? "user",
      ...(last?.message?.model ? { model: last.message.model } : {}),
      // Every tutorial transcript ends on a finished assistant turn: a normal
      // stop. Anomaly markers (failed / aborted / interrupted) are reserved for
      // those states, so `completed` leaves the row clean; the blue dot the rows
      // carry comes from the unread set (mock/boot-seed.ts), exactly like a
      // session whose background run finished.
      lastRun: { status: "completed", at: new Date(modifiedMs).toISOString() },
      cwd: session.cwd,
      projectRoot: session.cwd,
      created: new Date(createdMs).toISOString(),
      modified: new Date(modifiedMs).toISOString(),
    };
    const c = enumOf(session.cwd);
    if (c !== undefined) { row.c = c; delete row.cwd; }
    const rt = enumOf(session.cwd);
    if (rt !== undefined) { row.r = rt; delete row.projectRoot; }
    if (Number.isFinite(createdMs)) { row.ct = createdMs; delete row.created; }
    if (Number.isFinite(modifiedMs)) { row.mt = modifiedMs; delete row.modified; }
    // Running rows carry the origin annotation ("pi" → RPC badge); the running
    // set itself arrives on the host running channel, not in this list.
    const agent = runningRowAgent(session.id);
    if (agent) row.agent = agent;
    return row;
  });
  return {
    rev: `demo-${sessionListVersion()}`,
    fmt: 2 as const,
    cwds,
    sessions: rows,
    archived: [],
    archiveAgents: [],
  };
}

export async function sessionManagerRoute(request: MockRequest): Promise<Response> {
  const sub = request.segments[3];
  if (sub === "sessions") {
    await ensureSessions();
    return json(buildPayload());
  }
  if (sub === "workspaces") {
    await ensureSessions();
    // Unread ids arrive as `?unread=a,b` (the client's own new-activity set);
    // seed the per-project counters from it so the header dot agrees with the
    // row dots instead of always reporting zero.
    const unreadParam = request.url.searchParams.get("unread") ?? "";
    const unread = new Set(unreadParam.split(",").filter(Boolean));
    const runningIds = new Set(runningSnapshot().runningSessionIds);
    const byCwd = new Map<string, { sessions: number; unread: number; running: number }>();
    for (const s of allSessions()) {
      const row = byCwd.get(s.cwd) ?? { sessions: 0, unread: 0, running: 0 };
      row.sessions += 1;
      if (unread.has(s.id)) row.unread += 1;
      if (runningIds.has(s.id)) row.running += 1;
      byCwd.set(s.cwd, row);
    }
    return json({
      rev: `demo-${sessionListVersion()}`,
      workspaces: [...byCwd.entries()].map(([key, counts]) => ({
        key,
        root: key,
        name: key.split("/").pop() ?? key,
        lastModified: new Date().toISOString(),
        sessionCount: counts.sessions,
        runningCount: counts.running,
        unreadCount: counts.unread,
      })),
    });
  }
  if (sub === "run-activity") {
    // Live run activity snapshot for the running-sessions dropdown
    // (server/run-activity.ts); same rows the host running channel carries.
    if (request.method !== "GET") return error("Method not allowed", 405);
    return json({ at: Date.now(), activities: runningSnapshot().runActivity });
  }
  if (sub === "session-tags") {
    if (request.method === "GET") return json(readTagData());
    if (request.method === "PUT") {
      const result = replaceTagData(await request.json());
      if (!result.ok) return error(result.error, result.status, result.current ? { current: result.current } : {});
      publishBusFrame("sm:tags-changed", { version: result.data.version });
      return json({ ok: true, data: result.data });
    }
    return error("Method not allowed", 405);
  }
  if (sub && ["assign", "assignTag", "unassign", "favorite", "unfavorite", "recolor", "rename", "delete"].includes(sub)) {
    const body = await request.json<Record<string, unknown>>().catch(() => null);
    const result = mutateTagData(sub, body);
    if (!result.ok) return error(result.error, result.status, result.current ? { current: result.current } : {});
    publishBusFrame("sm:tags-changed", { version: result.data.version });
    return json({ ok: true, data: result.data });
  }
  // Unknown sub-resource: 404 so the router falls through to the recorded
  // replay layer (sources, archive/status, git-ops-capabilities, ...). A wrong
  // -shaped 200 here crashes the client (e.g. tagData without favoriteIds).
  return error(`Not found: ${request.path}`, 404);
}
