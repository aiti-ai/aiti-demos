/**
 * Hand-written mocks for extension feature panels whose owner APIs are not in
 * the recorded replay tables, so the panel would otherwise stay empty in the
 * static demo. Every value is fictional and sanitized: demo paths only, no real
 * host paths, keys or internal hosts.
 */
import { type MockRequest, json } from "./http";
import { currentDemoLocale } from "./locale";

const DEMO_HOME = "/Users/demo";

/** Page identity the demo workbench advertises in the pair device list (and the
 *  page identity seeded onto window.__aitiBridgeIdentity by mock/install.ts). */
const DEMO_PAGE_INSTANCE_ID = "ai-demo0host";
const DEMO_PAGE_ID = `${DEMO_PAGE_INSTANCE_ID}/host`;

type PairFileMeta = { fileId: string; name: string; size: number; mime: string };

type PairInboxEntry = {
  id: string;
  type: "text" | "file";
  from: { id: string; kind: string; name: string };
  to: string;
  text?: string;
  file?: PairFileMeta;
  ts: number;
  notify?: boolean;
};

/** Static demo file id for every pair upload. It is also the fixture filename:
 *  the bubble's download link navigates to .../bridge/pair/file/<fileId>, which
 *  scripts/build-seo.mjs backs with a static copy of fixtures/pair-handoff.txt. */
const PAIR_DEMO_FILE_ID = "pair-handoff.txt";

/** In-flight uploads keyed by fileId. The demo never stores uploaded bytes; it
 *  only counts them so chunk/complete follow the real bridge protocol. */
type PairUploadState = { pageId: string; to: string; name: string; size: number; mime: string; received: number };
const pairUploads = new Map<string, PairUploadState>();

/** Byte length of a mock request body: chunk uploads are Blobs (see pair-client
 *  sendFile) while JSON bodies are strings. MockRequest keeps its raw body
 *  private, so read it from the runtime field without re-parsing the Blob. */
async function pairBodyBytes(request: MockRequest): Promise<number> {
  const raw = (request as unknown as { rawBody?: BodyInit | null }).rawBody;
  if (!raw) return 0;
  if (typeof raw === "string") return new TextEncoder().encode(raw).byteLength;
  if (raw instanceof Blob) return (await raw.arrayBuffer()).byteLength;
  if (raw instanceof ArrayBuffer) return raw.byteLength;
  if (ArrayBuffer.isView(raw)) return raw.byteLength;
  if (raw instanceof URLSearchParams) return new TextEncoder().encode(raw.toString()).byteLength;
  return 0;
}

/** The three canned messages every visit starts with, localized per request. */
function pairSeedMessages(zh: boolean): PairInboxEntry[] {
  return [
    { id: "m_demo_01", type: "text", from: { id: "ai-phone72/host", kind: "page", name: "Pixel 9 · Chrome" }, to: "all", text: zh ? "手机端连上了，截图准备好就发过来。" : "Phone is connected; send the screenshot when it is ready.", ts: Date.UTC(2026, 11, 19, 2, 40) },
    { id: "m_demo_02", type: "text", from: { id: "agent-zcode-docs", kind: "agent", name: "zcode · docs" }, to: DEMO_PAGE_ID, text: zh ? "docs 构建已通过：367 页，0 个死链。" : "Docs build passed: 367 pages, 0 dead links.", ts: Date.UTC(2026, 11, 19, 2, 42) },
    { id: "m_demo_03", type: "text", from: { id: DEMO_PAGE_ID, kind: "page", name: zh ? "工作台（本页）" : "Workbench (this page)" }, to: "all", text: zh ? "图片门禁也绿了，中英各一对。" : "Image gate is green too, one zh/en pair each.", ts: Date.UTC(2026, 11, 19, 2, 44) },
  ];
}

/** Messages sent from this demo page in the current tab. In-memory only: a page
 *  reload resets the inbox, mirroring the real bridge's volatile page inbox. */
const pairSentMessages: PairInboxEntry[] = [];

