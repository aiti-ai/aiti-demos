/**
 * Static extension tier: the host's real manifest/status endpoints answered
 * from the generated manifest. Extension client bundles and icons live under
 * public/api/extensions/<id>/assets/... so native import() and <img src>
 * resolve without a server (they never go through fetch()).
 */
import { loadExtensionManifest } from "./extension-manifest-loader";
import { type MockRequest, error, json } from "./http";
import { currentDemoLocale } from "./locale";
import { editorRoute } from "./editor";
import { modelsImportRoute } from "./models-import";
import { sessionManagerRoute } from "./session-manager";
import { cmdLogRoute } from "./cmd-log";
import { gitReviewRoute } from "./git-review";
import { aiInputRoute } from "./ai-input";
import { sysmonRoute } from "./sysmon";
import { modelWizardRoute } from "./model-wizard";
import { getRealFetch } from "./runtime";
import { serviceTunnelsRoute } from "./service-tunnels";
import { msgShareRoute } from "./msg-share";
import { modelCheckRoute } from "./model-check";
import { extmanRoute } from "./extman";
import { providerUsageRoute } from "./provider-usage";
import { aiUsageRoute } from "./ai-usage";
import { procTreeRoute } from "./proc-tree";
import { containersRoute } from "./containers";
import { secretVaultRoute } from "./secret-vault";
import { codehubRoute } from "./codehub";
import { channelsRoute } from "./channels";
import { modelGatewayRoute } from "./model-gateway";
import { updaterRoute } from "./updater";
import { eventBusRoute } from "./event-bus";
import { aitiHelperRoute } from "./aiti-helper";
import { quickstartRoute } from "./quickstart";
import { folderNestedGitRoute, gitOpsRoute } from "./git-ops";
import { featureMocksRoute } from "./feature-mocks";
import { videoStudioRoute } from "./video-studio";
import { pptRoute } from "./ppt";
import { uiEnvRoute } from "./ui-env";
import { mailRoute } from "./mail";
import { configsRoute } from "./configs";
import { docCenterRoute } from "./doc-center";
import { aiScheduleRoute } from "./ai-schedule";
import { promptsRoute } from "./prompts";
import { subagentsRoute } from "./subagents";
import { testagentNativeRoute } from "./testagent-native";
import { folderRoute } from "./folder";
import { loadRecordedBody } from "./replay-tables";
import { cmdRoute } from "./cmd";
import { demoOnlyMessage } from "./unavailable";

let demoCounter = 7;

/** aiti-ai-speek's shared polyphone mapping (settings dialog reads/writes it). */
let polyphoneRules: Array<{ from: string; to: string; regex?: boolean; note?: string }> = [
  { from: "重庆", to: "chóng qìng", note: "city name" },
  { from: "银行", to: "yín háng", note: "financial institution" },
];
let polyphoneRulesAt: number | null = null;

type ExtensionManifest = Awaited<ReturnType<typeof loadExtensionManifest>>;
type ManifestExtension = ExtensionManifest["extensions"][number];

function demoFlag(name: string): boolean {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(name) === "1";
  } catch {
    return false;
  }
}

/**
 * Feature switches normally come from the extension manager. The static demo
 * has no persistence, so a few "show me this" toggles are driven by a
 * localStorage flag the capture sets before reloading. Applied to both the
 * manifest and the status payload: the client reads the former, extman the latter.
 */
function withDemoFeatures<T extends { id: string; features?: unknown }>(ext: T): T {
  if (ext.id !== "aiti-cpu-meter" || !demoFlag("demo-show-cpu-meter")) return ext;
  const features = Array.isArray(ext.features) ? ext.features as Array<Record<string, unknown>> : [];
  return { ...ext, features: features.map((feature) => (feature.id === "enabled" ? { ...feature, enabled: true } : feature)) };
}

function statusEntry(ext: ManifestExtension) {
  const features = withDemoFeatures(ext).features ?? [];
  return {
    id: ext.id,
    name: ext.name,
    version: ext.version,
    source: ext.source,
    enabled: true,
    loaded: true,
    client: ext.clientUrl,
    icon: ext.icon,
    ui: ext.ui,
    features,
    hooks: [],
    deps: [],
  };
}

