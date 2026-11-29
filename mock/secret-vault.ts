/**
 * aiti-secret-vault mock: the vault panel reads /status + /entries and the
 * session mounts of the live sessions. A static demo has no encrypted store,
 * so serve two example aliases (values are obviously fake) and answer write
 * paths as demo-only instead of pretending to persist secrets.
 *
 * Shapes mirror extensions/aiti-secret-vault/index.ts createVaultApi.
 */
import type { MockRequest } from "./http";
import { error, json } from "./http";
import { demoOnlyMessage } from "./unavailable";
import { AGENT_DIR } from "./paths";
import { SESSION_IDS } from "./sessions/ids";

const NOW = Date.parse("2026-11-26T09:20:00.000Z");

const ENTRIES = [
  {
    alias: "demo-openai-key",
    desc: "Example model API key (fake — nothing can be charged)",
    scope: "global",
    tags: ["llm", "provider"],
    version: 3,
    createdAt: new Date(NOW - 26 * 3600_000).toISOString(),
    updatedAt: new Date(NOW - 5 * 3600_000).toISOString(),
    lastUsedAt: new Date(NOW - 40 * 60_000).toISOString(),
    lastUsedSession: SESSION_IDS.modelsVault,
    weak: false,
  },
  {
    alias: "demo-db-password",
    desc: "Example database password for the tutorial transcript",
    scope: "global",
    tags: ["database"],
    version: 1,
    createdAt: new Date(NOW - 26 * 3600_000).toISOString(),
    updatedAt: new Date(NOW - 26 * 3600_000).toISOString(),
    lastUsedAt: new Date(NOW - 2 * 3600_000).toISOString(),
    lastUsedSession: SESSION_IDS.modelsVault,
    weak: true,
  },
];

const STATUS = {
  dir: `${AGENT_DIR}/secret-vault`,
  mode: "keyfile",
  keychainBackend: "demo-static",
  initialized: true,
  locked: false,
  keyfile: `${AGENT_DIR}/secret-vault/master.key`,
  globalEntries: ENTRIES.length,
  projectEntries: 0,
  scopes: {
    global: `${AGENT_DIR}/secret-vault/global.json`,
    project: `${AGENT_DIR}/secret-vault/vault.demo.json`,
  },
  weakEntries: ENTRIES.filter((entry) => entry.weak).length,
};

const SESSIONS = {
  [SESSION_IDS.modelsVault]: {
    mounted: ["demo-db-password"],
    pid: 4301,
    updatedAt: new Date(NOW - 2 * 3600_000).toISOString(),
  },
};

export async function secretVaultRoute(request: MockRequest): Promise<Response> {
  const action = request.segments[3] ?? "";
  const entry = request.segments[4];
  const leaf = request.segments[5];
  const method = request.method;

  if (method === "GET" && !action) {
    // Some client builds probe the bare root for a liveness check.
    return json({ ok: true, status: STATUS, entries: ENTRIES, sessions: SESSIONS });
  }
  if (method === "GET" && action === "status") return json({ ok: true, status: STATUS, sessions: SESSIONS });
  if (method === "GET" && action === "entries") return json({ ok: true, entries: ENTRIES });
  if (method === "GET" && action === "sessions") return json({ ok: true, sessions: SESSIONS });
  if (method === "POST" && action === "entries" && entry && leaf === "reveal") {
    const found = ENTRIES.find((row) => row.alias === entry);
    if (!found) return json({ ok: false, error: `no entry named "${entry}"` }, 404);
    // Explicitly unreal value: the demo never holds credentials.
    return json({ ok: true, alias: entry, value: `demo-not-a-real-secret-${entry}`, scope: found.scope });
  }
  if (action === "entries" || action === "lock" || action === "unlock" || action === "mode" || action === "preflight") {
    return json({ ok: false, error: demoOnlyMessage() }, 200);
  }
  return error(`Not found: ${request.path}`, 404);
}

