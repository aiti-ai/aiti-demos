/**
 * aiti-updater mock: the upgrade panel asks the host for version state
 * (`/api/app-update`, mocked in router.ts), then probes the extension for the
 * two-phase preflight (`/preflight`). A static site has no st CLI and no
 * upgrade target, so report the archive channel with prefetch unavailable —
 * the same shape the panel renders for npx / dev installs — and answer every
 * write with the demo-only message.
 */
import type { MockRequest } from "./http";
import { demoOnlyMessage } from "./unavailable";
import { json } from "./http";

const CURRENT = process.env.NEXT_PUBLIC_APP_VERSION ?? "0.0.0";

export function updaterRoute(request: MockRequest): Response {
  const sub = request.segments[3] ?? "";

  if (sub === "preflight" && request.method === "GET") {
    return json({
      ok: true,
      channel: "archive",
      canPrefetch: false,
      stagedReady: false,
      prefetchRunning: false,
      prefetch: null,
      reason: demoOnlyMessage(),
    });
  }

  // Fallback compare when the host route is unavailable (panel fetch path).
  if (sub === "version" && request.method === "GET") {
    return json({
      st: { raw: "static demo (no st CLI)" },
      piWeb: { port: 20341 },
      live: null,
      lastReport: null,
      compare: null,
      npm: { current: CURRENT, latest: CURRENT, upToDate: true },
    });
  }

  if (sub === "prefetch" && request.segments[4] === "events") {
    return json({ error: demoOnlyMessage() }, 503);
  }
  if (sub === "launch" || sub === "prefetch") {
    return json({ error: demoOnlyMessage() }, 501);
  }
  if (sub === "status") {
    return json({ phase: null, running: false, demo: true });
  }

  return json({ ok: true, demo: true });
}
