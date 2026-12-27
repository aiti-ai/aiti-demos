/**
 * aiti-updater mock: the upgrade panel and service-tunnels' service manager
 * read version state / run form / launch plan from here. A static site has no
 * st CLI, no service manager and no assistant process, so read endpoints return
 * honest empty/manual shapes (no fake running service) and write actions answer
 * with the demo-only message.
 */
import type { MockRequest } from "./http";
import { demoOnlyMessage } from "./unavailable";
import { json } from "./http";

const CURRENT = process.env.NEXT_PUBLIC_APP_VERSION ?? "0.0.0";

export function updaterRoute(request: MockRequest): Response {
  const sub = request.segments[3] ?? "";
  const method = request.method;

  if (sub === "preflight" && method === "GET") {
    return json({
      ok: true,
      configured: false,
      channel: "archive",
      canPrefetch: false,
      stagedReady: false,
      prefetchRunning: false,
      prefetch: null,
      reason: demoOnlyMessage(),
    });
  }

  // Fallback compare when the host route is unavailable (panel fetch path).
  if (sub === "version" && method === "GET") {
    return json({
      st: { raw: "static demo (no st CLI)" },
      piWeb: { port: 20341 },
      live: null,
      lastReport: null,
      compare: null,
      npm: { current: CURRENT, latest: CURRENT, upToDate: true },
    });
  }

  if (sub === "run-status" && method === "GET") {
    return json({
      ok: true,
      form: "manual",
      unit: null,
      unitFile: null,
      unitState: null,
      unitEnabled: null,
      pid: null,
      uptimeMs: null,
      serviceName: null,
      displayName: "Pi Web (static demo)",
      manager: null,
      port: 20341,
      basePath: "",
      launch: null,
      envKeys: [],
      env: {},
      versions: { current: CURRENT, latest: CURRENT, upToDate: true },
      upgradeConfig: "",
    });
  }

  if (sub === "last-launch" && method === "GET") {
    return json({ ok: true, available: false, cmdSessionId: null, port: null, plan: null });
  }
  if (sub === "assistant-urls" && method === "GET") {
    return json({ ok: true, urls: [] });
  }
  if (sub === "bootlog" && method === "GET") {
    return json({ ok: true, lines: [], path: null });
  }
  if (sub === "register-preflight" && method === "GET") {
    return json({
      ok: true,
      state: "bare",
      occupierManager: null,
      preference: "auto",
      managers: [],
      managerMatrix: [],
      occupierPid: null,
      occupierUnit: null,
      occupierExecStart: null,
    });
  }
  if (sub === "plan" && method === "POST") {
    return json({
      ok: true,
      action: "static-demo",
      display: "# static demo — no command will be executed",
      argv: [],
      checks: [],
      note: demoOnlyMessage(),
    });
  }

  if (sub === "prefetch" && request.segments[4] === "events") {
    return json({ error: demoOnlyMessage() }, 503);
  }
  if (sub === "launch" || sub === "prefetch" || sub === "register" || sub === "assist-plan" || sub === "persist-env" || sub === "stop" || sub === "service" || sub === "run") {
    return json({ ok: false, error: demoOnlyMessage() }, 501);
  }
  if (sub === "status") {
    return json({ phase: null, running: false, demo: true });
  }
  if (method === "GET") return json({ ok: false, error: demoOnlyMessage(), demo: true }, 501);
  return json({ ok: false, error: demoOnlyMessage() }, 501);
}
