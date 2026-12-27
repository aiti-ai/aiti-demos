/**
 * aiti-doc-center mock: demo document index, tag tree, session view, detail
 * panel and search endpoint over a small in-memory fixture set.
 */
import type { MockRequest } from "./http";
import { json } from "./http";

interface DocTag {
  key: string;
  display: string;
  source?: string;
}

interface DemoDoc {
  id: number;
  root: string;
  relpath: string;
  title: string;
  mtimeMs: number;
  size: number;
  headings: string[];
  wordCount: number;
  rankNorm: number;
  tags: DocTag[];
  sessionIds: string[];
}

const ROOT_CODE = "/Users/demo/code";
const ROOT_WORK = "/Users/demo/workspace";

const docs: DemoDoc[] = [
  {
    id: 1, root: ROOT_CODE, relpath: "pi-web/README.md", title: "README.md",
    mtimeMs: Date.UTC(2026, 11, 26, 10, 20), size: 5432, headings: ["Pi Web", "Quickstart", "Extensions"],
    wordCount: 812, rankNorm: 0.94,
    tags: [{ key: "docs", display: "docs" }, { key: "frontend", display: "frontend" }],
    sessionIds: ["demo-welcome", "demo-files"],
  },
  {
    id: 2, root: ROOT_CODE, relpath: "pi-web/docs/guide.md", title: "Provider guide",
    mtimeMs: Date.UTC(2026, 11, 25, 16, 5), size: 9210, headings: ["Providers", "Models", "Quotas"],
    wordCount: 1420, rankNorm: 0.82,
    tags: [{ key: "docs", display: "docs" }, { key: "model", display: "model" }],
    sessionIds: ["demo-welcome"],
  },
  {
    id: 3, root: ROOT_CODE, relpath: "pi-web/extensions/aiti-video-studio/README.md", title: "Video Studio",
    mtimeMs: Date.UTC(2026, 11, 26, 14, 30), size: 12040, headings: ["Video Studio", "Scene schema", "Rendering"],
    wordCount: 1950, rankNorm: 0.88,
    tags: [{ key: "docs", display: "docs" }, { key: "video", display: "video" }, { key: "方案", display: "方案" }, { key: "方案/已实施", display: "已实施" }],
    sessionIds: ["demo-files"],
  },
  {
    id: 4, root: ROOT_WORK, relpath: "demo-notes/docs/architecture.md", title: "Architecture notes",
    mtimeMs: Date.UTC(2026, 11, 27, 1, 15), size: 16800, headings: ["Goals", "Changes", "Verification"],
    wordCount: 2680, rankNorm: 0.9,
    tags: [{ key: "方案", display: "方案" }, { key: "方案/已实施", display: "已实施" }, { key: "mock", display: "mock" }, { key: "docs", display: "docs" }],
    sessionIds: ["demo-files"],
  },
  {
    id: 5, root: ROOT_WORK, relpath: "demo-notes/docs/video-pipeline.md", title: "Video pipeline",
    mtimeMs: Date.UTC(2026, 11, 27, 0, 40), size: 13420, headings: ["Rules", "Build", "Release"],
    wordCount: 2100, rankNorm: 0.76,
    tags: [{ key: "docs", display: "docs" }, { key: "video", display: "video" }, { key: "rules", display: "rules" }],
    sessionIds: ["demo-links"],
  },
  {
    id: 6, root: ROOT_CODE, relpath: "pi-web/lib/fixtures.ts", title: "fixtures.ts",
    mtimeMs: Date.UTC(2026, 11, 24, 11, 12), size: 4120, headings: ["Fixtures", "Recording"],
    wordCount: 620, rankNorm: 0.58,
    tags: [{ key: "mock", display: "mock" }, { key: "frontend", display: "frontend" }],
    sessionIds: ["demo-welcome"],
  },
  {
    id: 7, root: ROOT_WORK, relpath: "demo-notes/docs/maintenance-guide.md", title: "Demo maintenance guide",
    mtimeMs: Date.UTC(2026, 11, 26, 23, 55), size: 14990, headings: ["Architecture", "Data contract", "Quality gates"],
    wordCount: 2380, rankNorm: 0.85,
    tags: [{ key: "docs", display: "docs" }, { key: "mock", display: "mock" }, { key: "指南", display: "指南" }],
    sessionIds: ["demo-files"],
  },
  {
    id: 8, root: ROOT_CODE, relpath: "pi-web/docs/planning/next.md", title: "Next milestone",
    mtimeMs: Date.UTC(2026, 11, 27, 0, 10), size: 3280, headings: ["Goals", "Risks"],
    wordCount: 480, rankNorm: 0.6,
    tags: [{ key: "方案", display: "方案" }, { key: "方案/评审中", display: "评审中" }],
    sessionIds: ["demo-links"],
  },
];

