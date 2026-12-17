/**
 * Models, providers, skills, plugins, subagents and other settings panels.
 * Toggles and edits update in-memory state so the panels stay interactive;
 * anything that would install software or contact a provider is refused with
 * a demo notice.
 */
import skillsResponse from "./captured/skills.json";
import subagentProfilesResponse from "./captured/subagent-profiles.json";
import type { MockRequest } from "./http";
import { delay, error, json } from "./http";
import { currentDemoLocale } from "./locale";
import { AUTH_PROVIDERS_RESPONSE, ENABLED_MODELS_RESPONSE, MODELS_CONFIG, MODELS_RESPONSE, MODEL_PRICING } from "./data/models";
import { PLUGINS_RESPONSE, SKILL_SEARCH_RESULTS } from "./data/extensions";
import { settings } from "./settings-state";
import { demoOnlyMessage } from "./unavailable";
import mcpCatalogJson from "./model/catalog/mcp.json";

type EnabledView = typeof ENABLED_MODELS_RESPONSE;
type EnabledProvider = EnabledView["providers"][number];

const enabledView: EnabledView = structuredClone(ENABLED_MODELS_RESPONSE);
const authState = structuredClone(AUTH_PROVIDERS_RESPONSE);
let modelsConfig = structuredClone(MODELS_CONFIG);
const skillsState = structuredClone(skillsResponse);
const profilesState = structuredClone(subagentProfilesResponse) as { profiles: Array<Record<string, unknown> & { name: string; scope: string; enabled?: boolean }> };

function isProviderLoggedIn(providerId: string): boolean {
  // The captured auth view is anonymised (several providers share demo ids), so
  // the model catalog is the source of truth for what the demo can offer.
  if (MODELS_RESPONSE.modelList.some((model) => model.provider === providerId)) return true;
  const oauth = authState.oauthProviders.find((provider) => provider.id === providerId);
  if (oauth) return oauth.loggedIn;
  const apiKey = authState.apiKeyProviders.find((provider) => provider.id === providerId);
  if (apiKey) return apiKey.configured;
  return Boolean(modelsConfig.providers[providerId]);
}

function recomputeEnabledView(): EnabledView {
  let enabledTotal = 0;
  let availableTotal = 0;
  const providers: EnabledProvider[] = [];
  for (const provider of enabledView.providers) {
    if (!isProviderLoggedIn(provider.id)) continue;
    const enabledCount = provider.models.filter((model) => model.enabled).length;
    enabledTotal += enabledCount;
    availableTotal += provider.models.length;
    providers.push({ ...provider, enabledCount });
  }
  return {
    ...enabledView,
    providers,
    enabledTotal,
    availableTotal,
    allEnabled: enabledTotal === availableTotal,
    patterns: enabledTotal === availableTotal ? null : providers.flatMap((provider) => provider.models.filter((model) => model.enabled).map((model) => model.ref)) as never,
  };
}

/** GET /api/models for the chat model picker, honouring the switches. */
export function visibleModels() {
  const enabled = new Set(recomputeEnabledView().providers.flatMap((provider) => provider.models.filter((model) => model.enabled).map((model) => model.ref)));
  const modelList = MODELS_RESPONSE.modelList.filter((model) => enabled.has(`${model.provider}/${model.id}`));
  return {
    ...MODELS_RESPONSE,
    modelList,
    models: Object.fromEntries(Object.entries(MODELS_RESPONSE.models).filter(([key]) => enabled.has(key.replace(":", "/")))),
  };
}

function setEnabled(refs: Set<string>, enabled: boolean): Response | null {
  const current = recomputeEnabledView();
  const remaining = current.enabledTotal - (enabled ? 0 : current.providers.flatMap((provider) => provider.models).filter((model) => model.enabled && refs.has(model.ref)).length);
  if (!enabled && remaining <= 0) return json({ error: "Keep at least one model enabled", reason: "last-model" }, 409);
  for (const provider of enabledView.providers) {
    for (const model of provider.models) {
      if (refs.has(model.ref)) model.enabled = enabled;
    }
  }
  return null;
}

