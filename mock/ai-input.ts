/**
 * aiti-ai-input mock: ASR panel state, saved-prompt suggestions and inline completion.
 *
 * The recorded `/asr/info` came from a capture instance with no local ASR model
 * pulled, so it reports `stream_loaded: false` and the panel renders
 * "…（加载中/待拉）" forever — a permanent loading state in a static demo.
 * Report the demo models as loaded; label translation still comes from the
 * en fixture layer (mock/model/routes.en.json).
 *
 * `/complete` (L0 local + L1 AI continuation) and `/suggest` are model-backed
 * in the real product. The static demo has no model, so both answer from small
 * bilingual fixture lists: enough for the composer's grey continuation and the
 * suggestion popup to show, while an unmatched input simply gets no hint.
 */
import type { MockRequest } from "./http";
import { json } from "./http";
import { currentDemoLocale } from "./locale";
import { loadRecordedBody } from "./replay-tables";
import { allSessions, ensureSessionBuilt, ensureSessions, sessionInfo } from "./sessions/store";

interface Bilingual { en: string; zh: string }

const pick = (text: Bilingual): string => (currentDemoLocale() === "zh" ? text.zh : text.en);

/** Saved prompts: listed by the suggestion popup and extended by the local layer. */
const SAVED_PROMPTS: Array<{ id: string; name: Bilingual; text: Bilingual }> = [
  {
    id: "sp-build",
    name: { en: "build", zh: "构建" },
    text: { en: "Check the build output size and list the largest chunks", zh: "检查构建产物的体积，找出最大的几个 chunk" },
  },
  {
    id: "sp-log",
    name: { en: "log", zh: "日志" },
    text: { en: "Open the full command log and inspect the output the filter discarded", zh: "打开命令的完整日志，看看被过滤掉的那段输出" },
  },
  {
    id: "sp-review",
    name: { en: "review", zh: "审核" },
    text: { en: "Review the diff of the last commit and flag risky changes", zh: "审核最近一次提交的 diff，标出有风险的改动" },
  },
  {
    id: "sp-model",
    name: { en: "model", zh: "模型" },
    text: { en: "Switch the model to DeepSeek V3.2 and keep the reasoning level", zh: "把模型切换到 DeepSeek V3.2，推理强度保持不变" },
  },
  {
    id: "sp-files",
    name: { en: "files", zh: "文件" },
    text: { en: "Open README.md in the file viewer and show the first section", zh: "在文件查看器里打开 README.md，显示第一节" },
  },
  {
    id: "sp-git",
    name: { en: "git", zh: "git" },
    text: { en: "Run git status and explain the changed files", zh: "跑一下 git status，解释改动的文件" },
  },
  {
    id: "sp-session",
    name: { en: "session", zh: "会话" },
    text: { en: "Summarize this session in five bullet points", zh: "用五条要点总结这个会话" },
  },
  {
    id: "sp-notes",
    name: { en: "notes", zh: "说明" },
    text: { en: "Write release notes for the latest tag", zh: "给最新 tag 写一份发布说明" },
  },
  {
    id: "sp-test",
    name: { en: "test", zh: "测试" },
    text: { en: "Run the tests for the changed packages and report failures", zh: "跑改动包的测试并报告失败项" },
  },
  {
    id: "sp-plan",
    name: { en: "plan", zh: "方案" },
    text: { en: "Draft a plan for the next milestone", zh: "给下一个里程碑起草一份方案" },
  },
];

/** Slash commands the popup offers as command favourites (the same ones the composer accepts). */
const COMMAND_FAVORITES: Array<{ id: string; name: string }> = [
  { id: "cmd-compact", name: "/compact" },
  { id: "cmd-copy", name: "/copy" },
  { id: "cmd-session", name: "/session" },
  { id: "cmd-clone", name: "/clone" },
  { id: "cmd-reload", name: "/reload" },
];

/** Full sentences the AI layer completes from: the typed input must be a prefix. */
const CONTINUATIONS: Bilingual[] = [
  { en: "How do I install pi-web and start a session?", zh: "怎么安装 pi-web 并开一个会话？" },
  { en: "How do I open the full command log for a bash call?", zh: "怎么查看一次 bash 调用的完整命令日志？" },
  { en: "How do I see the estimated duration of a long command?", zh: "怎么看一条长命令的预计执行时间？" },
  { en: "What makes this distribution different from upstream?", zh: "这个发行版和上游有什么区别？" },
  { en: "Show me the files that changed in this session.", zh: "把这个会话里改过的文件列出来。" },
  { en: "Summarize what the agent changed and why.", zh: "总结一下 agent 改了什么、为什么改。" },
  { en: "模型面板里可以切换 DeepSeek、Codex 和自定义网关", zh: "模型面板里可以切换 DeepSeek、Codex 和自定义网关" },
  { en: "帮我检查一下这个扩展的配置", zh: "帮我检查一下这个扩展的配置" },
  { en: "帮我把这个会话里的改动整理成清单", zh: "帮我把这个会话里的改动整理成清单" },
];

