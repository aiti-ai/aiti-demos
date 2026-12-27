/**
 * aiti-editor mock: enough of the ticket/read/save API for the in-browser
 * editor takeover to work on demo project files. The real extension signs
 * short-lived path tickets so file paths never enter URLs; the mock issues a
 * deterministic base64url ticket carrying the same payload.
 */
import type { MockRequest, } from "./http";
import { error, json } from "./http";
import { currentDemoLocale } from "./locale";
import { PROJECT_ROOT } from "./paths";
import { assetUrl, isBinaryPath, lookup, mimeFor, readFileText } from "./files";
import { getRealFetch } from "./runtime";

function encodeTicket(path: string): string {
  const bytes = new TextEncoder().encode(JSON.stringify({ path }));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return "demo:" + btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeTicket(raw: string): string | null {
  try {
    const ticket = decodeURIComponent(raw);
    if (!ticket.startsWith("demo:")) return null;
    const base = ticket.slice(5).replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(base);
    const parsed = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)))) as { path?: string };
    return typeof parsed.path === "string" ? parsed.path : null;
  } catch {
    return null;
  }
}

async function readProjectFile(path: string): Promise<string | null> {
  const found = await lookup(path);
  if (!found || found.kind !== "file") return null;
  const { readFileText } = await import("./files");
  try {
    return await readFileText(found.file);
  } catch {
    return null;
  }
}

const overrides = new Map<string, string>();

/** Collapse . / .. segments so a preview path can never climb out of the root. */
function normalizePath(input: string): string {
  const parts: string[] = [];
  for (const segment of input.split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") parts.pop();
    else parts.push(segment);
  }
  return "/" + parts.join("/");
}

/** Content type for preview documents: the shared file MIME map covers media, but
 *  HTML/CSS/JS come back as text/plain from it, and the iframe needs the real type. */
function previewMime(path: string): string {
  const ext = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
  if (ext === "html" || ext === "htm") return "text/html; charset=utf-8";
  if (ext === "css") return "text/css; charset=utf-8";
  if (ext === "js" || ext === "mjs") return "text/javascript; charset=utf-8";
  if (ext === "json") return "application/json; charset=utf-8";
  return mimeFor(path);
}

/** GET /preview/<ticket>/<rel…> — the served iframe document plus its relative
 *  resources. The real server injects a shim and a tight CSP; the demo serves the
 *  project files as-is, which is enough for the preview to render. */
async function servePreview(ticket: string, rel: string[]): Promise<Response> {
  const entry = decodeTicket(ticket);
  if (!entry) return error(currentDemoLocale() === "zh" ? "ticket 无效或已过期" : "ticket is invalid or expired", 403);
  const entryDir = entry.includes("/") ? entry.slice(0, entry.lastIndexOf("/")) : "/";
  let target = normalizePath(rel.length ? `${entryDir}/${rel.join("/")}` : entry);
  if (target !== PROJECT_ROOT && !target.startsWith(`${PROJECT_ROOT}/`)) {
    return error("Escapes the preview namespace", 403);
  }
  let found = await lookup(target);
  if (found?.kind === "dir") {
    target = normalizePath(`${target}/index.html`);
    found = await lookup(target);
  }
  if (!found || found.kind !== "file") return error(currentDemoLocale() === "zh" ? "文件不存在" : "file not found", 404);
  if (isBinaryPath(target)) {
    const asset = assetUrl(found.file);
    return asset ? getRealFetch()(asset) : error("file not found", 404);
  }
  const text = await readFileText(found.file);
  return new Response(text, { headers: { "content-type": previewMime(target), "cache-control": "no-store" } });
}

const editorPrefs: Record<string, unknown> = {};

