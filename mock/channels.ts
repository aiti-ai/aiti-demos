/**
 * aiti-channels mock: the IM channel panel's read paths.
 *
 * The recorded capture had no cc-connect instance, so every call answered
 * "not installed": the panel opened on an install prompt, and the mobile access
 * card hid its Bot Channels column (it only renders when `/bots` answers).
 *
 * Replay one fictional instance instead — two bots over a two-platform
 * workspace — so the panel's overview and the service-tunnels phone card show
 * the real shapes. Writes (start/stop/install/send) answer demo-only.
 *
 * Shapes mirror extensions/aiti-channels/index.ts + client/src/channels-app.tsx.
 */
import type { MockRequest } from "./http";
import { json } from "./http";
import { demoOnlyMessage } from "./unavailable";

const VERSION = "v1.5.4-aiti.2";

/** Platform catalogue the bot wizard offers (cc-connect's supported set). */
const PLATFORMS = [
  "dingtalk",
  "feishu",
  "wechat",
  "wecom",
  "telegram",
  "discord",
  "slack",
  "line",
  "qq",
  "qqbot",
  "matrix",
  "webex",
  "yuanbao",
  "googlechat",
];

/** One project = one bot (cc-connect's 1:1 model). */
const PROJECTS = [
  {
    name: "demo-bot",
    agent: "claudecode",
    work_dir: "/Users/demo/code/pi-web",
    heartbeat_enabled: true,
    platforms: [{ type: "feishu" }, { type: "bridge" }],
    sessions_count: 3,
  },
  {
    name: "release-watch",
    agent: "piweb",
    work_dir: "/Users/demo/code/pi-web",
    heartbeat_enabled: false,
    platforms: [{ type: "dingtalk" }],
    sessions_count: 1,
  },
];

const BOOT_MS = Date.now() - 3 * 3600_000;

/** The raw config.toml the Config tab displays (one project per bot). */
const CONFIG_TOML = `[management]
port = 9820

[bridge]
port = 9810

[[projects]]
name = "demo-bot"
agent = "claudecode"
work_dir = "/Users/demo/code/pi-web"
heartbeat_enabled = true
platforms = ["feishu", "bridge"]

[[projects]]
name = "release-watch"
agent = "piweb"
work_dir = "/Users/demo/code/pi-web"
heartbeat_enabled = false
platforms = ["dingtalk"]
`;

function botsPayload() {
  return {
    ok: true,
    instance: "default",
    running: true,
    version: VERSION,
    mgmtReachable: true,
    bots: PROJECTS.map((p) => ({
      name: p.name,
      agent_type: p.agent,
      platforms: p.platforms.map((x) => x.type),
      sessions_count: p.sessions_count,
      heartbeat_enabled: p.heartbeat_enabled,
      bound: p.platforms.length > 0,
      card_mode: "legacy",
      work_dir: p.work_dir,
      allow_from: null,
    })),
    // Config-only rows appear when mgmt is unreachable; the instance is up here.
    configOnly: [],
  };
}

function statusPayload() {
  return {
    ok: true,
    instance: "default",
    instanceName: "default",
    running: true,
    installed: true,
    version: VERSION,
    pid: 4242,
    port9820: 9820,
    sockAlive: true,
    connected_platforms: ["feishu", "dingtalk", "bridge"],
    startedAt: BOOT_MS,
    cfg: {
      management: { port: 9820 },
      bridge: { port: 9810 },
      projects: PROJECTS,
    },
    diagnostics: { ok: true, issues: [], logTail: [] },
    iframeUrl: null,
  };
}

