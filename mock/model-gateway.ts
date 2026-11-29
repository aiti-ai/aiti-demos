/**
 * aiti-model-gateway mock: the gateway panel reads its whole world from
 * `/health` + `/admin/{config,tokens,usage}`. A static site has no host model
 * catalog or token ledger, so answer with a small fictional gateway state in
 * the extension's real payload shapes (index.ts handleTokens / handleConfig /
 * server/usage.ts) and keep writes in memory for the session.
 */
import type { MockRequest } from "./http";
import { json } from "./http";

type TokenRow = {
  id: string;
  name: string;
  prefix: string;
  subject: "external" | "agent";
  createdAt: number;
  lastUsedAt: number | null;
  revokedAt: number | null;
};

const CONFIG_PATH = "/Users/demo/.pi/web/data/extensions/aiti-model-gateway/gateway.json";
const MODELS_PATH = "/Users/demo/.pi/agent/auth.json";

const config = {
  version: 1,
  requireToken: true,
  aliases: {
    "gpt-4o": "openai/gpt-4o",
    "claude-sonnet": "anthropic/claude-sonnet-4-5",
  } as Record<string, string>,
  maxConcurrency: 4,
  timeoutMs: 120_000,
  fallbackModel: "anthropic/claude-sonnet-4-5",
};

// Demo tokens: the prefix is obviously fake (a real one is rsec_ + hex) and the
// plaintext is never part of the list, exactly like the real handler.
let tokens: TokenRow[] = [
  {
    id: "tk_demo_agent",
    name: "claude-code",
    prefix: "rsec_demo0001",
    subject: "agent",
    createdAt: Date.parse("2026-11-20T09:12:00Z"),
    lastUsedAt: Date.parse("2026-11-29T18:02:00Z"),
    revokedAt: null,
  },
  {
    id: "tk_demo_cli",
    name: "qodercli",
    prefix: "rsec_demo0002",
    subject: "external",
    createdAt: Date.parse("2026-11-24T14:30:00Z"),
    lastUsedAt: Date.parse("2026-11-29T21:47:00Z"),
    revokedAt: null,
  },
];

const usageRows = [
  { token: "claude-code", subject: "agent", input: 128_400, output: 22_900, totalTokens: 151_300, calls: 86 },
  { token: "qodercli", subject: "external", input: 64_200, output: 11_350, totalTokens: 75_550, calls: 34 },
  { token: "nightly-script", subject: "external", input: 18_750, output: 3_120, totalTokens: 21_870, calls: 12 },
  { token: "codex", subject: "agent", input: 96_100, output: 15_480, totalTokens: 111_580, calls: 51 },
];

let createdCounter = 0;

export async function modelGatewayRoute(request: MockRequest): Promise<Response> {
  const sub = request.segments[3] ?? "";
  const tail = request.segments.slice(4);

  if (sub === "health") {
    return json({
      ok: true,
      version: "0.1.0",
      auth: "token",
      tokens: tokens.filter((t) => !t.revokedAt).length,
      models: 18,
      modelsPath: MODELS_PATH,
      imageGeneration: true,
    });
  }

  if (sub === "admin") {
    const area = tail[0] ?? "";
    if (area === "tokens") {
      const id = tail[1];
      if (!id) {
        if (request.method === "GET") return json({ object: "list", data: tokens.filter((t) => !t.revokedAt) });
        if (request.method === "POST") {
          createdCounter += 1;
          const row: TokenRow = {
            id: `tk_demo_${createdCounter}`,
            name: `demo-token-${createdCounter}`,
            prefix: `rsec_demo${String(createdCounter).padStart(4, "0")}`,
            subject: "external",
            createdAt: Date.now(),
            lastUsedAt: null,
            revokedAt: null,
          };
          tokens = [row, ...tokens];
          return json({
            ok: true,
            id: row.id,
            name: row.name,
            subject: row.subject,
            prefix: row.prefix,
            // Static demo: this placeholder only appears in the one-time reveal
            // dialog; no real gateway key ever exists here.
            token: `${row.prefix}demo`,
            notice: "store this token now — only its hash is kept",
          });
        }
      }
      if (id && request.method === "DELETE") {
        const row = tokens.find((t) => t.id === id && !t.revokedAt);
        if (!row) return json({ error: `token ${id} not found or already revoked` }, 404);
        row.revokedAt = Date.now();
        return json({ ok: true, id, revokedAt: row.revokedAt });
      }
    }
    if (area === "config") {
      if (request.method === "GET") {
        return json({ ok: true, config, configPath: CONFIG_PATH, modelsPath: MODELS_PATH });
      }
      if (request.method === "POST" || request.method === "PUT") {
        // The panel only edits aliases; keep the rest as-is like the real handler.
        const body = await request.json<{ aliases?: Record<string, string> }>();
        if (body?.aliases && typeof body.aliases === "object") {
          config.aliases = Object.fromEntries(Object.entries(body.aliases).map(([k, v]) => [String(k), String(v)]));
        }
        return json({ ok: true, config });
      }
    }
    if (area === "usage") {
      return json({
        ok: true,
        source: "aiti-ai-usage",
        byToken: usageRows,
        byDay: [
          { day: "2026-11-23", input: 41_200, output: 7_800, totalTokens: 49_000, calls: 28 },
          { day: "2026-11-24", input: 55_900, output: 9_450, totalTokens: 65_350, calls: 33 },
          { day: "2026-11-25", input: 63_100, output: 11_020, totalTokens: 74_120, calls: 41 },
          { day: "2026-11-26", input: 48_700, output: 8_660, totalTokens: 57_360, calls: 30 },
          { day: "2026-11-27", input: 71_300, output: 12_240, totalTokens: 83_540, calls: 47 },
          { day: "2026-11-28", input: 59_850, output: 10_310, totalTokens: 70_160, calls: 38 },
          { day: "2026-11-29", input: 66_400, output: 11_370, totalTokens: 77_770, calls: 42 },
        ],
      });
    }
  }

  return json({ error: `not found: ${request.path}` }, 404);
}
