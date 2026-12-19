/**
 * aiti-cmd mock: the command/terminal manager's owner APIs (session list, a
 * terminal snapshot with output, history records, saved commands). Data is
 * fictional and sanitized; the terminal never connects to a real PTY here.
 */
import { type MockRequest, json } from "./http";

const TERM_SID = "s_demo_terminal";

const SESSIONS = [
  {
    id: TERM_SID,
    cmd: "bash",
    cwd: "/Users/demo/code/pi-web",
    name: "build shell",
    status: "running",
    sandbox: "none",
    startTs: 1_795_450_000_000,
    pid: 48213,
  },
  {
    id: "s_demo_tests",
    cmd: "npm test -- --watch",
    cwd: "/Users/demo/code/pi-web",
    name: "tests",
    status: "queued",
    sandbox: "none",
    startTs: 1_795_450_120_000,
    queuePosition: 1,
    queueLength: 3,
  },
  {
    id: "s_demo_done",
    cmd: "git status --short",
    cwd: "/Users/demo/code/pi-web",
    name: "git status",
    status: "exit",
    exitCode: 0,
    durationMs: 430,
    sandbox: "none",
    startTs: 1_795_449_000_000,
  },
];

const PI_COMMANDS = [
  {
    id: "pc_demo_1",
    cmd: "npm run docs:build",
    status: "running",
    cwd: "/Users/demo/code/pi-web",
    sessionId: "demo-welcome",
    startedTs: 1_795_450_300_000,
    bytes: 18240,
  },
  {
    id: "pc_demo_2",
    cmd: "node tools/check-doc-images.mjs",
    status: "done",
    cwd: "/Users/demo/code/pi-web",
    sessionId: "demo-welcome",
    startedTs: 1_795_448_000_000,
    durationMs: 2100,
  },
];

const HISTORY = [
  { id: "h1", ts: 1_795_450_100_000, cmd: "npm run docs:build", exit: 0, durationMs: 18400, source: "favorite", cwd: "/Users/demo/code/pi-web" },
  { id: "h2", ts: 1_795_449_800_000, cmd: "node tools/check-doc-images.mjs", exit: 0, durationMs: 2100, source: "shell", cwd: "/Users/demo/code/pi-web" },
  { id: "h3", ts: 1_795_449_200_000, cmd: "git push --force origin main", exit: 1, durationMs: 620, source: "shell", cwd: "/Users/demo/code/pi-web", danger: ["git-force-push"] },
  { id: "h4", ts: 1_795_448_500_000, cmd: "npm run lint", exit: 2, durationMs: 8400, source: "agent", cwd: "/Users/demo/code/pi-web", piSessionId: "demo-welcome" },
];

const HISTORY_OUTPUT: Record<string, string> = {
  h1: "$ npm run docs:build\n> vuepress build docs\n✔ 365 pages generated in 18.4s",
  h2: "$ node tools/check-doc-images.mjs\nok: 142 reference(s), 59 pair(s)",
  h3: "$ git push --force origin main\n ! [rejected] main -> main (non-fast-forward)\nexit 1",
  h4: "$ npm run lint\n✖ 3 problems (2 errors, 1 warning)\nexit 2",
};

const COMMANDS = [
  { id: "c1", name: "Docs build", cmd: "npm run docs:build", cwd: "/Users/demo/code/pi-web", tags: ["docs"], groupId: "g1", source: "manual", uses: 24, sandbox: "none", suggest: true },
  { id: "c2", name: "Image gate", cmd: "node tools/check-doc-images.mjs", cwd: "/Users/demo/code/pi-web", tags: ["docs", "check"], groupId: "g1", source: "manual", uses: 12, sandbox: "none", suggest: true },
  { id: "c3", name: "Unit tests", cmd: "npm test", tags: ["test"], groupId: "g2", source: "manual", uses: 8, sandbox: "none", suggest: true },
  { id: "c4", name: "Restart dev", cmd: "sudo systemctl restart pi-web-dev", tags: ["ops"], groupId: "g2", source: "manual", uses: 3, sandbox: "none", confirm: true, suggest: true },
];

