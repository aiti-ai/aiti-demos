/**
 * Multi-agent backend list for the new-session page.
 *
 * GET /api/session-backends normally probes the installed CLIs and extension
 * registrations. The static demo replays a representative slice of that list:
 * the built-in pi subprocess, ACP agents, the CLI wrappers and one backend that
 * is not installed (so the disabled + install-hint state is visible too).
 *
 * Shapes mirror app/api/session-backends/route.ts.
 */
import { json, type MockRequest } from "./http";

interface Capabilities {
  [key: string]: boolean | string;
}

/** The full capability surface, like a provider's `maxCapabilities`. */
const ACP_CAPS: Capabilities = {
  steer: false, followUp: true, getMessages: true, contextUsage: true, setModel: true,
  setThinkingLevel: false, fork: false, renameSession: false, compact: false, executeBash: false,
  listTools: false, setActiveTools: false, navigateTree: false, deleteSession: false,
  getCommands: true, respondPermission: true, getUsage: true, queueManage: true,
  listModels: true, fileAttachments: true, setPermissionMode: true, gateway: "none",
};

const PI_SPAWN_CAPS: Capabilities = {
  steer: true, followUp: true, queueManage: true, steerQueueManage: true, getMessages: true,
  contextUsage: false, setModel: true, setThinkingLevel: true, fork: true, renameSession: true,
  compact: true, executeBash: true, setActiveTools: false, navigateTree: false, deleteSession: false,
  getCommands: true, listModels: true, listTools: false, respondInteraction: true,
  customUiResult: false, customUiMessage: false, extensionUiInput: false,
  argumentCompletions: false, subagents: false, respondPermission: false, getUsage: true,
  fileAttachments: false, respondProviderHeaders: false, setPermissionMode: false,
};

const OMP_CAPS: Capabilities = {
  ...PI_SPAWN_CAPS,
  contextUsage: true, listTools: true, subagents: true, gateway: "rpc",
};

const ATTACH_CAPS: Capabilities = {
  ...PI_SPAWN_CAPS,
  steer: false, executeBash: false, compact: false, gateway: "socket",
};

const ECHO_CAPS: Capabilities = {
  steer: false, followUp: true, getMessages: true, getCommands: true, gateway: "none",
};

export interface DemoBackend {
  type: string;
  label: string;
  agentKey?: string;
  available?: boolean;
  installHint?: string;
  detachable?: boolean;
  maxCapabilities?: Capabilities;
}

const PROVIDERS: DemoBackend[] = [
  { type: "aiti-acp-agent/claude-code", label: "ACP: claude-code", agentKey: "claude-code", detachable: true, maxCapabilities: ACP_CAPS },
  { type: "aiti-pi-agent/spawn", label: "New pi subprocess (--mode rpc)", agentKey: "pi", detachable: true, maxCapabilities: PI_SPAWN_CAPS },
  { type: "aiti-omp-agent/omp-spawn", label: "Oh My Pi (omp.sh) — pi fork", agentKey: "omp", detachable: true, maxCapabilities: OMP_CAPS },
  { type: "aiti-acp-agent/codex", label: "ACP: codex", agentKey: "codex", detachable: true, maxCapabilities: ACP_CAPS },
  { type: "aiti-acp-agent/gemini", label: "ACP: gemini", agentKey: "gemini", detachable: true, maxCapabilities: ACP_CAPS },
  { type: "aiti-acp-agent/cursor", label: "ACP: cursor", agentKey: "cursor", detachable: true, maxCapabilities: ACP_CAPS },
  { type: "aiti-acp-agent/opencode", label: "ACP: opencode", agentKey: "opencode", detachable: true, maxCapabilities: ACP_CAPS },
  { type: "aiti-zcode-agent/zcode", label: "ZCode CLI (智谱)", agentKey: "zcode", detachable: true, maxCapabilities: { ...ACP_CAPS, gateway: "rpc" } },
  // The native agent extensions each register their own backend; the labels
  // mirror what their index.ts registers so the picker groups them correctly.
  { type: "aiti-claude-code-agent/claude", label: "Claude Code", agentKey: "claude", detachable: true, maxCapabilities: ACP_CAPS },
  { type: "aiti-codex-agent/codex", label: "Codex CLI", agentKey: "codex", detachable: true, maxCapabilities: ACP_CAPS },
  { type: "aiti-cursor-agent/cursor", label: "Cursor Agent", agentKey: "cursor", detachable: true, maxCapabilities: ACP_CAPS },
  { type: "aiti-qoder-agent/qoder", label: "Qoder CLI", agentKey: "qoder", detachable: true, maxCapabilities: ACP_CAPS },
  { type: "aiti-codebuddy-agent/codebuddy", label: "CodeBuddy Code", agentKey: "codebuddy", detachable: true, maxCapabilities: ACP_CAPS },
  { type: "aiti-attach-agent/attach", label: "Attached agent (socket)", maxCapabilities: ATTACH_CAPS },
  { type: "aiti-echo-agent/echo", label: "Echo Agent (无 LLM 演示)", maxCapabilities: ECHO_CAPS },
  // One not-installed row: the dropdown shows it disabled with the install hint.
  { type: "aiti-acp-agent/goose", label: "ACP: goose", agentKey: "goose", available: false, installHint: "npm i -g @block/goose", detachable: true, maxCapabilities: ACP_CAPS },
];

