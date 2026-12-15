/**
 * aiti-proc-tree mock: the "child processes" dock lists the processes the
 * pi-web ecosystem spawns (terminals, tunnels, subagents, external agents) via
 * /tree. A static site spawns nothing, so serve a small fictional tree shaped
 * exactly like the extension's server (core.ts buildSnapshot) — the panel then
 * renders and its row actions answer honestly instead of 404-ing.
 *
 * Stop/clean answer with the real response shapes but never execute anything.
 */
import type { MockRequest } from "./http";
import { error, json } from "./http";
import { demoOnlyMessage } from "./unavailable";
import { HOME, PROJECT_ROOT, SCRATCH_ROOT } from "./paths";
import { SESSION_IDS } from "./sessions/ids";

const SELF_PID = 4210;

interface DemoNode {
  pid: number;
  ppid: number;
  parentPid: number;
  kind: string;
  owner: string;
  label: string;
  sessionId?: string;
  cwd?: string;
  user: string;
  state: string;
  cpu: number | null;
  mem: number;
  etimeMs: number;
  canKill: boolean;
  protectedReason?: string;
  instance: string;
  source: string;
  transport?: string;
  url?: string;
  socket?: string;
  attached?: boolean;
  hasChildren: boolean;
  cmd?: string;
}

/** One plausible tree: the host, two external agents and their children. */
const NODES: DemoNode[] = [
  {
    pid: SELF_PID,
    ppid: 1,
    parentPid: 0,
    kind: "host",
    owner: "pi-web",
    label: "pi-web server",
    cwd: HOME,
    user: "demo",
    state: "S",
    cpu: 1.8,
    mem: 486_539_264,
    etimeMs: 3_721_000,
    canKill: false,
    protectedReason: "self",
    instance: "self",
    source: "host",
    hasChildren: true,
    cmd: "node /Users/demo/.nvm/versions/node/v22.19.0/bin/node /Users/demo/code/pi-web/bin/pi-web.mjs",
  },
  {
    pid: 4216,
    ppid: SELF_PID,
    parentPid: SELF_PID,
    kind: "ext-child",
    owner: "pi-web",
    label: "next-server",
    cwd: PROJECT_ROOT,
    user: "demo",
    state: "S",
    cpu: 0.4,
    mem: 218_103_808,
    etimeMs: 3_718_000,
    canKill: true,
    instance: "self",
    source: "",
    hasChildren: false,
    cmd: "node next-server (v16.0.1)",
  },
  {
    pid: 4220,
    ppid: SELF_PID,
    parentPid: SELF_PID,
    kind: "ext-child",
    owner: "pi-web",
    label: "zsh",
    cwd: PROJECT_ROOT,
    user: "demo",
    state: "S",
    cpu: 0,
    mem: 9_437_184,
    etimeMs: 1_904_000,
    canKill: true,
    instance: "self",
    source: "",
    hasChildren: false,
    cmd: "/bin/zsh -l",
  },
  {
    pid: 4300,
    ppid: SELF_PID,
    parentPid: SELF_PID,
    kind: "helper",
    owner: "agent-starter",
    label: "wrapper · zcode · sess_… · aiti-zcode-agent/zcode",
    sessionId: SESSION_IDS.multiAgent,
    cwd: PROJECT_ROOT,
    user: "demo",
    state: "S",
    cpu: null,
    mem: 64_524_288,
    etimeMs: 1_266_000,
    canKill: true,
    instance: "detached",
    source: "agent-starter",
    transport: "host",
    socket: `${HOME}/.pi/agent/agent-starter/run/zcode-${SESSION_IDS.multiAgent}.sock`,
    hasChildren: true,
  },
  {
    pid: 4301,
    ppid: 4300,
    parentPid: 4300,
    kind: "agent",
    owner: "agent-starter",
    label: "zcode · sess_… · aiti-zcode-agent/zcode",
    sessionId: SESSION_IDS.multiAgent,
    cwd: PROJECT_ROOT,
    user: "demo",
    state: "S",
    cpu: null,
    mem: 172_032_000,
    etimeMs: 1_265_400,
    canKill: true,
    instance: "external",
    source: "agent-starter",
    transport: "host",
    socket: `${HOME}/.pi/agent/agent-starter/run/zcode-${SESSION_IDS.multiAgent}.sock`,
    hasChildren: true,
    cmd: "node /Users/demo/code/zcode/cli.js --session demo",
  },
  {
    pid: 4302,
    ppid: 4301,
    parentPid: 4301,
    kind: "ext-child",
    owner: "pi-web",
    label: "MainThread",
    cwd: PROJECT_ROOT,
    user: "demo",
    state: "S",
    cpu: null,
    mem: 44_457_984,
    etimeMs: 1_265_100,
    canKill: true,
    instance: "self",
    source: "",
    hasChildren: false,
  },
  {
    pid: 4340,
    ppid: SELF_PID,
    parentPid: SELF_PID,
    kind: "helper",
    owner: "agent-starter",
    label: "wrapper · opencode · sess_… · aiti-opencode-agent",
    sessionId: SESSION_IDS.extendSubagent,
    cwd: PROJECT_ROOT,
    user: "demo",
    state: "S",
    cpu: null,
    mem: 61_865_984,
    etimeMs: 842_000,
    canKill: true,
    instance: "detached",
    source: "agent-starter",
    transport: "host",
    socket: `${HOME}/.pi/agent/agent-starter/run/opencode-${SESSION_IDS.extendSubagent}.sock`,
    hasChildren: true,
  },
  {
    pid: 4341,
    ppid: 4340,
    parentPid: 4340,
    kind: "agent",
    owner: "agent-starter",
    label: "opencode · sess_… · aiti-opencode-agent",
    sessionId: SESSION_IDS.extendSubagent,
    cwd: PROJECT_ROOT,
    user: "demo",
    state: "S",
    cpu: null,
    mem: 158_334_976,
    etimeMs: 841_600,
    canKill: true,
    instance: "external",
    source: "agent-starter",
    transport: "host",
    socket: `${HOME}/.pi/agent/agent-starter/run/opencode-${SESSION_IDS.extendSubagent}.sock`,
    hasChildren: false,
    cmd: "opencode serve --port 0",
  },
  {
    pid: 4360,
    ppid: SELF_PID,
    parentPid: SELF_PID,
    kind: "external",
    owner: "service-tunnels",
    label: "cloudflared",
    cwd: SCRATCH_ROOT,
    user: "demo",
    state: "S",
    cpu: 0.1,
    mem: 21_233_664,
    etimeMs: 640_000,
    canKill: true,
    instance: "self",
    source: "service-tunnels",
    hasChildren: false,
    cmd: "cloudflared tunnel --url http://127.0.0.1:30146",
  },
  {
    pid: 4380,
    ppid: SELF_PID,
    parentPid: SELF_PID,
    kind: "external",
    owner: "aiti-subagents",
    label: "pi-subagents · reviewer",
    cwd: PROJECT_ROOT,
    user: "demo",
    state: "S",
    cpu: 0,
    mem: 96_468_992,
    etimeMs: 128_000,
    canKill: true,
    instance: "self",
    source: "subagents",
    hasChildren: false,
  },
];

