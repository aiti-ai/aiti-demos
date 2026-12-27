/**
 * aiti-ppt in-browser mock: deck library, lazy per-slide reads, in-memory editing,
 * simulated export/download, narration/audio and workspace list.
 *
 * The sample deck is a snapshot of aiti-ai's skills/ppt-deck/demo/slides.html
 * (mock/data/ppt-deck.json). Responses follow the real extension API shapes so
 * the panel's lazy paging/edit/present flows work against the static demo.
 */
import type { MockEventSource } from "./event-source";
import type { MockRequest } from "./http";
import { json } from "./http";

interface DeckState {
  path: string;
  html: string;
  mtimeMs: number;
}

interface SlidePart {
  html: string;
  notes: string;
}

interface DeckParts {
  slides: SlidePart[];
  prefix: string;
  suffix: string;
  narration: Record<string, unknown> | null;
}

interface PptState {
  workspaces: string[];
  decks: Map<string, DeckState>;
  artifacts: Map<string, { name: string; bytes: Uint8Array }>;
  seq: number;
  demoHtml: string;

}

const DEMO_WORKSPACE = "/Users/demo/code/pi-web";
const ALT_WORKSPACE = "/Users/demo/code/aiti-ai";
const NARRATION_RE = /<script[^>]*id=["']aiti-ppt-narration["'][^>]*>([\s\S]*?)<\/script>/i;

const SECOND_DECK = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Inter, "Segoe UI", Arial, sans-serif; }
  .slide { width: 1920px; height: 1080px; position: relative; overflow: hidden; padding: 120px; background: #fff; color: #172033; }
  .cover { background: #0f172a; color: #f8fafc; display: flex; flex-direction: column; justify-content: center; }
  .cover h1 { font-size: 112px; line-height: 1.1; }
  .cover p { font-size: 40px; color: #94a3b8; margin-top: 36px; }
  h2 { font-size: 72px; color: #1d4ed8; margin-bottom: 56px; }
  li { font-size: 46px; line-height: 1.7; margin-left: 56px; }
</style>
</head>
<body>
  <section class="slide cover" data-pptx-notes="Opening: product launch overview"><h1>Product Launch</h1><p>HTML deck → editable PPTX</p></section>
  <section class="slide" data-pptx-notes="Three highlights"><h2>Highlights</h2><ul><li>Static demo data</li><li>Real deck preview</li><li>Simulated PPTX export</li></ul></section>
  <section class="slide" data-pptx-notes="Closing"><h2>Next steps</h2><ul><li>Open the deck library</li><li>Edit a slide source</li><li>Export a sample file</li></ul></section>
</body>
</html>`;

let statePromise: Promise<PptState> | null = null;

function decodeEntities(text: string): string {
  return String(text || "")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function stripTags(html: string): string {
  return decodeEntities(String(html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}

function slideRegex(): RegExp {
  return /<section\b[^>]*class=["'][^"']*\bslide\b[^"']*["'][^>]*>[\s\S]*?<\/section>/gi;
}

function parseDeckHtml(html: string): DeckParts {
  const slides: SlidePart[] = [];
  const re = slideRegex();
  let match: RegExpExecArray | null;
  let first = html.length;
  let lastEnd = 0;
  while ((match = re.exec(html))) {
    if (first === html.length) first = match.index;
    lastEnd = re.lastIndex;
    const body = match[0];
    const openEnd = body.indexOf(">");
    const openTag = openEnd >= 0 ? body.slice(0, openEnd + 1) : "";
    const notesMatch = /data-pptx-notes=["']([^"']*)["']/i.exec(openTag);
    slides.push({ html: body, notes: notesMatch ? decodeEntities(notesMatch[1]) : "" });
  }
  const narrationMatch = NARRATION_RE.exec(html);
  let narration: Record<string, unknown> | null = null;
  if (narrationMatch) {
    try { narration = JSON.parse(narrationMatch[1]) as Record<string, unknown>; } catch { narration = null; }
  }
  if (!slides.length) return { slides: [], prefix: "", suffix: "", narration };
  return {
    slides,
    prefix: html.slice(0, first),
    suffix: html.slice(lastEnd),
    narration,
  };
}

function slideBrief(html: string): string {
  const text = stripTags(html);
  return text.slice(0, 400);
}

function manifestOf(deck: DeckState): Record<string, unknown> {
  const parts = parseDeckHtml(deck.html);
  return {
    ok: true,
    path: deck.path,
    bytes: new TextEncoder().encode(deck.html).length,
    mtimeMs: deck.mtimeMs,
    slideCount: parts.slides.length,
    notes: parts.slides.map((s) => s.notes || ""),
    textBriefs: parts.slides.map((s) => slideBrief(s.html)),
    narration: parts.narration,
    hasVars: false,
    indexMs: 1,
  };
}

function writeNarration(html: string, narration: Record<string, unknown>): string {
  const block = `<script type="application/json" id="aiti-ppt-narration">\n${JSON.stringify(narration, null, 2)}\n</script>`;
  if (NARRATION_RE.test(html)) return html.replace(NARRATION_RE, block);
  if (/<\/body>/i.test(html)) return html.replace(/<\/body>/i, `${block}\n</body>`);
  return `${html}\n${block}`;
}

function slugify(value: string): string {
  return String(value || "deck").replace(/\.ppt\.html$/i, "").replace(/\.html?$/i, "").replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "deck";
}

function tinyWav(): Uint8Array {
  const samples = 800;
  const dataLen = samples;
  const buffer = new Uint8Array(44 + dataLen);
  const write = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) buffer[offset + i] = text.charCodeAt(i);
  };
  const u32 = (offset: number, v: number) => {
    buffer[offset] = v & 0xff; buffer[offset + 1] = (v >>> 8) & 0xff; buffer[offset + 2] = (v >>> 16) & 0xff; buffer[offset + 3] = (v >>> 24) & 0xff;
  };
  const u16 = (offset: number, v: number) => { buffer[offset] = v & 0xff; buffer[offset + 1] = (v >>> 8) & 0xff; };
  write(0, "RIFF"); u32(4, 36 + dataLen); write(8, "WAVE"); write(12, "fmt "); u32(16, 16);
  u16(20, 1); u16(22, 1); u32(24, 8000); u32(28, 8000); u16(32, 1); u16(34, 8);
  write(36, "data"); u32(40, dataLen);
  for (let i = 0; i < dataLen; i += 1) buffer[44 + i] = 128;
  return buffer;
}

function textBytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

function zipOne(name: string, text: string): Uint8Array {
  const nameBytes = textBytes(name);
  const data = textBytes(text);
  const out: number[] = [];
  const u16 = (v: number) => out.push(v & 0xff, (v >>> 8) & 0xff);
  const u32 = (v: number) => out.push(v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff);
  let crc = 0xffffffff;
  for (const b of data) {
    crc ^= b;
    for (let j = 0; j < 8; j += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  crc = (crc ^ 0xffffffff) >>> 0;
  const localStart = out.length;
  u32(0x04034b50); u16(20); u16(0); u16(0); u16(0); u16(0); u32(crc); u32(data.length); u32(data.length); u16(nameBytes.length); u16(0);
  for (const b of nameBytes) out.push(b);
  for (const b of data) out.push(b);
  const centralStart = out.length;
  u32(0x02014b50); u16(20); u16(20); u16(0); u16(0); u16(0); u16(0); u32(crc); u32(data.length); u32(data.length);
  u16(nameBytes.length); u16(0); u16(0); u16(0); u16(0); u32(0); u32(localStart);
  for (const b of nameBytes) out.push(b);
  const centralSize = out.length - centralStart;
  u32(0x06054b50); u16(0); u16(0); u16(1); u16(1); u32(centralSize); u32(centralStart); u16(0);
  return new Uint8Array(out);
}

async function loadState(): Promise<PptState> {
  if (!statePromise) {
    statePromise = import("./data/ppt-deck.json").then((mod) => {
      const demoHtml = String((mod as unknown as { default: { html: string } }).default.html || "");
      const decks = new Map<string, DeckState>();
      const now = Date.UTC(2026, 11, 26, 12, 0, 0);
      decks.set(`${DEMO_WORKSPACE}/ai-html-ppt-pipeline.ppt.html`, { path: `${DEMO_WORKSPACE}/ai-html-ppt-pipeline.ppt.html`, html: demoHtml, mtimeMs: now });
      decks.set(`${DEMO_WORKSPACE}/product-launch.ppt.html`, { path: `${DEMO_WORKSPACE}/product-launch.ppt.html`, html: SECOND_DECK, mtimeMs: now - 3600_000 });
      decks.set(`${ALT_WORKSPACE}/feature-tour.ppt.html`, { path: `${ALT_WORKSPACE}/feature-tour.ppt.html`, html: demoHtml, mtimeMs: now - 7200_000 });
      return {
        workspaces: [DEMO_WORKSPACE, ALT_WORKSPACE],
        decks,
        artifacts: new Map(),
        seq: 1,
        demoHtml,
      } satisfies PptState;
    });
  }
  return statePromise;
}

/** SSE initial frame for /deck/events (real extension pushes fs.watch metadata). */
export function attachPptDeckStream(source: MockEventSource): () => void {
  void loadState().then((state) => {
    const deck = [...state.decks.values()][0];
    const manifest = deck ? manifestOf(deck) : null;
    if (manifest) source.send({ ok: true, mtimeMs: manifest.mtimeMs, bytes: manifest.bytes, slideCount: manifest.slideCount });
  });
  return () => { /* one-shot frame: nothing to clean up */ };
}

function decksInWorkspace(state: PptState, dir: string): Array<Record<string, unknown>> {
  const prefix = dir.replace(/\/+$/, "") + "/";
  const out: Array<Record<string, unknown>> = [];
  for (const deck of state.decks.values()) {
    if (!deck.path.startsWith(prefix)) continue;
    if (deck.path.slice(prefix.length).includes("/")) continue;
    const parts = parseDeckHtml(deck.html);
    out.push({
      path: deck.path,
      name: deck.path.split("/").pop() || deck.path,
      dir: dir.replace(/\/+$/, ""),
      size: new TextEncoder().encode(deck.html).length,
      mtime: deck.mtimeMs,
      slides: parts.slides.length,
      narration: Boolean(parts.narration),
      audio: Boolean(parts.narration && JSON.stringify(parts.narration).includes("audio")),
    });
  }
  return out.sort((a, b) => Number(b.mtime) - Number(a.mtime));
}

function uniqueDeckPath(state: PptState, dir: string, name?: string): string {
  const stem = slugify(name || `deck-${Date.now().toString(36)}`);
  let path = `${dir.replace(/\/+$/, "")}/${stem}.ppt.html`;
  let n = 2;
  while (state.decks.has(path)) path = `${dir.replace(/\/+$/, "")}/${stem}-${n++}.ppt.html`;
  return path;
}

export async function pptRoute(request: MockRequest): Promise<Response | null> {
  const parts = request.segments.slice(3);
  const route = parts.join("/");
  const method = request.method;
  const state = await loadState();
  const readBody = async <T extends Record<string, unknown>>(): Promise<T> => {
    try { return await request.json<T>(); } catch { return {} as T; }
  };
  const deckOf = (path: string): DeckState | null => state.decks.get(path) || null;

  if (route === "status" && method === "GET") {
    return json({
      ok: true,
      skill: { dir: "/Users/demo/.pi/agent/skills/ppt-deck", source: "static demo" },
      versions: { domToPptx: "9.0.0", pptxgenjs: "3.12.0", puppeteer: "24.0.0" },
      node: "v24.11.1",
      cwd: DEMO_WORKSPACE,
    });
  }
  if (route === "demo" && method === "GET") return json({ ok: true, html: state.demoHtml });
  if (route === "capabilities" && method === "GET") {
    return json({ ok: true, toolkit: true, tts: true, asr: true, chrome: true, ffmpeg: true, videoStudio: true, edgeone: false, gh: true });
  }

  // ---- workspace list ----
  if (route === "workspaces/list" && method === "POST") {
    const body = await readBody<{ current?: unknown }>();
    const current = typeof body.current === "string" && body.current.startsWith("/") ? body.current : "";
    const dirs = [...new Set([...(current ? [current] : []), ...state.workspaces])];
    return json({ ok: true, dirs });
  }
  if (route === "workspaces" && method === "POST") {
    const body = await readBody<{ dir?: unknown }>();
    const dir = typeof body.dir === "string" ? body.dir.trim() : "";
    if (!dir.startsWith("/")) return json({ ok: false, error: "absolute dir required" }, 400);
    state.workspaces = [dir, ...state.workspaces.filter((d) => d !== dir)];
    return json({ ok: true, dirs: state.workspaces });
  }
  if (route === "workspaces/remove" && method === "POST") {
    const body = await readBody<{ dir?: unknown }>();
    const dir = String(body.dir || "");
    state.workspaces = state.workspaces.filter((d) => d !== dir);
    return json({ ok: true, dirs: state.workspaces });
  }
  if (route === "library" && method === "POST") {
    const body = await readBody<{ dir?: unknown }>();
    const dir = String(body.dir || "");
    if (!dir.startsWith("/")) return json({ ok: false, error: "absolute dir required" }, 400);
    return json({ ok: true, dir, decks: decksInWorkspace(state, dir) });
  }

  // ---- deck CRUD / lazy chunk endpoints ----
  if (route === "deck" && method === "POST") {
    const body = await readBody<{ html?: unknown; cwd?: unknown; name?: unknown }>();
    const html = typeof body.html === "string" ? body.html : "";
    const cwd = typeof body.cwd === "string" && body.cwd.startsWith("/") ? body.cwd : state.workspaces[0];
    if (!html.trim()) return json({ ok: false, error: "html is required" }, 400);
    const path = uniqueDeckPath(state, cwd, typeof body.name === "string" ? body.name : "");
    state.decks.set(path, { path, html, mtimeMs: Date.now() });
    if (!state.workspaces.includes(cwd)) state.workspaces = [cwd, ...state.workspaces];
    return json({ ok: true, path });
  }
  if (route === "deck" && method === "PUT") {
    const body = await readBody<{ path?: unknown; html?: unknown }>();
    const path = String(body.path || "");
    const deck = deckOf(path);
    if (!deck) return json({ ok: false, error: "not found" }, 404);
    if (typeof body.html !== "string") return json({ ok: false, error: "html is required" }, 400);
    deck.html = body.html;
    deck.mtimeMs = Date.now();
    return json({ ok: true, path, mtime: deck.mtimeMs });
  }
  if (route === "deck/read" && method === "POST") {
    const body = await readBody<{ path?: unknown }>();
    const deck = deckOf(String(body.path || ""));
    if (!deck) return json({ ok: false, error: "not found" }, 404);
    return json({ ok: true, path: deck.path, html: deck.html, mtime: deck.mtimeMs });
  }
  if (route === "deck/manifest" && method === "POST") {
    const body = await readBody<{ path?: unknown }>();
    const deck = deckOf(String(body.path || ""));
    if (!deck) return json({ ok: false, error: "not found" }, 404);
    return json(manifestOf(deck));
  }
  if (route === "deck/slides" && method === "POST") {
    const body = await readBody<{ path?: unknown; from?: unknown; count?: unknown; indices?: unknown; lite?: unknown; withChrome?: unknown }>();
    const deck = deckOf(String(body.path || ""));
    if (!deck) return json({ ok: false, error: "not found" }, 404);
    const parts = parseDeckHtml(deck.html);
    const total = parts.slides.length;
    let indices: number[];
    if (Array.isArray(body.indices)) {
      indices = [...new Set(body.indices.map((v) => Number(v)).filter((v) => Number.isInteger(v) && v >= 0 && v < total))].sort((a, b) => a - b).slice(0, 64);
    } else {
      const from = Math.max(0, Math.min(total, Number.isFinite(Number(body.from)) ? Math.floor(Number(body.from)) : 0));
      const count = Math.max(1, Math.min(8, Number.isFinite(Number(body.count)) ? Math.floor(Number(body.count)) : 3));
      indices = Array.from({ length: Math.max(0, Math.min(count, total - from)) }, (_, k) => from + k);
    }
    const lite = body.lite === true;
    const slides = indices.map((i) => ({
      i,
      html: lite ? parts.slides[i].html.replace(/data:[a-zA-Z0-9.+-]+\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+/g, "") : parts.slides[i].html,
      notes: parts.slides[i].notes || "",
    }));
    const withChrome = body.withChrome !== false && !lite && !Array.isArray(body.indices);
    const bytes = new TextEncoder().encode(deck.html).length;
    return json({
      ok: true, path: deck.path, bytes, mtimeMs: deck.mtimeMs, slideCount: total, slides,
      ...(withChrome ? { prefix: parts.prefix, suffix: parts.suffix } : {}),
    });
  }
  if (route === "deck/slide-raw" && method === "POST") {
    const body = await readBody<{ path?: unknown; index?: unknown }>();
    const deck = deckOf(String(body.path || ""));
    if (!deck) return json({ ok: false, error: "not found" }, 404);
    const parts = parseDeckHtml(deck.html);
    const index = Number(body.index);
    if (!Number.isInteger(index) || index < 0 || index >= parts.slides.length) return json({ ok: false, error: "slide index out of range" }, 400);
    return json({ ok: true, index, html: parts.slides[index].html, slideCount: parts.slides.length, mtimeMs: deck.mtimeMs });
  }
  if (route === "deck/slide" && method === "POST") {
    const body = await readBody<{ path?: unknown; index?: unknown; html?: unknown }>();
    const deck = deckOf(String(body.path || ""));
    if (!deck) return json({ ok: false, error: "not found" }, 404);
    const index = Number(body.index);
    const html = typeof body.html === "string" ? body.html : "";
    if (!html.trim()) return json({ ok: false, error: "html is required" }, 400);
    let i = -1;
    const re = slideRegex();
    const next = deck.html.replace(re, (match) => {
      i += 1;
      return i === index ? html : match;
    });
    const parts = parseDeckHtml(deck.html);
    if (!Number.isInteger(index) || index < 0 || index >= parts.slides.length) return json({ ok: false, error: "slide index out of range" }, 400);
    void next;
    // Rebuild with the replaced span using the indexed regex pass.
    let cursor = 0;
    let out = "";
    let k = 0;
    const re2 = slideRegex();
    let m: RegExpExecArray | null;
    while ((m = re2.exec(deck.html))) {
      out += deck.html.slice(cursor, m.index);
      out += k === index ? html : m[0];
      cursor = re2.lastIndex;
      k += 1;
    }
    out += deck.html.slice(cursor);
    deck.html = out;
    deck.mtimeMs = Date.now();
    const updated = parseDeckHtml(deck.html);
    return json({ ok: true, path: deck.path, index, mtimeMs: deck.mtimeMs, bytes: new TextEncoder().encode(deck.html).length, slideCount: updated.slides.length });
  }
  if (route === "deck/asset" && method === "POST") return json({ ok: false, error: "asset not found" }, 404);
  if (route === "deck/narration" && method === "POST") {
    const body = await readBody<{ path?: unknown; narration?: unknown }>();
    const deck = deckOf(String(body.path || ""));
    if (!deck) return json({ ok: false, error: "not found" }, 404);
    if (!body.narration || typeof body.narration !== "object") return json({ ok: false, error: "narration object is required" }, 400);
    deck.html = writeNarration(deck.html, body.narration as Record<string, unknown>);
    deck.mtimeMs = Date.now();
    return json({ ok: true, path: deck.path, mtimeMs: deck.mtimeMs, narration: body.narration });
  }
  if (route === "deck/watch-token" && method === "POST") {
    const body = await readBody<{ path?: unknown }>();
    const deck = deckOf(String(body.path || ""));
    if (!deck) return json({ ok: false, error: "not found" }, 404);
    return json({ ok: true, token: `demo-${encodeURIComponent(deck.path).slice(-12)}` });
  }
  if (route === "deck/events" && method === "GET") {
    return json({ ok: false, error: "use EventSource" }, 404);
  }

  // ---- export / import / download ----
  if (route === "export" && method === "POST") {
    const body = await readBody<{ html?: unknown; deckPath?: unknown; mode?: unknown }>();
    const deckPath = typeof body.deckPath === "string" ? body.deckPath : "";
    const html = typeof body.html === "string" ? body.html.slice(0, 200) : "";
    const deck = deckPath ? deckOf(deckPath) : null;
    if (!deck && !html) return json({ ok: false, error: "html or deckPath is required" }, 400);
    const parts = deck ? parseDeckHtml(deck.html) : parseDeckHtml(String(body.html || ""));
    const slideCount = parts.slides.length || 1;
    const id = `aiti-ppt-demo${state.seq++}`;
    const name = `deck-demo-${id.slice(-4)}.pptx`;
    const bytes = zipOne("ppt/presentation.xml", `<?xml version="1.0" encoding="UTF-8"?><presentation slides="${slideCount}" mode="${String(body.mode || "editable")}"/>`);
    state.artifacts.set(id, { name, bytes });
    return json({
      ok: true, id, name, size: bytes.length,
      summary: { slides: slideCount, textRuns: slideCount * 8, pictures: 2, tables: 1, mediaBytes: 0, durationMs: 420, mode: body.mode === "image" ? "image" : "editable" },
      skill: "static demo",
      ...(deck ? { savedPath: deck.path.replace(/\.ppt\.html$/i, ".pptx") } : {}),
    });
  }
  if (route === "export-batch" && method === "POST") {
    const body = await readBody<{ deckPaths?: unknown }>();
    const list = Array.isArray(body.deckPaths) ? body.deckPaths.map(String).filter((p) => state.decks.has(p)) : [];
    if (!list.length) return json({ ok: false, error: "deckPaths required" }, 400);
    const results = list.map((path) => {
      const deck = deckOf(path)!;
      const parts = parseDeckHtml(deck.html);
      return { path, ok: true, output: path.replace(/\.ppt\.html$/i, ".pptx"), summary: { slides: parts.slides.length, durationMs: 320, mode: "editable" } };
    });
    return json({ ok: true, results });
  }
  if (route === "download/1" || (parts[0] === "download" && parts.length === 2)) {
    const id = String(parts[1] || "");
    const artifact = state.artifacts.get(id);
    if (!artifact) return json({ ok: false, error: "artifact expired or missing; export again" }, 404);
    return new Response(artifact.bytes as unknown as BodyInit, {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "content-disposition": `attachment; filename="${artifact.name}"`,
        "cache-control": "no-store",
      },
    });
  }
  if (route === "source" && method === "POST") {
    const body = await readBody<{ deckPath?: unknown }>();
    const deckPath = String(body.deckPath || "");
    if (!deckOf(deckPath)) return json({ ok: false, error: "valid deckPath is required" }, 400);
    return json({ ok: true, path: deckPath.replace(/\.ppt\.html$/i, ".source.pptx") });
  }
  if (route === "import" && method === "POST") {
    const body = await readBody<{ name?: unknown; cwd?: unknown }>();
    const cwd = typeof body.cwd === "string" && body.cwd.startsWith("/") ? body.cwd : state.workspaces[0];
    const path = uniqueDeckPath(state, cwd, `${slugify(String(body.name || "imported"))}-imported`);
    const html = state.demoHtml;
    state.decks.set(path, { path, html, mtimeMs: Date.now() });
    const manifest = manifestOf(state.decks.get(path)!);
    return json({
      ok: true, path, name: String(body.name || "imported.pptx"),
      summary: { slides: manifest.slideCount, textRuns: 32, durationMs: 380, mode: "editable" },
      manifest: { path, bytes: manifest.bytes, mtimeMs: manifest.mtimeMs, slideCount: manifest.slideCount, notes: manifest.notes, textBriefs: manifest.textBriefs, narration: manifest.narration },
    });
  }

  // ---- voices / TTS / narration / audio / ASR ----
  if (route === "voices" && method === "GET") {
    return json({ ok: true, engine: "edge", voices: [
      { id: "zh-CN-XiaoxiaoNeural", label: "Xiaoxiao · zh-CN", sample: "" },
      { id: "zh-CN-YunxiNeural", label: "Yunxi · zh-CN", sample: "" },
      { id: "en-US-AriaNeural", label: "Aria · en-US", sample: "" },
    ] });
  }
  if (route === "tts" && method === "POST") {
    const body = await readBody<{ text?: unknown }>();
    if (!String(body.text || "").trim()) return json({ ok: false, error: "text is required" }, 400);
    return new Response(tinyWav() as unknown as BodyInit, { headers: { "content-type": "audio/wav", "x-tts-engine": "edge", "cache-control": "no-store" } });
  }
  if (route === "narration/ai" && method === "POST") {
    const body = await readBody<{ slides?: unknown }>();
    const slides = Array.isArray(body.slides) ? body.slides as Array<Record<string, unknown>> : [];
    if (!slides.length) return json({ ok: false, error: "slides is required" }, 400);
    const out = slides.map((slide, index) => {
      const title = String(slide.title || "");
      const bullets = Array.isArray(slide.bullets) ? slide.bullets.map(String).filter(Boolean).slice(0, 3) : [];
      const paragraphs = Array.isArray(slide.paragraphs) ? slide.paragraphs.map(String).filter(Boolean).slice(0, 2) : [];
      const text = bullets.length
        ? `${title || "This slide"} covers ${bullets.join(", ")}.`.slice(0, 180)
        : `${title || "This slide"}: ${paragraphs.join(" ")}`.slice(0, 180) || `Demo narration for slide ${index + 1}.`;
      return { index: Number.isFinite(Number(slide.index)) ? Number(slide.index) : index + 1, text };
    });
    return json({ ok: true, slides: out, provider: "demo", model: "demo-narrator" });
  }
  if (route === "audio" && method === "POST") {
    const body = await readBody<{ deckPath?: unknown }>();
    const deckPath = String(body.deckPath || "");
    if (!deckOf(deckPath)) return json({ ok: false, error: "valid deckPath is required" }, 400);
    return json({ ok: true, rel: `${slugify(deckPath.split("/").pop() || "deck")}.ppt.assets/narration-demo.wav` });
  }
  if (route === "audio/read" && method === "POST") {
    return new Response(tinyWav() as unknown as BodyInit, { headers: { "content-type": "audio/wav", "cache-control": "no-store" } });
  }
  if (route === "asr" && method === "POST") {
    return json({ ok: true, text: "This is a transcribed narration line from the static demo.", provider: "demo", label: "Demo ASR" });
  }
  if (route === "video" && method === "POST") {
    const body = await readBody<{ deckPath?: unknown }>();
    const deckPath = String(body.deckPath || "");
    const deck = deckOf(deckPath);
    if (!deck) return json({ ok: false, error: "valid deckPath is required" }, 400);
    const parts = parseDeckHtml(deck.html);
    return json({ ok: true, video: deckPath.replace(/\.ppt\.html$/i, ".mp4"), summary: { deck: deckPath, slides: parts.slides.length, durationMs: 8400, videoStudio: "simulated" } });
  }
  if (route === "publish" && method === "POST") {
    const body = await readBody<{ deckPath?: unknown; target?: unknown; deploy?: unknown }>();
    const deckPath = String(body.deckPath || "");
    if (!deckOf(deckPath)) return json({ ok: false, error: "valid deckPath is required" }, 400);
    const target = body.target === "github-pages" || body.target === "edgeone" ? body.target : "local";
    return json({
      ok: true,
      dir: `${deckPath.replace(/\.ppt\.html$/i, "")}-publish-demo`,
      target,
      deployed: false,
      log: "Static demo: publishing simulated; no files were uploaded.",
    });
  }

  return null;
}

