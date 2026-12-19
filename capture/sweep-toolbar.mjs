#!/usr/bin/env node
/**
 * Empirically map the top-bar extension buttons of a running instance:
 * click each button, see what actually appears, reload, repeat.
 *
 *   node capture/sweep-toolbar.mjs --base http://127.0.0.1:30148 [--out capture/toolbar-sweep.json]
 *
 * Records { title, floatKeys, dialogs, filePanel, sidebarChanged, terminal } per button.
 * Used to curate real feature-panel shots; no button is assumed to work.
 */
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const demoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  if (hit) return hit.slice(name.length + 3);
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : fallback;
};
const base = arg("base", "http://127.0.0.1:30148").replace(/\/$/, "");
const outPath = resolve(demoDir, arg("out", "capture/toolbar-sweep.json"));

const browser = await chromium.launch({ headless: true, executablePath: "/usr/bin/google-chrome" });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-US", colorScheme: "dark", reducedMotion: "reduce", timezoneId: "UTC" });
await context.addInitScript(() => localStorage.setItem("pi-locale", "en"));
const page = await context.newPage();

const state = () => page.evaluate(() => {
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 60 && r.height > 40; };
  const fp = document.querySelector("#file-panel");
  const sb = document.querySelector("#session-sidebar");
  return {
    floats: Array.from(document.querySelectorAll("[data-ext-float]")).filter(visible).map((el) => el.getAttribute("data-ext-float-key") ?? "(no key)"),
    dialogs: Array.from(document.querySelectorAll('[role="dialog"]')).filter(visible).map((el) => String(el.className).slice(0, 60)),
    filePanel: fp?.getBoundingClientRect().width ?? 0,
    sidebar: sb ? sb.innerText.slice(0, 20000) : "",
    terminal: document.querySelectorAll('[class*="terminal"], [data-terminal]').length,
  };
});

await page.goto(base + "/", { waitUntil: "load", timeout: 60000 });
await page.locator("#session-sidebar").waitFor({ timeout: 30000 });
await page.waitForFunction(() => Array.from(document.querySelectorAll("button")).filter((b) => { const r = b.getBoundingClientRect(); return r.width && r.y < 45 && r.x > 350; }).length > 20, null, { timeout: 30000 }).catch(() => {});
await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
await page.waitForTimeout(800);

const buttons = await page.evaluate(() => Array.from(document.querySelectorAll("button")).map((b, i) => {
  const r = b.getBoundingClientRect();
  if (!r.width || r.y > 45 || r.x < 350) return null;
  return { i, title: b.getAttribute("title") || b.getAttribute("aria-label") || "", x: Math.round(r.x) };
}).filter((b) => b && b.title));

console.log(`[sweep] ${buttons.length} top-bar button(s)`);
const results = [];
for (const button of buttons) {
  const before = await state();
  let clicked = false;
  try {
    await page.locator("button").nth(button.i).click({ timeout: 4000 });
    clicked = true;
  } catch { /* not clickable */ }
  await page.waitForTimeout(900);
  const after = await state();
  const newFloats = after.floats.filter((key) => !before.floats.includes(key));
  const sidebarChanged = after.sidebar !== before.sidebar;
  const changed = newFloats.length > 0 || after.dialogs.length > before.dialogs.length
    || after.filePanel > before.filePanel + 50 || sidebarChanged || after.terminal > before.terminal;
  const row = {
    title: button.title,
    clicked,
    changed,
    floats: newFloats,
    dialogs: after.dialogs,
    filePanel: after.filePanel,
    sidebarChanged,
    terminal: after.terminal > before.terminal,
  };
  results.push(row);
  console.log(`${changed ? "OPEN " : "     "} ${button.title.padEnd(60)} ${JSON.stringify({ f: row.floats, d: row.dialogs.length, fp: row.filePanel, sb: row.sidebarChanged, t: row.terminal })}`);
  await page.reload({ waitUntil: "load" });
  await page.locator("#session-sidebar").waitFor({ timeout: 30000 });
  await page.waitForFunction(() => Array.from(document.querySelectorAll("button")).filter((b) => { const r = b.getBoundingClientRect(); return r.width && r.y < 45 && r.x > 350; }).length > 20, null, { timeout: 30000 }).catch(() => {});
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await page.waitForTimeout(500);
}
writeFileSync(outPath, JSON.stringify(results, null, 2) + "\n");
console.log(`[sweep] written ${outPath}`);
await browser.close();
