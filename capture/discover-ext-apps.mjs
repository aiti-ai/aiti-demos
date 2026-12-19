#!/usr/bin/env node
/**
 * Discover where each demo extension's UI actually opens, for the docs shots.
 *
 *   node capture/discover-ext-apps.mjs [--base http://127.0.0.1:30147] [--only id]...
 *
 * For every extension that has a docs page, try its declared UI labels in the
 * app center (pages -> dialogs -> toolbar -> composer -> docks), open the tile
 * and record where the content landed: float / dialog / file-panel / sidebar /
 * none. Output: capture/ext-app-map.json (id -> { labelEn, labelZh, field, target, floatKey }).
 * English is used for discovery; the zh label comes from the same i18n field.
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
const mapPath = arg("map", join(demoDir, "capture", "ext-app-map.json"));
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

function candidates(ext) {
  const ui = ext.ui ?? {};
  const out = [];
  const push = (field, item) => {
    if (!item) return;
    const en = i18n(ext, "en", item.label ?? item.title);
    const zh = i18n(ext, "zh-CN", item.label ?? item.title);
    if (en) out.push({ field, en, zh: zh ?? en });
  };
  for (const item of ui.pages ?? []) push("pages", item);
  for (const item of ui.dialogs ?? []) push("dialogs", item);
  for (const item of ui.toolbar ?? []) push("toolbar", item);
  for (const item of ui.composerTools ?? []) push("composerTools", item);
  for (const item of ui.sidebarExplorerDock ?? []) push("sidebarExplorerDock", item);
  for (const item of ui.rightFileDock ?? []) push("rightFileDock", item);
  return out;
}

const targets = list.filter((ext) => existsSync(join(docsDir, "extensions", `${ext.id}.md`)) && (only.size === 0 || only.has(ext.id)));
console.log(`[discover] ${targets.length} extension(s) to probe`);

const browser = await chromium.launch({
  headless: true,
  executablePath: existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined,
});

const sidebarSig = async (page) => page.evaluate(() => {
  const el = document.querySelector("#session-sidebar");
  return el ? el.innerText.length : 0;
});
const filePanelWidth = async (page) => page.evaluate(() => document.querySelector("#file-panel")?.getBoundingClientRect().width ?? 0);

for (const ext of targets) {
  const tries = candidates(ext).slice(0, 2);
  if (!tries.length) {
    map[ext.id] = { target: "none", reason: "no declared UI label" };
    continue;
  }
  let found = null;
  for (const candidate of tries) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-US", colorScheme: "dark", reducedMotion: "reduce", timezoneId: "UTC" });
    await context.addInitScript(() => localStorage.setItem("pi-locale", "en"));
    const page = await context.newPage();
    try {
      await page.goto(base + "/", { waitUntil: "networkidle", timeout: 45000 });
      await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
      await page.waitForTimeout(500);
      const before = { sidebar: await sidebarSig(page), filePanel: await filePanelWidth(page) };
      await page.getByRole("button", { name: "App Center" }).click();
      await page.waitForTimeout(250);
      await page.locator('input[placeholder^="Search apps"]').fill(candidate.en);
      await page.waitForTimeout(350);
      const tile = page.getByText(candidate.en, { exact: true }).first();
      if (!(await tile.count())) { await context.close(); continue; }
      await tile.locator("xpath=..").click({ timeout: 5000 });
      await page.waitForTimeout(900);
      const after = await page.evaluate(() => {
        const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 80 && r.height > 80; };
        const floats = Array.from(document.querySelectorAll("[data-ext-float]")).filter(visible);
        const dialogs = Array.from(document.querySelectorAll('[role="dialog"]')).filter(visible);
        const fp = document.querySelector("#file-panel");
        const sb = document.querySelector("#session-sidebar");
        return {
          floatKey: floats[0]?.getAttribute("data-ext-float-key") ?? null,
          floats: floats.length,
          dialogs: dialogs.length,
          filePanel: fp?.getBoundingClientRect().width ?? 0,
          sidebar: sb ? sb.innerText.length : 0,
          appCenterOpen: !!document.querySelector('input[placeholder^="Search apps"]'),
        };
      });
      if (after.floatKey || after.floats) found = { target: "float", floatKey: after.floatKey, field: candidate.field, labelEn: candidate.en, labelZh: candidate.zh };
      else if (after.dialogs) found = { target: "dialog", field: candidate.field, labelEn: candidate.en, labelZh: candidate.zh };
      else if (after.filePanel > before.filePanel + 50) found = { target: "file-panel", field: candidate.field, labelEn: candidate.en, labelZh: candidate.zh };
      else if (Math.abs(after.sidebar - before.sidebar) > 40) found = { target: "sidebar", field: candidate.field, labelEn: candidate.en, labelZh: candidate.zh };
      if (found) break;
    } catch {
      // try the next candidate
    } finally {
      await context.close();
    }
  }
  map[ext.id] = found ?? { target: "none" };
  writeFileSync(mapPath, JSON.stringify(map, null, 2) + "\n");
  console.log(`${ext.id.padEnd(32)} -> ${found ? `${found.target}${found.floatKey ? ` (${found.floatKey})` : ""} [${found.field}] ${found.labelEn}` : "none"}`);
}

await browser.close();
const counts = {};
for (const value of Object.values(map)) counts[value.target] = (counts[value.target] ?? 0) + 1;
console.log("[discover] totals:", JSON.stringify(counts));
