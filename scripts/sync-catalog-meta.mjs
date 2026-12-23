#!/usr/bin/env node
/**
 * Refresh the recorded extension catalog's display metadata from the source
 * tree.
 *
 *   node scripts/sync-catalog-meta.mjs [--root ../aiti-ai]
 *
 * The full tier's manifest metadata (mock/model/catalog/extensionManifest.json)
 * is a capture snapshot: name / version / ui (slot declarations + i18n tables),
 * icon, description and feature switches age while the client bundles are
 * rebuilt from the checkout on every `npm run extensions`. Between two capture
 * runs this script pulls those fields from each extension's index.ts +
 * package.json so a metadata-only upstream change (i18n waves, new slots,
 * version bumps) reaches the demo without a full recapture.
 *
 * Preserved from the recording: clientUrl (with its content rev — the boot
 * graph stays byte-identical), source, per-feature enabled/value overrides
 * (the recorded instance's switch states, matched by feature id), and every
 * catalog row that has no counterpart in the source tree (demo-only or
 * retired extensions).
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createJiti } from "jiti";

const demoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const rootArg = args.find((a) => a.startsWith("--root="))?.slice("--root=".length)
  ?? (args.includes("--root") ? args[args.indexOf("--root") + 1] : undefined);
const sourceRoot = resolve(rootArg ?? process.env.AITI_SRC ?? join(demoDir, "..", "aiti-ai"));

if (!existsSync(join(sourceRoot, "extensions"))) {
  console.error(`[meta] aiti-ai extensions not found at ${sourceRoot}`);
  process.exit(1);
}

// Same loader the host and the tier build use, so metadata imports behave
// identically to production (TypeScript + require() interop).
const jiti = createJiti(import.meta.url, { interopDefault: true });

const catalogPath = join(demoDir, "mock", "model", "catalog", "extensionManifest.json");
const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));

const recordedById = new Map(catalog.extensions.map((ext) => [ext.id, ext]));
let updated = 0;
const touched = [];

/**
 * Build one catalog row from a source entry declaration. `recorded` carries the
 * capture's state (clientUrl with its recorded rev, per-feature overrides,
 * source); a new extension starts with its source defaults instead.
 */
function buildRow(id, ext, pkg, recorded, clientUrl) {
  const next = {
    id,
    name: ext.name ?? id,
    version: pkg.version ?? recorded?.version ?? "0.0.0",
    // The declaration itself travels with the row: downstream consumers (the
    // tier build's broken-slot check, the deploy self-check) need to see it.
    ...(typeof ext.client === "string" && ext.client ? { client: ext.client } : {}),
    // clientUrl + its content rev stay as recorded: the boot graph (and the
    // browser cache keys built from it) must not shift between captures.
    clientUrl: clientUrl ?? recorded?.clientUrl ?? null,
    ui: deepCopy(ext.ui) ?? null,
    source: recorded?.source ?? "user",
    icon: ext.icon ?? null,
    // manifest(): entry declaration wins, package.json is the fallback.
    description: typeof ext.description === "string" && ext.description.trim()
      ? ext.description.trim()
      : typeof pkg.description === "string" ? pkg.description : recorded?.description ?? null,
  };
  // Live-manifest pass-through fields, absent when undeclared (same shape as
  // the host's manifest(): category/keywords feed the app-center search).
  if (Array.isArray(ext.category)) next.category = [...ext.category];
  else if (typeof ext.category === "string" && ext.category) next.category = [ext.category];
  if (Array.isArray(ext.keywords) && ext.keywords.length) next.keywords = ext.keywords.filter((k) => typeof k === "string" && k.trim());
  if (Array.isArray(ext.dependsOn)?.length) next.dependsOn = [...ext.dependsOn];
  if (Array.isArray(ext.optionalDependsOn)?.length) next.optionalDependsOn = [...ext.optionalDependsOn];
  if (Array.isArray(ext.provides)?.length) next.provides = [...ext.provides];
  if (Array.isArray(ext.takeover)?.length) next.takeover = [...ext.takeover];
  // Feature switches: normalize from the declaration (enabled = default !==
  // false), then keep the recorded instance's overrides for ids that still
  // exist. New toggles appear at their source default.
  next.features = normalizeFeatures(ext.features, recorded?.features);
  return next;
}