async function modelsRoute(request: MockRequest): Promise<Response> {
  const sub = request.segments[2];
  if (!sub) return json(visibleModels());
  if (sub === "refresh") {
    await delay(1200);
    return json({ completed: true, changed: false });
  }
  if (sub === "disabled") return disabledModelsRoute(request);
  if (sub === "default") {
    // The star in the model selector: remember the default the demo page starts with.
    if (request.method === "PUT") {
      const body = await request.json<{ provider?: string; modelId?: string; thinkingLevel?: string }>();
      return json({
        ok: true,
        ...(body.provider && body.modelId ? { defaultModel: { provider: body.provider, modelId: body.modelId } } : {}),
        ...(body.thinkingLevel ? { defaultThinkingLevel: body.thinkingLevel } : {}),
      });
    }
    return json({});
  }
  if (sub === "enabled") {
    if (request.method === "GET") return json(recomputeEnabledView());
    const body = await request.json<{ op?: string; refs?: string[]; provider?: string; enabled?: boolean }>();
    if (body.op === "models" && Array.isArray(body.refs)) {
      const refused = setEnabled(new Set(body.refs), Boolean(body.enabled));
      if (refused) return refused;
    } else if (body.op === "provider" && body.provider) {
      const provider = enabledView.providers.find((candidate) => candidate.id === body.provider);
      const refused = setEnabled(new Set(provider?.models.map((model) => model.ref) ?? []), Boolean(body.enabled));
      if (refused) return refused;
    } else if (body.op === "clear") {
      setEnabled(new Set(enabledView.providers.flatMap((provider) => provider.models.map((model) => model.ref))), true);
    }
    return json(recomputeEnabledView());
  }
  return error("Not found", 404);
}

/**
 * /api/models/disabled — the model wizard's enable/disable card (denylist
 * semantics: every model is on unless it is explicitly listed). The demo keeps
 * the list in memory so unchecking a model redraws the card immediately.
 */
interface DisabledModelRow { id: string; name: string; ref: string; enabled: boolean; contextWindow?: number }
interface DisabledProviderView { id: string; name: string; kind: "builtin" | "custom"; enabledCount: number; models: DisabledModelRow[] }
const disabledState = {
  providers: [
    { id: "demo", name: "Demo Gateway", kind: "custom" as const, models: [
      { id: "demo-large", name: "Demo Large", ref: "demo/demo-large", enabled: true },
      { id: "demo-small", name: "Demo Small", ref: "demo/demo-small", enabled: true },
    ] },
    { id: "claude-gateway", name: "Claude Gateway", kind: "custom" as const, models: [
      { id: "claude-opus-5", name: "Claude Opus 5", ref: "claude-gateway/claude-opus-5", enabled: true, contextWindow: 1_000_000 },
      { id: "claude-sonnet-5", name: "Claude Sonnet 5", ref: "claude-gateway/claude-sonnet-5", enabled: true, contextWindow: 1_000_000 },
      { id: "claude-haiku-4-5", name: "Claude Haiku 4.5", ref: "claude-gateway/claude-haiku-4-5", enabled: true, contextWindow: 200_000 },
    ] },
    { id: "openai-codex", name: "OpenAI Codex", kind: "builtin" as const, models: [
      { id: "gpt-5.5", name: "GPT-5.5", ref: "openai-codex/gpt-5.5", enabled: true },
      { id: "gpt-5.3-codex-spark", name: "GPT-5.3 Codex Spark", ref: "openai-codex/gpt-5.3-codex-spark", enabled: true },
      { id: "gpt-5.6-luna", name: "GPT-5.6 Luna", ref: "openai-codex/gpt-5.6-luna", enabled: true },
    ] },
    { id: "deepseek", name: "DeepSeek", kind: "builtin" as const, models: [
      { id: "deepseek-flash", name: "DeepSeek Flash", ref: "deepseek/deepseek-flash", enabled: true },
      { id: "deepseek-v4-pro", name: "DeepSeek V4 Pro", ref: "deepseek/deepseek-v4-pro", enabled: true },
    ] },
  ] as DisabledProviderView[],
  stalePatterns: [] as string[],
};

function disabledModelsView() {
  const providers = disabledState.providers.map((provider) => ({
    ...provider,
    models: provider.models.map((model) => ({ ...model })),
    enabledCount: provider.models.filter((model) => model.enabled).length,
  }));
  const disabled = providers.flatMap((provider) => provider.models.filter((model) => !model.enabled).map((model) => model.ref));
  const enabledTotal = providers.reduce((sum, provider) => sum + provider.enabledCount, 0);
  const availableTotal = providers.reduce((sum, provider) => sum + provider.models.length, 0);
  return {
    allEnabled: disabled.length === 0,
    disabled,
    stalePatterns: [...disabledState.stalePatterns],
    enabledTotal,
    availableTotal,
    providers,
    settingsPath: "/Users/demo/.pi/agent/models.json",
    editable: true,
  };
}

