/**
 * Running-state registry shared by the host running channel
 * (/api/agent/running + /api/agent/running/events) and session-manager's
 * run-activity snapshot.
 *
 * Two layers merge here:
 *  - showcase: scripted rows for tutorial sessions. They are display-only:
 *    they never touch the agent mock's live state, so a visitor can still chat
 *    in those sessions. A real run on the same id simply takes over the row.
 *  - real: runs the visitor starts through the agent mock (beginRealRun /
 *    endRealRun), so the sidebar also reacts to actual prompts.
 */
import type { MockEventSource } from "./event-source";
import { publishBusFrame } from "./event-bus";
import { currentDemoLocale } from "./locale";
import { SESSION_IDS } from "./sessions/ids";

/** Wire-compatible subset of session-manager's server RunActivityView. */
export interface RunActivityRow {
  sessionId: string;
  stage: string;
  tool?: string;
  toolCommand?: string;
  tools?: string[];
  input?: string;
  inputAt?: number;
  pending?: Array<{ id: string; kind: string; title?: string }>;
  queue?: { steering: string[]; followUp: string[] };
  queued?: number;
  startedAt?: number;
  updatedAt?: number;
}

type SourceKind = "rpc" | "handle" | "bridge";

interface RunningEntry {
  source: SourceKind;
  /** Row annotation for the sidebar origin badge ("pi" → RPC). */
  agent?: string;
  activity?: RunActivityRow;
  awaiting?: boolean;
}

const entries = new Map<string, RunningEntry>();
const listeners = new Set<() => void>();
let seeded = false;
/** Running ids whose last frame went out on the bus (gone-frame detection). */
let publishedIds = new Set<string>();

function notify(): void {
  for (const listener of [...listeners]) {
    try { listener(); } catch { /* subscriber errors must not propagate */ }
  }
  publishRunningFrames();
}

/** Mirror a change onto the extension event bus: the real broker publishes a
 *  `running` frame plus one complete `sm:run-activity` snapshot per session
 *  (and a `gone` frame when a run disappears). */
function publishRunningFrames(): void {
  const snapshot = runningSnapshot();
  publishBusFrame("running", {
    runningSessionIds: snapshot.runningSessionIds,
    runningSources: snapshot.runningSources,
  });
  for (const row of snapshot.runActivity) publishBusFrame("sm:run-activity", row as unknown as Record<string, unknown>);
  for (const id of publishedIds) {
    if (!snapshot.runningSessionIds.includes(id)) publishBusFrame("sm:run-activity", { sessionId: id, gone: true });
  }
  publishedIds = new Set(snapshot.runningSessionIds);
}

function seedShowcase(): void {
  if (seeded) return;
  seeded = true;
  const now = Date.now();
  // Showcase copy follows the UI language like the tutorial sessions do.
  const t = (en: string, zh: string) => (currentDemoLocale() === "zh" ? zh : en);
  // A bash tool stage: the row shows the RPC origin badge and the real command
  // behind the chip (agent: "pi" is added to the row in mock/session-manager.ts).
  entries.set(SESSION_IDS.cmdLog, {
    source: "rpc",
    agent: "pi",
    activity: {
      sessionId: SESSION_IDS.cmdLog,
      stage: "tool",
      tool: "bash",
      toolCommand: "npm run build",
      tools: ["bash"],
      input: t("Check the build output size", "检查构建产物的体积"),
      inputAt: now - 90_000,
      queue: { steering: [], followUp: [] },
      queued: 0,
      startedAt: now - 180_000,
      updatedAt: now - 5_000,
    },
  });
  // A responding stage with one queued follow-up: the row shows the
  // "replying" chip, a +1 queue badge and the third line (› input).
  entries.set(SESSION_IDS.urlSmart, {
    source: "rpc",
    activity: {
      sessionId: SESSION_IDS.urlSmart,
      stage: "responding",
      input: t("Turn the running state into one sidebar summary line", "把运行状态做成侧栏一行摘要"),
      inputAt: now - 40_000,
      queue: { steering: [], followUp: [t("Also show the queued count while you're at it", "顺便把排队数也显示出来")] },
      queued: 1,
      startedAt: now - 60_000,
      updatedAt: now - 2_000,
    },
  });
}

export function runningSnapshot(): {
  runningSessionIds: string[];
  runningSources: Record<string, string>;
  runActivity: RunActivityRow[];
  awaitingInputSessionIds: string[];
} {
  seedShowcase();
  const runningSessionIds: string[] = [];
  const runningSources: Record<string, string> = {};
  const runActivity: RunActivityRow[] = [];
  const awaitingInputSessionIds: string[] = [];
  for (const [id, entry] of entries) {
    runningSessionIds.push(id);
    runningSources[id] = entry.source;
    if (entry.activity) runActivity.push(entry.activity);
    if (entry.awaiting) awaitingInputSessionIds.push(id);
  }
  return { runningSessionIds, runningSources, runActivity, awaitingInputSessionIds };
}

export function subscribeRunning(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Row annotation for a running session ("pi" → RPC origin badge). */
export function runningRowAgent(sessionId: string): string | undefined {
  seedShowcase();
  return entries.get(sessionId)?.agent;
}

/** A real run started in the agent mock: takes over any showcase row. */
export function beginRealRun(sessionId: string, opts?: { input?: string }): void {
  seedShowcase();
  const now = Date.now();
  entries.set(sessionId, {
    source: "rpc",
    activity: {
      sessionId,
      stage: "responding",
      ...(opts?.input ? { input: opts.input, inputAt: now } : {}),
      queue: { steering: [], followUp: [] },
      queued: 0,
      startedAt: now,
      updatedAt: now,
    },
  });
  notify();
}

/** The real run ended: drop the row (a showcase row it replaced is not restored). */
export function endRealRun(sessionId: string): void {
  if (entries.delete(sessionId)) notify();
}

/** SSE body for /api/agent/running/events: initial running frame, change
 *  frames and the named 30s heartbeat the host broker's watchdog expects. */
export function attachRunningStream(source: MockEventSource): () => void {
  let previousIds = new Set<string>();
  const push = () => {
    const snapshot = runningSnapshot();
    source.send({
      type: "running",
      runningSessionIds: snapshot.runningSessionIds,
      runningSources: snapshot.runningSources,
    });
    // In fallback mode the running channel delivers every message frame to
    // extension listeners, so mirror the bus's sm:run-activity snapshots here:
    // rows get their stage chip / queue badge / third line, and a finished run
    // sends the `gone` frame the store expects to drop it.
    for (const row of snapshot.runActivity) source.send({ type: "sm:run-activity", ...row });
    for (const id of previousIds) {
      if (!snapshot.runningSessionIds.includes(id)) source.send({ type: "sm:run-activity", sessionId: id, gone: true });
    }
    previousIds = new Set(snapshot.runningSessionIds);
  };
  push();
  const unsubscribe = subscribeRunning(push);
  const heartbeat = setInterval(() => source.send({}, "heartbeat"), 30_000);
  return () => {
    clearInterval(heartbeat);
    unsubscribe();
  };
}