async function loadEntry(dir) {
  const indexPath = join(dir, "index.ts");
  if (!existsSync(indexPath)) return null;
  try {
    const mod = await jiti.import(pathToFileURL(indexPath).href);
    return mod?.default?.id ? mod.default : null;
  } catch (error) {
    console.warn(`[meta] ${dir}: import failed (${String(error).slice(0, 120)})`);
    return null;
  }
}

function loadPkg(dir) {
  try {
    return JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  } catch {
    return {}; /* metadata fallbacks only */
  }
}

/** Content rev of an extension's dist/ — same shape as the tier build's hash. */
function hashDist(dir) {
  const hash = createHash("sha256");
  const walk = (current) => {
    if (!existsSync(current)) return;
    for (const name of readdirSync(current).sort()) {
      const file = join(current, name);
      const st = statSync(file);
      if (st.isDirectory()) walk(file);
      else if (st.isFile()) {
        hash.update(file.slice(dir.length));
        hash.update(readFileSync(file));
      }
    }
  };
  walk(dir);
  return hash.digest("hex").slice(0, 12);
}

const NOT_EXTENSIONS = new Set(["node_modules", "_shared", "templates", "sm-demo-source", "demo"]);
const CATALOG_ONLY = new Set(["aiti-crash-fatal"]);
const graph = (catalog.graph ??= { rev: "source", entries: [] });
const graphIds = new Set((graph.entries ?? []).map((row) => row.id));
for (const id of recordedById.keys()) {
  const dir = join(sourceRoot, "extensions", id);
  const ext = await loadEntry(dir);
  if (!ext) continue;
  const pkg = loadPkg(dir);
  const recorded = recordedById.get(id);
  // Grown a browser surface since the recording: a client declaration (and a
  // built dist/) that the captured row lacks. Refresh clientUrl and append the
  // graph entry the same way the append pass does — without this an extension
  // that added, say, sessionInfoPanel/modelSelectorFooter slots stays
  // clientless in the demo forever (the host would flag it clientless).
  const declared = typeof ext.client === "string" ? ext.client.replace(/^\/+/, "") : "";
  const hasClient = !!declared && existsSync(join(dir, declared)) && !CATALOG_ONLY.has(id);
  let sourceClientUrl = null;
  if (hasClient) {
    const rev = hashDist(declared.startsWith("dist/") ? join(dir, "dist") : dir);
    sourceClientUrl = `/api/extensions/${id}/assets/${declared}?v=${rev}`;
    if (!graphIds.has(id)) {
      graph.entries ??= [];
      graph.entries.push({
        id,
        url: `/api/extensions/${id}/assets/${declared}?rev=${rev}`,
        rev,
        ...(ext.ui?.clientImmediately === false ? { immediately: false } : {}),
      });
      graphIds.add(id);
    }
  }
  // Scrub before the comparison: the recorded row already carries the scrubbed
  // form, so comparing the raw source would report a phantom change on every run
  // (and rewrite the file forever).
  const next = scrubPrivateIps(buildRow(id, ext, pkg, recorded, recorded?.clientUrl ?? sourceClientUrl));
  if (JSON.stringify(next) !== JSON.stringify(recorded)) {
    updated += 1;
    touched.push(`${id} ${recorded.version ?? "?"} → ${next.version}`);
  }
  catalog.extensions[catalog.extensions.indexOf(recorded)] = next;
}

/**
 * Append extensions that exist in the source tree but not in the recording.
 * Without this a new upstream extension never reaches the demo's catalog, app
 * center or extension manager. Those that only add a surface over a live server
 * are listed catalog-only: `CATALOG_ONLY` keeps self-destructive or
 * server-only surfaces (the crash/fatal rig) out of the clickable tier, and an
 * extension with no built `dist/` gets no client either — the tier build treats
 * `clientUrl: null` as catalog-only.
 */
