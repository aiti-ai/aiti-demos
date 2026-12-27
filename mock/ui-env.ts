/**
 * aiti-ui-env minimal mock: display environment status/deps/VNC session state
 * for the static demo. Keeps the panel and Video Studio's VNC entry from
 * hitting 404s; every value is a fictional demo state.
 */
import type { MockRequest } from "./http";
import { json } from "./http";

const DISPLAY = {
  num: 99,
  isDefault: true,
  label: "demo-virtual",
  running: true,
  wm: "openbox",
  atspi: true,
  resolution: "1920x1080",
  vnc: { tcp: true, rfbPort: 5900, webPort: 6080 },
};

function displayStatus(): Record<string, unknown> {
  return {
    mode: "vnc",
    modes: [
      { id: "host", label: "本机桌面", desc: "直接使用真实桌面" },
      { id: "vnc", label: "虚拟 VNC", desc: "独立虚拟屏 + VNC 观看（演示）" },
      { id: "headless", label: "无头虚拟屏", desc: "仅虚拟显示，无真实桌面" },
    ],
    target: { rationale: "演示环境：使用内置虚拟显示（VNC）", warnings: [] },
    desktop: { kind: "x11", available: true, display: ":0", resolution: "1920x1080", wm: "openbox" },
    headless: { kind: "linux", available: true, display: ":99", running: true },
    vnc: {
      tcpRunning: true,
      webRunning: true,
      instances: [],
      external: true,
      noVncDir: "/Users/demo/.pi/web/extensions/aiti-ui-env/node_modules/noVNC",
    },
    rdp: { instances: [], available: false, running: false },
    install: {
      os: "linux",
      tools: {
        ffmpeg: { installed: true, bin: "/usr/bin/ffmpeg", label: "ffmpeg" },
        xdotool: { installed: true, bin: "/usr/bin/xdotool", label: "xdotool" },
      },
      units: {},
    },
    winVnc: null,
    features: { vnc: true, atspi: true, audio: true, autostart: false },
    envOverrides: { UI_ENV_MODE: null, UI_ENV_DISPLAY_NUM: null, UI_ENV_RESOLUTION: null, UI_ENV_WM: null },
    wm: { running: true, name: "openbox" },
    displayConfig: { mode: "auto", num: 0 },
    randomDisplayFeature: true,
    displays: [DISPLAY],
    multiDisplay: {
      supported: true,
      capabilities: { monitorBinding: true, perDisplayVnc: true },
      pool: ["99", "100", "101", "102"],
      max: 4,
    },
    monitors: [],
    vdd: null,
    vncPorts: [],
  };
}

export async function uiEnvRoute(request: MockRequest): Promise<Response | null> {
  const action = request.segments[3];
  const method = request.method;
  const body = async (): Promise<Record<string, unknown>> => {
    try { return await request.json<Record<string, unknown>>(); } catch { return {}; }
  };

  if (action === "status" && method === "GET") return json(displayStatus());
  if (action === "deps") {
    if (method === "POST") return json({ ok: true, installed: true, output: "static demo: dependencies already present" });
    return json({
      os: "linux", distro: "Debian 12", pkgMgr: "apt", sudo: true,
      allInstalled: true, coreMissing: [], uiMissing: [], manualHints: [],
    });
  }
  if (action === "display-config") {
    if (method === "POST") {
      const b = await body();
      return json({ ok: true, config: { mode: String(b.mode || "auto"), num: Number(b.num) || 0 }, note: "static demo" });
    }
    return json({ ok: true, config: { mode: "auto", num: 0 }, randomDisplayFeature: true });
  }
  if (action === "set-mode" && method === "POST") {
    const b = await body();
    return json({ ok: true, mode: String(b.mode || "vnc"), note: "static demo" });
  }
  if (action === "resolve") {
    return json({ ok: true, mode: "vnc", rationale: "演示环境内置虚拟显示（VNC）", warnings: [] });
  }
  if (action === "headless") {
    if (method === "POST") {
      const b = await body();
      return json({ ok: true, action: String(b.action || "status"), available: true, displays: [DISPLAY] });
    }
    return json({ ok: true, available: true, displays: [DISPLAY] });
  }
  if (action === "monitors") {
    if (method === "POST") {
      const b = await body();
      return json({ ok: true, action: String(b.action || "list"), monitors: [], adapters: [], vdd: null, vncPorts: [], vncSync: { inSync: true } });
    }
    return json({ ok: true, platform: "linux", capabilities: {}, monitors: [], adapters: [], vdd: null, vncPorts: [], vncSync: { inSync: true } });
  }
  if (action === "vnc-session" && method === "POST") {
    const token = "demo-vnc";
    return json({
      ok: true,
      token,
      path: `/aiti-ui-env/vnc/${token}/view.html?autoconnect=true&resize=scale&lang=zh-CN`,
    });
  }
  if (action === "rdp-session" && method === "POST") {
    return json({ ok: true, token: "demo-rdp", path: "/aiti-ui-env/rdp/demo-rdp/index.html" });
  }
  if (action === "vnc-password") {
    if (method === "POST") return json({ ok: true, set: true });
    return json({ ok: true, set: false });
  }
  if (action === "vnc-server") {
    if (method === "POST") return json({ ok: true, running: true, action: String((await body()).action || "status") });
    return json({ ok: true, running: true, kind: "builtin", pid: 0 });
  }
  if (action === "vnc") {
    if (method === "POST") {
      const b = await body();
      return json({ ok: true, running: String(b.action || "status") !== "stop", instances: [] });
    }
    return json({ ok: true, running: true, instances: [] });
  }
  if (action === "rdp") {
    if (method === "POST") return json({ ok: true, running: false, instances: [] });
    return json({ ok: true, running: false, instances: [] });
  }
  if (action === "sys-vnc") return json({ ok: true, servers: [], bridges: [] });
  if (action === "sys-scan") return json({ ok: true, servers: [], bridges: [] });
  if (action === "open-display-settings" && method === "POST") return json({ ok: true });
  if (action === "monitors-install" && method === "POST") return json({ ok: true, installed: false, note: "static demo" });
  return null;
}
