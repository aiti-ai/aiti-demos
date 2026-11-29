/**
 * aiti-containers mock: the container panel reads its whole world from
 * /state (containers / images / volumes / networks / compose projects) plus
 * /usage, /ports and /run-defaults. A static site has no Docker daemon, so
 * answer with a small fictional stack in the extension's real payload shapes
 * (server/runtime.ts summaries, server/ops.ts usage) and report actions as
 * demo-only instead of spawning a CLI.
 */
import type { MockRequest } from "./http";
import { error, json } from "./http";
import { demoOnlyMessage } from "./unavailable";
import { SCRATCH_ROOT } from "./paths";

const RUNTIME = {
  ok: true,
  kind: "docker",
  version: "27.3.1",
  bin: "docker",
  compose: true,
  composeVersion: "2.29.7",
  error: "",
  preference: "auto",
};

function containerRow(input: {
  id: string;
  name: string;
  image: string;
  command: string;
  status: string;
  state: string;
  running: boolean;
  ports: string;
  createdAt: string;
  runningFor: string;
  networks: string;
  compose: { project: string; service: string; workingDir: string; configFiles: string } | null;
  portsList: Array<{ hostIp: string; hostPort: number; containerPort: number; proto: string }>;
}) {
  const labels: Record<string, string> = composeLabels(input.compose);
  return {
    ...input,
    shortId: input.id.slice(0, 12),
    labels,
    portsList: input.portsList,
  };
}

function composeLabels(compose: { project: string; service: string; workingDir: string; configFiles: string } | null): Record<string, string> {
  if (!compose) return {};
  return {
    "com.docker.compose.project": compose.project,
    "com.docker.compose.service": compose.service,
    "com.docker.compose.project.working_dir": compose.workingDir,
    "com.docker.compose.project.config_files": compose.configFiles,
    "com.docker.compose.version": "2.29.7",
  };
}

const STACK = {
  project: "demo-stack",
  workingDir: `${SCRATCH_ROOT}/demo-stack`,
  configFiles: `${SCRATCH_ROOT}/demo-stack/docker-compose.yml`,
};

const CONTAINERS = [
  containerRow({
    id: "8f1c2d3e4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d",
    name: "demo-stack-web-1",
    image: "nginx:1.29-alpine",
    command: `"/docker-entrypoint.sh nginx -g 'daemon off;'"`,
    status: "Up 3 hours (healthy)",
    state: "running",
    running: true,
    ports: "0.0.0.0:18080->80/tcp, :::18080->80/tcp",
    createdAt: "2026-11-26 09:12:44 +0000 UTC",
    runningFor: "3 hours ago",
    networks: "demo-stack_default",
    compose: { project: STACK.project, service: "web", workingDir: STACK.workingDir, configFiles: STACK.configFiles },
    portsList: [{ hostIp: "0.0.0.0", hostPort: 18080, containerPort: 80, proto: "tcp" }],
  }),
  containerRow({
    id: "3a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e1f0a9b",
    name: "demo-stack-db-1",
    image: "postgres:17-alpine",
    command: `"postgres -c shared_buffers=128MB"`,
    status: "Up 3 hours (healthy)",
    state: "running",
    running: true,
    ports: "0.0.0.0:15432->5432/tcp, :::15432->5432/tcp",
    createdAt: "2026-11-26 09:12:39 +0000 UTC",
    runningFor: "3 hours ago",
    networks: "demo-stack_default",
    compose: { project: STACK.project, service: "db", workingDir: STACK.workingDir, configFiles: STACK.configFiles },
    portsList: [{ hostIp: "0.0.0.0", hostPort: 15432, containerPort: 5432, proto: "tcp" }],
  }),
  containerRow({
    id: "c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5",
    name: "demo-stack-worker-1",
    image: "node:22-alpine",
    command: `"node worker.mjs --once"`,
    status: "Exited (0) 2 hours ago",
    state: "exited",
    running: false,
    ports: "",
    createdAt: "2026-11-26 09:12:51 +0000 UTC",
    runningFor: "2 hours ago",
    networks: "demo-stack_default",
    compose: { project: STACK.project, service: "worker", workingDir: STACK.workingDir, configFiles: STACK.configFiles },
    portsList: [],
  }),
];