/** Locale-matching lines first, the other language as a fallback. */
function orderedLines(): string[] {
  const zh = currentDemoLocale() === "zh";
  const all = CONTINUATIONS.map(pick);
  const other = CONTINUATIONS.map((line) => (zh ? line.en : line.zh));
  return [...all, ...other];
}

/** Longest-prefix completion; empty when nothing starts with the input. */
function continuation(input: string): string {
  const q = input.toLowerCase();
  if (!q.trim()) return "";
  let best = "";
  for (const line of orderedLines()) {
    if (!line.toLowerCase().startsWith(q)) continue;
    if (!best || line.length < best.length) best = line;
  }
  return best ? best.slice(input.length) : "";
}

function matches(q: string, text: string): boolean {
  return text.toLowerCase().includes(q);
}

/**
 * History layer of the local completion: a prompt the visitor sent before in
 * one of the demo sessions extends the current input. Sessions start as
 * metadata-only rows, so build them first (idempotent once opened).
 */
async function historyCompletion(input: string): Promise<{ text: string; name: string } | null> {
  const q = input.toLowerCase();
  if (!q.trim()) return null;
  await ensureSessions();
  await Promise.all(allSessions().filter((session) => !session.transient).map((session) => ensureSessionBuilt(session.id)));
  const prompts: string[] = [];
  for (const session of allSessions()) {
    for (const entry of session.entries) {
      if (entry.type !== "message" || entry.message.role !== "user") continue;
      const content = entry.message.content;
      const text = typeof content === "string"
        ? content
        : Array.isArray(content)
          ? content.map((block: { type?: string; text?: string }) => (block?.type === "text" ? block.text ?? "" : "")).join("")
          : "";
      if (text.trim()) prompts.push(text.trim());
    }
  }
  const hits = prompts.filter((prompt) => prompt.toLowerCase().startsWith(q) && prompt.length > input.length);
  if (!hits.length) return null;
  // Shortest hit keeps the ghost short; ties keep the earlier (older) prompt.
  const best = hits.reduce((a, b) => (b.length < a.length ? b : a));
  return { text: best.slice(input.length), name: best.slice(0, 24) };
}

function suggestions(q: string, limit: number) {
  const needle = q.trim().toLowerCase();
  if (!needle) return [];
  const prompts = SAVED_PROMPTS
    .filter((prompt) => matches(needle, prompt.name.en) || matches(needle, prompt.name.zh)
      || matches(needle, prompt.text.en) || matches(needle, prompt.text.zh))
    .map((prompt, rank) => ({
      id: prompt.id,
      kind: "prompt",
      name: pick(prompt.name),
      text: pick(prompt.text),
      rank,
      useCount: 0,
      runCount: 0,
    }));
  const commands = COMMAND_FAVORITES
    .filter((command) => matches(needle, command.name))
    .map((command, rank) => ({
      id: command.id,
      kind: "cmd",
      name: command.name,
      cmd: command.name,
      rank: rank + prompts.length,
      useCount: 0,
      runCount: 0,
    }));
  return [...prompts, ...commands].slice(0, limit);
}

function withLoaded(body: Record<string, unknown> | null): Record<string, unknown> {
  const base = body ?? {};
  return {
    ...base,
    ok: true,
    error: null,
    running: false,
    starting: false,
    lastError: null,
    stream_model: (base.stream_model as string) ?? "iic/SenseVoiceSmall",
    stream_loaded: true,
    offline_model: (base.offline_model as string) ?? "Qwen/Qwen3-ASR-0.6B",
    offline_loaded: true,
  };
}

let userHotwords: string[] = ["Pi Web", "aiti-demos", "video-studio"];

