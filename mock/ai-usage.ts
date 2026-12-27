/**
 * aiti-ai-usage mock: the usage report endpoints (/api/extensions/aiti-ai-usage/*)
 * answered from one synthetic, sanitized dataset.
 *
 * The real extension aggregates a local SQLite usage database (usage_caliber,
 * daily_model, daily_key, key_req, sessions, user_msgs). The static demo has no
 * database, so this module builds ~290 synthetic message events plus derived key
 * requests and user messages spanning the last 30 days (with a few older events
 * so the "all" range differs from "30d"), all anchored to Date.now(). Every
 * endpoint aggregates from that same dataset, following the real server shapes
 * in extensions/aiti-ai-usage/server/api.ts.
 */
import { type MockRequest, json } from "./http";

const DAY_MS = 86_400_000;
const UNKNOWN_WS = "(未知)";

// ---------------------------------------------------------------- fixtures

interface ModelCombo {
  agent: string;
  provider: string;
  model: string;
  weight: number;
}

const MODEL_COMBOS: ModelCombo[] = [
  { agent: "pi", provider: "openai-codex", model: "gpt-5.5", weight: 14 },
  { agent: "pi", provider: "openai-codex", model: "gpt-5.4", weight: 10 },
  { agent: "codex", provider: "openai-codex", model: "gpt-5.5", weight: 10 },
  { agent: "codex", provider: "openai-codex", model: "gpt-5.4", weight: 7 },
  { agent: "pi", provider: "deepseek", model: "deepseek-v4.1-flash", weight: 14 },
  { agent: "cursor", provider: "deepseek", model: "deepseek-v4.1-flash", weight: 6 },
  { agent: "pi", provider: "zai-coding-cn", model: "glm-5.3-flash", weight: 12 },
  { agent: "cursor", provider: "zai-coding-cn", model: "glm-5.3-flash", weight: 6 },
  { agent: "claude-code", provider: "openrouter", model: "claude-sonnet-5", weight: 10 },
  { agent: "pi", provider: "openrouter", model: "claude-sonnet-5", weight: 7 },
  { agent: "codex", provider: "openrouter", model: "gpt-5.5", weight: 4 },
  { agent: "pi", provider: "kimi-coding", model: "kimi-k2.7-code", weight: 6 },
];

const PROVIDER_KEYS: Record<string, Array<{ name: string; weight: number }>> = {
  "openai-codex": [{ name: "prod-main", weight: 6 }, { name: "team-a", weight: 4 }],
  deepseek: [{ name: "prod-main", weight: 6 }, { name: "free-a", weight: 4 }],
  "zai-coding-cn": [{ name: "team-a", weight: 6 }, { name: "free-a", weight: 4 }],
  openrouter: [{ name: "prod-main", weight: 5 }, { name: "team-a", weight: 5 }],
  "kimi-coding": [{ name: "prod-main", weight: 1 }],
};

interface ModelPrice { input: number; output: number; cacheRead: number; cacheWrite: number }

