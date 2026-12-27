/**
 * service-tunnels mock: the "Service ports" panel lists the ports pi sessions
 * started plus tunnel state. A static site has no processes to discover, so the
 * panel fell back to "No service ports found" and the status/enroll calls 404'd.
 *
 * Shapes mirror extensions/service-tunnels (client/src/dialog/types.ts +
 * server/api.ts GET /services, /enroll, /status).
 */
import type { MockRequest } from "./http";
import { json } from "./http";

const SUFFIXES = [".pi.localhost", ".pi.aiti.pw"];

/** Demo services on the fictional workstation. */
const SERVICES = [
  {
    port: 5173,
    pid: 41207,
    process: "node",
    cmdline: "node /Users/demo/code/pi-web/node_modules/vite/bin/vite.js --host",
    addresses: ["127.0.0.1", "192.0.2.10"],
    identity: { label: "Web (Vite dev)", protocol: "http", status: 200, server: "Vite 6.4", favicon: null },
  },
  {
    port: 3010,
    pid: 41260,
    process: "node",
    cmdline: "node server.js",
    addresses: ["127.0.0.1"],
    identity: { label: "API server", protocol: "http", status: 204, server: "Express", favicon: null },
  },
  {
    port: 8768,
    pid: 41302,
    process: "python3",
    cmdline: "python3 -m uvicorn tts_service:app --port 8768",
    addresses: ["127.0.0.1"],
    identity: { label: "Local TTS", protocol: "http", status: 200, server: "uvicorn", favicon: null },
  },
  {
    port: 5900,
    pid: 40988,
    process: "Xvfb",
    cmdline: "/usr/bin/Xvfb :99 -screen 0 1920x1080x24",
    addresses: ["127.0.0.1"],
    identity: { label: "Virtual display (VNC)", protocol: "vnc", status: null, server: null, favicon: null },
  },
];

const TUNNELS = [
  { name: "cloudflared", cmd: "cloudflared tunnel run demo", running: true, pid: 41021, url: "https://demo-vite.example.invalid", lastOutput: "INF Registered tunnel connection" },
  { name: "ngrok", cmd: "ngrok http 3010", running: false, pid: null, url: null, lastOutput: "" },
];

const ENROLLED = [
  { port: 5173, basePath: "", label: "Web (Vite dev)" },
  { port: 3010, basePath: "/api", label: "API server" },
];

/** Live exposes created through the mocked expose form (browser session only). */
const EXPOSES: Array<{ name: string; port: number; url: string; mode?: string; provider?: string | null; tunnelType?: string; running: boolean }> = [];

const PROVIDERS = ["none", "portal", "basic"];
const TUNNEL_SCHEMAS = {
  cloudflared: [
    { key: "domain", label: "Fixed domain", type: "string", placeholder: "demo.example.invalid", description: "Leave empty for a random host." },
  ],
  ngrok: [
    { key: "authtoken", label: "Authtoken", type: "password", required: true, link: "https://dashboard.ngrok.com/get-started/your-authtoken" },
  ],
  frpc: [
    { key: "serverAddr", label: "Server address", type: "string", placeholder: "frp.example.com" },
    { key: "serverPort", label: "Server port", type: "number", default: 7000 },
  ],
};
const TUNNEL_METAS = { cloudflared: { favorite: true }, ngrok: {}, frpc: {} };
const AUTH_SCHEMAS: Record<string, unknown[]> = { portal: [], basic: [] };
const SITES = [
  { name: "default", provider: "portal", policy: "two_factor", providerParams: { biometrics: true }, running: false, hosts: [] },
  { name: "pi-web", provider: "portal", policy: "two_factor", providerParams: { biometrics: true }, running: false, hosts: [] },
  { name: "services", provider: "basic", running: false, hosts: [] },
];

function statusPayload(lang: string) {
  return {
    self: {
      exposing: false,
      unauthenticated: false,
      allowLocal: true,
      allowHosts: [],
      allowLocalPending: { pending: false, expiresAt: 0 },
      port: 30147,
      mode: null,
      auth: null,
      tunnel: null,
      url: null,
    },
    // The fields the in-message expose form reads (same shapes as the real server).
    providers: PROVIDERS,
    providerOrder: PROVIDERS,
    defaultProvider: "portal",
    tunnelSchemas: TUNNEL_SCHEMAS,
    tunnelMetas: TUNNEL_METAS,
    authProviderSchemas: AUTH_SCHEMAS,
    sites: SITES,
    userManagers: ["portal", "basic"],
    exposes: EXPOSES,
    capabilities: { exposeModes: ["tunnel", "proxy", "both", "portmap", "ipv6"] },
    tunnelTcpSupport: ["cloudflared"],
    serviceHostSuffix: SUFFIXES[0],
    serviceHostSuffixes: SUFFIXES,
    tunnels: TUNNELS,
    platform: "linux",
    lang,
  };
}