export async function editorRoute(request: MockRequest): Promise<Response> {
  const parts = request.segments.slice(3);
  // GET /preview/<ticket>/<rel…>: the HTML preview iframe and every resource it
  // loads relative to the entry document.
  if (parts[0] === "preview" && request.method === "GET") {
    return servePreview(parts[1] ?? "", parts.slice(2));
  }
  // POST /api/extensions/aiti-editor/ticket {filePath}
  if (parts[0] === "ticket" && request.method === "POST") {
    const body = await request.json<{ filePath?: string }>();
    if (!body.filePath) return error("filePath is required", 400);
    // Existence only: binary documents (docx/xlsx/…) must never be decoded as text.
    const found = await lookup(body.filePath);
    if (!found || found.kind !== "file") return error(currentDemoLocale() === "zh" ? "路径不在白名单内" : "path not in the allowed list", 400);
    return json({ ok: true, ticket: encodeTicket(body.filePath), expiresIn: 3600 });
  }
  // Panel-level endpoints that are not ticket-scoped.
  if (parts[0] === "prefs") {
    if (request.method === "PUT") {
      const body = await request.json<Record<string, unknown>>().catch(() => ({} as Record<string, unknown>));
      Object.assign(editorPrefs, body && typeof body === "object" ? body : {});
    }
    return json({ ok: true, prefs: editorPrefs });
  }
  if (parts[0] === "ocr") {
    if (parts[1] === "status" && request.method === "GET") {
      return json({ ok: true, available: false, provider: "none", langs: [], mcpConfigured: false, maxBytes: 0, degraded: "static demo" });
    }
    if (parts[1] === "install" && request.method === "POST") {
      const body = "{\"type\":\"log\",\"message\":\"OCR install is not available in the static demo\"}\n{\"type\":\"done\",\"ok\":false,\"error\":\"static demo\"}\n";
      return new Response(body, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
    }
    if (request.method === "POST") return json({ ok: false, error: "OCR is not available in the static demo" });
    return json({ ok: false, error: "not found" }, 404);
  }
  if (parts[0] === "session-files") {
    if (request.method === "POST") return json({ ok: true });
    return json({ ok: true, files: [], sessionId: request.query("sessionId") || "demo" });
  }
  if (["cache-write", "cache-delete", "watch-stop", "notes", "save", "convert-saveas", "save-binary", "fetch-image", "rename", "move", "archive-extract"].includes(parts[0] || "")) {
    if (parts[0] === "notes" && parts[1] !== "save" && request.method === "GET") return json({ ok: true, notes: [] });
    if (parts[0] === "move") {
      const body = await request.json<{ filePath?: string; targetDir?: string }>().catch(() => ({} as { filePath?: string; targetDir?: string }));
      const name = String(body.filePath || "").split("/").pop() || "file";
      return json({ ok: true, path: `${String(body.targetDir || "/Users/demo").replace(/\/+$/, "")}/${name}` });
    }
    return json({ ok: true });
  }
  const ticketPath = parts[0] === "t" ? decodeTicket(parts[1] ?? "") : null;
  if (!ticketPath) return error(currentDemoLocale() === "zh" ? "ticket 无效或已过期" : "invalid or expired ticket", 403);
  const endpoint = parts[2];
  if (endpoint === "stat") {
    const found = await lookup(ticketPath);
    if (!found || found.kind !== "file") return error(currentDemoLocale() === "zh" ? "文件不存在" : "file not found", 404);
    return json({ ok: true, mtimeMs: 0, size: found.file.size });
  }
  if (endpoint === "file") {
    const override = overrides.get(ticketPath);
    if (override !== undefined) {
      return new Response(override, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
    }
    const found = await lookup(ticketPath);
    if (!found || found.kind !== "file") return error(currentDemoLocale() === "zh" ? "文件不存在" : "file not found", 404);
    if (isBinaryPath(ticketPath)) {
      // Office viewers read raw bytes: serve the snapshot asset untouched.
      const asset = assetUrl(found.file);
      return asset ? getRealFetch()(asset) : error("file not found", 404);
    }
    return new Response(await readFileText(found.file), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  }
  if (endpoint === "raw") {
    const content = (overrides.get(ticketPath) ?? await readProjectFile(ticketPath));
    if (content === null) return error(currentDemoLocale() === "zh" ? "文件不存在" : "file not found", 404);
    return json({ ok: true, content, encoding: "utf-8", hasBOM: false });
  }
  if (endpoint === "git-changes") {
    const projectRelative = ticketPath.startsWith("/Users/demo/code/pi-web/") ? ticketPath.slice("/Users/demo/code/pi-web/".length) : null;
    const changed = projectRelative ? ["README.md", "docs/guide.md", "src/format-duration.ts"].includes(projectRelative) : false;
    return json({ ok: true, isRepo: true, changed, status: changed ? "M" : null, adds: null, dels: null, worktreeEol: "lf" });
  }
  if (endpoint === "git-base") {
    // gitHasDelta only turns on when changed/dirty; return a real baseline so
    // the ⇋ HEAD diff view works. Baseline = the file from the snapshot
    // manifest (before in-memory edits), matching the "snapshot vs edit" model.
    const original = (await readProjectFile(ticketPath)) ?? "";
    return json({
      ok: true,
      original,
      base: "HEAD",
      hasBaseline: true,
      baselineEol: "lf",
      baselineBytes: original.length,
      baselineLines: original ? original.split("\n").length - (original.endsWith("\n") ? 1 : 0) : 0,
    });
  }
  if (endpoint === "save" && request.method === "POST") {
    const body = await request.json<{ content?: string; filePath?: string }>();
    if (typeof body.content !== "string") return error("content is required", 400);
    overrides.set(body.filePath ?? ticketPath, body.content);
    return json({ ok: true, mtimeMs: Date.now(), size: body.content.length });
  }
  if (endpoint === "prefs") {
    return json({ ok: true, prefs: {} });
  }
  if (endpoint === "siblings") {
    return json({ ok: true, files: [] });
  }
  if (endpoint === "ts-siblings") {
    return json({ ok: true, files: [] });
  }
  if (endpoint === "cache-read") {
    return json({ ok: true, content: overrides.get(ticketPath) ?? "", original: await readProjectFile(ticketPath) ?? "", strategy: "content" });
  }
  if (endpoint === "text-window") {
    const content = overrides.get(ticketPath) ?? await readProjectFile(ticketPath) ?? "";
    const offset = Number(request.query("offset")) || 0;
    const max = Number(request.query("maxBytes")) || 200_000;
    return json({ ok: true, content: content.slice(offset, offset + max), startOffset: offset, nextOffset: Math.min(content.length, offset + max), lines: content.slice(offset, offset + max).split("\n").length, eof: offset + max >= content.length });
  }
  if (endpoint === "line-count") {
    const content = overrides.get(ticketPath) ?? await readProjectFile(ticketPath) ?? "";
    return json({ ok: true, lines: content ? content.split("\n").length : 0 });
  }
  if (endpoint === "doc-pdf") {
    return error("PDF export is not available in the static demo", 404);
  }
  return json({ ok: true });
}
