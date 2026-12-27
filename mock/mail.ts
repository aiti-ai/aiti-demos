/**
 * aiti-mail mock: SMTP config form, test send and send log.
 * The static demo keeps configuration + send records in memory only.
 */
import type { MockRequest } from "./http";
import { json } from "./http";

interface MailConfig {
  host: string;
  port: number;
  secure: boolean;
  noStarttls?: boolean;
  user?: string;
  pass?: string;
  from?: string;
}

interface SendRow {
  id: number;
  ts: string;
  to_addr: string;
  subject: string;
  body_len: number;
  status: "ok" | "error";
  error: string | null;
  message_id: string | null;
  duration_ms: number;
  source: string;
}

let config: MailConfig = {
  host: "smtp.example.com",
  port: 465,
  secure: true,
  noStarttls: false,
  user: "demo@example.com",
  pass: "demo-smtp-password",
  from: "aiti demo <demo@example.com>",
};

let sendSeq = 3;
const sends: SendRow[] = [
  {
    id: 1, ts: new Date(Date.UTC(2026, 11, 26, 8, 12, 4)).toISOString(), to_addr: "you@example.com",
    subject: "aiti-mail 测试邮件", body_len: 128, status: "ok", error: null, message_id: "<demo-0001@example.com>",
    duration_ms: 412, source: "test",
  },
  {
    id: 2, ts: new Date(Date.UTC(2026, 11, 26, 8, 15, 30)).toISOString(), to_addr: "team@example.com",
    subject: "Nightly digest", body_len: 2048, status: "error", error: "SMTP 550 mailbox unavailable (demo)",
    message_id: null, duration_ms: 238, source: "api",
  },
];

function redact(cfg: MailConfig) {
  return {
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    noStarttls: Boolean(cfg.noStarttls),
    user: cfg.user || "",
    from: cfg.from || "",
    hasPass: Boolean(cfg.pass),
  };
}

function parseAddresses(raw: string): string[] {
  return String(raw || "")
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter((s) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s));
}

export async function mailRoute(request: MockRequest): Promise<Response | null> {
  const action = request.segments[3] || "";
  const method = request.method;
  if (action === "config" && method === "GET") {
    return json({ ok: true, configured: true, config: redact(config) });
  }
  if (action === "config" && method === "POST") {
    const body = await request.json<Record<string, unknown>>().catch(() => ({} as Record<string, unknown>));
    if (!body.host || !String(body.host).trim()) return json({ ok: false, error: "host 必填" }, 400);
    const port = Number(body.port) || (body.secure ? 465 : 587);
    config = {
      host: String(body.host).trim(),
      port,
      secure: body.secure === true || body.secure === "true" || port === 465,
      noStarttls: body.noStarttls === true,
      user: body.user !== undefined ? String(body.user).trim() : config.user,
      pass: body.pass ? String(body.pass) : config.pass,
      from: body.from !== undefined ? String(body.from).trim() : config.from,
    };
    return json({ ok: true, config: redact(config) });
  }
  if (action === "test" && method === "POST") {
    const body = await request.json<{ to?: unknown }>().catch(() => ({ to: "" }));
    const tos = parseAddresses(String(body?.to || ""));
    if (!tos.length) return json({ ok: false, error: "缺少合法收件人 to" }, 400);
    const results = tos.map((to) => ({
      to,
      status: "ok" as const,
      messageId: `<demo-${sendSeq}@example.com>`,
      durationMs: 360 + Math.floor(Math.random() * 120),
    }));
    for (const result of results) {
      sends.unshift({
        id: sendSeq++,
        ts: new Date().toISOString(),
        to_addr: result.to,
        subject: "aiti-mail 测试邮件",
        body_len: 168,
        status: "ok",
        error: null,
        message_id: result.messageId,
        duration_ms: result.durationMs,
        source: "test",
      });
    }
    return json({ ok: true, results });
  }
  if (action === "send" && method === "POST") {
    const body = await request.json<{ to?: unknown; subject?: unknown; body?: unknown; source?: unknown }>().catch(() => ({} as Record<string, unknown>));
    const tos = parseAddresses(String(body?.to || ""));
    if (!tos.length) return json({ ok: false, error: "缺少合法收件人 to（逗号分隔）" }, 400);
    const subject = String(body?.subject || "").trim();
    if (!subject) return json({ ok: false, error: "缺少 subject" }, 400);
    const results = tos.map((to) => ({ to, status: "ok" as const, messageId: `<demo-${sendSeq}@example.com>`, durationMs: 320 }));
    for (const result of results) {
      sends.unshift({
        id: sendSeq++, ts: new Date().toISOString(), to_addr: result.to, subject: subject.slice(0, 300),
        body_len: String(body?.body || "").length, status: "ok", error: null, message_id: result.messageId,
        duration_ms: result.durationMs, source: String(body?.source || "api"),
      });
    }
    return json({ ok: true, results });
  }
  if (action === "log" && method === "GET") {
    const limit = Math.max(1, Math.min(200, Number(request.query("limit")) || 50));
    const status = request.query("status");
    const rows = sends.filter((r) => !status || r.status === status).slice(0, limit);
    return json({ ok: true, sends: rows });
  }
  return null;
}