/** Apply one denylist mutation; returns the 409 body when the last model would go. */
function toggleDisabledReports(refs: Set<string>, enabled: boolean): Response | null {
  const current = disabledModelsView();
  const toggles = disabledState.providers.flatMap((provider) => provider.models).filter((model) => model.enabled !== enabled && refs.has(model.ref));
  if (!enabled && current.enabledTotal - toggles.length < 1) {
    return json({ error: "Keep at least one model enabled", reason: "last-model" }, 409);
  }
  for (const provider of disabledState.providers) {
    for (const model of provider.models) if (refs.has(model.ref)) model.enabled = enabled;
  }
  return null;
}

async function disabledModelsRoute(request: MockRequest): Promise<Response> {
  if (request.method === "GET" || request.method === "POST") return json(disabledModelsView());
  const body = await request.json<{ op?: string; provider?: string; refs?: string[]; enabled?: boolean }>();
  if (body.op === "models" && Array.isArray(body.refs)) {
    const refused = toggleDisabledReports(new Set(body.refs), Boolean(body.enabled));
    if (refused) return refused;
  } else if (body.op === "provider" && body.provider) {
    const provider = disabledState.providers.find((candidate) => candidate.id === body.provider);
    const refused = toggleDisabledReports(new Set(provider?.models.map((model) => model.ref) ?? []), Boolean(body.enabled));
    if (refused) return refused;
  } else if (body.op === "clear") {
    for (const provider of disabledState.providers) for (const model of provider.models) model.enabled = true;
  } else if (body.op === "prune") {
    disabledState.stalePatterns = [];
  } else if (body.op === "resync") {
    // Provider renames rewrite stored patterns; the demo stores refs, not patterns.
  }
  return json(disabledModelsView());
}

async function authRoute(request: MockRequest): Promise<Response> {
  const [, , kind, providerId] = request.segments;
  if (kind === "providers") {
    return json({ providers: authState.oauthProviders, oauthProviders: authState.oauthProviders, apiKeyProviders: authState.apiKeyProviders });
  }
  if (kind === "api-key") {
    const provider = authState.apiKeyProviders.find((candidate) => candidate.id === providerId);
    if (!provider) return error(`Unknown provider: ${providerId}`, 400);
    if (request.method === "DELETE") {
      provider.configured = false;
      delete (provider as { source?: string }).source;
      return json({ success: true });
    }
    const body = await request.json<{ apiKey?: string }>();
    if (!body.apiKey?.trim()) return error("apiKey is required", 400);
    provider.configured = true;
    (provider as { source?: string }).source = "stored";
    return json({ success: true });
  }
  if (kind === "logout") {
    const provider = authState.oauthProviders.find((candidate) => candidate.id === providerId);
    if (!provider) return error(`Unknown provider: ${providerId}`, 400);
    provider.loggedIn = false;
    return json({ ok: true });
  }
  if (kind === "login") return error(demoOnlyMessage(), 501);
  return error("Not found", 404);
}

async function modelsConfigRoute(request: MockRequest): Promise<Response> {
  const sub = request.segments[2];
  if (!sub) {
    if (request.method === "PUT") {
      modelsConfig = await request.json();
      return json({ success: true });
    }
    return json(modelsConfig);
  }
  if (sub === "test") {
    const body = await request.json<{ providerName?: string; model?: { id?: string } }>();
    await delay(900 + Math.random() * 600);
    const known = body.providerName && modelsConfig.providers[body.providerName];
    if (!known) return json({ ok: false, error: demoOnlyMessage() });
    return json({ ok: true, latencyMs: 640 + Math.round(Math.random() * 500), status: 200, responseText: currentDemoLocale() === "zh" ? "你好！连接正常。" : "Hello! The connection works." });
  }
  if (sub === "discover") {
    await delay(900);
    const body = await request.json<{ providerName?: string }>();
    if (body.providerName !== "claude-gateway") return json({ error: demoOnlyMessage() }, 502);
    return json({
      endpoint: "https://llm-gateway.example.com/v1/models",
      models: [
        { id: "claude-opus-5", name: "Claude Opus 5" },
        { id: "claude-sonnet-5", name: "Claude Sonnet 5" },
        { id: "claude-haiku-4-5", name: "Claude Haiku 4.5" },
        { id: "claude-fable-5-1", name: "Claude Fable 5.1" },
        { id: "claude-opus-4-8", name: "Claude Opus 4.8" },
      ],
    });
  }
  if (sub === "catalog") {
    await delay(500);
    const query = (request.query("q") ?? "").trim();
    const match = Object.entries(MODEL_PRICING).find(([ref]) => ref.split("/")[1] === query);
    if (!match) return json({ error: demoOnlyMessage() }, 502);
    const [, price] = match;
    return json({
      recommendation: {
        exactMatches: 3,
        metadataMethod: "consensus",
        preset: { reasoning: true, input: ["text", "image"], contextWindow: 1_000_000, maxTokens: 128_000, cost: price },
        price: { status: "reliable", method: "consensus", cost: price },
      },
    });
  }
  return error("Not found", 404);
}