function statusPayload(manifest: ExtensionManifest) {
  return {
    loaded: true,
    extensionsRoot: "/Users/demo/.pi/web/extensions",
    extraExtensionsRoots: [],
    devExtensionsRoot: null,
    bundledExtensionsRoot: "/Users/demo/.pi/web/extensions",
    dataRoot: "/Users/demo/.pi/web/data",
    extensions: Object.fromEntries(localeFiltered(manifest).extensions.map((ext) => [ext.id, statusEntry(ext)])),
    services: [],
    capabilities: {},
    multiSource: {},
    pins: { devPriority: false, pins: {} },
    protocol: { current: "1.0", minMajor: 1, minSupported: "1.0" },
  };
}

/**
 * Manifest with ui.i18n narrowed to the current UI locale (first-load chunk
 * governance B2): the full manifest carries both locale tables for every
 * extension (~626KB of its ~906KB raw); the host's translateExtItemText looks
 * up the current locale with a same-family fallback, so shipping one table per
 * extension halves the boot-time manifest. The generated file stays complete
 * (build artifact); the narrowing happens per request and is cached per locale.
 * Known trade-off: switching the demo language mid-session leaves static labels
 * of not-yet-materialized extensions on their keys until reload.
 */
const localeFilteredCache = new Map<string, ExtensionManifest>();

function localeFiltered(manifest: ExtensionManifest): ExtensionManifest {
  const locale = currentDemoLocale();
  // The demo locale is "en" | "zh", extension tables are keyed "en" | "zh-CN".
  // Looking up i18n["zh"] always missed and fell through to the first table —
  // English — so zh users saw static labels (sidebar footer entries such as
  // Extensions / Phone) in English while the panel itself was localized.
  const tableKey = locale === "zh" ? "zh-CN" : "en";
  const cached = localeFilteredCache.get(tableKey);
  if (cached) return cached;
  const narrowed: ExtensionManifest = {
    ...manifest,
    extensions: manifest.extensions.map((original) => {
      const ext = withDemoFeatures(original);
      const i18n = (ext.ui as { i18n?: Record<string, unknown> } | null)?.i18n;
      if (!i18n) return ext;
      const table = (i18n as Record<string, unknown>)[tableKey] ?? Object.values(i18n)[0] ?? {};
      return { ...ext, ui: { ...ext.ui, i18n: { [tableKey]: table } } } as ManifestExtension;
    }),
  };
  localeFilteredCache.set(tableKey, narrowed);
  return narrowed;
}