const ACP_AGENTS = [
  { name: "claude-code", bin: "claude-code-acp", args: [], agentKey: "claude", registered: true },
  { name: "gemini-cli", bin: "gemini", args: ["--experimental-acp"], agentKey: "gemini", registered: true },
  { name: "qwen-code", bin: "qwen", args: ["--acp"], agentKey: "qwen", registered: true },
  { name: "codex-acp", bin: "codex-acp", args: [], registered: false },
];

const GLOBAL_PROMPT = [
  "请用中文进行交流和回复。",
  "回答前先确认工作目录，写文件只用相对路径。",
  "命令输出超过 200 行时先摘要再展开。",
].join("\n");

const PROJECT_PROMPT = [
  "本项目是 Next.js 文档站：改动后先 typecheck，再跑构建。",
  "文档文案中英双语，中文页在 docs/，英文页在 docs/en/。",
].join("\n");

const CUSTOM_AGENTS = [
  {
    id: "docker-claude",
    label: "Claude (docker)",
    driver: "cli",
    command: "docker",
    argsPrefix: ["run", "--rm", "-i", "-v", "${cwd}:${cwd}", "-w", "${cwd}", "acme/claude-code:latest"],
    env: { ANTHROPIC_BASE_URL: "https://gateway.example.com" },
    bridge: "",
    target: "",
    order: 10,
    enabled: true,
    registered: true,
    probe: { ok: true, detail: "docker 27.3.1 · image present" },
  },
  {
    id: "ssh-gpu-codex",
    label: "Codex (GPU box)",
    driver: "cli",
    command: "ssh",
    argsPrefix: ["gpu-box", "codex"],
    env: {},
    bridge: "",
    target: "",
    order: 20,
    enabled: true,
    registered: false,
    probe: { ok: false, detail: "ssh: connect to host gpu-box port 22: Connection refused" },
  },
  {
    id: "local-aider",
    label: "Aider (local)",
    driver: "generic",
    command: "aider",
    argsPrefix: ["--no-auto-commits"],
    env: { OPENAI_API_BASE: "https://gateway.example.com/v1" },
    bridge: "",
    target: "",
    order: 30,
    enabled: false,
    registered: false,
    probe: null,
  },
];

