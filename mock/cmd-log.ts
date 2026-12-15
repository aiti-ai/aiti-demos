/**
 * Mock of aiti-cmd-log's server API for the static demo.
 *
 * The command log is derived from the demo sessions themselves: every bash
 * tool call whose command pipes into a filter becomes one entry, and each
 * filtered pipeline contributes one captured "tee" segment with the full
 * upstream stream. That is what makes the chat's Log button open real per-file
 * tabs in the demo instead of a not-found placeholder.
 */
import { AGENT_DIR } from "./paths";
import { type MockRequest, error, json } from "./http";
import { allSessions, ensureSessions } from "./sessions/store";

const CMD_LOGS = `${AGENT_DIR}/cmd-logs`;
const CONFIG_PATH = `${AGENT_DIR}/pi-cmd-log.json`;

/** Builtin filters of pi-cmd-log (kept in sync with its config.ts). */
const BUILTIN = ["tail", "head", "grep", "egrep", "fgrep", "rg", "awk", "sed", "cut", "sort", "uniq", "jq", "wc"];
const FILTERS = new Set(BUILTIN);
const COMMAND_RE = /^[A-Za-z0-9._+-]+$/;

interface Segment {
  path: string;
  bytes: number;
  start: number;
  content: string;
  /** "tee" = stream captured before a filter; "redirect" = file the command wrote itself. */
  kind: "tee" | "redirect";
  /** Original file path for a redirect segment (the demo path above is synthetic). */
  source?: string;
}

interface Capture {
  toolCallId: string;
  command: string;
  ts: string;
  exitCode: number;
  isError: boolean;
  segments: Segment[];
  total: number;
}

let captureConfig: { extraCommands: string[]; disabledCommands: string[] } = { extraCommands: [], disabledCommands: [] };

const byteLen = (text: string) => new TextEncoder().encode(text).length;

/** Full upstream stream for one pipeline prefix (the demo's commands are seq). */
function synthesize(upstream: string): string {
  const seq = /^seq\s+(\d+)$/.exec(upstream.trim());
  if (seq) {
    const end = Number(seq[1]);
    return `${Array.from({ length: end }, (_, i) => String(i + 1)).join("\n")}\n`;
  }
  return `${upstream}\n`;
}

/** A real build log for the redirect demo (the command wrote it all into its own file). */
const BUILD_LOG = [
  "> next build",
  "",
  "   \u25b2 Next.js 16.4.6 (webpack)",
  "   Creating an optimized production build ...",
  " \u2713 Compiled successfully in 118s",
  "   Collecting page data ...",
  " \u2713 Generating static pages (74/74)",
  " \u2713 Finalizing page optimization ...",
  "",
  "Route (app)                              Size  First Load JS",
  "\u250c \u03c6 /                                4.2 kB         120 kB",
  "\u2514 \u03c6 /api/agent/[id]                    2.1 kB          98 kB",
  "",
].join("\n");

/** What landed in a file the command redirected into (`cmd > file`). */
function synthesizeRedirect(statement: string, target: string): string {
  if (/npm run build|next build/.test(statement)) return BUILD_LOG;
  return `# output of: ${statement.replace(/[0-9&]?>>?\s*\S+\s*$/, "").trim()}\n# written to: ${target}\n`;
}

