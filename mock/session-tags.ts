/**
 * In-memory session-tag store for the demo.
 *
 * Mirrors the extension's TagData model (lib/session-tags.ts) and the mutation
 * endpoints the client actually posts to: /assign, /assignTag, /unassign,
 * /favorite, /unfavorite, /recolor, /rename, /delete, plus the whole-file PUT on
 * /session-tags. State is per page load; the seeded tree shows tag chips in the
 * sidebar and makes click-to-filter work.
 */
import { SESSION_IDS } from "./sessions/ids";
import { currentDemoLocale } from "./locale";

export interface TagNode {
  id: string;
  name: string;
  color: string;
  parentId: string | null;
  sortOrder: number;
  createdAt: string;
}

export interface TagData {
  version: number;
  favoriteIds: string[];
  tags: TagNode[];
  sessionTags: Record<string, string[]>;
}

const createdAt = "2026-12-01T09:00:00.000Z";
const PALETTE = ["#ef4444", "#f97316", "#f59e0b", "#22c55e", "#06b6d4", "#3b82f6", "#6366f1", "#8b5cf6", "#d946ef", "#64748b"];
/** Seeded tag names follow the UI language, like the tutorial sessions. */
const t = (en: string, zh: string) => (currentDemoLocale() === "zh" ? zh : en);

let data: TagData = {
  version: 1,
  favoriteIds: [],
  tags: [
    { id: "t-plan", name: t("Plan", "方案"), color: "#3b82f6", parentId: null, sortOrder: 0, createdAt },
    { id: "t-done", name: t("Shipped", "已实施"), color: "#22c55e", parentId: null, sortOrder: 1, createdAt },
    { id: "t-video", name: t("Video", "视频"), color: "#8b5cf6", parentId: null, sortOrder: 2, createdAt },
  ],
  sessionTags: {
    [SESSION_IDS.welcome]: ["t-video"],
    [SESSION_IDS.urlSmart]: ["t-plan", "t-done"],
    [SESSION_IDS.cmdLog]: ["t-plan"],
  },
};

function clone(value: TagData): TagData {
  return structuredClone(value);
}

function colorFor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

function newId(): string {
  return `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function findOrCreatePath(next: TagData, path: string): string | null {
  const segments = path.split("/").map((segment) => segment.trim()).filter(Boolean);
  if (!segments.length) return null;
  let parentId: string | null = null;
  let leafId = "";
  for (const name of segments) {
    const existing = next.tags.find(
      (tag) => tag.parentId === parentId && tag.name.toLowerCase() === name.toLowerCase(),
    );
    if (existing) {
      leafId = existing.id;
      parentId = existing.id;
      continue;
    }
    const node: TagNode = {
      id: newId(),
      name,
      color: colorFor(name),
      parentId,
      sortOrder: next.tags.filter((tag) => tag.parentId === parentId).length,
      createdAt: new Date().toISOString(),
    };
    next.tags.push(node);
    leafId = node.id;
    parentId = node.id;
  }
  return leafId;
}

function setSessionTag(next: TagData, sessionId: string, tagId: string, on: boolean): void {
  const current = next.sessionTags[sessionId] ?? [];
  const has = current.includes(tagId);
  if (on && !has) next.sessionTags[sessionId] = [...current, tagId];
  if (!on && has) {
    const remaining = current.filter((id) => id !== tagId);
    if (remaining.length) next.sessionTags[sessionId] = remaining;
    else delete next.sessionTags[sessionId];
  }
}

export type TagMutationResult =
  | { ok: true; data: TagData }
  | { ok: false; status: number; error: string; current?: TagData };

function commit(version: number, fn: (next: TagData) => boolean): TagMutationResult {
  if (version !== data.version) return { ok: false, status: 409, error: "version conflict", current: clone(data) };
  const next = clone(data);
  if (!fn(next)) return { ok: false, status: 400, error: "invalid payload" };
  next.version = data.version + 1;
  data = next;
  return { ok: true, data: clone(data) };
}

export function readTagData(): TagData {
  return clone(data);
}

/** Whole-file PUT (the picker's create-new flow). */
export function replaceTagData(body: unknown): TagMutationResult {
  const next = body as Partial<TagData> | null;
  if (!next || typeof next !== "object"
    || typeof next.version !== "number"
    || !Array.isArray(next.favoriteIds) || !Array.isArray(next.tags)
    || !next.sessionTags || typeof next.sessionTags !== "object") {
    return { ok: false, status: 400, error: "invalid data" };
  }
  if (next.version !== data.version) return { ok: false, status: 409, error: "version conflict", current: clone(data) };
  data = {
    version: data.version + 1,
    favoriteIds: next.favoriteIds.map(String),
    tags: next.tags as TagNode[],
    sessionTags: next.sessionTags as Record<string, string[]>,
  };
  return { ok: true, data: clone(data) };
}

/** POST action endpoints: same dispatch names the client's act() uses. */
export function mutateTagData(action: string, body: Record<string, unknown> | null): TagMutationResult {
  const version = Number(body?.version);
  const sessionId = typeof body?.sessionId === "string" ? body.sessionId : "";
  const tagId = typeof body?.tagId === "string" ? body.tagId : "";
  switch (action) {
    case "assign": {
      const path = typeof body?.path === "string" ? body.path : "";
      return commit(version, (next) => {
        if (!sessionId || !path) return false;
        const leafId = findOrCreatePath(next, path);
        if (!leafId) return false;
        setSessionTag(next, sessionId, leafId, true);
        return true;
      });
    }
    case "assignTag":
      return commit(version, (next) => {
        if (!sessionId || !tagId) return false;
        setSessionTag(next, sessionId, tagId, true);
        return true;
      });
    case "unassign":
      return commit(version, (next) => {
        if (!sessionId || !tagId) return false;
        setSessionTag(next, sessionId, tagId, false);
        return true;
      });
    case "favorite":
    case "unfavorite":
      return commit(version, (next) => {
        if (!sessionId) return false;
        const on = action === "favorite";
        const has = next.favoriteIds.includes(sessionId);
        if (on && !has) next.favoriteIds.push(sessionId);
        if (!on && has) next.favoriteIds = next.favoriteIds.filter((id) => id !== sessionId);
        return true;
      });
    case "recolor":
      return commit(version, (next) => {
        const node = next.tags.find((tag) => tag.id === tagId);
        if (!node || typeof body?.color !== "string") return false;
        node.color = body.color;
        return true;
      });
    case "rename":
      return commit(version, (next) => {
        const node = next.tags.find((tag) => tag.id === tagId);
        if (!node || typeof body?.name !== "string" || !body.name.trim()) return false;
        node.name = body.name.trim();
        return true;
      });
    case "delete":
      return commit(version, (next) => {
        if (!tagId) return false;
        const removed = new Set<string>([tagId]);
        if (body?.subtree === true) {
          let grew = true;
          while (grew) {
            grew = false;
            for (const tag of next.tags) {
              if (tag.parentId && removed.has(tag.parentId) && !removed.has(tag.id)) {
                removed.add(tag.id);
                grew = true;
              }
            }
          }
        }
        next.tags = next.tags.filter((tag) => !removed.has(tag.id));
        for (const [id, ids] of Object.entries(next.sessionTags)) {
          const kept = ids.filter((tag) => !removed.has(tag));
          if (kept.length) next.sessionTags[id] = kept;
          else delete next.sessionTags[id];
        }
        return true;
      });
    default:
      return { ok: false, status: 404, error: `unknown action: ${action}` };
  }
}