const IMAGES = [
  { id: "84a4d2663431", repository: "nginx", tag: "1.29-alpine", digest: "sha256:6f8c1e0a3d5b", size: "48.2MB", createdAt: "2026-11-20 11:04:10 +0000 UTC", dangling: false, ref: "nginx:1.29-alpine" },
  { id: "1b2c3d4e5f60", repository: "postgres", tag: "17-alpine", digest: "sha256:9a7b6c5d4e3f", size: "243MB", createdAt: "2026-11-20 11:04:22 +0000 UTC", dangling: false, ref: "postgres:17-alpine" },
  { id: "fedcba987654", repository: "node", tag: "22-alpine", digest: "sha256:2d4f6a8c0e1b", size: "159MB", createdAt: "2026-11-20 11:04:31 +0000 UTC", dangling: false, ref: "node:22-alpine" },
  { id: "00aa11bb22cc", repository: "<none>", tag: "<none>", digest: "<none>", size: "61.8MB", createdAt: "2026-11-24 18:31:02 +0000 UTC", dangling: true, ref: "00aa11bb22cc" },
];

const VOLUMES = [
  { name: "demo-stack_pgdata", driver: "local", scope: "local", mountpoint: "/var/lib/docker/volumes/demo-stack_pgdata/_data", createdAt: "2026-11-26 09:12:35 +0000 UTC", labels: composeLabels({ project: STACK.project, service: "db", workingDir: STACK.workingDir, configFiles: STACK.configFiles }) },
  { name: "demo-stack_nginx-cache", driver: "local", scope: "local", mountpoint: "/var/lib/docker/volumes/demo-stack_nginx-cache/_data", createdAt: "2026-11-26 09:12:33 +0000 UTC", labels: composeLabels({ project: STACK.project, service: "web", workingDir: STACK.workingDir, configFiles: STACK.configFiles }) },
  { name: "demo-build-cache", driver: "local", scope: "local", mountpoint: "/var/lib/docker/volumes/demo-build-cache/_data", createdAt: "2026-11-18 08:00:00 +0000 UTC", labels: {} },
];

const NETWORKS = [
  { id: "a0d62a03a5d0", name: "demo-stack_default", driver: "bridge", scope: "local", ipv6: false, internal: false, createdAt: "2026-11-26 09:12:30 +0000 UTC", labels: composeLabels({ project: STACK.project, service: "default", workingDir: STACK.workingDir, configFiles: STACK.configFiles }) },
  { id: "9b8c7d6e5f4a", name: "bridge", driver: "bridge", scope: "local", ipv6: false, internal: false, createdAt: "2026-11-01 07:20:12 +0000 UTC", labels: {} },
  { id: "5e4d3c2b1a09", name: "host", driver: "host", scope: "local", ipv6: false, internal: false, createdAt: "2026-11-01 07:20:12 +0000 UTC", labels: {} },
];

const COMPOSE_PROJECTS = [
  { project: STACK.project, workingDir: STACK.workingDir, configFiles: STACK.configFiles, total: 3, running: 2, services: ["db", "web", "worker"] },
];

const USAGE = [
  { type: "Images", totalCount: 4, active: 3, size: "512MB", reclaimable: "61.8MB (12%)" },
  { type: "Containers", totalCount: 3, active: 2, size: "48.6MB", reclaimable: "0B (0%)" },
  { type: "Local Volumes", totalCount: 3, active: 2, size: "2.14GB", reclaimable: "184MB (8%)" },
  { type: "Build Cache", totalCount: 128, active: 0, size: "1.42GB", reclaimable: "1.38GB (97%)" },
];