const SESSIONS = [
  { sid: "demo-welcome", name: "Welcome to Pi Web — a quick tour", running: true, favorite: true, tags: ["tour"], live: true, archived: false },
  { sid: "demo-files", name: "Files, @mentions and diffs", running: false, favorite: false, tags: ["docs"], live: true, archived: false },
  { sid: "demo-links", name: "Links: confirm, then expose", running: false, favorite: false, tags: [], live: true, archived: false },
];


function tagsTree(flat: Array<{ key: string; display: string; count: number; src?: string }>) {
  const nodes = new Map<string, { key: string; display: string; count: number; children: unknown[]; src?: string }>();
  const sorted = [...flat].sort((a, b) => a.key.localeCompare(b.key));
  for (const row of sorted) {
    const parts = row.key.split("/");
    let path = "";
    for (let i = 0; i < parts.length; i += 1) {
      path = path ? `${path}/${parts[i]}` : parts[i];
      if (!nodes.has(path)) {
        nodes.set(path, { key: path, display: parts[i], count: 0, children: [], ...(row.src ? { src: row.src } : {}) });
      }
      const node = nodes.get(path)!;
      if (i === parts.length - 1) node.count += row.count;
      if (i < parts.length - 1) {
        const parentPath = parts.slice(0, i + 1).join("/");
        const parent = nodes.get(parentPath)!;
        const childPath = `${path}/${parts[i + 1]}`;
        if (!parent.children.some((c) => (c as { key: string }).key === childPath)) {
          // child is attached after it gets created on the next loop iteration
        }
      }
    }
  }
  // Build hierarchy in a second pass (parents always precede children in sorted order).
  const roots: Array<{ key: string; display: string; count: number; children: unknown[]; src?: string }> = [];
  for (const node of nodes.values()) {
    const idx = node.key.lastIndexOf("/");
    if (idx < 0) roots.push(node);
    else {
      const parent = nodes.get(node.key.slice(0, idx));
      if (!parent) roots.push(node);
      else if (!parent.children.some((c) => (c as { key: string }).key === node.key)) parent.children.push(node);
    }
  }
  return roots;
}

