/**
 * aiti-configs mock: safe auto-commit dashboard (status/log/diff/tag/restore/selfcheck).
 * All git-facing actions are simulated over a small in-memory config repository view.
 */
import type { MockRequest } from "./http";
import { json } from "./http";

const CONFIG_FILE = "/Users/demo/.pi/web/data/aiti-configs/config/config.json";
const REPO = "/Users/demo/.pi/agent/configs";

const state = {
  clean: false,
  changed: [
    { path: "config.json", status: "MOD" },
    { path: "sources/mcp-servers.json", status: "MOD" },
    { path: "sources/model-providers.json", status: "??" },
  ],
  log: [
    { hash: "a1b2c3d", date: "2026-12-26 18:20:11 +0800", subject: "chore(configs): sync model providers", tags: ["good-v1"] },
    { hash: "9f8e7d6", date: "2026-12-24 09:10:42 +0800", subject: "chore(configs): snapshot before mcp change", tags: [] },
    { hash: "3c4d5e6", date: "2026-12-20 21:00:03 +0800", subject: "feat(configs): initial import", tags: [] },
  ],
  tags: ["good-v1"],
  config: {
    repo: REPO,
    remote: { url: "git@github.com:aiti-ai/config-demo.git", push: true, autoPull: true, branch: "main" },
    encrypt: { enabled: false, keyFile: "/Users/demo/.pi/agent/configs-key.bin", status: "plain" },
    include: ["config.json", "sources/*.json"],
    exclude: ["*.log", "*.tmp"],
    sentry: { enabled: true, intervalMin: 15 },
  } as Record<string, unknown>,
};

export async function configsRoute(request: MockRequest): Promise<Response | null> {
  const action = request.segments[3] || "";
  const method = request.method;

  if (action === "status" && method === "GET") {
    return json({
      ok: true,
      clean: state.clean,
      changed: state.clean ? [] : state.changed,
      synced: 3,
      skipped: [{ path: "secrets.json", reason: "excluded by policy" }],
      repo: REPO,
      remote: state.config.remote,
      encrypt: { enabled: false, status: "plain" },
      encryptFiles: 0,
    });
  }
  if (action === "log" && method === "GET") {
    return json({ ok: true, log: state.log.slice(0, Number(request.query("n")) || 15) });
  }
  if (action === "diff") {
    type DiffBody = { version?: string; path?: string };
    const body = method === "POST"
      ? await request.json<DiffBody>().catch(() => ({} as DiffBody))
      : {} as DiffBody;
    const version = String(body?.version || request.query("version") || "HEAD");
    const path = String(body?.path || ".");
    if (version === "HEAD") {
      return json({
        ok: true,
        diff: `diff --git a/${path} b/${path}\n--- a/${path}\n+++ b/${path}\n@@ -1,3 +1,4 @@\n-  "theme": "dark",\n+  "theme": "auto",\n+  "updatedAt": "2026-12-27T00:00:00Z",\n`,
        show: "",
      });
    }
    return json({
      ok: true,
      diff: `diff --git a/config.json b/config.json\n@@ -1,2 +1,2 @@\n-  "theme": "dark",\n+  "theme": "auto",\n`,
      show: `commit ${version}\nAuthor: Demo <demo@example.com>\nDate: 2026-12-26\n\n    chore(configs): snapshot\n`,
    });
  }
  if (action === "commit" && method === "POST") {
    if (state.clean) return json({ ok: true, noop: true, hash: state.log[0].hash, message: "already clean", changed: 0, sync: { ok: true } });
    state.clean = true;
    state.changed = [];
    const hash = Math.random().toString(16).slice(2, 9);
    state.log.unshift({ hash, date: "2026-12-27 09:30:00 +0800", subject: "chore(configs): auto-commit demo changes", tags: [] });
    return json({ ok: true, noop: false, hash, message: "chore(configs): auto-commit demo changes", changed: 3, sync: { ok: true } });
  }
  if (action === "restore" && method === "POST") {
    const body = await request.json<{ version?: string; confirm?: string }>().catch(() => ({} as { version?: string; confirm?: string }));
    if (!body.version) return json({ ok: false, error: "需要 version" }, 400);
    if (body.confirm !== "确认恢复") {
      return json({
        ok: false, needConfirm: true, version: body.version,
        show: `commit ${body.version}\n    previous snapshot\n`,
        diff: `diff --git a/config.json b/config.json\n--- a/config.json\n+++ b/config.json\n@@ -1 +1 @@\n- old\n+ current\n`,
        hint: "带 confirm:'确认恢复' 执行（恢复协议五步走，不丢数据，坏状态可回 pre-recover tag）",
      }, 409);
    }
    const tag = `pre-recover-${Date.now().toString(36)}`;
    state.tags.push(tag);
    return json({ ok: true, steps: [{ name: "snapshot", ok: true }, { name: "restore", ok: true }, { name: "selfcheck", ok: true }], tag, error: null, selfcheck: { ok: true, bad: [] } });
  }
  if (action === "snapshot" && method === "POST") {
    const hash = Math.random().toString(16).slice(2, 9);
    const tag = `snapshot-${hash}`;
    state.tags.push(tag);
    state.log.unshift({ hash, date: "2026-12-27 09:35:00 +0800", subject: "chore(configs): snapshot before change", tags: [tag] });
    return json({ ok: true, hash, noop: false, tag, changed: state.changed.length, skipped: [] });
  }
  if (action === "tag") {
    if (method === "GET") return json({ ok: true, tags: state.tags.map((name) => ({ name })) });
    if (method === "POST") {
      const body = await request.json<{ name?: string }>().catch(() => ({ name: "" }));
      const name = String(body?.name || "").trim();
      if (!name) return json({ ok: false, error: "需要 name" }, 400);
      if (!state.tags.includes(name)) state.tags.push(name);
      return json({ ok: true, name });
    }
    if (method === "DELETE") {
      const name = request.query("name") || "";
      if (!name) return json({ ok: false, error: "需要 name" }, 400);
      state.tags = state.tags.filter((t) => t !== name);
      return json({ ok: true, name });
    }
  }
  if (action === "selfcheck" && method === "GET") {
    return json({
      ok: true,
      rows: [
        { ok: true, name: "config.json parses", detail: "JSON valid" },
        { ok: true, name: "repo is clean", detail: state.clean ? "clean" : `${state.changed.length} pending changes` },
        { ok: true, name: "encrypt key", detail: "not enabled" },
      ],
      bad: [],
    });
  }
  if (action === "key") {
    if (method === "GET") return json({ ok: true, encrypt: { enabled: false, status: "plain" } });
    return json({ ok: true, keyFile: "/Users/demo/.pi/agent/configs-key.bin", existed: true, note: "demo key already present", encrypt: { enabled: false, status: "plain" } });
  }
  if (action === "config") {
    if (method === "GET") return json({ ok: true, file: CONFIG_FILE, config: state.config });
    const body = await request.json<{ set?: Record<string, unknown> }>().catch(() => ({} as { set?: Record<string, unknown> }));
    if (body.set && typeof body.set === "object") {
      state.config = { ...state.config, ...body.set };
      return json({ ok: true });
    }
    return json({ ok: false, error: "需要 set" }, 400);
  }
  if (action === "sentry-test" && method === "GET") {
    return json({ before: { timer: true, lastFp: null, enabled: true }, after: { timer: true, lastFp: "demo" }, sentryLog: "demo tick ok" });
  }
  return null;
}