export async function channelsRoute(request: MockRequest): Promise<Response> {
  const action = request.segments[3];
  const method = request.method;

  // ---- read paths: the panel + the service-tunnels phone card --------------
  if (action === "bots" && method === "GET") return json(botsPayload());

  if (action === "bot-meta" && method === "GET") {
    return json({
      ok: true,
      instance: "default",
      version: VERSION,
      running: true,
      mgmtReachable: true,
      mgmtError: null,
      platforms: PLATFORMS,
      agents: [
        { name: "claudecode", label: "Claude Code" },
        { name: "piweb", label: "pi-web" },
      ],
    });
  }

  if (action === "status" && method === "GET") return json(statusPayload());

  if (action === "install-status") {
    return json({
      ok: true,
      installed: true,
      current: VERSION,
      latest: VERSION,
      needUpdate: false,
      currentBin: "/Users/demo/.local/bin/cc-connect",
    });
  }

  if (action === "instances") {
    return json({
      ok: true,
      instances: [
        { id: "default", name: "default", config: "/Users/demo/.cc-connect/config.toml", dataDir: "/Users/demo/.cc-connect", running: true, pid: 4242, version: VERSION, port9820: 9820, sockAlive: true, projectCount: PROJECTS.length },
      ],
    });
  }

  if (action === "sessions") {
    return json({
      ok: true,
      sessions: [
        { project: "demo-bot", name: "Sidebar worktree chip", updated_at: new Date(BOOT_MS + 40 * 60_000).toISOString() },
        { project: "release-watch", name: "Release checklist", updated_at: new Date(BOOT_MS + 15 * 60_000).toISOString() },
      ],
    });
  }

  if (action === "msg-log") {
    return json({
      ok: true,
      lines: [
        "[demo-bot] feishu · inbound message from @octo-demo",
        "[demo-bot] agent turn finished · 3.2s",
        "[release-watch] dingtalk · outbound card sent",
      ],
    });
  }

  // cc-connect's own management API (proxied by the extension). The dashboard
  // reads it for uptime / connected platforms / recent sessions.
  if (action === "mgmt") {
    const leaf = request.segments[4];
    if (leaf === "status") {
      return json({
        data: {
          uptime_seconds: Math.round((Date.now() - BOOT_MS) / 1000),
          connected_platforms: ["feishu", "dingtalk", "bridge"],
          projects: PROJECTS.length,
        },
      });
    }
    if (leaf === "projects") {
      const project = request.segments[5];
      const sessions = request.segments[6];
      if (project && sessions === "sessions") {
        return json({
          data: {
            sessions: PROJECTS.filter((p) => p.name === project).flatMap(() => [
              { session_key: "s-1", name: "Sidebar worktree chip", updated_at: new Date(BOOT_MS + 40 * 60_000).toISOString() },
            ]),
          },
        });
      }
      if (project) {
        const p = PROJECTS.find((x) => x.name === project);
        return json({ data: p ? { name: p.name, agent_type: p.agent, platforms: p.platforms, sessions_count: p.sessions_count } : { error: "unknown project" } });
      }
      return json({ data: { projects: PROJECTS.map((p) => ({ name: p.name, agent_type: p.agent, platforms: p.platforms.map((x) => x.type), sessions_count: p.sessions_count, heartbeat_enabled: p.heartbeat_enabled })) } });
    }
  }

  if (action === "log" && method === "GET") {
    return json({
      ok: true,
      file: "/Users/demo/.local/share/cc-connect/cc-connect.log",
      exists: true,
      lines: [
        "[cc-connect] management API listening on 127.0.0.1:9820",
        "[cc-connect] bridge socket ready at /Users/demo/.cc-connect/cc.sock",
        "[demo-bot] feishu: long connection established",
        "[release-watch] dingtalk: long connection established",
        "[demo-bot] agent turn finished in 3.2s",
      ],
    });
  }

  if (action === "config") {
    if (method === "POST") {
      return json({ ok: true, path: "/Users/demo/.cc-connect/config.toml", note: "Written back to config.toml — the static demo keeps the previous text; restart to apply in a real instance" });
    }
    return json({
      ok: true,
      cfg: {
        management: { port: 9820 },
        bridge: { port: 9810 },
        projects: PROJECTS,
      },
      raw: CONFIG_TOML,
    });
  }

  if (action === "bootstrap" && method === "POST") {
    return json({ ok: true, created: false, config: "/Users/demo/.cc-connect/config.toml", note: "Static demo — a real instance writes a management-only config here" });
  }

  // Per-cwd model preference the bot wizard remembers (wizard model picker).
  if (action === "model-pref-get") return json({ ok: true, cwd: "/Users/demo/code/pi-web", pref: null });
  if (action === "model-pref-set" && method === "POST") return json({ ok: true });
  if (action === "model-pref-clear" && method === "POST") return json({ ok: true });

  // ---- writes: nothing to operate in a static demo ------------------------
  if (method !== "GET") return json({ ok: false, error: demoOnlyMessage() }, 200);
  return json({ ok: false, error: `Not found: ${request.path}` }, 404);
}