function flatTags(under?: string | null) {
  const map = new Map<string, { key: string; display: string; count: number; src?: string }>();
  for (const doc of docs) {
    if (under && !`${doc.root}/${doc.relpath}`.startsWith(under)) continue;
    for (const tag of doc.tags) {
      const row = map.get(tag.key) ?? { key: tag.key, display: tag.display, count: 0, ...(tag.source ? { src: tag.source } : {}) };
      row.count += 1;
      map.set(tag.key, row);
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}

function toItem(doc: DemoDoc, opts: { withSnippet?: boolean; explain?: boolean; q?: string; sort?: string }) {
  const item: Record<string, unknown> = {
    id: doc.id, root: doc.root, relpath: doc.relpath, title: doc.title,
    mtimeMs: doc.mtimeMs, size: doc.size, rankNorm: doc.rankNorm,
    tags: doc.tags, smartScore: doc.rankNorm,
  };
  if (opts.withSnippet && opts.q?.trim()) {
    const q = opts.q.trim();
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    item.snippet = `${doc.title} — matched <mark>${q}</mark> in ${doc.relpath}`;
    item.score = 1;
    void escaped;
  }
  if (opts.explain) {
    item.explain = {
      sort: opts.sort || "smart", matched: opts.q ? ["title", "body"] : [],
      fresh: 0.8, rankNorm: doc.rankNorm, plan: doc.tags.some((t) => t.key.startsWith("方案")),
      nameHit: 2, formula: "0.35*fresh + 0.25*rank + 0.20*plan + 0.20*rel", smartScore: doc.rankNorm,
    };
  }
  return item;
}

function docDetail(doc: DemoDoc) {
  const backlinks = docs.filter((d) => d.id !== doc.id && d.tags.some((t) => doc.tags.some((x) => x.key === t.key))).slice(0, 2)
    .map((d) => ({ id: d.id, root: d.root, relpath: d.relpath, title: d.title, weight: 1 }));
  return {
    id: doc.id, root: doc.root, relpath: doc.relpath, title: doc.title, mtimeMs: doc.mtimeMs, size: doc.size,
    hash: `demo${doc.id}`, headings: doc.headings, wordCount: doc.wordCount, deleted: 0,
    indexedAt: doc.mtimeMs, rank: Math.round(doc.rankNorm * 100), rankNorm: doc.rankNorm,
    tags: doc.tags,
    sessions: doc.sessionIds.map((sid, i) => ({
      session_id: sid, first_op: doc.mtimeMs - 3600_000, last_op: doc.mtimeMs - i * 60_000, op_count: 1 + i,
    })),
    backlinks, outlinks: [], externals: [],
    planBound: doc.tags.some((t) => t.key.startsWith("方案")),
  };
}

export async function docCenterRoute(request: MockRequest): Promise<Response | null> {
  const parts = request.segments.slice(3);
  const p = [parts[0] || "", parts[1] || "", parts[2] || ""];
  const method = request.method;

  if (p[0] === "docs" && !p[1] && method === "GET") {
    const q = (request.query("q") || "").trim().toLowerCase();
    const tagParams = request.url.searchParams.getAll("tag").map((x) => x.toLowerCase()).filter(Boolean);
    const dir = request.query("dir") || "";
    const under = request.query("under") || "";
    const sort = request.query("sort") || "smart";
    const limit = Math.max(1, Math.min(500, Number(request.query("limit")) || 50));
    const offset = Math.max(0, Number(request.query("offset")) || 0);
    let rows = docs.filter((doc) => {
      const abs = `${doc.root}/${doc.relpath}`;
      if (under && !abs.startsWith(under)) return false;
      if (dir && !doc.relpath.startsWith(dir) && !doc.relpath.startsWith(dir.replace(/^\//, ""))) return false;
      if (tagParams.length && !tagParams.every((t) => doc.tags.some((x) => x.key.toLowerCase() === t || x.key.toLowerCase().endsWith(`/${t}`)))) return false;
      if (q && !`${doc.title} ${doc.relpath} ${doc.tags.map((t) => t.key).join(" ")} ${doc.headings.join(" ")}`.toLowerCase().includes(q)) return false;
      return true;
    });
    rows = rows.sort((a, b) => {
      if (sort === "title") return a.title.localeCompare(b.title);
      if (sort === "rel") return a.relpath.localeCompare(b.relpath);
      if (sort === "mtime") return b.mtimeMs - a.mtimeMs;
      if (sort === "rank") return b.rankNorm - a.rankNorm;
      return b.rankNorm + (b.mtimeMs - a.mtimeMs) / 1e15;
    });
    const total = rows.length;
    const items = rows.slice(offset, offset + limit).map((doc) => toItem(doc, { withSnippet: request.query("snippet") === "1", explain: request.query("explain") === "1", q, sort }));
    return json({ ok: true, items, total, facets: [] });
  }
  if (p[0] === "docs" && p[1] && !p[2] && method === "GET") {
    const id = Number(p[1]);
    const doc = docs.find((d) => d.id === id);
    if (!doc) return json({ ok: false, error: "not found" }, 404);
    return json({ ok: true, doc: docDetail(doc) });
  }
  if (p[0] === "docs" && p[2] === "tags" && method === "PUT") {
    const id = Number(p[1]);
    const doc = docs.find((d) => d.id === id);
    if (!doc) return json({ ok: false, error: "not found" }, 404);
    const body = await request.json<{ add?: unknown[]; remove?: unknown[] }>().catch(() => ({} as { add?: unknown[]; remove?: unknown[] }));
    const remove = new Set(Array.isArray(body.remove) ? body.remove.map(String) : []);
    doc.tags = doc.tags.filter((t) => !remove.has(t.key) && !remove.has(t.display));
    for (const raw of Array.isArray(body.add) ? body.add.map(String) : []) {
      const key = raw.trim();
      if (!key) continue;
      const display = key.includes("/") ? key.slice(key.lastIndexOf("/") + 1) : key;
      if (!doc.tags.some((t) => t.key === key)) doc.tags.push({ key, display, source: "ui" });
    }
    return json({ ok: true, tags: doc.tags });
  }
  if (p[0] === "tags" && p[1] === "rename" && method === "POST") {
    const body = await request.json<{ key?: string; newKey?: string }>().catch(() => ({} as { key?: string; newKey?: string }));
    const from = String(body.key || "").trim();
    const to = String(body.newKey || "").trim();
    if (!from || !to) return json({ ok: false, error: "key and newKey required" }, 400);
    for (const doc of docs) {
      for (const tag of doc.tags) {
        if (tag.key === from) { tag.key = to; tag.display = to.includes("/") ? to.slice(to.lastIndexOf("/") + 1) : to; }
      }
    }
    return json({ ok: true });
  }
  if (p[0] === "tags" && p[1] === "export" && method === "GET") {
    const flat = flatTags(request.query("under"));
    const md = "# Document tags\n\n" + flat.map((t) => `- #${t.display} (${t.count})`).join("\n") + "\n";
    return new Response(md, { headers: { "content-type": "text/markdown; charset=utf-8", "content-disposition": 'attachment; filename="doc-tags.md"' } });
  }
  if (p[0] === "tags" && !p[1] && method === "GET") {
    const flat = flatTags(request.query("under"));
    return json({ ok: true, tags: flat, tree: tagsTree(flat), planTag: "方案" });
  }
  if (p[0] === "search" && method === "GET") {
    const q = (request.query("q") || "").trim().toLowerCase();
    const rows = docs.filter((doc) => !q || `${doc.title} ${doc.relpath} ${doc.tags.map((t) => t.key).join(" ")}`.toLowerCase().includes(q))
      .slice(0, 20).map((doc) => ({ id: doc.id, root: doc.root, relpath: doc.relpath, title: doc.title, mtimeMs: doc.mtimeMs, tags: doc.tags, snippet: q ? `${doc.title} — <mark>${q}</mark>` : undefined }));
    return json({ ok: true, items: rows, total: rows.length });
  }
  if (p[0] === "stats" && method === "GET") {
    return json({ ok: true, docs: docs.length, tags: flatTags().length, links: 6, sessions: SESSIONS.length, scan: { running: false, done: docs.length, total: docs.length, watchers: 2 } });
  }
  if (p[0] === "scan" && method === "POST") return json({ ok: true, started: true });
  if (p[0] === "maintenance" && method === "GET") return json({ ok: true, lastRunAt: Date.UTC(2026, 11, 26, 22, 0), sections: [] });
  if (p[0] === "maintenance" && method === "POST") return json({ ok: true, started: true });
  if (p[0] === "workspaces" && method === "GET") {
    const workspaces = [
      { path: `${ROOT_CODE}/pi-web`, docs: docs.filter((d) => d.relpath.startsWith("pi-web")).length, tracked: true },
      { path: `${ROOT_WORK}/demo-notes`, docs: docs.filter((d) => d.relpath.startsWith("demo-notes")).length, tracked: true },
    ];
    return json({ ok: true, workspaces, roots: [ROOT_CODE, ROOT_WORK] });
  }
  if (p[0] === "sessions-view" && method === "GET") {
    const sessions = SESSIONS.map((s) => ({ ...s, docs: docs.filter((d) => d.sessionIds.includes(s.sid)).length, lastOp: Date.UTC(2026, 11, 26, 12) - SESSIONS.indexOf(s) * 600000 }));
    return json({ ok: true, sessions });
  }
  if (p[0] === "sessions" && !p[1] && method === "GET") {
    return json({ ok: true, sessions: SESSIONS.map((s) => ({ sid: s.sid, docs: docs.filter((d) => d.sessionIds.includes(s.sid)).length, lastOp: Date.UTC(2026, 11, 26, 12) })) });
  }
  if (p[0] === "sessions" && p[1] && p[2] === "docs" && method === "GET") {
    const sid = p[1];
    const rows = docs.filter((d) => d.sessionIds.includes(sid)).map((d) => ({
      id: d.id, root: d.root, relpath: d.relpath, title: d.title, mtimeMs: d.mtimeMs,
      firstOp: d.mtimeMs - 3600_000, lastOp: d.mtimeMs, opCount: 2,
    }));
    return json({ ok: true, sid, docs: rows });
  }
  if (p[0] === "file-tags" && method === "GET") {
    return json({ ok: true, path: request.query("path") || "", tags: [] });
  }
  if (p[0] === "file-tags" && method === "POST") {
    return json({ ok: true, tags: [] });
  }
  if (p[0] === "file-tags" && method === "DELETE") return json({ ok: true });
  return null;
}