export function usageReport(providerId: string) {
  const capturedAt = Date.now();
  if (providerId === "openai-codex") {
    return {
      providerId,
      status: "ready",
      report: {
        providerId,
        providerName: "OpenAI Codex",
        capturedAt,
        buckets: [
          { id: "codex:primary", label: "5h", used: 23, remaining: 77, limit: 100, unit: "percent", windowMinutes: 300, resetsAt: Math.floor((capturedAt + 2.4 * 3600_000) / 1000) },
          { id: "codex:secondary", label: "7d", used: 41, remaining: 59, limit: 100, unit: "percent", windowMinutes: 10080, resetsAt: Math.floor((capturedAt + 3.2 * 86400_000) / 1000) },
        ],
        metrics: [],
      },
    };
  }
  if (providerId === "deepseek") {
    return {
      providerId,
      status: "ready",
      report: {
        providerId,
        providerName: "DeepSeek",
        capturedAt,
        buckets: [],
        metrics: [
          { id: "availability", label: "API calls", value: "Available" },
          { id: "cny-total", label: "Total balance", value: 66.66, unit: "currency", currency: "CNY" },
          { id: "cny-granted", label: "Granted balance", value: 6.66, unit: "currency", currency: "CNY" },
          { id: "cny-topped-up", label: "Topped-up balance", value: 60.00, unit: "currency", currency: "CNY" },
        ],
      },
    };
  }
  return { providerId, status: "auth-unavailable", message: demoOnlyMessage() };
}

async function skillsRoute(request: MockRequest): Promise<Response> {
  const sub = request.segments[2];
  if (!sub) {
    if (request.method === "PATCH") {
      const body = await request.json<{ filePath?: string; disableModelInvocation?: boolean }>();
      const skill = skillsState.skills.find((candidate) => candidate.filePath === body.filePath);
      if (!skill) return error("file not found", 404);
      skill.disableModelInvocation = Boolean(body.disableModelInvocation);
      return json({ success: true });
    }
    return json(skillsState);
  }
  if (sub === "search") {
    await delay(700);
    const body = await request.json<{ query?: string }>();
    const query = (body.query ?? "").toLowerCase();
    const results = SKILL_SEARCH_RESULTS.filter((result) => !query || result.package.toLowerCase().includes(query) || query.split(/\s+/).some((word) => result.package.toLowerCase().includes(word)));
    return json({ results: results.length ? results : SKILL_SEARCH_RESULTS.slice(0, 4) });
  }
  if (sub === "check") return json({ results: [] });
  if (sub === "preview") {
    // Toolbox 0.2.0: per-package manual preview (the search API carries no
    // description; the real host pulls the SKILL.md via the skills CLI).
    await delay(500);
    const body = await request.json<{ package?: string }>();
    const name = (body.package ?? "").split("@").pop() || body.package || "skill";
    return json({
      description: `# ${name}\n\nUse this skill when the user asks for “${name}” work.\n\n## Steps\n\n1. Read the task and pick the smallest matching path.\n2. Apply the checklist below before answering.\n3. Summarize what changed and what to verify next.\n\n## Checklist\n\n- Inputs validated\n- Output format agreed\n- Follow-ups listed\n`,
    });
  }
  if (sub === "content") {
    // Installed-skill body view: the demo catalog has no real SKILL.md files.
    const body = await request.json<{ filePath?: string }>();
    const skill = skillsState.skills.find((candidate) => candidate.filePath === body.filePath);
    return json({ content: `# ${skill?.name ?? "Demo skill"}\n\n${skill?.description ?? "Static demo placeholder — the real SKILL.md lives on the machine that installed the skill."}\n` });
  }
  return error(demoOnlyMessage(), 501);
}

/** Official MCP registry (registry.modelcontextprotocol.io) — canned server
 *  search for the toolbox 0.2.0 registry source. Entries are fictional
 *  demo-labs servers in the real registry response shape. */
