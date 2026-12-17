/**
 * /api/pi-update mock: the update center's third category (the pi runtime plus
 * the configured pi packages). A static demo has no pi CLI and no package
 * manager behind it, so report the bundled runtime as current with no
 * plugins installed, and answer the plugin-update write with the demo-only
 * message. Shapes mirror PiUpdateStatusResponse in lib/api-types.ts.
 */
import type { MockRequest } from "./http";
import { demoOnlyMessage } from "./unavailable";
import { json } from "./http";

const PI_VERSION = process.env.NEXT_PUBLIC_PI_VERSION ?? "unknown";

function status() {
  return {
    offline: false,
    runtime: {
      currentVersion: PI_VERSION,
      source: "bundled",
      cliPath: null,
      hostVersion: PI_VERSION,
      latestVersion: PI_VERSION,
      latestSource: "npm",
      updateAvailable: false,
      policy: "follow-app",
      supported: `~${PI_VERSION}`,
      latestOutsideSupported: false,
    },
    plugins: {
      checkedAt: new Date().toISOString(),
      stale: false,
      total: 0,
      updatable: 0,
      entries: [],
    },
  };
}

export async function piUpdateRoute(request: MockRequest): Promise<Response> {
  if (request.method === "POST") {
    const body = await request.json<{ action?: string }>();
    // `check` is a forced re-read: same status. Only the plugin update writes.
    if (body.action === "plugins") return json({ error: demoOnlyMessage() }, 501);
  }
  return json(status());
}