export async function extensionsRoute(request: MockRequest): Promise<Response> {
  const action = request.segments[2];
  // First-run / reconcile machinery: the static demo has nothing to install.
  if (action === "boot-status") {
    return json({ reconcile: { state: "idle", root: "/Users/demo/.pi/web", at: 0, count: 0 } });
  }
  if (action === "reconcile-deps") {
    if (request.method === "POST") return json({ started: true });
    return json({ status: { state: "idle" }, pkgDir: "/Users/demo/.pi/web" });
  }
  if (action === "client-errors") return json({ ok: true });
  // The manifest is 1.1MB of JSON: load it on the first request instead of
  // bundling it into the main chunk (see extension-manifest-loader.ts). The
  // response narrows ui.i18n to the current locale (see localeFiltered).
  if (action === "manifest" || action === "status") {
    const manifest = await loadExtensionManifest();
    if (action === "manifest") return json(localeFiltered(manifest));
    return json(statusPayload(manifest));
  }
  if (action === "client-bundle") {
    // Eager batch bundle: empty registry — the loader falls back to the
    // per-extension URLs from the graph.
    return new Response("export const registry = {};\n", {
      headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" },
    });
  }
  if (action === "reload" && request.method === "POST") return json({ ok: true, invalidated: [] });
  // Asset files live as real static files (public/api/extensions/...). The mock
  // layer must not intercept them: fetch()-based loads (vendor scripts, models,
  // fonts) fall through to the network, as native import()/img already do.
  if (request.segments[3] === "assets") {
    return getRealFetch()(request.url.href);
  }
  if (action === "aiti-cmd") return cmdRoute(request);
  if (action === "aiti-editor") return editorRoute(request);
  if (action === "aiti-models-import") return modelsImportRoute(request);
  if (action === "session-manager") return sessionManagerRoute(request);
  if (action === "aiti-cmd-log") return cmdLogRoute(request);
  if (action === "aiti-git-review") return gitReviewRoute(request);
  if (action === "aiti-ai-input") {
    const handled = await aiInputRoute(request);
    if (handled) return handled;
  }
  if (action === "aiti-sysmon") return sysmonRoute(request);
  if (action === "service-tunnels") return serviceTunnelsRoute(request);
  if (action === "aiti-msg-share") return msgShareRoute(request);
  if (action === "aiti-model-check") return modelCheckRoute(request);
  if (action === "aiti-model-wizard") return modelWizardRoute(request);
  if (action === "aiti-extman") return extmanRoute(request);
  if (action === "aiti-provider-usage") return providerUsageRoute(request);
  if (action === "aiti-ai-usage") {
    const handled = await aiUsageRoute(request);
    if (handled) return handled;
  }
  if (action === "aiti-proc-tree") return procTreeRoute(request);
  if (action === "aiti-containers") return containersRoute(request);
  if (action === "aiti-secret-vault") return secretVaultRoute(request);
  if (action === "aiti-codehub") return codehubRoute(request);
  if (action === "aiti-model-gateway") return modelGatewayRoute(request);
  if (action === "aiti-channels") return channelsRoute(request);
  if (action === "aiti-updater") return updaterRoute(request);
  if (action === "aiti-event-bus") return eventBusRoute(request);
  if (action === "aiti-ai-speek") {
    // The read-aloud extension's settings share a polyphone mapping file; the
    // demo keeps one example rule in memory (TTS itself is not executed).
    if (request.segments[3] === "polyphone" && request.segments[4] === "rules") {
      if (request.method === "GET") {
        return json({
          ok: true,
          rules: polyphoneRules,
          updatedAt: polyphoneRulesAt,
          path: "/Users/demo/.pi/web/data/aiti-ai-speek/polyphone-rules.json",
        });
      }
      const body = await request.json<{ rules?: Array<{ from?: string; to?: string; regex?: boolean; note?: string }> }>();
      if (!Array.isArray(body.rules)) return json({ ok: false, error: "body.rules must be an array" }, 400);
      polyphoneRules = body.rules
        .map((rule) => ({
          from: String(rule?.from ?? "").trim(),
          to: String(rule?.to ?? "").trim(),
          ...(rule?.regex ? { regex: true } : {}),
          ...(String(rule?.note ?? "").trim() ? { note: String(rule?.note).trim() } : {}),
        }))
        .filter((rule) => rule.from);
      polyphoneRulesAt = Date.now();
      return json({ ok: true, rules: polyphoneRules, updatedAt: polyphoneRulesAt });
    }
    const sub = request.segments[3];
    const leaf = request.segments[4];
    if (sub === "engine-status" && request.method === "GET") {
      return json({
        ok: true,
        edge: { available: true, featureOn: true, version: "6.1.0" },
        local: {
          featureOn: true, up: false, status: "stopped", provider: "hojo-40m", providerLabel: "Hojo 40M",
          baseUrl: "http://127.0.0.1:8768/v1", prepare: null, autoStart: false,
        },
      });
    }
    if (sub === "features" && request.method === "GET") {
      return json({
        ok: true, process: true, steer: true, edge: true, edgeBin: "",
        local: true, localProvider: "hojo-40m", localBaseUrl: "http://127.0.0.1:8768/v1", localVoice: "",
        localAutoStart: false, localIdleTimeout: 600,
      });
    }
    if (sub === "feature" && request.method === "POST") {
      const body = await request.json<{ id?: string; enabled?: boolean; value?: unknown }>();
      if (!body.id) return json({ ok: false, error: "need id" }, 400);
      return json(typeof body.value === "string" ? { ok: true, id: body.id, value: body.value } : { ok: true, id: body.id, enabled: body.enabled !== false });
    }
    if (sub === "tts" && leaf === "voices" && request.method === "GET") {
      return json({
        ok: true, running: false, provider: "hojo-40m", model: request.query("model") || "hojo-40m",
        models: [], supportsClone: false, voices: [], custom: 0,
        voicesJson: "/Users/demo/.pi/web/data/aiti-ai-speek/cache/tts/voices.json",
      });
    }
    if (sub === "tts" && leaf === "control" && request.method === "POST") {
      return json({ ok: true, running: true, prepare: { phase: "ready", percent: 100, message: "static demo tts ready" } });
    }
    if (sub === "tts" && leaf === "ensure" && request.method === "POST") {
      return json({ ok: true, running: true, starting: false, prepare: { phase: "ready", percent: 100 } });
    }
    if (sub === "tts" && !leaf && request.method === "POST") {
      return json({ ok: false, error: "TTS synthesis is not available in the static demo" }, 200);
    }
    if (sub === "voices" && request.method === "GET") {
      const recorded = await loadRecordedBody("GET /api/extensions/aiti-ai-speek/voices");
      return json(recorded ?? { ok: true, voices: [
        { id: "zh-CN-XiaoxiaoNeural", name: "Xiaoxiao", locale: "zh-CN" },
        { id: "en-US-AriaNeural", name: "Aria", locale: "en-US" },
      ] });
    }
    if (sub === "tts" && leaf === "info" && request.method === "GET") {
      const recorded = await loadRecordedBody("GET /api/extensions/aiti-ai-speek/tts/info");
      return json(recorded ?? { ok: true, edge: { available: true }, local: { up: false, status: "stopped" } });
    }
    if (sub === "tts-batch" && request.method === "POST") {
      return json({ ok: true, items: [], keys: [], cached: 0, error: null });
    }
    if (sub === "messages-content" && request.method === "POST") {
      return json({ ok: true, messages: [] });
    }
    // Speech generation / voices need a real host: acknowledge, then refuse
    // with the demo notice so the UI shows its normal unavailable state.
    return json({ ok: false, error: demoOnlyMessage() }, 200);
  }
  if (action === "aiti-helper") return aitiHelperRoute(request);
  if (action === "aiti-quickstart") return quickstartRoute(request);
  // Shared git engine: folder GitBar / branch panel / commit graph and the
  // git-history extension all read through this surface.
  if (action === "aiti-git-ops") return gitOpsRoute(request);
  if (action === "aiti-folder" && request.segments[3] === "nested-git") return folderNestedGitRoute(request);
  // The reference "demo" extension's self-check API (it is a real extension
  // bundle in the curated tier; its server hooks are replayed from constants).
  if (action === "demo") {
    const sub = request.segments[3];
    if (sub === "ping") return json({ pong: true, ts: Date.now() });
    if (sub === "hello") return json({ hello: "hello from the demo extension (static mock)" });
    if (sub === "core") return json({ sessionCount: 8, runningCount: 1, home: "/Users/demo", sample: [] });
    if (sub === "shared") return json({ protocol: { ok: true, sample: { version: "1.0" } }, displayName: { zh: "示例扩展", en: "Demo Extension" } });
    if (sub === "counter") {
      demoCounter += request.method === "POST" ? 1 : 0;
      return json({ count: demoCounter, updatedAt: "2026-12-19T05:00:00.000Z" });
    }
    if (sub === "humor") {
      const leaf = request.segments[4];
      if (leaf === "random") return json({ id: "h1", text: "The demo is listening. Nothing is real except the extension host." });
      if (leaf === "refresh") return json({ ok: true, fetched: 3 });
      if (leaf === "toggle") return json({ ok: true, enabled: true });
      return json({ items: [{ id: "h1", text: "Static mock humor item." }], enabled: true });
    }
    return json({ ok: true });
  }
  if (action === "aiti-video-studio") {
    const handled = await videoStudioRoute(request);
    if (handled) return handled;
  }
  if (action === "aiti-ppt") {
    const handled = await pptRoute(request);
    if (handled) return handled;
  }
  if (action === "aiti-ui-env") {
    const handled = await uiEnvRoute(request);
    if (handled) return handled;
  }
  const dedicated: Array<[string, (request: MockRequest) => Promise<Response | null>]> = [
    ["aiti-mail", mailRoute],
    ["aiti-configs", configsRoute],
    ["aiti-doc-center", docCenterRoute],
    ["aiti-ai-schedule", aiScheduleRoute],
    ["aiti-prompts", promptsRoute],
    ["aiti-subagents", subagentsRoute],
    ["aiti-testagent-native", testagentNativeRoute],
    ["aiti-folder", folderRoute],
  ];
  for (const [id, handler] of dedicated) {
    if (action !== id) continue;
    const handled = await handler(request);
    if (handled) return handled;
  }
  // Feature panels whose owner APIs have no recorded response (hand-written,
  // sanitized fixtures in feature-mocks.ts).
  const featureMock = await featureMocksRoute(request);
  if (featureMock) return featureMock;
  // An extension API the mock and the replay table both miss is usually a
  // feature added after the last capture. Keep the 404 status (callers branch
  // on it) but explain the demo boundary instead of echoing the path, which
  // surfaced in panels as a bare red "… Not found: /api/extensions/…".
  return error(demoOnlyMessage(), 404);
}