const MCP_REGISTRY_RESULTS = [
  {
    name: "demo-labs/fetch",
    title: "Fetch",
    description: "HTTP fetch server — pull pages and JSON APIs into the session.",
    version: "1.4.2",
    remote: { type: "http", url: "https://mcp.demo-labs.dev/fetch" },
    repository: "https://github.com/demo-labs/fetch-mcp",
    websiteUrl: "https://demo-labs.dev/fetch",
    packages: ["npm:@demo-labs/fetch-mcp"],
  },
  {
    name: "demo-labs/memory",
    title: "Memory",
    description: "Knowledge-graph memory store with project-scoped namespaces.",
    version: "0.9.3",
    remote: { type: "stdio", url: "" },
    repository: "https://github.com/demo-labs/memory-mcp",
    packages: ["npm:@demo-labs/memory-mcp"],
  },
  {
    name: "demo-labs/git-inspect",
    title: "Git Inspect",
    description: "Read-only git inspection tools for review workflows.",
    version: "2.1.0",
    remote: { type: "stdio", url: "" },
    repository: "https://github.com/demo-labs/git-inspect-mcp",
    packages: [],
  },
];

const mcpCatalogState = structuredClone(mcpCatalogJson) as { servers: Array<Record<string, unknown>> } & Record<string, unknown>;
const DEMO_MCP_SERVER = {
  name: "demo-labs-fetch",
  scope: "global",
  sourcePath: "/Users/demo/.pi/agent/mcp.json",
  configKey: "demo-labs-fetch",
  enabled: true,
  excludedTools: [],
  validated: true,
  envNames: [],
  headerNames: [],
  usesOAuth: false,
  commandFields: [],
  variableReferences: [],
  masked: false,
  transport: "http",
  exposure: "codemode",
  description: "Demo MCP server (static mock) — HTTP fetch over canned payloads.",
};

async function mcpRoute(request: MockRequest): Promise<Response> {
  if (request.segments[2] === "search" && request.method === "POST") {
    await delay(600);
    const body = await request.json<{ query?: string }>();
    const query = (body.query ?? "").toLowerCase();
    const results = MCP_REGISTRY_RESULTS.filter((server) => !query || `${server.name} ${server.title} ${server.description}`.toLowerCase().includes(query));
    return json({ results: results.length ? results : MCP_REGISTRY_RESULTS.slice(0, 3) });
  }
  // Toolbox list variant: GET /api/mcp with an x-mcp-cwd HEADER (no query),
  // which the recorded replay table never matches. Answer both callers with
  // the recorded catalog plus one fictional demo server.
  if (request.method === "GET") {
    await delay(300);
    const body = structuredClone(mcpCatalogState);
    body.servers = [DEMO_MCP_SERVER];
    return json(body);
  }
  return error(demoOnlyMessage(), 501);
}

async function pluginsRoute(request: MockRequest): Promise<Response> {
  if (request.segments[2] === "check") {
    await delay(800);
    return json({ results: PLUGINS_RESPONSE.packages.map((pkg) => ({ source: pkg.source, scope: pkg.scope, displayName: pkg.packageName ?? pkg.source, type: "npm", state: "up-to-date" })) });
  }
  if (request.method === "GET") return json(PLUGINS_RESPONSE);
  await delay(500);
  return error(demoOnlyMessage(), 501);
}

async function subagentsRoute(request: MockRequest): Promise<Response> {
  const sub = request.segments[2];
  if (sub === "settings") {
    if (request.method === "PUT") {
      const body = await request.json<{ enabled?: boolean; maxConcurrent?: number }>();
      if (typeof body.enabled === "boolean") settings.subagentsEnabled = body.enabled;
      if (typeof body.maxConcurrent === "number") settings.subagentMaxConcurrent = body.maxConcurrent;
    }
    return json({ enabled: settings.subagentsEnabled, maxConcurrent: settings.subagentMaxConcurrent });
  }
  if (sub === "profiles") {
    if (request.method === "GET") return json(profilesState);
    const body = await request.json<{ scope?: string; name?: string; enabled?: boolean; profile?: Record<string, unknown> & { name: string } }>();
    if (request.method === "PATCH") {
      const profile = profilesState.profiles.find((candidate) => candidate.name === body.name && candidate.scope === body.scope);
      if (!profile) return error("Agent profile not found", 404);
      profile.enabled = Boolean(body.enabled);
      return json({ profile });
    }
    if (request.method === "PUT" && body.profile) {
      const saved = { ...body.profile, scope: body.scope ?? "global", enabled: body.profile.enabled ?? true } as (typeof profilesState.profiles)[number];
      profilesState.profiles = [...profilesState.profiles.filter((candidate) => !(candidate.name === saved.name && candidate.scope === saved.scope)), saved];
      return json({ profile: saved });
    }
    if (request.method === "DELETE") {
      profilesState.profiles = profilesState.profiles.filter((candidate) => !(candidate.name === body.name && candidate.scope === body.scope));
      return json({ ok: true });
    }
  }
  return error("Not found", 404);
}