export async function aiInputRoute(request: MockRequest): Promise<Response | null> {
  const sub = request.segments[3];
  const leaf = request.segments[4];
  if (sub === "asr") {
    if (leaf === "info") return json(withLoaded(await loadRecordedBody("GET /api/extensions/aiti-ai-input/asr/info")));
    if (leaf === "config") {
      const body = await loadRecordedBody("GET /api/extensions/aiti-ai-input/asr/config");
      if (request.method === "POST") {
        const patch = await request.json<Record<string, unknown>>().catch(() => ({} as Record<string, unknown>));
        return json({ ...(body ?? { ok: true }), ok: true, ...(patch.provider ? { provider: String(patch.provider) } : {}) });
      }
      return json({ ...(body ?? {}), ok: true });
    }
    if (leaf === "usage" && request.method === "GET") {
      return json((await loadRecordedBody("GET /api/extensions/aiti-ai-input/asr/usage")) ?? { ok: true, today: "2026-12-27", todayRows: {}, totals: {}, price: {}, lastAt: {} });
    }
    if (leaf === "usage" && request.method === "POST") return json({ ok: true });
    if (leaf === "usage" && request.segments[5] === "series" && request.method === "GET") {
      return json((await loadRecordedBody("GET /api/extensions/aiti-ai-input/asr/usage/series?days=30"))
        ?? { ok: true, days: 30, series: [], totals: {}, byEngine: {} });
    }
    if (leaf === "usage" && request.segments[5] === "series" && request.method === "POST") return json({ ok: true });
    if (leaf === "user-hotwords") {
      if (request.method === "PUT") {
        const body = await request.json<{ words?: unknown[] }>().catch(() => ({} as { words?: unknown[] }));
        if (Array.isArray(body.words)) userHotwords = body.words.map(String).map((w) => w.trim()).filter(Boolean).slice(0, 500);
        return json({ ok: true, words: userHotwords, max: 500 });
      }
      const recorded = await loadRecordedBody("GET /api/extensions/aiti-ai-input/asr/user-hotwords");
      return json({ ...(recorded ?? {}), ok: true, words: userHotwords, max: 500 });
    }
    if (leaf === "effective-hotwords") {
      const recorded = await loadRecordedBody("GET /api/extensions/aiti-ai-input/asr/effective-hotwords");
      return json(recorded ?? { ok: true, words: userHotwords, workspace: "/Users/demo/code/pi-web" });
    }
    if (leaf === "env") {
      if (request.method === "PUT" || request.method === "POST") {
        const body = await request.json<{ env?: Record<string, string> }>().catch(() => ({} as { env?: Record<string, string> }));
        return json({ ok: true, env: body.env ?? {} });
      }
      return json({ ok: true, env: {} });
    }
    if (leaf === "test" && request.method === "POST") {
      return json({ ok: true, provider: "builtin", model: "iic/SenseVoiceSmall", ms: 420, text: "这是一段静态演示的测试识别结果。", bytes: 32044 });
    }
    if (leaf === "control" && request.method === "POST") {
      return json({ ok: true, running: true, starting: false, status: "running", provider: "builtin" });
    }
    if (leaf === "set-feature" && request.method === "POST") {
      const body = await request.json<Record<string, unknown>>().catch(() => ({} as Record<string, unknown>));
      return json({ ok: true, featureId: body.featureId || body.id || "", enabled: body.enabled !== false });
    }
    if (leaf === "ensure" && request.method === "POST") {
      return json({ ok: true, ready: true, running: true, starting: false, provider: "builtin", wsPath: "/aiti-ai-input/asr/ws/stream" });
    }
  }
  if (sub === "features") {
    if (request.method === "POST") return json({ ok: true });
    return json((await loadRecordedBody("GET /api/extensions/aiti-ai-input/features")) ?? { ok: true });
  }
  if (sub === "quick-prompts" && leaf === "enabled" && request.method === "POST") {
    const body = await request.json<{ enabled?: boolean }>().catch(() => ({} as { enabled?: boolean }));
    return json({ ok: true, enabled: body.enabled !== false });
  }
  if ((sub === "voice-asr2" || sub === "voice-quick") && request.method === "POST") {
    return json({ ok: true, text: "这是一段示例语音输入（静态演示）。", engine: "demo", mode: sub === "voice-quick" ? "quick" : "final" });
  }
  if (sub === "complete" && request.method === "GET") return null;
  if (sub === "complete" && request.method === "POST") {
    const body = await request.json<{ mode?: unknown; input?: unknown }>();
    const input = typeof body.input === "string" ? body.input : "";
    // L0 (mode "local") serves the saved-prompt layer; L1 is the AI continuation.
    if (body.mode === "local") {
      const q = input.toLowerCase();
      const hit = SAVED_PROMPTS.find((prompt) => prompt.text.en.toLowerCase().startsWith(q) || prompt.text.zh.toLowerCase().startsWith(q));
      if (hit) {
        // Extend the language the user is actually typing, not the UI locale.
        const full = hit.text.en.toLowerCase().startsWith(q) ? hit.text.en : hit.text.zh;
        return json({ ok: true, text: full.slice(input.length), source: "favorite", name: pick(hit.name) });
      }
      const history = await historyCompletion(input);
      if (!history) return json({ ok: true, text: "" });
      return json({ ok: true, text: history.text, source: "history", name: history.name });
    }
    return json({ ok: true, text: continuation(input) });
  }
  if (sub === "suggest" && request.method === "POST") {
    const body = await request.json<{ q?: unknown; limit?: unknown }>();
    const q = typeof body.q === "string" ? body.q : "";
    const limit = Math.min(Math.max(Number(body.limit) || 8, 1), 20);
    return json({ ok: true, q, results: suggestions(q, limit), aiFallback: false });
  }
  if (sub === "sessions" && request.method === "POST") {
    // `#` session reference: the picker lists the same sessions the sidebar has.
    const body = await request.json<{ q?: unknown }>();
    const q = typeof body.q === "string" ? body.q.trim().toLowerCase() : "";
    await ensureSessions();
    const sessions = allSessions()
      .filter((session) => !session.transient)
      .map((session) => {
        const info = sessionInfo(session);
        return { id: info.id, title: info.name ?? info.firstMessage, cwd: info.cwd, messageCount: info.messageCount, modified: info.modified };
      })
      .filter((row) => !q || row.title.toLowerCase().includes(q) || row.id.toLowerCase().startsWith(q))
      .sort((a, b) => String(b.modified).localeCompare(String(a.modified)))
      .slice(0, 20);
    return json({ ok: true, sessions });
  }
  return json({ ok: true });
}
