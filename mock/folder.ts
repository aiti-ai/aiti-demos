/**
 * aiti-folder mock: the read-only explorer actions that would otherwise 404
 * (create/rename/move/copy/trash, search, archive tickets, commit plan AI,
 * terminal/file-manager launchers). All mutations are simulated in memory.
 */
import type { MockRequest } from "./http";
import { json } from "./http";

const plans = new Map<string, Record<string, unknown>>();
let ticketSeq = 1;

function baseName(p: string): string {
  return String(p || "").split("/").filter(Boolean).pop() || "";
}

function dirName(p: string): string {
  const raw = String(p || "");
  const idx = raw.lastIndexOf("/");
  return idx > 0 ? raw.slice(0, idx) : "/";
}

export async function folderRoute(request: MockRequest): Promise<Response | null> {
  const action = request.segments[3] || "";
  const method = request.method;

  if (action === "watch") {
    const body = await request.json<{ dir?: string }>().catch(() => ({} as { dir?: string }));
    return json({ ok: true, id: `fw-${ticketSeq++}`, dir: body.dir || "" });
  }
  if (action === "watch-stop") return json({ ok: true });
  if (action === "create-file" || action === "create-folder") {
    const body = await request.json<Record<string, unknown>>().catch(() => ({} as Record<string, unknown>));
    const base = String(body.dir || body.path || body.parent || "/Users/demo/code/pi-web");
    const name = String(body.name || body.fileName || (action === "create-folder" ? "new-folder" : "new-file.txt"));
    return json({ ok: true, path: `${base.replace(/\/+$/, "")}/${name}` });
  }
  if (action === "rename") {
    const body = await request.json<Record<string, unknown>>().catch(() => ({} as Record<string, unknown>));
    const path = String(body.path || "");
    const newName = String(body.newName || body.name || baseName(path));
    return json({ ok: true, path: `${dirName(path)}/${newName}` });
  }
  if (action === "move" || action === "copy") {
    const body = await request.json<Record<string, unknown>>().catch(() => ({} as Record<string, unknown>));
    const path = String(body.path || "");
    const targetDir = String(body.targetDir || dirName(path));
    return json({ ok: true, path: `${targetDir.replace(/\/+$/, "")}/${baseName(path)}` });
  }
  if (action === "trash") {
    const body = await request.json<{ paths?: unknown[] }>().catch(() => ({} as { paths?: unknown[] }));
    const paths = Array.isArray(body.paths) ? body.paths.map(String) : [];
    return json({ ok: true, trashed: paths, errors: [] });
  }
  if (action === "open-terminal" || action === "open-in-file-manager" || action === "open") return json({ ok: true });
  if (action === "entry-info") {
    const body = await request.json<{ path?: string }>().catch(() => ({} as { path?: string }));
    const path = String(body.path || "/Users/demo/code/pi-web/README.md");
    return json({ ok: true, name: baseName(path), isDir: false, size: 2048, mtimeMs: Date.UTC(2026, 11, 26, 10, 0), items: null });
  }
  if (action === "archive-ticket") {
    const body = await request.json<{ path?: string }>().catch(() => ({} as { path?: string }));
    const ticket = `demo-arc-${ticketSeq++}`;
    return json({ ok: true, ticket, path: body.path || "" });
  }
  if (action === "archive" && method === "GET") {
    return new Response("demo archive placeholder", { headers: { "content-type": "application/gzip" } });
  }
  if (action === "content-search") {
    const body = await request.json<{ q?: string }>().catch(() => ({} as { q?: string }));
    const q = String(body.q || "").trim();
    const matches = q
      ? [
          { path: "/Users/demo/code/pi-web/README.md", line: 12, text: `README.md — match for ${q} (static demo)` },
          { path: "/Users/demo/code/pi-web/docs/guide.md", line: 8, text: `docs/guide.md — match for ${q} (static demo)` },
        ].filter(() => /mock|demo|video|pi/i.test(q))
      : [];
    return json({ ok: true, matches, truncated: false, files: new Set(matches.map((m) => m.path)).size });
  }
  if (action === "doc-search") {
    const body = await request.json<{ q?: string }>().catch(() => ({} as { q?: string }));
    return json({ ok: true, available: true, items: body.q ? [{ id: 1, title: "Demo maintenance guide", relpath: "demo-notes/docs/maintenance-guide.md", root: "/Users/demo/workspace" }] : [] });
  }
  if (action === "upload-tree") {
    return json({ ok: true, uploaded: ["uploaded-demo.txt"], skipped: [], errors: [] });
  }
  if (action === "git-plan-get" && method === "POST") {
    const body = await request.json<{ cwd?: string }>().catch(() => ({} as { cwd?: string }));
    return json({ ok: true, plan: plans.get(String(body.cwd || "")) ?? null });
  }
  if (action === "git-plan-save" && method === "POST") {
    const body = await request.json<Record<string, unknown>>().catch(() => ({} as Record<string, unknown>));
    const cwd = String(body.cwd || "");
    const plan = {
      id: `plan-${Date.now().toString(36)}`, cwd, baseHEAD: String(body.baseHEAD || ""),
      groups: Array.isArray(body.groups) ? body.groups : [], excluded: Array.isArray(body.excluded) ? body.excluded : [],
      createdAt: Date.now(), updatedAt: Date.now(),
    };
    if (cwd) plans.set(cwd, plan);
    return json({ ok: true, plan });
  }
  if (action === "git-plan-group" && method === "POST") {
    const body = await request.json<{ files?: Array<{ path?: string }> }>().catch(() => ({} as { files?: Array<{ path?: string }> }));
    const files = Array.isArray(body.files) ? body.files : [];
    const groups = files.length ? [{ key: "g0", message: "chore: update files", files: files.map((f) => (typeof f === "string" ? f : f?.path)).filter(Boolean) }] : [];
    return json({ ok: true, aiRefine: true, groups, excluded: [] });
  }
  if (action === "git-plan-learn" || action === "git-plan-ai-refine") return json({ ok: true });
  if (action === "git-commit-ai-avail" && method === "POST") return json({ ok: true, avail: true });
  if (action === "git-commit-ai-message" && method === "POST") return json({ ok: true, message: "chore: update workspace files" });
  if (action === "git-commit-ai-pull" && method === "POST") return json({ ok: true, pending: false, message: "chore: update workspace files" });
  return null;
}