export async function serviceTunnelsRoute(request: MockRequest): Promise<Response> {
  const action = request.segments[3];
  if (action === "services") {
    return json({
      services: SERVICES,
      serviceHostSuffix: SUFFIXES[0],
      serviceHostSuffixes: SUFFIXES,
      tunnels: TUNNELS,
      platform: "linux",
    });
  }
  if (action === "status") {
    const detect = Number(request.query("detect"));
    if (Number.isInteger(detect) && detect > 0) return json({ port: detect, protocol: "http" });
    if (request.method === "POST") {
      const body = await request.json<{ action?: string; port?: number; mode?: string; tunnel?: string; provider?: string | null; name?: string }>();
      if (body.action === "expose") {
        const port = Number(body.port) || 0;
        const tunnel = body.tunnel || "cloudflared";
        const name = `demo-${tunnel}-${port}`;
        const url = `https://demo-${tunnel}.example.invalid`;
        const record = { name, port, url, mode: body.mode ?? "tunnel", provider: body.provider ?? null, tunnelType: tunnel, running: true };
        const at = EXPOSES.findIndex((e) => e.name === name);
        if (at >= 0) EXPOSES[at] = record; else EXPOSES.push(record);
        return json({
          ...record,
          localUrl: `http://127.0.0.1:${port}`,
          baseUrl: url,
          domainUrl: url,
          altUrls: [`http://${port}.pi.localhost:${port}`],
        });
      }
      if (body.action === "tunnel-stop") {
        const at = EXPOSES.findIndex((e) => e.name === body.name);
        if (at >= 0) EXPOSES.splice(at, 1);
        return json({ ok: true });
      }
      return json({ ok: true });
    }
    return json(statusPayload(request.query("lang") ?? "en"));
  }
  if (action === "ipv6-addresses") {
    return json({
      addresses: [
        { address: "2001:db8::1", scope: "global", iface: "eth0" },
        { address: "fe80::1", scope: "link", iface: "eth0" },
      ],
      public: ["2001:db8::1"],
    });
  }
  if (action === "enroll") {
    if (request.method === "PATCH" || request.method === "POST") return json({ ok: true, ports: ENROLLED });
    return json({ ports: ENROLLED });
  }
  if (action === "self-reco") {
    return json({
      port: 30147,
      candidates: [
        { id: "tunnel", available: true, mode: "tunnel", auth: "portal", tunnel: "cloudflared", tunnelOptions: ["ngrok", "frpc", "cloudflared"], url: null },
        { id: "lan", available: true, mode: "lan", auth: "password", tunnel: null, tunnelOptions: [], url: null },
      ],
    });
  }
  if (action === "detect") {
    return json({ ok: true, port: Number(request.query("port")) || 0, protocol: "http", label: "Demo service" });
  }
  if (action === "local-ips") {
    return json({ ok: true, ips: [{ address: "192.0.2.10", iface: "eth0" }, { address: "127.0.0.1", iface: "lo" }] });
  }
  if (action === "port-label") {
    const body = request.method === "POST" ? await request.json<{ port?: number; label?: string }>().catch(() => ({} as { port?: number; label?: string })) : {};
    return json({ ok: true, port: Number(body.port) || 0, label: body.label || "" });
  }
  if (action === "portmap-probe") {
    return json({ ok: true, ipClass: "private", upnp: { ok: false, error: "static demo" }, pcp: { ok: false, error: "static demo" }, gateway: request.query("gateway") || null });
  }
  if (action === "ddns-providers") {
    return json({ ok: true, providers: ["cloudflare", "alidns", "duckdns", "noip"] });
  }
  if (action === "ddns-registry") {
    if (request.method === "POST") return json({ ok: true });
    return json({ ok: true, providerProfiles: {}, profiles: {}, entries: [] });
  }
  if (action === "login-status") {
    return json({ ok: true, installed: true, loggedIn: true, target: request.query("target") || "cloudflared", user: "demo@example.com", detail: "logged in (static demo)", login: null });
  }
  if (action === "login-start" && request.method === "POST") {
    return json({ ok: true, started: true, state: { status: "success", user: "demo@example.com", detail: "logged in (static demo)" } });
  }
  if (action === "login-poll") {
    return json({ ok: true, status: "success", state: { status: "success", user: "demo@example.com", detail: "logged in (static demo)" } });
  }
  if (action === "doctor-start" && request.method === "POST") return json({ ok: true, started: true, mock: true });
  if (action === "doctor-stop" && request.method === "POST") return json({ ok: true, stopped: true });
  if (action === "ddns") return json({ providers: [], records: [] });
  if (action === "users") return json({ users: [{ name: "demo", role: "owner" }] });
  if (action === "tunnels") return json({ ok: true, tunnels: TUNNELS });
  if (action === "face-assets") return json({ ok: false, error: "face assets not bundled in the static demo" }, 404);
  return json({ ok: true });
}
