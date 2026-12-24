/**
 * /api/desktop-update mock: the update center's fourth category (the desktop
 * launcher app). A static demo has no launcher install behind it, so report
 * the desktop app as installed, current and mutually compatible with this
 * pi-web — the same "up to date" shape the panel renders after a successful
 * real check. The stage/apply writes answer with the demo-only message.
 * Shapes mirror DesktopUpdateResponse in lib/desktop-update.ts.
 */
import type { MockRequest } from "./http";
import { demoOnlyMessage } from "./unavailable";
import { json } from "./http";

// The demo publishes desktop and pi-web from the same source tree, so the
// launcher reports the same version the panel already shows for pi-web.
const DESKTOP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "0.0.0";

function status() {
  return {
    supported: true,
    current: DESKTOP_VERSION,
    latest: DESKTOP_VERSION,
    updateAvailable: false,
    shell: { current: DESKTOP_VERSION, latest: DESKTOP_VERSION, updateAvailable: false },
    installMode: "archive",
    channel: "stable",
    actions: [],
    notesUrl: null,
    source: "manifest",
    compat: {
      piWebMeetsDesktopMin: true,
      desktopMeetsPiWebMin: true,
      requiredDesktop: null,
      requiredPiWeb: null,
    },
    staged: null,
  };
}

export async function desktopUpdateRoute(request: MockRequest): Promise<Response> {
  if (request.method === "POST") {
    const body = await request.json<{ action?: string }>().catch(() => ({}) as { action?: string });
    if (body.action === "stage" || body.action === "apply") {
      return json({ ok: false, action: body.action, error: demoOnlyMessage() }, 501);
    }
    return json({ ok: false, action: body.action ?? "", error: "unknown-action" }, 400);
  }
  return json(status());
}