const LISTEN_PORTS: Record<number, Array<{ addr: string; port: number; protocol: string; title?: string }>> = {
  [SELF_PID]: [
    { addr: "127.0.0.1:30146", port: 30146, protocol: "http", title: "Pi Web" },
    { addr: "127.0.0.1:8777", port: 8777, protocol: "http", title: "aiti bridge" },
  ],
  4360: [{ addr: "127.0.0.1:51001", port: 51001, protocol: "tcp" }],
};

/** Own RSS plus every descendant, matching core.ts's subtreeMem rollup. */
const SUBTREE_MEM = (() => {
  const children = new Map<number, DemoNode[]>();
  for (const node of NODES) {
    const list = children.get(node.parentPid) ?? [];
    list.push(node);
    children.set(node.parentPid, list);
  }
  const byPid = new Map(NODES.map((node) => [node.pid, node]));
  const memo = new Map<number, number>();
  const sum = (pid: number): number => {
    const cached = memo.get(pid);
    if (cached !== undefined) return cached;
    let total = byPid.get(pid)?.mem ?? 0;
    for (const child of children.get(pid) ?? []) total += sum(child.pid);
    memo.set(pid, total);
    return total;
  };
  for (const node of NODES) sum(node.pid);
  return memo;
})();

function cloneNode(node: DemoNode, withCmd: boolean): DemoNode & { subtreeMem: number } {
  const { cmd, ...rest } = node;
  return { ...(withCmd && cmd ? { ...rest, cmd } : rest), subtreeMem: SUBTREE_MEM.get(node.pid) ?? node.mem };
}