const appended = [];
for (const name of readdirSync(join(sourceRoot, "extensions")).sort()) {
  if (NOT_EXTENSIONS.has(name) || name.startsWith(".")) continue;
  if (catalog.extensions.some((ext) => ext.id === name)) continue;
  const dir = join(sourceRoot, "extensions", name);
  const ext = await loadEntry(dir);
  if (!ext) continue;
  const id = String(ext.id);
  if (catalog.extensions.some((row) => row.id === id)) continue;
  const pkg = loadPkg(dir);
  // `client` is relative to the extension dir (`dist/x.mjs`) or, for a few
  // plain-source extensions, a bare root-level file (`x.mjs`).
  const declared = typeof ext.client === "string" ? ext.client.replace(/^\/+/, "") : "";
  const inDist = declared.startsWith("dist/");
  const hasClient = !!declared && existsSync(join(dir, declared)) && !CATALOG_ONLY.has(id);
  let clientUrl = null;
  if (hasClient) {
    const rev = hashDist(inDist ? join(dir, "dist") : dir);
    clientUrl = `/api/extensions/${id}/assets/${declared}?v=${rev}`;
    if (!graphIds.has(id)) {
      graph.entries ??= [];
      graph.entries.push({
        id,
        url: `/api/extensions/${id}/assets/${declared}?rev=${rev}`,
        rev,
        ...(ext.ui?.clientImmediately === false ? { immediately: false } : {}),
      });
      graphIds.add(id);
    }
  }
  const row = scrubPrivateIps(buildRow(id, ext, pkg, null, clientUrl));
  catalog.extensions.push(row);
  appended.push(`${id} ${row.version}${hasClient ? "" : " (catalog only)"}`);
}

mkdirSync(dirname(catalogPath), { recursive: true });
writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + "\n");
console.log(`[meta] catalog refreshed from ${sourceRoot}: ${updated} row(s) changed, ${appended.length} appended`);
for (const line of appended) console.log(`[meta]   + ${line}`);
for (const line of touched) console.log(`[meta]   ${line}`);

function deepCopy(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

/**
 * Source metadata sometimes carries RFC1918 literals as documentation examples
 * (e.g. aiti-ui-env's VNC placeholder `192.168.1.20:5900`). The demo fixture
 * audit refuses private-range IPs, and the demo is public — rewrite them to
 * the RFC5737 TEST-NET-1 range, which keeps the placeholder meaningful without
 * shipping a LAN address.
 */
function scrubPrivateIps(entry) {
  const raw = JSON.stringify(entry);
  const scrubbed = raw
    .replace(/\b192\.168\.\d{1,3}\.\d{1,3}\b/g, (m) => m.replace(/^192\.168\./, "192.0.2."))
    .replace(/\b172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}\b/g, (m) => m.replace(/^172\.[^.]*\./, "192.0.2."))
    .replace(/\b10\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g, (m) => m.replace(/^10\./, "192.0.2."));
  return JSON.parse(scrubbed);
}

function normalizeFeatures(declared, recordedFeatures) {
  if (!Array.isArray(declared) || declared.length === 0) return null;
  const recordedState = new Map((recordedFeatures ?? []).map((f) => [f.id, f]));
  return declared.map((feature) => {
    const prior = recordedState.get(feature.id);
    const base = {
      id: feature.id,
      type: feature.type ?? "boolean",
      label: feature.label ?? feature.id,
      ...(feature.description ? { description: feature.description } : {}),
      ...(feature.placeholder ? { placeholder: feature.placeholder } : {}),
      ...(feature.category ? { category: feature.category } : {}),
      // Recorded switch states win over source defaults; new ids start at default.
      enabled: prior ? prior.enabled : feature.default !== false,
    };
    if (feature.type === "string" || feature.type === "textlist") {
      base.value = String(prior?.value ?? feature.value ?? "");
    }
    return base;
  });
}
