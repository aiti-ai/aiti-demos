/**
 * Session metadata endpoints: the sidebar's persisted UI state and the agent
 * switcher's stats summary.
 *
 * - GET/POST /api/sessions/ui-state — pins / order / names / dock collapse
 *   states. The demo keeps the server copy in memory; the ext-float dock sync
 *   writes `set-collapsed-blocks` here, and the first pull seeds open blocks.
 * - POST /api/sessions/stats — { stats: { [id]: SessionUsageSummary } } for the
 *   running-agent rows (tokens, cost, tool calls, active time).
 */
import type { MockRequest } from "./http";
import { json } from "./http";
import { computeSessionStats } from "@/lib/session-stats";
import { computeSessionTotalActiveMs } from "@/lib/session-timing";
import { allSessions, ensureSessionBuilt, getSession } from "./sessions/store";

interface CollapsedState {
  version: number;
  revision: number;
  sessions: Record<string, unknown>;
  projects: Record<string, unknown>;
  collapsedBlocks: Record<string, boolean>;
}

const uiState: CollapsedState = {
  version: 1,
  revision: 0,
  sessions: {},
  projects: {},
  collapsedBlocks: {},
};

export async function sessionUiStateRoute(request: MockRequest): Promise<Response> {
  if (request.method === "POST") {
    const body = await request.json<{ action?: string; entries?: Array<{ key?: string; collapsed?: boolean }> }>();
    if (body?.action === "set-collapsed-blocks" && Array.isArray(body.entries)) {
      for (const entry of body.entries) {
        if (typeof entry?.key === "string" && typeof entry?.collapsed === "boolean") {
          uiState.collapsedBlocks[entry.key] = entry.collapsed;
        }
      }
      uiState.revision += 1;
    }
  }
  return json({ state: { ...uiState, collapsedBlocks: { ...uiState.collapsedBlocks } } });
}

export async function sessionStatsRoute(request: MockRequest): Promise<Response> {
  const body = await request.json<{ ids?: string[] }>();
  const ids = Array.isArray(body?.ids) ? body.ids.filter((id): id is string => typeof id === "string") : [];
  await Promise.all(ids.map((id) => ensureSessionBuilt(id).catch(() => undefined)));
  const known = new Set(allSessions().map((session) => session.id));
  const stats: Record<string, unknown> = {};
  for (const id of new Set(ids)) {
    if (!known.has(id)) continue;
    const session = getSession(id);
    if (!session) continue;
    const summary = computeSessionStats(session.entries);
    stats[id] = {
      tokens: summary.tokens,
      cost: summary.cost,
      toolCalls: summary.toolCalls,
      totalActiveMs: computeSessionTotalActiveMs(session.entries),
    };
  }
  return json({ stats });
}