const PORTS = [
  { port: 18080, containerPort: 80, proto: "tcp", hostIp: "0.0.0.0", container: "demo-stack-web-1", image: "nginx:1.29-alpine", project: STACK.project, service: "web", enrolled: false, basePath: "" },
  { port: 15432, containerPort: 5432, proto: "tcp", hostIp: "0.0.0.0", container: "demo-stack-db-1", image: "postgres:17-alpine", project: STACK.project, service: "db", enrolled: false, basePath: "" },
];

const RUN_DEFAULTS = {
  name: "demo-web",
  ports: [{ host: 18080, container: 80 }],
  env: ["TZ=UTC", "DEMO=1"],
  rm: false,
};

const statePayload = () => ({
  ok: true,
  runtime: RUNTIME,
  containers: CONTAINERS,
  images: IMAGES,
  volumes: VOLUMES,
  networks: NETWORKS,
  usage: USAGE,
  composeProjects: COMPOSE_PROJECTS,
  errors: [],
  ts: Date.now(),
  defaultTail: 200,
  showStopped: true,
});

export async function containersRoute(request: MockRequest): Promise<Response> {
  const action = request.segments[3] ?? "";
  const method = request.method;
  if (method === "GET" && (!action || action === "state")) return json(statePayload());
  if (method === "GET" && action === "runtime") return json({ ok: true, runtime: RUNTIME });
  if (method === "GET" && action === "usage") return json({ ok: true, usage: USAGE, ts: Date.now() });
  if (method === "GET" && action === "ports") {
    return json({ ok: true, tunnelsAvailable: true, ports: PORTS, enrolled: [], ts: Date.now() });
  }
  if (method === "GET" && action === "run-defaults") return json({ ok: true, defaults: RUN_DEFAULTS });
  if (method === "GET" && action === "logs") {
    const id = request.query("id") ?? "";
    const name = CONTAINERS.find((row) => row.id === id)?.name ?? request.query("project") ?? "demo-stack";
    return json({
      ok: true,
      text: [
        `${name}  | ready to accept connections`,
        `${name}  | GET /healthz 200 3ms`,
        `${name}  | processed queue job #1041 in 128ms`,
        `${name}  | GET /assets/app.css 200 1ms`,
      ].join("\n"),
      tail: 200,
      truncated: false,
    });
  }
  if (method === "GET" && action === "inspect") {
    const kind = request.query("kind") ?? "containers";
    const id = request.query("id") ?? "";
    const row = kind === "containers" ? CONTAINERS.find((item) => item.id === id) : undefined;
    return json({
      ok: true,
      id,
      kind,
      text: JSON.stringify(
        [
          {
            Id: id,
            Name: row ? `/${row.name}` : `/${id}`,
            Config: { Image: row?.image ?? "nginx:1.29-alpine" },
            State: { Status: row?.state ?? "running", Running: row?.running ?? true },
            NetworkSettings: { Networks: { "demo-stack_default": { IPAddress: "192.0.2.2" } } },
          },
        ],
        null,
        2,
      ),
    });
  }
  if (method === "GET" && action === "stats" && request.segments[4] === "status") {
    return json({ ok: true, running: false, clients: 0, samples: 0, startedAt: 0, error: "Live stats need a real Docker daemon (static demo)." });
  }
  if (method === "POST" && action === "stats") {
    const verb = request.segments[4];
    if (verb === "start" || verb === "stop") {
      return json({ ok: true, running: false, clients: 0, samples: 0, startedAt: 0, error: "Live stats need a real Docker daemon (static demo)." });
    }
  }
  if (method === "POST" && (action === "action" || action === "expose" || action === "exec-session")) {
    return json({ ok: false, error: demoOnlyMessage() }, 200);
  }
  if (method === "POST" && action === "run") {
    return json({ ok: false, error: demoOnlyMessage() }, 200);
  }
  return error(`Not found: ${request.path}`, 404);
}