/** Returns null when this request belongs to no hand-written feature mock. */
export async function featureMocksRoute(request: MockRequest): Promise<Response | null> {
  const ext = request.segments[2];
  const rest = request.segments.slice(3);
  const path = rest.join("/");

  if (ext === "aiti-devtools" && rest[0] === "mcp") {
    // The device-pair widget (pair-client.js) talks to the embedded bridge:
    // unified device list, message inbox catch-up, and the uplink send.
    const sub = rest.slice(1).join("/");
    const zh = currentDemoLocale() === "zh";
    if (sub === "bridge/pair/devices" && request.method === "GET") {
      return json({
        ok: true,
        devices: [
          {
            kind: "page", id: DEMO_PAGE_ID, instanceId: DEMO_PAGE_INSTANCE_ID, name: zh ? "工作台（本页）" : "Workbench (this page)",
            online: true, cwd: `${DEMO_HOME}/code/pi-web`, deviceLabel: "Chrome 131 · Linux",
            device: { deviceType: "desktop", os: "Linux", browser: "Chrome 131", screen: "2560×1440", viewport: "1440×900", hw: "16 cores · 32 GB" },
          },
          {
            kind: "page", id: "ai-phone72/host", instanceId: "ai-phone72", name: zh ? "Pixel 9 · Chrome" : "Pixel 9 · Chrome",
            online: true, deviceLabel: "Android 15 · Chrome 132",
            device: { deviceType: "mobile", os: "Android 15", browser: "Chrome 132", screen: "1080×2400", viewport: "412×915", hw: "8 cores · 12 GB" },
          },
          {
            kind: "pair", id: "pair-3f9a", name: "macbook-air", online: false, offlineAt: Date.UTC(2026, 11, 19, 1, 12),
            deviceLabel: "macOS 15 · Safari 18", device: { deviceType: "desktop", os: "macOS 15", browser: "Safari 18" },
          },
          {
            kind: "agent", id: "agent-zcode-docs", name: zh ? "zcode · 文档重构" : "zcode · docs refactor",
            online: true, cwd: `${DEMO_HOME}/code/pi-web`, deviceLabel: zh ? "agent 会话" : "agent session",
            device: { deviceType: "server", os: "Linux" },
          },
        ],
      });
    }
    if (sub === "bridge/pair/inbox" && request.method === "GET") {
      const since = Number(request.query("since") ?? 0) || 0;
      const items = [...pairSeedMessages(zh), ...pairSentMessages].map((env, index) => ({ seq: index + 1, env }));
      // pair-client echoes a sent message locally (sendText) and only dedupes by id;
      // an incremental pull (since > 0, same panel instance) must therefore skip this
      // page's own messages, or every send would show up twice after the next poll.
      // A fresh panel mount pulls with since=0 and receives the full history, which
      // is how messages sent earlier in the page session reappear after reopening.
      const incoming = items.filter((item) => item.seq > since && (since === 0 || item.env.from.id !== DEMO_PAGE_ID));
      return json({ ok: true, seq: items.length, items: incoming });
    }
    if (sub === "bridge/pair/message" && request.method === "POST") {
      const body = await request.json<{ pageId?: string; to?: string; text?: string; notify?: boolean }>();
      const text = String(body.text ?? "");
      if (!text.trim()) return json({ ok: false, error: "bad request (text required)" }, 400);
      const env: PairInboxEntry = {
        id: `m_demo_${String(pairSeedMessages(zh).length + pairSentMessages.length + 1).padStart(2, "0")}`,
        type: "text",
        from: { id: body.pageId || DEMO_PAGE_ID, kind: "page", name: zh ? "工作台（本页）" : "Workbench (this page)" },
        to: body.to || "all",
        text,
        ts: Date.now(),
        ...(body.notify ? { notify: true } : {}),
      };
      pairSentMessages.push(env);
      return json({ ok: true, seq: pairSeedMessages(zh).length + pairSentMessages.length, id: env.id });
    }
    // Chunked file uploads: every upload in the static demo gets the same fixed
    // fileId (the download fixture). Chunks are counted, not kept; complete
    // appends a file entry to the same in-memory inbox as text messages.
    if (sub === "bridge/pair/file/init" && request.method === "POST") {
      const body = await request.json<{ pageId?: string; to?: string; name?: string; size?: number; mime?: string }>();
      const size = Number(body.size ?? 0);
      if (!Number.isFinite(size) || size < 0) return json({ ok: false, error: "bad request (invalid size)" }, 400);
      pairUploads.set(PAIR_DEMO_FILE_ID, {
        pageId: body.pageId || DEMO_PAGE_ID,
        to: body.to || "all",
        name: String(body.name ?? PAIR_DEMO_FILE_ID),
        size,
        mime: String(body.mime || "application/octet-stream"),
        received: 0,
      });
      return json({ ok: true, fileId: PAIR_DEMO_FILE_ID });
    }
    if (sub.startsWith("bridge/pair/file/chunk/") && request.method === "POST") {
      const fileId = sub.slice("bridge/pair/file/chunk/".length);
      const upload = pairUploads.get(fileId);
      if (!upload) return json({ error: "unknown file" }, 404);
      upload.received += await pairBodyBytes(request);
      return json({ ok: true, bytes: upload.received });
    }
    if (sub.startsWith("bridge/pair/file/complete/") && request.method === "POST") {
      const fileId = sub.slice("bridge/pair/file/complete/".length);
      const upload = pairUploads.get(fileId);
      if (!upload) return json({ ok: false, error: "unknown file" }, 404);
      if (upload.received !== upload.size) return json({ ok: false, error: "incomplete upload" }, 400);
      pairUploads.delete(fileId);
      const env: PairInboxEntry = {
        id: `f_demo_${String(pairSeedMessages(zh).length + pairSentMessages.length + 1).padStart(2, "0")}`,
        type: "file",
        from: { id: upload.pageId, kind: "page", name: zh ? "工作台（本页）" : "Workbench (this page)" },
        to: upload.to,
        file: { fileId, name: upload.name, size: upload.size, mime: upload.mime },
        ts: Date.now(),
      };
      pairSentMessages.push(env);
      return json({ ok: true });
    }
  }

  if (ext === "aiti-acp-agent" && path === "agents" && request.method === "GET") {
    return json({ agents: ACP_AGENTS, builtinNames: ["claude-code", "gemini-cli"] });
  }

  if (ext === "aiti-append-system" && path === "files") {
    const body: { cwd?: string } = request.method === "POST"
      ? await request.json<{ cwd?: string }>().catch(() => ({} as { cwd?: string }))
      : {};
    const cwd = typeof body.cwd === "string" && body.cwd ? body.cwd : "";
    return json({
      ok: true,
      cwd,
      global: {
        path: `${DEMO_HOME}/.pi/agent/APPEND_SYSTEM.md`,
        exists: true,
        size: GLOBAL_PROMPT.length,
        mtime: Date.UTC(2026, 11, 12, 9, 20),
        content: GLOBAL_PROMPT,
      },
      project: cwd
        ? {
            path: `${cwd}/.pi/APPEND_SYSTEM.md`,
            exists: true,
            size: PROJECT_PROMPT.length,
            mtime: Date.UTC(2026, 11, 15, 16, 5),
            content: PROJECT_PROMPT,
          }
        : { error: "当前页面没有项目（无 cwd）" },
    });
  }
  if (ext === "aiti-append-system" && path === "save" && request.method === "POST") {
    return json({ ok: true, action: "write" });
  }

  if (ext === "aiti-onlyoffice") {
    // The OnlyOffice editor only renders when a local DocumentServer answers;
    // the capture sets `demo-show-onlyoffice`, so every other capture keeps the
    // recorded "DocumentServer not running" state and the default editor
    // arbitration that goes with it. The config is what the real server would
    // sign; document.url points at the demo snapshot served on the capture host
    // (the DS container reaches it via host.docker.internal).
    let show = false;
    try { show = typeof localStorage !== "undefined" && localStorage.getItem("demo-show-onlyoffice") === "1"; } catch { /* storage blocked */ }
    if (!show) return null;
    const ds = "http://127.0.0.1:8803";
    if (rest[0] === "status" && request.method === "GET") {
      return json({ ok: true, enabled: true, available: true, dsUrl: ds, publicUrl: ds, checkedAt: Date.now(), message: "" });
    }
    if (rest[0] === "config") {
      return json({
        ok: true,
        config: {
          documentType: "word",
          document: {
            fileType: "docx",
            key: "demo-quarterly-report-v1",
            title: "quarterly-report.docx",
            url: "http://host.docker.internal:30147/demo-files/f/334a1dd4e9c2a4f7.docx",
            permissions: { edit: true, print: true, download: true },
          },
          editorConfig: {
            lang: currentDemoLocale() === "zh" ? "zh-CN" : "en",
            mode: "edit",
            user: { id: "pi-web-demo", name: "Northwind Platform Team" },
            customization: { forcesave: true, autosave: true, compactHeader: true, hideRulers: false },
          },
          type: "desktop",
        },
        dsApiUrl: `${ds}/web-apps/apps/api/documents/api.js`,
      });
    }
    return null;
  }

  if (ext === "aiti-msg-smart" && path === "resolve-roots" && request.method === "POST") {
    return json({ ok: true, traceOk: true, stores: [], watchPaths: [] });
  }
  if (ext === "aiti-ai-usage" && path === "sync" && request.method === "POST") {
    return json({ ok: true, synced: 0, files: 0, message: "static demo" });
  }
  if (ext === "aiti-search-everywhere" && path === "prompt-history" && request.method === "GET") {
    return json({ ok: true, items: [] });
  }
  if (ext === "aiti-custom-agent" && path === "agents" && request.method === "GET") {
    return json({
      agents: CUSTOM_AGENTS,
      warnings: [],
      driverMembers: {
        cli: [
          { name: "claude", label: "Claude Code", agentKey: "claude" },
          { name: "codex", label: "Codex CLI", agentKey: "codex" },
          { name: "gemini", label: "Gemini CLI", agentKey: "gemini" },
        ],
        generic: [{ name: "aider", label: "Aider", agentKey: "aider" }],
      },
    });
  }

  return null;
}
