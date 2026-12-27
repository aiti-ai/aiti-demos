/**
 * Replaces the network layer before any Pi Web component runs: every
 * `/api/...` fetch and EventSource is answered in the page by the mock
 * backend, so the untouched UI behaves as if a Pi Web server were running.
 */
import { MockEventSource, setStreamResolver } from "./event-source";
import { handleApiRequest, resolveApiStream, warmDemoAssets } from "./router";
import { setRealFetch } from "./runtime";
import { WELCOME_SESSION_ID } from "./sessions/ids";
import { usageReport } from "./settings-routes";

declare global {
  interface Window {
    __piWebDemoInstalled?: boolean;
    /** Page identity read by the aiti-pair widget (published by aiti-devtools' bridge-client in production). */
    __aitiBridgeIdentity?: { instanceId: string; secret: string };
  }
}

function toUrl(input: RequestInfo | URL): URL {
  if (input instanceof URL) return input;
  if (typeof input === "string") return new URL(input, window.location.href);
  return new URL(input.url, window.location.href);
}

function isApiUrl(url: URL): boolean {
  return url.origin === window.location.origin && url.pathname.startsWith("/api/");
}

/**
 * First visit in this tab with a bare URL: open the welcome tour instead of an
 * empty composer. Pi Web restores `pi-web:tab-open-session` on load.
 */
function openWelcomeSessionOnFirstVisit(): void {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.has("session") || params.has("cwd")) return;
    if (window.sessionStorage.getItem("pi-web:tab-open-session")) return;
    window.sessionStorage.setItem("pi-web:tab-open-session", JSON.stringify({ kind: "session", sessionId: WELCOME_SESSION_ID }));
  } catch {
    // Storage unavailable: Pi Web falls back to the most recent project.
  }
}

/** Show Codex quotas and the DeepSeek balance without a manual refresh. */
function seedProviderUsage(): void {
  for (const providerId of ["openai-codex", "deepseek"]) {
    try {
      const key = `pi-web:provider-usage:${providerId}`;
      if (!window.localStorage.getItem(key)) window.localStorage.setItem(key, JSON.stringify(usageReport(providerId)));
    } catch {
      // Storage unavailable: the panel offers a manual refresh instead.
    }
  }
}

/** Give the Git History page a repository to open on its first visit. */
function seedGitHistoryRepo(): void {
  try {
    if (!window.localStorage.getItem("gh.repo")) window.localStorage.setItem("gh.repo", "/Users/demo/code/pi-web");
  } catch {
    // Storage unavailable: the page asks for a path and probes it.
  }
}

/**
 * Pin the page identity the aiti-pair widget reads from window.__aitiBridgeIdentity.
 * In production aiti-devtools' bridge-client publishes it after connecting to the
 * bridge; the static demo has no bridge, so this matches the demo workbench row in
 * mock/feature-mocks.ts. The secret is a demo placeholder, not a credential.
 */
function seedBridgeIdentity(): void {
  if (window.__aitiBridgeIdentity?.instanceId) return;
  window.__aitiBridgeIdentity = { instanceId: "ai-demo0host", secret: "demo-secret" };
}

if (typeof window !== "undefined" && !window.__piWebDemoInstalled) {
  window.__piWebDemoInstalled = true;
  openWelcomeSessionOnFirstVisit();
  seedProviderUsage();
  seedGitHistoryRepo();
  seedBridgeIdentity();
  const realFetch = window.fetch.bind(window);
  setRealFetch(realFetch);

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = toUrl(input);
    // The demo extension's middleware self-check pings a non-API path; the static
    // build has no middleware, so answer it here instead of hitting the server.
    if (url.origin === window.location.origin && url.pathname === "/demo-middleware") {
      return new Response("middleware ok · x-demo: 1", { status: 200, headers: { "content-type": "text/plain" } });
    }
    if (!isApiUrl(url)) return realFetch(input, init);
    const request = input instanceof Request ? input : null;
    const method = init?.method ?? request?.method ?? "GET";
    const body = init?.body ?? null;
    const signal = init?.signal ?? request?.signal ?? null;
    if (signal?.aborted) throw new DOMException("The operation was aborted.", "AbortError");
    return handleApiRequest(url, method, body, signal, realFetch);
  };

  setStreamResolver(resolveApiStream);
  (window as unknown as { EventSource: unknown }).EventSource = MockEventSource;
  // The repository snapshot manifest is ~400KB and only speeds up asset URL
  // mapping; prime it after the shell has painted instead of at boot.
  // Asset warm-up (full snapshot shards) waits for a late idle window: it is a
  // background optimization (binary-preview URL mapping) and must not compete
  // with the boot graph / extension idle materialization for the connection
  // pool. Path lookups answer from per-directory shards in the meantime.
  const primeLater = () => window.setTimeout(() => warmDemoAssets(), 9_000);
  if (document.readyState === "complete") primeLater();
  else window.addEventListener("load", primeLater, { once: true });

  // Video Studio native media requests bypass window.fetch: register the
  // root-scoped redirect worker from public/demo-video-sw.js (no-op when unsupported).
  try {
    if ("serviceWorker" in navigator) {
      const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
      void navigator.serviceWorker.register(`${base}/demo-video-sw.js`, {
        scope: `${base}/`,
        updateViaCache: "none",
      }).catch(() => { /* worker unsupported or blocked */ });
    }
  } catch { /* service workers unavailable */ }
}

export {};