function snapshot(limit: number) {
  const nodes = [...NODES].sort((a, b) => {
    const ca = a.cpu == null ? -1 : a.cpu;
    const cb = b.cpu == null ? -1 : b.cpu;
    if (cb !== ca) return cb - ca;
    return a.pid - b.pid;
  });
  const truncated = limit > 0 && nodes.length > limit;
  const mem = nodes.reduce((sum, node) => sum + node.mem, 0);
  return {
    ts: Date.now(),
    instance: { selfPid: SELF_PID, cliPid: SELF_PID, port: 30146, mode: "dev" },
    sampling: {
      firstTick: true,
      scanned: 412,
      visible: nodes.length,
      approxCpu: true,
      truncated,
      limit,
    },
    stats: {
      total: nodes.length,
      cpu: Math.round(nodes.reduce((sum, node) => sum + (node.cpu ?? 0), 0) * 10) / 10,
      mem,
      killable: nodes.filter((node) => node.canKill && !node.protectedReason).length,
    },
    nodes: (truncated ? nodes.slice(0, limit) : nodes).map((node) => cloneNode(node, false)),
  };
}

export async function procTreeRoute(request: MockRequest): Promise<Response> {
  const segments = request.segments;
  const action = segments[3];
  if (request.method === "GET" && (!action || action === "tree")) {
    const limit = Number(request.query("limit") ?? 0) || 200;
    return json(snapshot(limit));
  }
  if (request.method === "GET" && action === "node") {
    const pid = Number(segments[4]);
    if (!pid) return json({ error: "bad pid" }, 400);
    const node = NODES.find((row) => row.pid === pid);
    if (!node) return json({ error: "not a managed process" }, 404);
    return json({
      pid,
      node: {
        ...cloneNode(node, true),
        memory:
          pid === SELF_PID
            ? {
                rss: node.mem,
                heapTotal: 268_435_456,
                heapUsed: 186_646_528,
                external: 12_582_912,
                arrayBuffers: 3_145_728,
                heapLimit: 4_294_967_296,
              }
            : undefined,
      },
    });
  }
  if (request.method === "GET" && action === "listen") {
    const pid = Number(segments[4]);
    if (!pid) return json({ error: "bad pid" }, 400);
    return json({ pid, ports: LISTEN_PORTS[pid] ?? [], note: LISTEN_PORTS[pid] ? undefined : "no listening sockets in the demo" });
  }
  if (request.method === "POST" && action === "kill") {
    const body = await request.json<{ confirm?: boolean; pids?: unknown; mode?: string }>();
    if (body.confirm !== true) return json({ error: "confirm required" }, 400);
    const pids = Array.isArray(body.pids) ? body.pids.map(Number).filter((n) => Number.isFinite(n) && n > 0) : [];
    if (!pids.length) return json({ error: "pids required" }, 400);
    // Fictional tree: report the pids as stopped so the UI refreshes, but the
    // demo never signals a real process.
    const denied = pids
      .filter((pid) => pid === SELF_PID || !NODES.some((node) => node.pid === pid))
      .map((pid) => ({ pid, reason: pid === SELF_PID ? "self" : "not-managed" }));
    const results = pids
      .filter((pid) => pid !== SELF_PID && NODES.some((node) => node.pid === pid))
      .map((pid) => ({ pid, ok: true, signal: "SIGTERM" }));
    return json({ ok: results.length > 0, mode: body.mode === "subtree" ? "subtree" : "single", results, denied });
  }
  if (request.method === "POST" && action === "clean") {
    const body = await request.json<{ confirm?: boolean }>();
    if (body.confirm !== true) return json({ error: "confirm required" }, 400);
    return json({
      ok: true,
      gcMs: 18,
      heapUsedBefore: 212_860_928,
      heapUsedAfter: 168_820_736,
      rssBefore: 486_539_264,
      rssAfter: 442_499_072,
      freedBytes: 44_040_192,
      note: demoOnlyMessage(),
    });
  }
  return error(`Not found: ${request.path}`, 404);
}