/**
 * /api/queue-modes — Settings › General's steering / follow-up modes. Session
 * scoped choices are not shown; the demo keeps the global pair in memory.
 */
const queueModes = { steeringMode: "one-at-a-time" as "one-at-a-time" | "all", followUpMode: "all" as "one-at-a-time" | "all" };
async function queueModesRoute(request: MockRequest): Promise<Response> {
  if (request.method === "PUT") {
    const body = await request.json<{ steeringMode?: string; followUpMode?: string }>();
    if (body.steeringMode === "one-at-a-time" || body.steeringMode === "all") queueModes.steeringMode = body.steeringMode;
    if (body.followUpMode === "one-at-a-time" || body.followUpMode === "all") queueModes.followUpMode = body.followUpMode;
  }
  return json({ ...queueModes });
}

/**
 * /api/file-recents — the right dock's MRU list (Recent files / Recent folders).
 * Seeded with the tutorial's own files so the dropdowns have something to open.
 */
const fileRecents: Array<{ path: string; kind: "file" | "folder"; at: number }> = [
  { path: "/Users/demo/code/pi-web/README.md", kind: "file", at: Date.now() - 5 * 60_000 },
  { path: "/Users/demo/code/pi-web/components/AppShell.tsx", kind: "file", at: Date.now() - 26 * 60_000 },
  { path: "/Users/demo/code/pi-web/lib/format-duration.ts", kind: "file", at: Date.now() - 3 * 3600_000 },
  { path: "/Users/demo/code/pi-web/examples/aiti-vite-demo", kind: "folder", at: Date.now() - 4 * 3600_000 },
];
async function fileRecentsRoute(request: MockRequest): Promise<Response> {
  if (request.method === "GET") return json({ entries: fileRecents });
  const body = await request.json<{ path?: string; kind?: "file" | "folder"; action?: string }>();
  const path = typeof body.path === "string" ? body.path : "";
  if (path) {
    const kind = body.kind === "folder" ? "folder" : "file";
    if (body.action === "forget") {
      const index = fileRecents.findIndex((entry) => entry.path === path && entry.kind === kind);
      if (index >= 0) fileRecents.splice(index, 1);
    } else {
      const existing = fileRecents.findIndex((entry) => entry.path === path && entry.kind === kind);
      const entry: { path: string; kind: "file" | "folder"; at: number } = { path, kind, at: Date.now() };
      if (existing >= 0) fileRecents.splice(existing, 1);
      fileRecents.unshift(entry);
      if (fileRecents.length > 20) fileRecents.length = 20;
    }
  }
  return json({ entries: fileRecents });
}

export async function settingsRoutes(request: MockRequest): Promise<Response> {
  switch (request.segments[1]) {
    case "models": return modelsRoute(request);
    case "queue-modes": return queueModesRoute(request);
    case "file-recents": return fileRecentsRoute(request);
    case "auth": return authRoute(request);
    case "models-config": return modelsConfigRoute(request);
    case "provider-usage": {
      await delay(900);
      const body = await request.json<{ providerId?: string }>();
      return json(usageReport(body.providerId ?? ""));
    }
    case "skills": return skillsRoute(request);
    case "mcp": return mcpRoute(request);
    case "plugins": return pluginsRoute(request);
    case "subagents": return subagentsRoute(request);
    case "tools": {
      if (request.method === "PUT") return error("PowerShell tool settings are only available on Windows", 404);
      // Full host shape (captured): GeneralSettings reads builtinTools directly.
      return json({
        isWindows: false,
        powerShellEnabled: settings.powerShellEnabled,
        builtinTools: ["read", "edit", "write", "bash"],
        codemode: "automatic",
        codemodeMode: { value: "on" },
        codemodeInlineBudget: {},
      });
    }
    case "web-auth":
      return request.method === "GET" ? json({ enabled: false, authenticated: true }) : json({ ok: true });
    default:
      return error(`Not found: ${request.path}`, 404);
  }
}
