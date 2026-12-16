/**
 * aiti-event-bus transport mock: the extension event bus's page SSE channel
 * plus its control endpoints, so frames published by the rest of the mock
 * reach extension subscribers through the real bus client instead of the
 * running channel's fallback delivery.
 *
 * Protocol mirrors extensions/aiti-event-bus/index.ts:
 *  - GET  /events → SSE: named hello {conn, busId} on open, named heartbeat
 *    {busId} every 30s, message frames {type, ...data} filtered per
 *    connection (null whitelist = every frame; a trailing `*` item is a prefix
 *    wildcard).
 *  - POST /subscribe {conn, types} → {ok, count}; STALE_CONN for a dead conn.
 *  - POST /heartbeat {conn} → {ok}; STALE_CONN for a dead conn.
 */
import type { MockEventSource } from "./event-source";
import { type MockRequest, json } from "./http";

/** Stable for the page lifetime: a changed id makes clients rebuild their connection. */
const BUS_ID = "mock-bus";
const HEARTBEAT_MS = 30_000;

interface BusConnection {
  /** Subscription whitelist; null = every frame (before the first /subscribe). */
  types: Set<string> | null;
  source: MockEventSource;
}

const connections = new Map<string, BusConnection>();
let connSeq = 0;

/** Whitelist match: exact type, trailing-`*` prefix, or null = all frames. */
function frameMatches(type: string, types: Set<string> | null): boolean {
  if (types === null || types.has(type)) return true;
  for (const t of types) {
    if (t.length > 1 && t.endsWith("*") && type.startsWith(t.slice(0, -1))) return true;
  }
  return false;
}

/** Publish one frame to every connection whose whitelist matches. */
export function publishBusFrame(type: string, data: Record<string, unknown> = {}): void {
  for (const conn of connections.values()) {
    if (frameMatches(type, conn.types)) conn.source.send({ type, ...data });
  }
}

/** GET /events (SSE) stream handler, wired through resolveApiStream. */
export function attachEventBusStream(source: MockEventSource): () => void {
  const conn = "c_" + (++connSeq).toString(36) + Date.now().toString(36);
  connections.set(conn, { types: null, source });
  source.send({ conn, busId: BUS_ID }, "hello");
  const heartbeat = setInterval(() => source.send({ busId: BUS_ID }, "heartbeat"), HEARTBEAT_MS);
  return () => {
    clearInterval(heartbeat);
    connections.delete(conn);
  };
}

/** POST /subscribe and /heartbeat. */
export async function eventBusRoute(request: MockRequest): Promise<Response> {
  const action = request.segments[3];
  if (request.method !== "POST" || (action !== "subscribe" && action !== "heartbeat")) {
    return json({ error: "Not found" }, 404);
  }
  const body = await request.json<{ conn?: unknown; types?: unknown }>();
  const entry = typeof body.conn === "string" ? connections.get(body.conn) : undefined;
  if (!entry) {
    return json({ ok: false, code: "STALE_CONN", error: "unknown conn (connection is gone; rebuild on the next hello)" }, 404);
  }
  if (action === "heartbeat") return json({ ok: true });
  entry.types = Array.isArray(body.types)
    ? new Set(body.types.filter((t): t is string => typeof t === "string"))
    : null;
  return json({ ok: true, count: entry.types ? entry.types.size : -1 });
}
