#!/usr/bin/env node
/**
 * Second-chance discovery for extensions whose first probe found nothing.
 *
 *   node capture/discover-retry.mjs [--base http://127.0.0.1:30147]
 *
 * Strategies (in order, each in a fresh page):
 *   1. click the extension's toolbar buttons directly (titles from its own i18n)
 *   2. app center search with every declared UI label (pages/dialogs/toolbar/composer/docks)
 * Results are merged into capture/ext-app-map.json; anything still not visible
 * stays "none" and gets no screenshot.
 */
import { chromium } from "playwright";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const demoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const docsDir = resolve(demoDir, "..", "aiti-docs", "docs");
const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  if (hit) return hit.slice(name.length + 3);
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : fallback;
};
const base = arg("base", "http://127.0.0.1:30147").replace(/\/$/, "");
const only = new Set(args.flatMap((a, i) => (a === "--only" ? [args[i + 1]] : a.startsWith("--only=") ? [a.slice(7)] : [])));
const mapPath = join(demoDir, "capture", "ext-app-map.json");
const map = existsSync(mapPath) ? JSON.parse(readFileSync(mapPath, "utf8")) : {};

const manifest = JSON.parse(readFileSync(join(demoDir, "mock/data/extension-manifest.json"), "utf8"));
const list = Array.isArray(manifest) ? manifest : (manifest.extensions ?? []);

function i18n(ext, lang, value) {
  if (!value) return undefined;
  if (!value.startsWith("i18n:")) return value;
  const key = value.slice(5);
  const table = ext.ui?.i18n ?? {};
  return table[lang]?.[key] ?? table.en?.[key] ?? key;
}
function labels(ext) {
  const ui = ext.ui ?? {};
  const out = [];
  const push = (field, item) => {
    if (!item) return;
    const en = i18n(ext, "en", item.label ?? item.title);
    const zh = i18n(ext, "zh-CN", item.label ?? item.title);
    if (en) out.push({ field, en, zh: zh ?? en });
  };
  for (const k of ["pages", "dialogs", "toolbar", "composerTools", "sidebarExplorerDock", "rightFileDock"]) for (const item of ui[k] ?? []) push(k, item);
  return out;
}

const targets = list.filter((ext) => existsSync(join(docsDir, "extensions", `${ext.id}.md`)) && map[ext.id]?.target === "none" && (only.size === 0 || only.has(ext.id)));
console.log(`[retry] ${targets.length} extension(s)`);

const browser = await chromium.launch({ headless: true, executablePath: existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined });

const detect = (page) => page.evaluate(() => {
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 80 && r.height > 80; };
  const floats = Array.from(document.querySelectorAll("[data-ext-float]")).filter(visible);
  const dialogs = Array.from(document.querySelectorAll('[role="dialog"]')).filter(visible);
  const fp = document.querySelector("#file-panel");
  return {
    floatKey: floats[0]?.getAttribute("data-ext-float-key") ?? null,
    floats: floats.length,
    dialogs: dialogs.length,
    filePanel: fp?.getBoundingClientRect().width ?? 0,
  };
});

for (const ext of targets) {
  let found = null;
  const attempt = async (run) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-US", colorScheme: "dark", reducedMotion: "reduce", timezoneId: "UTC" });
    await context.addInitScript(() => localStorage.setItem("pi-locale", "en"));
    const page = await context.newPage();
    try {
      await page.goto(base + "/", { waitUntil: "networkidle", timeout: 45000 });
      await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
      await page.waitForTimeout(600);
      const before = await detect(page);
      const meta = await run(page);
      if (!meta) return null;
      await page.waitForTimeout(900);
      const after = await detect(page);
      if (after.floatKey || after.floats) return { target: "float", floatKey: after.floatKey, ...meta };
      if (after.dialogs) return { target: "dialog", ...meta };
      if (after.filePanel > before.filePanel + 50) return { target: "file-panel", ...meta };
      return null;
    } catch {
      return null;
    } finally {
      await context.close();
    }
  };

  // 1. direct toolbar clicks
  for (const item of (ext.ui?.toolbar ?? []).slice(0, 3)) {
    const en = i18n(ext, "en", item.title ?? item.label);
    const zh = i18n(ext, "zh-CN", item.title ?? item.label);
    if (!en) continue;
    found = await attempt(async (page) => {
      const button = page.getByTitle(en, { exact: true }).first();
      if (!(await button.count())) return null;
      await button.click({ timeout: 5000 });
      return { field: "toolbar", labelEn: en, labelZh: zh ?? en };
    });
    if (found) break;
  }

  // 2. app center with every declared label
  if (!found) {
    for (const candidate of labels(ext)) {
      found = await attempt(async (page) => {
        await page.getByRole("button", { name: "App Center" }).click();
        await page.waitForTimeout(250);
        await page.locator('input[placeholder^="Search apps"]').fill(candidate.en);
        await page.waitForTimeout(350);
        const tile = page.getByText(candidate.en, { exact: true }).first();
        try { await tile.waitFor({ state: "visible", timeout: 2500 }); } catch { return null; }
        await tile.locator("xpath=..").click();
        return { field: candidate.field, labelEn: candidate.en, labelZh: candidate.zh };
      });
      if (found) break;
    }
  }

  map[ext.id] = found ?? { target: "none" };
  writeFileSync(mapPath, JSON.stringify(map, null, 2) + "\n");
  console.log(`${ext.id.padEnd(32)} -> ${found ? `${found.target}${found.floatKey ? ` (${found.floatKey})` : ""} [${found.field}] ${found.labelEn}` : "none"}`);
}

await browser.close();
const counts = {};
for (const value of Object.values(map)) counts[value.target] = (counts[value.target] ?? 0) + 1;
console.log("[retry] totals:", JSON.stringify(counts));