function capturesOf(session: { id: string; entries: unknown[]; name?: string }): Capture[] {
  const out: Capture[] = [];
  const commands = new Map<string, string>();
  for (const raw of session.entries) {
    const entry = raw as { timestamp?: string; message?: { role?: string; content?: unknown; toolName?: string; toolCallId?: string; isError?: boolean } };
    const msg = entry.message;
    if (!msg) continue;
    if (msg.role === "assistant" && Array.isArray(msg.content)) {
      for (const block of msg.content as Array<{ type?: string; id?: string; arguments?: { command?: unknown } }>) {
        if (block?.type === "toolCall" && block.id) commands.set(String(block.id), String(block.arguments?.command ?? ""));
      }
      continue;
    }
    if (msg.role !== "toolResult" || msg.toolName !== "bash" || !msg.toolCallId) continue;
    const command = commands.get(String(msg.toolCallId));
    if (!command) continue;
    const segments: Segment[] = [];
    let total = 0;
    for (const statement of command.split(";")) {
      const stages = statement.split("|").map((stage) => stage.trim());
      const at = stages.findIndex((stage, i) => i >= 1 && FILTERS.has(stage.split(/\s+/)[0]));
      if (at >= 0) {
        const upstream = stages.slice(0, at).join(" | ").trim();
        const content = synthesize(upstream);
        const bytes = byteLen(content);
        segments.push({
          path: `${CMD_LOGS}/outputs/demo-${segments.length}-${String(msg.toolCallId).replace(/[^a-zA-Z0-9]/g, "").slice(-8)}.log`,
          bytes,
          start: 0,
          content,
          kind: "tee",
        });
        total += bytes;
      }
      // The command's own output redirect (`> file`, `2>> file`, `&> file`):
      // the capture is that file, shown under its original path.
      for (const match of statement.matchAll(/[0-9&]?>>?\s*([^\s;|&<>]+)/g)) {
        const target = match[1];
        if (target.startsWith("&") || target.startsWith("/dev/")) continue;
        const content = synthesizeRedirect(statement, target);
        const bytes = byteLen(content);
        segments.push({
          path: `${CMD_LOGS}/outputs/demo-redirect-${segments.length}-${String(msg.toolCallId).replace(/[^a-zA-Z0-9]/g, "").slice(-8)}.log`,
          bytes,
          start: 0,
          content,
          kind: "redirect",
          source: target,
        });
        total += bytes;
      }
    }
    if (!segments.length) continue;
    out.push({
      toolCallId: String(msg.toolCallId),
      command,
      ts: String(entry.timestamp ?? ""),
      exitCode: msg.isError ? 1 : 0,
      isError: Boolean(msg.isError),
      segments,
      total,
    });
  }
  return out;
}

async function rows() {
  await ensureSessions();
  return allSessions()
    .filter((session) => !session.transient)
    .map((session) => ({ session, captures: capturesOf(session as never) }))
    .filter((row) => row.captures.length > 0);
}