/** USD per 1M tokens (fictional demo pricing). */
const MODEL_PRICES: Record<string, ModelPrice> = {
  "gpt-5.5": { input: 2.5, output: 15, cacheRead: 0.25, cacheWrite: 3.75 },
  "gpt-5.4": { input: 1.5, output: 8, cacheRead: 0.15, cacheWrite: 2 },
  "deepseek-v4.1-flash": { input: 0.28, output: 0.42, cacheRead: 0.07, cacheWrite: 0.28 },
  "glm-5.3-flash": { input: 0.35, output: 1.4, cacheRead: 0.07, cacheWrite: 0.35 },
  "claude-sonnet-5": { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
  "kimi-k2.7-code": { input: 0.6, output: 2.5, cacheRead: 0.1, cacheWrite: 0.6 },
};

type SessionState = "running" | "active" | "idle" | "ended" | "archived";

interface SessionSeed {
  id: string;
  cwd: string;
  title: string;
  state: SessionState;
  archived: boolean;
  endReason: string | null;
  client: string;
}

const SESSION_SEEDS: SessionSeed[] = [
  { id: "u-7f3a01", cwd: "/Users/demo/code/pi-web", title: "Usage report overview refresh", state: "running", archived: false, endReason: null, client: "web-7c1a" },
  { id: "u-7f3a02", cwd: "/Users/demo/code/pi-web", title: "Provider fallback routing", state: "active", archived: false, endReason: null, client: "web-7c1a" },
  { id: "u-7f3a03", cwd: "/Users/demo/code/aiti-docs", title: "Docs: model governance guide", state: "active", archived: false, endReason: null, client: "cli-2b9e" },
  { id: "u-7f3a04", cwd: "/Users/demo/code/acme-shop", title: "Checkout flow QA notes", state: "active", archived: false, endReason: null, client: "web-7c1a" },
  { id: "u-7f3a05", cwd: "/Users/demo/code/pi-web", title: "Usage tab layout polish", state: "idle", archived: false, endReason: null, client: "cli-2b9e" },
  { id: "u-7f3a06", cwd: "/Users/demo/code/aiti-docs", title: "GLM flash benchmark", state: "idle", archived: false, endReason: null, client: "web-7c1a" },
  { id: "u-7f3a07", cwd: "/Users/demo/code/pi-web", title: "Billing CSV export check", state: "ended", archived: false, endReason: "completed", client: "web-7c1a" },
  { id: "u-7f3a08", cwd: "/Users/demo/code/aiti-docs", title: "Docs sidebar TOC cleanup", state: "ended", archived: false, endReason: "completed", client: "cli-2b9e" },
  { id: "u-7f3a09", cwd: "/Users/demo/code/acme-shop", title: "Cart totals rounding fix", state: "ended", archived: false, endReason: "completed", client: "web-7c1a" },
  { id: "u-7f3a0a", cwd: "/Users/demo/code/pi-web", title: "Session list virtualization", state: "ended", archived: false, endReason: "completed", client: "cli-2b9e" },
  { id: "u-7f3a0b", cwd: "/Users/demo/code/aiti-docs", title: "Release notes draft v0.9", state: "ended", archived: false, endReason: "completed", client: "web-7c1a" },
  { id: "u-7f3a0c", cwd: "/Users/demo/code/acme-shop", title: "Product filter facets", state: "ended", archived: false, endReason: "user_stopped", client: "web-7c1a" },
  { id: "u-7f3a0d", cwd: "/Users/demo/code/pi-web", title: "Key rotation smoke test", state: "ended", archived: false, endReason: "completed", client: "cli-2b9e" },
  { id: "u-7f3a0e", cwd: "/Users/demo/code/aiti-docs", title: "Search index rebuild", state: "ended", archived: false, endReason: "idle_timeout", client: "cli-2b9e" },
  { id: "u-7f3a0f", cwd: "/Users/demo/code/acme-shop", title: "Legacy cart migration", state: "archived", archived: true, endReason: "archived", client: "web-7c1a" },
  { id: "u-7f3a10", cwd: "/Users/demo/code/pi-web", title: "Old usage spike investigation", state: "archived", archived: true, endReason: "archived", client: "cli-2b9e" },
];

const OLD_DAY_OFFSETS = [33, 37, 41, 46, 50, 54, 58, 63, 68, 72];

/** Format tokens for quoted user messages (gt itself is derived from quoteLines > 0). */
const QUOTE_PATTERNS: string[][] = [
  ["fileref"],
  ["gt3"],
  ["gtnested"],
  ["bbcode", "attrib"],
  ["gt3", "fileref"],
  ["attrib"],
  ["gtnested", "fileref"],
];

// ---------------------------------------------------------------- date helpers

function localDay(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function localHour(ts: number): string {
  return String(new Date(ts).getHours()).padStart(2, "0");
}

function startOfLocalDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Deterministic PRNG so every reload shows the same synthetic report. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted<T extends { weight: number }>(items: readonly T[], rand: () => number): T {
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  let r = rand() * total;
  for (const item of items) {
    r -= item.weight;
    if (r < 0) return item;
  }
  return items[items.length - 1];
}

// ---------------------------------------------------------------- dataset shapes

interface UsageEvent {
  ts: number;
  day: string;
  hour: string;
  sessionId: string;
  agent: string;
  provider: string;
  model: string;
  keyName: string;
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  reasoning: number;
  totalTokens: number;
  cost: number;
  credits: number;
  msgs: number;
}

interface KeyReq {
  ts: number;
  day: string;
  hour: string;
  sessionId: string;
  client: string;
  provider: string;
  model: string;
  keyName: string;
  status: number;
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

type UserKind = "human" | "agent" | "external";

interface UserMsg {
  ts: number;
  day: string;
  sessionId: string;
  kind: UserKind;
  quoteLines: number;
  quoteKinds: string[];
  chars: number;
  image: boolean;
}

interface SessionRecord {
  id: string;
  cwd: string;
  title: string;
  startedAt: number;
  lastTs: number;
  msgs: number;
  totalTokens: number;
  cost: number;
  archived: number;
  state: SessionState;
  endReason: string | null;
  client: string;
}

interface UsageDataset {
  builtDay: string;
  events: UsageEvent[];
  keyReqs: KeyReq[];
  userMsgs: UserMsg[];
  sessions: SessionRecord[];
}

function makeEvent(
  combo: ModelCombo,
  keyName: string,
  meta: { ts: number; sessionId: string; agent?: string },
  rand: () => number,
): UsageEvent {
  const input = Math.round(900 + rand() * 18000 + rand() * rand() * 26000);
  const output = Math.round(120 + rand() * 1200 + rand() * rand() * 2200);
  const cacheRead = rand() < 0.62 ? Math.round(input * (0.15 + rand() * 0.65)) : 0;
  const cacheWrite = rand() < 0.35 ? Math.round(rand() * 2400) : 0;
  const reasoning = rand() < 0.3 ? Math.round(rand() * 1200) : 0;
  const totalTokens = input + output + cacheRead + cacheWrite + reasoning;
  const price = MODEL_PRICES[combo.model] ?? { input: 1, output: 4, cacheRead: 0.1, cacheWrite: 1 };
  const cost = Number(
    ((input * price.input + output * price.output + cacheRead * price.cacheRead + cacheWrite * price.cacheWrite) / 1e6).toFixed(6),
  );
  const credits = combo.provider === "zai-coding-cn" ? Number(((totalTokens / 1000) * 0.12).toFixed(3)) : 0;
  return {
    ts: meta.ts,
    day: localDay(meta.ts),
    hour: localHour(meta.ts),
    sessionId: meta.sessionId,
    agent: meta.agent ?? combo.agent,
    provider: combo.provider,
    model: combo.model,
    keyName,
    input,
    output,
    cacheRead,
    cacheWrite,
    reasoning,
    totalTokens,
    cost,
    credits,
    msgs: 1,
  };
}

function buildDataset(now: number, builtDay: string): UsageDataset {
  const rand = mulberry32(20261227);
  const events: UsageEvent[] = [];
  const nonArchived = SESSION_SEEDS.filter((seed) => !seed.archived);
  let globalIdx = 0;

  for (let d = 29; d >= 0; d--) {
    const dayStart = startOfLocalDay(now - d * DAY_MS);
    const count = 8 + Math.floor(rand() * 4);
    for (let i = 0; i < count; i++) {
      const combo = pickWeighted(MODEL_COMBOS, rand);
      const keys = PROVIDER_KEYS[combo.provider];
      const keyName = pickWeighted(keys, rand).name;

      let seed: SessionSeed;
      if (d === 0 && i < 6) {
        seed = SESSION_SEEDS[[0, 1, 2, 3, 0, 4][i]];
      } else if (globalIdx < SESSION_SEEDS.length) {
        seed = SESSION_SEEDS[globalIdx];
      } else if (rand() < 0.08) {
        seed = SESSION_SEEDS[14 + Math.floor(rand() * 2)];
      } else {
        seed = nonArchived[Math.floor(rand() * nonArchived.length)];
      }

      let ts: number;
      if (d === 0) {
        const msSince = Math.max(1, now - dayStart);
        if (i === 0) ts = Math.max(dayStart, now - 3 * 60_000);
        else if (i === 1) ts = Math.max(dayStart, now - Math.min(55 * 60_000, Math.floor(msSince * 0.5)));
        else ts = dayStart + Math.floor(rand() * msSince);
      } else {
        ts = dayStart
          + Math.floor(rand() * 24) * 3_600_000
          + Math.floor(rand() * 60) * 60_000
          + Math.floor(rand() * 60) * 1000;
        ts = Math.min(ts, dayStart + DAY_MS - 1000);
      }

      events.push(makeEvent(combo, keyName, { ts, sessionId: seed.id }, rand));
      globalIdx += 1;
    }
  }

  for (const offset of OLD_DAY_OFFSETS) {
    const dayStart = startOfLocalDay(now - offset * DAY_MS);
    const combo = pickWeighted(MODEL_COMBOS, rand);
    const keys = PROVIDER_KEYS[combo.provider];
    const keyName = pickWeighted(keys, rand).name;
    const seed = SESSION_SEEDS[Math.floor(rand() * SESSION_SEEDS.length)];
    const ts = dayStart + (9 + Math.floor(rand() * 10)) * 3_600_000 + Math.floor(rand() * 3600) * 1000;
    events.push(makeEvent(combo, keyName, { ts, sessionId: seed.id }, rand));
  }

  const clientOf = new Map(SESSION_SEEDS.map((seed) => [seed.id, seed.client]));
  const keyReqs: KeyReq[] = [];
  for (const ev of events) {
    const client = clientOf.get(ev.sessionId) ?? "web-7c1a";
    keyReqs.push({
      ts: ev.ts,
      day: ev.day,
      hour: ev.hour,
      sessionId: ev.sessionId,
      client,
      provider: ev.provider,
      model: ev.model,
      keyName: ev.keyName,
      status: 200,
      input: ev.input,
      output: ev.output,
      cacheRead: ev.cacheRead,
      cacheWrite: ev.cacheWrite,
    });
    const roll = rand();
    const failStatus = roll < 0.055 ? 429 : roll < 0.075 ? 500 : 0;
    if (failStatus) {
      const rts = Math.max(0, ev.ts - 1500 - Math.floor(rand() * 3000));
      keyReqs.push({
        ts: rts,
        day: localDay(rts),
        hour: localHour(rts),
        sessionId: ev.sessionId,
        client,
        provider: ev.provider,
        model: ev.model,
        keyName: ev.keyName,
        status: failStatus,
        input: 0,
        output: 0,
        cacheRead: 0,
        cacheWrite: 0,
      });
    }
  }

  const stats = new Map<string, { startedAt: number; lastTs: number; msgs: number; totalTokens: number; cost: number }>();
  for (const seed of SESSION_SEEDS) {
    stats.set(seed.id, { startedAt: 0, lastTs: 0, msgs: 0, totalTokens: 0, cost: 0 });
  }
  for (const ev of events) {
    const s = stats.get(ev.sessionId);
    if (!s) continue;
    if (!s.startedAt || ev.ts < s.startedAt) s.startedAt = ev.ts;
    if (ev.ts > s.lastTs) s.lastTs = ev.ts;
    s.msgs += ev.msgs;
    s.totalTokens += ev.totalTokens;
    s.cost += ev.cost;
  }
  const sessions: SessionRecord[] = SESSION_SEEDS.map((seed) => {
    const s = stats.get(seed.id)!;
    return {
      id: seed.id,
      cwd: seed.cwd,
      title: seed.title,
      startedAt: s.startedAt || now,
      lastTs: s.lastTs || now,
      msgs: s.msgs,
      totalTokens: s.totalTokens,
      cost: Number(s.cost.toFixed(6)),
      archived: seed.archived ? 1 : 0,
      state: seed.state,
      endReason: seed.endReason,
      client: seed.client,
    };
  });

  const userMsgs: UserMsg[] = [];
  let quotedCounter = 0;
  const pushUserMsg = (kind: UserKind, ts: number, sessionId: string) => {
    const chars = 18 + Math.floor(rand() * 380);
    const quoted = kind === "human" && rand() < 0.24;
    let quoteLines = 0;
    let quoteKinds: string[] = [];
    if (quoted) {
      quoteLines = 1 + Math.floor(rand() * 3);
      quoteKinds = QUOTE_PATTERNS[quotedCounter % QUOTE_PATTERNS.length];
      quotedCounter += 1;
    }
    userMsgs.push({
      ts,
      day: localDay(ts),
      sessionId,
      kind,
      quoteLines,
      quoteKinds,
      chars,
      image: kind === "human" && rand() < 0.05,
    });
  };

  for (let d = 29; d >= 0; d--) {
    const dayStart = startOfLocalDay(now - d * DAY_MS);
    const msSince = d === 0 ? Math.max(1, now - dayStart) : DAY_MS;
    const randTs = () => (d === 0
      ? dayStart + Math.floor(rand() * msSince)
      : Math.min(dayStart + DAY_MS - 1000, dayStart + Math.floor(rand() * 24) * 3_600_000 + Math.floor(rand() * 3600) * 1000));
    const pickSession = () => nonArchived[Math.floor(rand() * nonArchived.length)].id;
    const humanCount = 3 + Math.floor(rand() * 4);
    for (let i = 0; i < humanCount; i++) pushUserMsg("human", randTs(), pickSession());
    if (rand() < 0.55) pushUserMsg("agent", randTs(), pickSession());
    if (rand() < 0.25) pushUserMsg("external", randTs(), pickSession());
  }
  for (const offset of OLD_DAY_OFFSETS) {
    const dayStart = startOfLocalDay(now - offset * DAY_MS);
    const count = 1 + Math.floor(rand() * 2);
    for (let i = 0; i < count; i++) {
      const ts = dayStart + (9 + Math.floor(rand() * 9)) * 3_600_000 + Math.floor(rand() * 3600) * 1000;
      pushUserMsg("human", ts, SESSION_SEEDS[Math.floor(rand() * SESSION_SEEDS.length)].id);
    }
  }

  return { builtDay, events, keyReqs, userMsgs, sessions };
}

let datasetCache: UsageDataset | null = null;

function getDataset(): UsageDataset {
  const today = localDay(Date.now());
  if (!datasetCache || datasetCache.builtDay !== today) {
    datasetCache = buildDataset(Date.now(), today);
  }
  return datasetCache;
}

// ---------------------------------------------------------------- range / filter

interface RangeSpec {
  label: string;
  months: boolean;
  match: (day: string) => boolean;
}

/** Mirrors resolveRange() in the real API (from/to > day > month > days > all). */
function resolveRange(sp: URLSearchParams, now: number): RangeSpec {
  const month = sp.get("month");
  const day = sp.get("day");
  const days = Math.max(0, parseInt(sp.get("days") ?? "0", 10) || 0);
  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  const from = sp.get("from");
  const to = sp.get("to");
  const validFrom = from && DAY.test(from) ? from : "";
  const validTo = to && DAY.test(to) ? to : "";
  if (validFrom || validTo) {
    const spanDays = validFrom && validTo
      ? Math.max(0, Math.round((Date.parse(validTo) - Date.parse(validFrom)) / DAY_MS))
      : 0;
    return {
      label: `${from || "…"} ~ ${to || "…"}`,
      months: spanDays > 60,
      match: (d) => (!validFrom || d >= validFrom) && (!validTo || d <= validTo),
    };
  }
  if (day && DAY.test(day)) {
    return { label: day, months: false, match: (d) => d === day };
  }
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    return { label: month, months: false, match: (d) => d.startsWith(`${month}-`) };
  }
  if (days > 0) {
    const since = localDay(now - days * DAY_MS);
    return { label: `${days}d`, months: days > 60, match: (d) => d >= since };
  }
  return { label: "all", months: true, match: () => true };
}

interface RowFilter {
  provider: string;
  model: string;
  agent: string;
  useAgent: boolean;
}

function readFilter(sp: URLSearchParams, useAgent: boolean): RowFilter {
  return {
    provider: (sp.get("provider") ?? "").trim(),
    model: (sp.get("model") ?? "").trim(),
    agent: useAgent ? (sp.get("agent") ?? "").trim() : "",
    useAgent,
  };
}

function matchFilter(f: RowFilter, row: { provider: string; model: string; agent?: string }): boolean {
  if (f.provider && row.provider !== f.provider) return false;
  if (f.model && row.model !== f.model) return false;
  if (f.useAgent && f.agent && row.agent !== f.agent) return false;
  return true;
}

function roundCost(n: number): number {
  return Number(n.toFixed(6));
}

function roundCredits(n: number): number {
  return Number(n.toFixed(3));
}

function uniqueSorted(values: Iterable<string>): string[] {
  return [...new Set(values)].filter(Boolean).sort();
}

// ---------------------------------------------------------------- endpoints

function status(): unknown {
  const ds = getDataset();
  return {
    db: "usage.sqlite",
    sessions: {
      n: ds.sessions.length,
      running: ds.sessions.filter((s) => s.state === "running").length,
      archived: ds.sessions.reduce((sum, s) => sum + s.archived, 0),
    },
    msgUsage: { n: ds.events.length },
    keyReq: { n: ds.keyReqs.length },
    clients: new Set(ds.sessions.map((s) => s.client)).size,
    mapped: ds.sessions.length,
  };
}

function facets(sp: URLSearchParams): unknown {
  const ds = getDataset();
  const provider = (sp.get("provider") ?? "").trim();
  const modelSet = new Set<string>();
  for (const ev of ds.events) {
    if (!provider || ev.provider === provider) modelSet.add(ev.model);
  }
  for (const k of ds.keyReqs) {
    if ((!provider || k.provider === provider) && k.model && k.model !== "?") modelSet.add(k.model);
  }
  return {
    agents: uniqueSorted(ds.events.map((e) => e.agent)),
    providers: uniqueSorted([...ds.events.map((e) => e.provider), ...ds.keyReqs.map((k) => k.provider)]),
    models: [...modelSet].sort(),
    modelCombos: uniqueSorted(ds.events.filter((e) => !provider || e.provider === provider).map((e) => `${e.provider}/${e.model}`)),
    workspaces: uniqueSorted(ds.sessions.map((s) => s.cwd)),
    keys: uniqueSorted(ds.keyReqs.map((k) => k.keyName)),
  };
}

function buildOverview(sp: URLSearchParams): unknown {
  const ds = getDataset();
  const now = Date.now();
  const range = resolveRange(sp, now);
  const f = readFilter(sp, true);
  const fp = readFilter(sp, false);

  const events = ds.events.filter((e) => range.match(e.day) && matchFilter(f, e));
  const keyReqs = ds.keyReqs.filter((k) => range.match(k.day) && matchFilter(fp, k));

  const totals = {
    msgs: events.reduce((sum, e) => sum + e.msgs, 0),
    tokens: events.reduce((sum, e) => sum + e.totalTokens, 0),
    cost: roundCost(events.reduce((sum, e) => sum + e.cost, 0)),
    credits: roundCredits(events.reduce((sum, e) => sum + e.credits, 0)),
  };
  const keyTotals = {
    reqs: keyReqs.length,
    err429: keyReqs.filter((k) => k.status === 429).length,
  };

  const seriesMap = new Map<string, { bucket: string; provider: string; tokens: number; cost: number; credits: number }>();
  for (const ev of events) {
    const bucket = range.months ? ev.day.slice(0, 7) : ev.day;
    const key = `${bucket}|${ev.provider}`;
    const entry = seriesMap.get(key) ?? { bucket, provider: ev.provider, tokens: 0, cost: 0, credits: 0 };
    entry.tokens += ev.totalTokens;
    entry.cost += ev.cost;
    entry.credits += ev.credits;
    seriesMap.set(key, entry);
  }
  const series = [...seriesMap.values()]
    .map((s) => ({ bucket: s.bucket, provider: s.provider, tokens: s.tokens, cost: roundCost(s.cost), credits: roundCredits(s.credits) }))
    .sort((a, b) => a.bucket.localeCompare(b.bucket) || a.provider.localeCompare(b.provider));

  const topMap = new Map<string, { agent: string; provider: string; model: string; msgs: number; tokens: number; cost: number; credits: number }>();
  for (const ev of events) {
    const key = `${ev.agent}|${ev.provider}|${ev.model}`;
    const entry = topMap.get(key) ?? { agent: ev.agent, provider: ev.provider, model: ev.model, msgs: 0, tokens: 0, cost: 0, credits: 0 };
    entry.msgs += ev.msgs;
    entry.tokens += ev.totalTokens;
    entry.cost += ev.cost;
    entry.credits += ev.credits;
    topMap.set(key, entry);
  }
  const topModels = [...topMap.values()]
    .sort((a, b) => b.tokens - a.tokens || b.credits - a.credits)
    .slice(0, 10)
    .map((m) => ({ ...m, cost: roundCost(m.cost), credits: roundCredits(m.credits) }));

  const win = (minDay: string | null) => {
    const winEvents = ds.events.filter((e) => matchFilter(f, e) && (minDay === null || e.day >= minDay));
    const winKeys = ds.keyReqs.filter((k) => matchFilter(fp, k) && (minDay === null || k.day >= minDay));
    const winUsers = ds.userMsgs.filter((u) => u.kind === "human" && (minDay === null || u.day >= minDay));
    return {
      tokens: winEvents.reduce((sum, e) => sum + e.totalTokens, 0),
      cost: roundCost(winEvents.reduce((sum, e) => sum + e.cost, 0)),
      credits: roundCredits(winEvents.reduce((sum, e) => sum + e.credits, 0)),
      msgs: winEvents.reduce((sum, e) => sum + e.msgs, 0),
      reqs: winKeys.length,
      err429: winKeys.filter((k) => k.status === 429).length,
      userMsgs: winUsers.length,
      userQuoted: winUsers.filter((u) => u.quoteLines > 0).length,
    };
  };

  return {
    label: range.label,
    totals,
    keyTotals,
    series,
    topModels,
    fixed: {
      today: win(localDay(now)),
      week: win(localDay(now - 7 * DAY_MS)),
      days30: win(localDay(now - 30 * DAY_MS)),
      all: win(null),
    },
  };
}

function buildModels(sp: URLSearchParams): unknown {
  const ds = getDataset();
  const range = resolveRange(sp, Date.now());
  const f = readFilter(sp, true);
  const map = new Map<string, {
    agent: string; provider: string; model: string;
    msgs: number; input: number; output: number; cacheRead: number; cacheWrite: number;
    reasoning: number; totalTokens: number; cost: number; credits: number;
  }>();
  for (const ev of ds.events) {
    if (!range.match(ev.day) || !matchFilter(f, ev)) continue;
    const key = `${ev.agent}|${ev.provider}|${ev.model}`;
    const row = map.get(key) ?? {
      agent: ev.agent, provider: ev.provider, model: ev.model,
      msgs: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0,
      reasoning: 0, totalTokens: 0, cost: 0, credits: 0,
    };
    row.msgs += ev.msgs;
    row.input += ev.input;
    row.output += ev.output;
    row.cacheRead += ev.cacheRead;
    row.cacheWrite += ev.cacheWrite;
    row.reasoning += ev.reasoning;
    row.totalTokens += ev.totalTokens;
    row.cost += ev.cost;
    row.credits += ev.credits;
    map.set(key, row);
  }
  const rows = [...map.values()]
    .sort((a, b) => b.totalTokens - a.totalTokens || b.credits - a.credits)
    .map((r) => ({ ...r, cost: roundCost(r.cost), credits: roundCredits(r.credits) }));
  return { label: range.label, rows };
}

function buildKeys(sp: URLSearchParams): unknown {
  const ds = getDataset();
  const range = resolveRange(sp, Date.now());
  const fp = readFilter(sp, false);
  const map = new Map<string, {
    provider: string; keyName: string; reqs: number; ok: number; err429: number;
    input: number; output: number; cacheRead: number; cacheWrite: number;
    clients: Map<string, Set<string>>;
  }>();
  for (const k of ds.keyReqs) {
    if (!range.match(k.day) || !matchFilter(fp, k)) continue;
    const key = `${k.provider}|${k.keyName}`;
    const row = map.get(key) ?? {
      provider: k.provider, keyName: k.keyName, reqs: 0, ok: 0, err429: 0,
      input: 0, output: 0, cacheRead: 0, cacheWrite: 0, clients: new Map<string, Set<string>>(),
    };
    row.reqs += 1;
    if (k.status >= 200 && k.status <= 399) row.ok += 1;
    if (k.status === 429) row.err429 += 1;
    row.input += k.input;
    row.output += k.output;
    row.cacheRead += k.cacheRead;
    row.cacheWrite += k.cacheWrite;
    const sessions = row.clients.get(k.client) ?? new Set<string>();
    sessions.add(k.sessionId);
    row.clients.set(k.client, sessions);
    map.set(key, row);
  }
  const rows = [...map.values()]
    .sort((a, b) => b.reqs - a.reqs)
    .map((r) => ({
      provider: r.provider,
      keyName: r.keyName,
      reqs: r.reqs,
      ok: r.ok,
      err429: r.err429,
      input: r.input,
      output: r.output,
      cacheRead: r.cacheRead,
      cacheWrite: r.cacheWrite,
      sessions: [...r.clients.values()].reduce((sum, set) => sum + set.size, 0),
      clients: r.clients.size,
    }));
  return { label: range.label, rows };
}

const MSG_DIMS = ["workspace", "provider", "model", "agent", "hour", "day"] as const;
const PROXY_DIMS = ["workspace", "key", "provider", "model", "hour", "day"] as const;

function cwdMap(ds: UsageDataset): Map<string, string> {
  return new Map(ds.sessions.map((s) => [s.id, s.cwd || UNKNOWN_WS]));
}

function sessionDimValue(ev: UsageEvent, dim: string, cwds: Map<string, string>): string {
  switch (dim) {
    case "workspace": return cwds.get(ev.sessionId) ?? UNKNOWN_WS;
    case "provider": return ev.provider;
    case "model": return `${ev.provider}/${ev.model}`;
    case "agent": return ev.agent;
    case "hour": return ev.hour;
    case "day": return ev.day;
    default: return "";
  }
}

function proxyDimValue(k: KeyReq, dim: string, cwds: Map<string, string>): string {
  switch (dim) {
    case "workspace": return cwds.get(k.sessionId) ?? UNKNOWN_WS;
    case "key": return k.keyName || "(direct)";
    case "provider": return k.provider;
    case "model": return k.model || "?";
    case "hour": return k.hour;
    case "day": return k.day;
    default: return "";
  }
}

type MatrixBody = { label: string; caliber: "proxy" | "session"; dims: string[]; rows: Array<Record<string, string | number>> };

function buildMatrix(sp: URLSearchParams): { ok: true; body: MatrixBody } | { ok: false; error: string } {
  const ds = getDataset();
  const dimsParam = (sp.get("dims") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  let dims: string[];
  if (dimsParam.length) {
    dims = dimsParam;
  } else {
    dims = [sp.get("dim") ?? "workspace"];
    const d2 = sp.get("dim2") ?? "";
    if (d2 && d2 !== dims[0]) dims.push(d2);
  }
  dims = [...new Set(dims)];

  const useProxy = dims.includes("key");
  const allowed: readonly string[] = useProxy ? PROXY_DIMS : MSG_DIMS;
  const bad = dims.find((d) => !allowed.includes(d));
  if (bad) {
    return {
      ok: false,
      error: `unknown dim '${bad}' (${useProxy ? "proxy" : "session"} caliber allows: ${allowed.join(", ")})`,
    };
  }

  const range = resolveRange(sp, Date.now());
  const f = readFilter(sp, !useProxy);
  const cwds = cwdMap(ds);

  if (useProxy) {
    interface ProxyAcc {
      vals: string[]; reqs: number; ok: number; err429: number; errOther: number;
      tokens: number; input: number; output: number; cacheRead: number; cacheWrite: number;
    }
    const groups = new Map<string, ProxyAcc>();
    for (const k of ds.keyReqs) {
      if (!range.match(k.day) || !matchFilter(f, k)) continue;
      const vals = dims.map((d) => proxyDimValue(k, d, cwds));
      const gk = vals.join("\u0000");
      const acc = groups.get(gk) ?? {
        vals, reqs: 0, ok: 0, err429: 0, errOther: 0,
        tokens: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0,
      };
      acc.reqs += 1;
      if (k.status >= 200 && k.status <= 399) acc.ok += 1;
      else if (k.status === 429) acc.err429 += 1;
      else if (k.status >= 400) acc.errOther += 1;
      acc.tokens += k.input + k.output;
      acc.input += k.input;
      acc.output += k.output;
      acc.cacheRead += k.cacheRead;
      acc.cacheWrite += k.cacheWrite;
      groups.set(gk, acc);
    }
    const rows = [...groups.values()]
      .sort((a, b) => b.reqs - a.reqs)
      .map((acc) => {
        const row: Record<string, string | number> = {};
        dims.forEach((_, i) => { row[`d${i + 1}`] = acc.vals[i]; });
        return {
          ...row,
          reqs: acc.reqs,
          ok: acc.ok,
          err429: acc.err429,
          errOther: acc.errOther,
          tokens: acc.tokens,
          input: acc.input,
          output: acc.output,
          cacheRead: acc.cacheRead,
          cacheWrite: acc.cacheWrite,
        };
      });
    return { ok: true, body: { label: range.label, caliber: "proxy", dims, rows } };
  }

  interface SessionAcc {
    vals: string[]; msgs: number; tokens: number; cost: number; credits: number;
    input: number; output: number; cacheRead: number; cacheWrite: number; reasoning: number;
  }
  const groups = new Map<string, SessionAcc>();
  for (const ev of ds.events) {
    if (!range.match(ev.day) || !matchFilter(f, ev)) continue;
    const vals = dims.map((d) => sessionDimValue(ev, d, cwds));
    const gk = vals.join("\u0000");
    const acc = groups.get(gk) ?? {
      vals, msgs: 0, tokens: 0, cost: 0, credits: 0,
      input: 0, output: 0, cacheRead: 0, cacheWrite: 0, reasoning: 0,
    };
    acc.msgs += ev.msgs;
    acc.tokens += ev.totalTokens;
    acc.cost += ev.cost;
    acc.credits += ev.credits;
    acc.input += ev.input;
    acc.output += ev.output;
    acc.cacheRead += ev.cacheRead;
    acc.cacheWrite += ev.cacheWrite;
    acc.reasoning += ev.reasoning;
    groups.set(gk, acc);
  }
  const rows = [...groups.values()]
    .sort((a, b) => b.tokens - a.tokens)
    .map((acc) => {
      const row: Record<string, string | number> = {};
      dims.forEach((_, i) => { row[`d${i + 1}`] = acc.vals[i]; });
      return {
        ...row,
        msgs: acc.msgs,
        tokens: acc.tokens,
        cost: roundCost(acc.cost),
        credits: roundCredits(acc.credits),
        input: acc.input,
        output: acc.output,
        cacheRead: acc.cacheRead,
        cacheWrite: acc.cacheWrite,
        reasoning: acc.reasoning,
      };
    });
  return { ok: true, body: { label: range.label, caliber: "session", dims, rows } };
}

const MSG_TREND_METRICS = ["msgs", "tokens", "cost", "credits", "input", "output", "cacheRead", "cacheWrite", "reasoning"] as const;
const PROXY_TREND_METRICS = ["reqs", "ok", "err429", "errOther", "tokens", "input", "output", "cacheRead", "cacheWrite"] as const;

function metricOf(ev: UsageEvent, metric: string): number {
  switch (metric) {
    case "msgs": return ev.msgs;
    case "tokens": return ev.totalTokens;
    case "cost": return ev.cost;
    case "credits": return ev.credits;
    case "input": return ev.input;
    case "output": return ev.output;
    case "cacheRead": return ev.cacheRead;
    case "cacheWrite": return ev.cacheWrite;
    case "reasoning": return ev.reasoning;
    default: return 0;
  }
}

function proxyMetricOf(k: KeyReq, metric: string): number {
  switch (metric) {
    case "reqs": return 1;
    case "ok": return k.status >= 200 && k.status <= 399 ? 1 : 0;
    case "err429": return k.status === 429 ? 1 : 0;
    case "errOther": return k.status >= 400 && k.status !== 429 ? 1 : 0;
    case "tokens": return k.input + k.output;
    case "input": return k.input;
    case "output": return k.output;
    case "cacheRead": return k.cacheRead;
    case "cacheWrite": return k.cacheWrite;
    default: return 0;
  }
}

interface TrendBody {
  label: string;
  caliber: "proxy" | "session";
  granularity: "month" | "day";
  dim: string;
  series: Array<{ key: string; total: number; points: Array<{ bucket: string; value: number }> }>;
}

function buildTrend(sp: URLSearchParams): { ok: true; body: TrendBody } | { ok: false; error: string } {
  const ds = getDataset();
  const dim = (sp.get("dim") ?? "provider").trim();
  const useProxy = dim === "key";
  const allowed: readonly string[] = useProxy ? PROXY_DIMS : MSG_DIMS;
  if (!allowed.includes(dim)) {
    return { ok: false, error: `unknown trend dim '${dim}'` };
  }
  const metric = (sp.get("metric") ?? "tokens").trim();
  const metricList: readonly string[] = useProxy ? PROXY_TREND_METRICS : MSG_TREND_METRICS;
  if (!metricList.includes(metric)) {
    return { ok: false, error: `unknown trend metric '${metric}'` };
  }
  const range = resolveRange(sp, Date.now());
  const f = readFilter(sp, !useProxy);
  const values = (sp.get("values") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const valueSet = new Set(values);
  const cwds = cwdMap(ds);
  const byKey = new Map<string, { key: string; total: number; buckets: Map<string, number> }>();

  const addPoint = (key: string, bucket: string, value: number) => {
    if (values.length && !valueSet.has(key)) return;
    const entry = byKey.get(key) ?? { key, total: 0, buckets: new Map<string, number>() };
    entry.total += value;
    entry.buckets.set(bucket, (entry.buckets.get(bucket) ?? 0) + value);
    byKey.set(key, entry);
  };

  if (useProxy) {
    for (const k of ds.keyReqs) {
      if (!range.match(k.day) || !matchFilter(f, k)) continue;
      const key = proxyDimValue(k, dim, cwds);
      const bucket = range.months ? k.day.slice(0, 7) : k.day;
      addPoint(key, bucket, proxyMetricOf(k, metric));
    }
  } else {
    for (const ev of ds.events) {
      if (!range.match(ev.day) || !matchFilter(f, ev)) continue;
      const key = sessionDimValue(ev, dim, cwds);
      const bucket = range.months ? ev.day.slice(0, 7) : ev.day;
      addPoint(key, bucket, metricOf(ev, metric));
    }
  }

  const roundValue = (v: number) => (metric === "cost" ? roundCost(v) : metric === "credits" ? roundCredits(v) : v);
  let series = [...byKey.values()]
    .sort((a, b) => b.total - a.total)
    .map((s) => ({
      key: s.key,
      total: roundValue(s.total),
      points: [...s.buckets.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([bucket, value]) => ({ bucket, value: roundValue(value) })),
    }));
  if (!values.length) series = series.slice(0, 8);

  return {
    ok: true,
    body: {
      label: range.label,
      caliber: useProxy ? "proxy" : "session",
      granularity: range.months ? "month" : "day",
      dim,
      series,
    },
  };
}

function sessionsList(sp: URLSearchParams): unknown {
  const ds = getDataset();
  const limit = Math.min(500, Math.max(1, parseInt(sp.get("limit") ?? "100", 10) || 100));
  const offset = Math.max(0, parseInt(sp.get("offset") ?? "0", 10) || 0);
  const q = (sp.get("q") ?? "").trim().toLowerCase();
  const state = (sp.get("state") ?? "").trim();

  let rows = [...ds.sessions].sort((a, b) => b.lastTs - a.lastTs);
  if (state) rows = rows.filter((s) => s.state === state);
  if (q) {
    rows = rows.filter((s) =>
      s.title.toLowerCase().includes(q) || s.cwd.toLowerCase().includes(q) || s.id.toLowerCase().includes(q));
  }
  const total = rows.length;
  const page = rows.slice(offset, offset + limit).map((s) => ({
    id: s.id,
    cwd: s.cwd,
    title: s.title,
    startedAt: s.startedAt,
    lastTs: s.lastTs,
    msgs: s.msgs,
    totalTokens: s.totalTokens,
    cost: s.cost,
    archived: s.archived,
    state: s.state,
    endReason: s.endReason,
  }));
  return { rows: page, total, limit, offset };
}

function userstat(sp: URLSearchParams): unknown {
  const ds = getDataset();
  const range = resolveRange(sp, Date.now());
  const kindRaw = (sp.get("kind") ?? "").trim() || "human";
  const kind = ["human", "agent", "external", "all"].includes(kindRaw) ? kindRaw : "human";

  const inRange = ds.userMsgs.filter((u) => range.match(u.day));
  const filtered = inRange.filter((u) => kind === "all" || u.kind === kind);

  const quoted = filtered.filter((u) => u.quoteLines > 0).length;
  const chars = filtered.reduce((sum, u) => sum + u.chars, 0);
  const totals = {
    msgs: filtered.length,
    quoted,
    quoteLines: filtered.reduce((sum, u) => sum + u.quoteLines, 0),
    chars,
    images: filtered.filter((u) => u.image).length,
    sessions: new Set(filtered.map((u) => u.sessionId)).size,
    quoteRate: filtered.length > 0 ? quoted / filtered.length : 0,
    avgChars: filtered.length > 0 ? Math.round(chars / filtered.length) : 0,
  };

  const kindMap = new Map<string, number>();
  for (const u of inRange) kindMap.set(u.kind, (kindMap.get(u.kind) ?? 0) + 1);
  const byKind = [...kindMap.entries()]
    .map(([k, msgs]) => ({ kind: k, msgs }))
    .sort((a, b) => a.kind.localeCompare(b.kind));

  const seriesMap = new Map<string, { msgs: number; quoted: number; quoteLines: number }>();
  for (const u of filtered) {
    const bucket = range.months ? u.day.slice(0, 7) : u.day;
    const entry = seriesMap.get(bucket) ?? { msgs: 0, quoted: 0, quoteLines: 0 };
    entry.msgs += 1;
    if (u.quoteLines > 0) entry.quoted += 1;
    entry.quoteLines += u.quoteLines;
    seriesMap.set(bucket, entry);
  }
  const series = [...seriesMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([bucket, v]) => ({ bucket, msgs: v.msgs, quoted: v.quoted, quoteLines: v.quoteLines }));

  const quoteKinds = [
    { kind: "gt", msgs: quoted },
    ...["gtnested", "gt3", "bbcode", "attrib", "fileref"].map((k) => ({
      kind: k,
      msgs: filtered.filter((u) => u.quoteKinds.includes(k)).length,
    })),
  ].filter((row) => row.msgs > 0);

  const cwds = cwdMap(ds);
  const wsMap = new Map<string, { msgs: number; quoted: number }>();
  for (const u of filtered) {
    const cwd = cwds.get(u.sessionId) ?? UNKNOWN_WS;
    const entry = wsMap.get(cwd) ?? { msgs: 0, quoted: 0 };
    entry.msgs += 1;
    if (u.quoteLines > 0) entry.quoted += 1;
    wsMap.set(cwd, entry);
  }
  const workspaces = [...wsMap.entries()]
    .map(([cwd, v]) => ({ cwd, msgs: v.msgs, quoted: v.quoted }))
    .sort((a, b) => b.msgs - a.msgs)
    .slice(0, 12);

  return { label: range.label, kind, totals, byKind, series, quoteKinds, workspaces };
}

function sessionKeys(sessionId: string): unknown {
  const ds = getDataset();
  const map = new Map<string, { provider: string; keyName: string; status: number; reqs: number; input: number; output: number }>();
  for (const k of ds.keyReqs) {
    if (k.sessionId !== sessionId) continue;
    const key = `${k.provider}|${k.keyName}|${k.status}`;
    const row = map.get(key) ?? { provider: k.provider, keyName: k.keyName, status: k.status, reqs: 0, input: 0, output: 0 };
    row.reqs += 1;
    row.input += k.input;
    row.output += k.output;
    map.set(key, row);
  }
  const rows = [...map.values()].sort((a, b) => b.reqs - a.reqs);
  return { sessionId, rows };
}

interface CatalogToolFixture {
  name: string;
  estTokens: number;
  calls30d: number;
  excluded?: boolean;
  phantom?: boolean;
}

interface CatalogMcpFixture {
  name: string;
  enabled: boolean;
  cachedAt: string | null;
  excludedPatterns: string[];
  tools: CatalogToolFixture[];
}

const CATALOG_MCP: CatalogMcpFixture[] = [
  {
    name: "github",
    enabled: true,
    cachedAt: "2026-12-20T09:00:00.000Z",
    excludedPatterns: [],
    tools: [
      { name: "search_issues", estTokens: 168, calls30d: 42 },
      { name: "get_pull_request", estTokens: 214, calls30d: 31 },
      { name: "list_commits", estTokens: 142, calls30d: 18 },
      { name: "create_issue", estTokens: 186, calls30d: 4 },
    ],
  },
  {
    name: "playwright",
    enabled: true,
    cachedAt: "2026-12-20T09:00:00.000Z",
    excludedPatterns: [],
    tools: [
      { name: "browser_navigate", estTokens: 132, calls30d: 26 },
      { name: "browser_click", estTokens: 96, calls30d: 19 },
      { name: "browser_snapshot", estTokens: 174, calls30d: 12 },
      { name: "browser_evaluate", estTokens: 118, calls30d: 5 },
    ],
  },
  {
    name: "context7",
    enabled: true,
    cachedAt: "2026-12-19T14:30:00.000Z",
    excludedPatterns: [],
    tools: [
      { name: "resolve-library-id", estTokens: 88, calls30d: 14 },
      { name: "query-docs", estTokens: 102, calls30d: 9 },
    ],
  },
  {
    name: "filesystem",
    enabled: false,
    cachedAt: "2026-12-18T08:15:00.000Z",
    excludedPatterns: [],
    tools: [
      { name: "read_file", estTokens: 74, calls30d: 8 },
      { name: "write_file", estTokens: 82, calls30d: 3 },
    ],
  },
];

interface CatalogSkillFixture {
  name: string;
  filePath: string;
  disabled: boolean;
  calls30d: number;
}

const CATALOG_SKILLS: CatalogSkillFixture[] = [
  { name: "code-review", filePath: "/Users/demo/.pi/agent/skills/code-review/SKILL.md", disabled: false, calls30d: 22 },
  { name: "git-commit", filePath: "/Users/demo/.pi/agent/skills/git-commit/SKILL.md", disabled: false, calls30d: 14 },
  { name: "release-notes", filePath: "/Users/demo/.pi/agent/skills/release-notes/SKILL.md", disabled: false, calls30d: 6 },
  { name: "pdf-export", filePath: "/Users/demo/.pi/agent/skills/pdf-export/SKILL.md", disabled: true, calls30d: 0 },
];

function catalog(): unknown {
  const mcp = CATALOG_MCP.map((server) => ({
    name: server.name,
    enabled: server.enabled,
    toolCount: server.tools.length,
    estTokens: server.tools.reduce((sum, t) => sum + t.estTokens, 0),
    calls30d: server.tools.reduce((sum, t) => sum + t.calls30d, 0),
    cachedAt: server.cachedAt,
    excludedPatterns: server.excludedPatterns,
    tools: server.tools,
  }));
  return {
    ok: true,
    mcp,
    mcpTotalTools: mcp.reduce((sum, s) => sum + s.toolCount, 0),
    mcpTotalTokens: mcp.reduce((sum, s) => sum + s.estTokens, 0),
    skills: CATALOG_SKILLS,
    skillCalls30d: CATALOG_SKILLS.reduce((sum, s) => sum + s.calls30d, 0),
    notes: [],
    generatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------- dispatch

export async function aiUsageRoute(request: MockRequest): Promise<Response | null> {
  const sub = request.segments[3] ?? "";
  const extra = request.segments[4] ?? "";

  if (sub === "sync" && request.method === "POST") {
    return json({ ok: true, synced: 0, files: 0, message: "static demo" });
  }
  if (sub === "catalog" && (request.method === "POST" || request.method === "GET")) {
    // POST carries cwd in the body in the real API; the static catalog ignores it.
    return json(catalog());
  }
  if (request.method !== "GET") return null;

  const sp = request.url.searchParams;
  switch (sub) {
    case "status":
      return json(status());
    case "facets":
      return json(facets(sp));
    case "overview":
      return json(buildOverview(sp));
    case "models":
      return json(buildModels(sp));
    case "keys":
      return json(buildKeys(sp));
    case "matrix": {
      const result = buildMatrix(sp);
      return result.ok ? json(result.body) : json({ error: result.error }, 400);
    }
    case "trend": {
      const result = buildTrend(sp);
      return result.ok ? json(result.body) : json({ error: result.error }, 400);
    }
    case "sessions":
      return json(sessionsList(sp));
    case "userstat":
      return json(userstat(sp));
    case "session-keys":
      return extra ? json(sessionKeys(extra)) : null;
    default:
      return null;
  }
}