const DETACH = { available: true, runner: "systemd-run", reason: "static demo — detach is simulated" };

type ModelRow = { id: string; provider: string; label?: string; hint?: string; badge?: { en: string; zh: string } };

const MODELS: Record<string, ModelRow[]> = {
  "aiti-acp-agent/claude-code": [
    { id: "claude-sonnet-4-5", provider: "anthropic", label: "Claude Sonnet 4.5", hint: "balanced" },
    { id: "claude-opus-4-1", provider: "anthropic", label: "Claude Opus 4.1", hint: "deep reasoning" },
    { id: "claude-haiku-4-5", provider: "anthropic", label: "Claude Haiku 4.5", hint: "fast" },
  ],
  "aiti-pi-agent/spawn": [
    { id: "openrouter/kimi-k2.7-code", provider: "openrouter", label: "Kimi K2.7 Code", hint: "demo default" },
    { id: "anthropic/claude-sonnet-4.5", provider: "anthropic", label: "Claude Sonnet 4.5" },
    { id: "openai/gpt-5.1", provider: "openai", label: "GPT-5.1" },
  ],
  "aiti-omp-agent/omp-spawn": [
    { id: "openrouter/kimi-k2.7-code", provider: "openrouter", label: "Kimi K2.7 Code" },
    { id: "zai/glm-4.6", provider: "zai", label: "GLM-4.6" },
  ],
  "aiti-acp-agent/codex": [
    { id: "gpt-5.1-codex", provider: "openai", label: "GPT-5.1 Codex", hint: "default" },
    { id: "gpt-5-codex-mini", provider: "openai", label: "GPT-5 Codex mini", hint: "fast" },
  ],
  "aiti-acp-agent/gemini": [
    { id: "gemini-3-pro", provider: "google", label: "Gemini 3 Pro" },
    { id: "gemini-2.5-flash", provider: "google", label: "Gemini 2.5 Flash" },
  ],
  "aiti-acp-agent/cursor": [
    { id: "composer-1", provider: "cursor", label: "Composer 1" },
    { id: "gpt-5", provider: "openai", label: "GPT-5" },
  ],
  "aiti-acp-agent/opencode": [
    { id: "openrouter/kimi-k2.7-code", provider: "openrouter", label: "Kimi K2.7 Code" },
    { id: "anthropic/claude-sonnet-4.5", provider: "anthropic", label: "Claude Sonnet 4.5" },
  ],
  "aiti-zcode-agent/zcode": [
    { id: "glm-4.6", provider: "zai", label: "GLM-4.6" },
    { id: "glm-4.5-air", provider: "zai", label: "GLM-4.5 Air" },
  ],
  "aiti-claude-code-agent/claude": [
    { id: "claude-sonnet-4-5", provider: "anthropic", label: "Claude Sonnet 4.5", hint: "default" },
    { id: "claude-opus-4-1", provider: "anthropic", label: "Claude Opus 4.1", hint: "deep reasoning" },
    { id: "claude-haiku-4-5", provider: "anthropic", label: "Claude Haiku 4.5", hint: "fast" },
  ],
  "aiti-codex-agent/codex": [
    { id: "gpt-5.1-codex", provider: "codex", label: "GPT-5.1 Codex", hint: "default" },
    { id: "gpt-5.1", provider: "codex", label: "GPT-5.1" },
    { id: "gpt-5-codex-mini", provider: "codex", label: "GPT-5 Codex Mini", hint: "fast" },
  ],
  "aiti-cursor-agent/cursor": [
    { id: "auto", provider: "cursor", label: "Auto", hint: "default" },
    { id: "composer-1", provider: "cursor", label: "Composer 1" },
  ],
  "aiti-qoder-agent/qoder": [
    { id: "qwen3-coder-plus", provider: "qoder", label: "Qwen3 Coder Plus", hint: "default" },
    { id: "kimi-k2", provider: "qoder", label: "Kimi K2" },
  ],
  "aiti-codebuddy-agent/codebuddy": [
    { id: "hunyuan-code", provider: "codebuddy", label: "Hunyuan Code", hint: "default" },
    { id: "deepseek-v3", provider: "codebuddy", label: "DeepSeek V3" },
  ],
  "aiti-attach-agent/attach": [
    { id: "inherit", provider: "attach", label: "Use the attached session's model" },
  ],
  "aiti-echo-agent/echo": [
    { id: "echo-1", provider: "echo", label: "Echo (no model call)" },
  ],
  "aiti-acp-agent/goose": [],
};

function providerModels(providerType: string) {
  if (Object.prototype.hasOwnProperty.call(MODELS, providerType)) return MODELS[providerType];
  return [];
}

export async function sessionBackendsRoute(request: MockRequest): Promise<Response> {
  if (request.method === "POST" && request.segments[2] === "rescan") {
    return json({
      ok: true,
      reports: { "aiti-acp-agent": { registered: 1, removed: 0 } },
      providers: PROVIDERS,
      rescanable: true,
      detach: DETACH,
    });
  }
  const provider = request.query("provider");
  if (provider) {
    const known = PROVIDERS.find((row) => row.type === provider);
    if (!known) return json({ error: `unknown provider "${provider}"` }, 404);
    const refresh = request.query("refresh") === "1";
    return json({ ok: true, provider, models: providerModels(provider), refreshable: refresh });
  }
  return json({ providers: PROVIDERS, rescanable: true, detach: DETACH });
}