export async function cmdLogRoute(request: MockRequest): Promise<Response> {
  const action = request.segments[3];
  const all = await rows();

  if (action === "sessions") {
    return json({
      ok: true,
      dir: CMD_LOGS,
      sessions: all.map(({ session, captures }) => ({
        id: session.id,
        name: session.name ?? session.id.slice(0, 8),
        commands: captures.length,
        lastTs: captures[captures.length - 1]?.ts,
      })),
    });
  }

  if (action === "commands") {
    const id = request.query("session") ?? "";
    const row = all.find((item) => item.session.id === id);
    return json({
      ok: true,
      commands: (row?.captures ?? []).map((capture) => ({
        toolCallId: capture.toolCallId,
        ts: capture.ts,
        command: capture.command,
        wrapped: capture.command,
        exitCode: capture.exitCode,
        isError: capture.isError,
        durationMs: 1000,
        truncated: false,
        hasTee: capture.segments.some((segment) => segment.kind === "tee"),
        teeBytes: capture.segments.filter((segment) => segment.kind === "tee").reduce((sum, segment) => sum + segment.bytes, 0),
        hasRedirect: capture.segments.some((segment) => segment.kind === "redirect"),
        redirectBytes: capture.segments.filter((segment) => segment.kind === "redirect").reduce((sum, segment) => sum + segment.bytes, 0),
        preview: "",
      })),
    });
  }

  if (action === "output") {
    const session = request.query("session") ?? "";
    const toolCallId = request.query("toolCallId") ?? "";
    const row = all.find((item) => item.session.id === session);
    const capture = row?.captures.find((item) => item.toolCallId === toolCallId);
    if (!capture) return json({ ok: false, error: "entry not found" }, 404);
    const offset = Math.max(0, Number(request.query("offset") ?? 0) || 0);
    const maxChars = Math.min(4 * 1024 * 1024, Math.max(1024, Number(request.query("maxChars") ?? 262144) || 262144));
    let skipped = offset;
    let budget = maxChars;
    let total = 0;
    const parts: string[] = [];
    const segments: Segment[] = [];
    for (const segment of capture.segments) {
      total += segment.bytes;
      if (skipped >= segment.bytes) {
        skipped -= segment.bytes;
        continue;
      }
      if (budget <= 0) continue;
      const start = skipped;
      skipped = 0;
      const content = segment.content.slice(start, start + budget);
      budget -= content.length;
      parts.push(content);
      segments.push({ path: segment.path, bytes: segment.bytes, start, content, kind: segment.kind, source: segment.source });
    }
    const content = parts.join("");
    return json({
      ok: true,
      source: capture.segments.some((segment) => segment.kind === "redirect") && !capture.segments.some((segment) => segment.kind === "tee") ? "redirect" : "tee",
      content,
      segments,
      total,
      offset,
      nextOffset: offset + content.length < total ? offset + content.length : null,
      entry: {
        toolCallId: capture.toolCallId,
        command: capture.command,
        wrapped: capture.command,
        exitCode: capture.exitCode,
        isError: capture.isError,
        truncated: false,
        ts: capture.ts,
        cwd: "/Users/demo/code/pi-web",
      },
    });
  }

  if (action === "download") {
    const session = request.query("session") ?? "";
    const toolCallId = request.query("toolCallId") ?? "";
    const row = all.find((item) => item.session.id === session);
    const capture = row?.captures.find((item) => item.toolCallId === toolCallId);
    if (!capture) return error("entry not found", 404);
    const body = capture.segments
      .map((segment, i) => `# tee #${i} · ${segment.path}\n---\n${segment.content}`)
      .join("\n");
    return new Response(body, {
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "content-disposition": `attachment; filename="cmdlog-${toolCallId.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 40)}.log"`,
        "cache-control": "no-store",
      },
    });
  }

  if (action === "capture-commands") {
    if (request.method === "POST") {
      const body = (await request.json<{ extraCommands?: unknown; disabledCommands?: unknown }>().catch(() => null)) ?? {};
      const clean = (value: unknown) =>
        [...new Set((Array.isArray(value) ? value : []).filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter((item) => COMMAND_RE.test(item)))];
      captureConfig = { extraCommands: clean(body.extraCommands), disabledCommands: clean(body.disabledCommands) };
    }
    const disabled = new Set(captureConfig.disabledCommands);
    return json({
      ok: true,
      path: CONFIG_PATH,
      builtin: BUILTIN,
      extra: captureConfig.extraCommands,
      disabled: captureConfig.disabledCommands,
      effective: [...BUILTIN, ...captureConfig.extraCommands].filter((name) => !disabled.has(name)),
    });
  }

  if (action === "follow" && request.method === "POST") {
    // The follow window asks the instance serving the page to pump increments.
    // Demo captures are complete on disk, so acknowledge the follow (the window
    // then shows the existing tail) instead of 404-ing.
    const body = await request.json<{ session?: string; toolCallId?: string }>();
    if (typeof body.toolCallId !== "string" || !body.toolCallId) return json({ ok: false, error: "toolCallId required" }, 400);
    const row = all.find((item) => item.session.id === (body.session ?? ""));
    const capture = row?.captures.find((item) => item.toolCallId === body.toolCallId);
    if (!capture) return json({ ok: true, following: false, reason: "no-disk-log" });
    return json({ ok: true, following: true, paths: capture.segments.length });
  }

  if (action === "unfollow" && request.method === "POST") {
    return json({ ok: true });
  }

  return error("Not found", 404);
}