const GROUPS = [
  { id: "g1", name: "Docs", parentId: null },
  { id: "g2", name: "Dev loop", parentId: null },
];

const TERMINAL_OUTPUT = [
  "$ npm run build",
  "\u001b[38;5;245m> @acme/pi-web@0.4.2 build\u001b[0m",
  "\u001b[38;5;245m> next build\u001b[0m",
  "",
  "  \u001b[36m▲\u001b[0m Next.js 16.5.1 (Turbopack)",
  "",
  "  Creating an optimized production build ...",
  "  \u001b[32m✓\u001b[0m Compiled successfully in 6.9s",
  "  \u001b[32m✓\u001b[0m Generating static pages (3/3) in 423ms",
  "",
  "  Route (app)",
  "  ┌ ○ /",
  "  └ ○ /_not-found",
  "",
  "$ npm test",
  "  \u001b[32m✓\u001b[0m 1990 passing (5m 12s)",
  "$ ",
].join("\r\n");

/** ANSI output split into chunks, as the real backend's ring buffer would report it. */
const TERMINAL_CHUNKS = [
  { seq: 1, data: TERMINAL_OUTPUT.slice(0, 300) },
  { seq: 2, data: TERMINAL_OUTPUT.slice(300) },
];

export async function cmdRoute(request: MockRequest): Promise<Response> {
  const rest = request.segments.slice(3); // after api / extensions / aiti-cmd
  const path = rest.join("/");
  const method = request.method;

  if (path === "sessions" && method === "GET") return json({ ok: true, sessions: SESSIONS });
  if (path === "pi-commands" && method === "GET") return json({ ok: true, commands: PI_COMMANDS });
  if (path === "shell" && method === "POST") {
    const body = await request.json<{ cwd?: string; name?: string }>().catch(() => ({} as { cwd?: string; name?: string }));
    return json({ ok: true, sessionId: TERM_SID, cwd: body.cwd ?? "/Users/demo/code/pi-web", name: body.name ?? "bash" });
  }
  if (rest[0] === "sessions" && rest[1] === TERM_SID && !rest[2] && method === "GET") {
    return json({ ok: true, id: TERM_SID, cmd: "bash", cwd: "/Users/demo/code/pi-web", status: "running", exitCode: null, ringBytes: TERMINAL_OUTPUT.length, sandbox: "none" });
  }
  if (rest[0] === "sessions" && rest[1] === TERM_SID && rest[2] === "buffered" && method === "GET") {
    return json({
      ok: true,
      id: TERM_SID,
      pid: 48213,
      cmd: "bash",
      cwd: "/Users/demo/code/pi-web",
      status: "running",
      seq: 2,
      slots: { running: 1, max: 4 },
      chunks: TERMINAL_CHUNKS,
    });
  }
  if (rest[0] === "history" && method === "GET") {
    if (request.query("groupBy") === "source") {
      return json({
        ok: true,
        groups: [
          { source: "shell", count: 2, failCount: 1, failRate: 0.5, lastTs: 1_795_449_800_000 },
          { source: "favorite", count: 1, failCount: 0, failRate: 0, lastTs: 1_795_450_100_000 },
          { source: "agent", count: 1, failCount: 1, failRate: 1, lastTs: 1_795_448_500_000 },
        ],
      });
    }
    return json({ ok: true, records: HISTORY });
  }
  if (rest[0] === "history" && rest[1] && method === "GET") {
    return json({ ok: true, output: HISTORY_OUTPUT[rest[1]] ?? "" });
  }
  if (path === "commands" && method === "GET") return json({ ok: true, commands: COMMANDS, groups: GROUPS });
  if (path === "commands/dict" && method === "GET") {
    return json({ ok: true, user: { extra: ["rollout", "hotfix"] }, builtin: ["git", "npm", "node"] });
  }

  return json({ ok: false, error: "Not found" }, 404);
}
