#!/usr/bin/env node
/**
 * Capture the aiti-devtools injection demo (launcher FAB + standalone AI window).
 *
 *   cd examples/aiti-vite-demo && npm run dev      # 127.0.0.1:5199
 *   node capture/devtools-shots.mjs [--base http://127.0.0.1:5199]
 *
 * Writes language-neutral images (the standalone cockpit UI is zh-only today):
 *   ../aiti-docs/docs/.vuepress/public/images/shared/devtools-launcher.png
 *   ../aiti-docs/docs/.vuepress/public/images/shared/devtools-ai-window.png
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const demoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const base = (args.includes("--base") ? args[args.indexOf("--base") + 1] : "http://127.0.0.1:5199").replace(/\/$/, "");
const outDir = resolve(demoDir, "..", "aiti-docs", "docs", ".vuepress", "public", "images", "shared");
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ headless: true, executablePath: "/usr/bin/google-chrome" });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "zh-CN", colorScheme: "light", reducedMotion: "reduce" });
await context.addInitScript(() => {
  localStorage.setItem("__dbg_lang", "zh");
  localStorage.setItem("pi-locale", "zh-CN");
});
const page = await context.newPage();
await page.goto(base + "/", { waitUntil: "networkidle" });
await page.waitForTimeout(2000);
await page.screenshot({ path: join(outDir, "devtools-launcher.png") });
console.log("ok devtools-launcher.png (shared)");

await page.mouse.click(1415, 130);
await page.waitForTimeout(1800);
await page.screenshot({ path: join(outDir, "devtools-ai-window.png"), clip: { x: 0, y: 0, width: 400, height: 578 } });
console.log("ok devtools-ai-window.png (shared)");

await browser.close();
