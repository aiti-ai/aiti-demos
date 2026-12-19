#!/usr/bin/env node
/**
 * Batch-capture the documentation screenshot library from the local aiti-demos
 * instance (the real UI + real extension host over recorded mock data).
 *
 *   node capture/shots.mjs [--base http://127.0.0.1:30146]
 *     [--out <aiti-docs>/docs/.vuepress/public/images]
 *     [--only <id>]... [--lang zh|en] [--list] [--dry-run] [--check]
 *     [--report capture/shots.report.json]
 *
 * Every entry is captured once per language (zh-CN / en) into the same relative
 * path under <out>/<lang>/, so the pair is mechanical: zh/x/y.png <-> en/x/y.png.
 *
 * Determinism: fixed viewport/DPR, UTC, reduced motion, dark scheme, fonts
 * settled, Next dev overlay and the demo-only install banner hidden. Nothing
 * reads real pi data: the demo serves recorded mock fixtures only.
 */
import { chromium } from "playwright";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { SHOTS } from "./shots.manifest.mjs";

const demoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const aitiDocsDir = resolve(demoDir, "..", "aiti-docs");
const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  if (hit) return hit.slice(name.length + 3);
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : fallback;
};
const argAll = (name) => args.flatMap((a, i) => (a === `--${name}` ? [args[i + 1]] : a.startsWith(`--${name}=`) ? [a.slice(name.length + 3)] : []));

const base = arg("base", "http://127.0.0.1:30146").replace(/\/$/, "");
const outRoot = resolve(arg("out", join(aitiDocsDir, "docs", ".vuepress", "public", "images")));
const reportPath = resolve(arg("report", join(demoDir, "capture", "shots.report.json")));
const only = new Set(argAll("only"));
const langFilter = arg("lang");
const mode = args.includes("--list") ? "list" : args.includes("--check") ? "check" : args.includes("--insert") ? "insert" : args.includes("--dry-run") ? "dry-run" : "capture";

const LANGS = {
  zh: { locale: "zh-CN", storage: "zh-CN" },
  en: { locale: "en-US", storage: "en" },
};

const entries = SHOTS.filter((e) => (only.size === 0 || only.has(e.id)) && (!arg("env") || (e.env ?? "demo") === arg("env")));
const langs = langFilter ? [langFilter] : ["zh", "en"];

function gitHead(cwd) {
  try {
    return execFileSync("git", ["-C", cwd, "rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim();
  } catch {
    return null;
  }
}

function outputPath(entry, lang) {
  return join(outRoot, lang, ...entry.id.split("/")) + ".png";
}

function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function loadReport() {
  try {
    return JSON.parse(readFileSync(reportPath, "utf8"));
  } catch {
    return { schema: 1, generatedAt: null, entries: {} };
  }
}

// ── check: manifest / page / existing pairs ─────────────────────────────────
if (mode === "check") {
  let bad = 0;
  for (const entry of entries) {
    const page = join(aitiDocsDir, "docs", entry.page);
    if (!existsSync(page)) {
      console.log(`MISSING PAGE  ${entry.id}  (docs/${entry.page})`);
      bad++;
    }
    for (const lang of ["zh", "en"]) {
      const file = outputPath(entry, lang);
      const pairLang = lang === "zh" ? "en" : "zh";
      if (existsSync(file) && !existsSync(outputPath(entry, pairLang))) {
        console.log(`UNPAIRED      ${entry.id}  (${lang} exists, ${pairLang} missing)`);
        bad++;
      }
    }
  }
  console.log(bad === 0 ? `check ok: ${entries.length} entries, ${langs.join("/")} filter` : `check failed: ${bad} problem(s)`);
  process.exit(bad === 0 ? 0 : 1);
}

if (mode === "list") {
  for (const entry of entries) {
    console.log(`${entry.status.padEnd(8)} ${entry.id.padEnd(44)} docs/${entry.page}`);
  }
  console.log(`${entries.length} entries`);
  process.exit(0);
}

// ── insert: add the image reference to the docs page (idempotent) ───────────
if (mode === "insert") {
  let inserted = 0;
  let skipped = 0;
  for (const entry of entries) {
    if (!entry.autoInsert) continue;
    for (const lang of langs) {
      if (entry.langs && !entry.langs.includes(lang)) continue;
      if (!existsSync(outputPath(entry, lang))) {
        console.log(`SKIP ${entry.id} (${lang}): image not captured yet`);
        skipped++;
        continue;
      }
      const pageRel = lang === "zh" ? entry.page : entry.page.startsWith("en/") ? entry.page : `en/${entry.page}`;
      const pagePath = join(aitiDocsDir, "docs", pageRel);
      if (!existsSync(pagePath)) {
        console.log(`SKIP ${entry.id} (${lang}): no page docs/${pageRel}`);
        skipped++;
        continue;
      }
      const text = readFileSync(pagePath, "utf8");
      const ref = `/images/${lang}/${entry.id}.png`;
      if (text.includes(ref)) {
        skipped++;
        continue;
      }
      const alt = entry.alt?.[lang] ?? entry.alt ?? entry.subject;
      const lines = text.split("\n");
      const h1 = lines.findIndex((line) => line.startsWith("# "));
      if (h1 < 0) {
        console.log(`SKIP ${entry.id} (${lang}): no H1 in docs/${pageRel}`);
        skipped++;
        continue;
      }
      let cut = h1 + 1;
      while (cut < lines.length && lines[cut].trim() === "") cut++;
      while (cut < lines.length && lines[cut].startsWith(">")) {
        cut++;
        while (cut < lines.length && lines[cut].trim() === "") cut++;
      }
      while (cut > h1 + 1 && lines[cut - 1].trim() === "") cut--;
      const imageLine = `![${alt}](${ref})`;
      const next = [...lines.slice(0, cut), "", imageLine, ...(lines[cut]?.trim() ? [""] : []), ...lines.slice(cut)];
      writeFileSync(pagePath, next.join("\n"));
      console.log(`insert ${entry.id} (${lang}) -> docs/${pageRel}`);
      inserted++;
    }
  }
  console.log(`${inserted} inserted, ${skipped} skipped`);
  process.exit(0);
}

if (mode === "dry-run") {
  for (const entry of entries) {
    for (const lang of langs) console.log(`[dry] ${entry.id} (${lang}) -> ${outputPath(entry, lang)}`);
  }
  process.exit(0);
}

// ── capture ────────────────────────────────────────────────────────────────
async function runActions(page, actions = [], lang) {
  // Any action value may be a per-language map, e.g. { click: { en: "…", zh: "…" } }.
  const pick = (value) => (value && typeof value === "object" && !Array.isArray(value) && ("en" in value || "zh" in value) ? value[lang] : value);
  for (const action of actions) {
    if (action.click) await page.locator(pick(action.click)).first().click();
    else if (action.clickRole) await page.getByRole("button", { name: new RegExp(pick(action.clickRole)) }).first().click();
    else if (action.clickTitle) {
      const locator = page.getByTitle(pick(action.clickTitle), { exact: true });
      const visible = locator.filter({ visible: true }).first();
      if (await visible.count()) await visible.click();
      else await locator.first().click();
    }
    else if (action.clickTile) await page.getByText(pick(action.clickTile), { exact: true }).first().locator("xpath=..").click();
    else if (action.clickTileAny) {
      let clicked = false;
      for (const label of action.clickTileAny) {
        const tile = page.getByText(label, { exact: true }).first();
        try { await tile.waitFor({ state: "visible", timeout: 3000 }); } catch { continue; }
        await tile.locator("xpath=..").click();
        clicked = true;
        break;
      }
      if (!clicked) throw new Error(`no app tile among: ${action.clickTileAny.join(", ")}`);
    }
    else if (action.clickText) await page.getByText(pick(action.clickText), { exact: false }).first().click();
    else if (action.clickExactText) await page.getByText(pick(action.clickExactText), { exact: true }).first().click();
    else if (action.clickFirstRow) await page.locator(pick(action.clickFirstRow)).first().click();
    else if (action.expectText) {
      const [selector, text] = action.expectText;
      const body = await page.locator(pick(selector)).first().innerText({ timeout: 5000 });
      if (!body.includes(pick(text))) throw new Error(`expected ${pick(text)} in ${pick(selector)}`);
    }
    else if (action.clickOptionalText) {
      const locator = page.getByText(new RegExp(pick(action.clickOptionalText))).first();
      if (await locator.count()) await locator.click({ timeout: 2000 }).catch(() => {});
    }
    else if (action.fill) await page.locator(pick(action.fill[0])).first().fill(pick(action.fill[1]));
    else if (action.selectOption) await page.locator(pick(action.selectOption[0])).first().selectOption(pick(action.selectOption[1]));
    else if (action.press) await page.keyboard.press(action.press);
    else if (action.type) await page.keyboard.type(pick(action.type), { delay: 35 });
    else if (action.reload) await page.reload({ waitUntil: "networkidle" });
    else if (action.frameClick) {
      const [urlPart, selector] = action.frameClick;
      const frame = page.frames().find((candidate) => candidate.url().includes(urlPart));
      if (!frame) throw new Error(`no frame matching ${urlPart}`);
      await frame.locator(pick(selector)).first().click({ timeout: 10000 });
    }
    else if (action.frameClickText) {
      // Cross-origin embedded app (e.g. a document server iframe): Playwright can
      // drive it through CDP even though page scripts cannot reach into it.
      const [urlPart, text] = action.frameClickText;
      const frame = page.frames().find((candidate) => candidate.url().includes(urlPart));
      if (!frame) throw new Error(`no frame matching ${urlPart}`);
      await frame.getByText(pick(text), { exact: false }).first().click({ timeout: 10000 });
    }
    else if (action.frameEvaluate) {
      const [urlPart, fn] = action.frameEvaluate;
      const frame = page.frames().find((candidate) => candidate.url().includes(urlPart));
      if (!frame) throw new Error(`no frame matching ${urlPart}`);
      await frame.evaluate(fn);
    }
    else if (action.frameClickOptionalText) {
      const [urlPart, text] = action.frameClickOptionalText;
      const frame = page.frames().find((candidate) => candidate.url().includes(urlPart));
      if (frame) await frame.getByText(pick(text), { exact: false }).first().click({ timeout: 2500 }).catch(() => {});
    }
    else if (action.waitFor) await page.locator(pick(action.waitFor)).first().waitFor({ state: "visible", timeout: action.timeout ?? 20000 });
    else if (action.wait !== undefined) await page.waitForTimeout(action.wait);
    else if (action.evaluate) await page.evaluate(action.evaluate);
    else throw new Error(`unknown action: ${JSON.stringify(action)}`);
  }
}

async function hideNoise(page, entry) {
  await page.addStyleTag({
    content: [
      "::-webkit-scrollbar { display: none !important; }",
      "* { caret-color: transparent !important; }",
      entry.motionOff === false ? "" : "*, *::before, *::after { animation: none !important; transition: none !important; }",
    ].join("\n"),
  });
  // Demo-only install entries (toolbar button + floating pill), localized.
  await page.evaluate(() => {
    const labels = new Set(["Install", "安装", "Install ✕", "安装 ✕"]);
    for (const el of document.querySelectorAll("button, a, div, span")) {
      const text = (el.textContent || "").trim();
      if (labels.has(text) && el.getBoundingClientRect().width > 0) {
        el.style.setProperty("display", "none", "important");
        if (el.parentElement && el.parentElement.children.length === 1) el.parentElement.style.setProperty("display", "none", "important");
      }
    }
    window.scrollTo(0, 0);
  });
  for (const selector of entry.hide ?? []) {
    for (const el of await page.locator(selector).all()) await el.evaluate((node) => node.style.setProperty("display", "none", "important"));
  }
}

async function shoot(page, entry, file) {
  const target = entry.target ?? "viewport";
  if (target === "viewport") {
    await page.screenshot({ path: file });
    return;
  }
  if (target.box) {
    const [x, y, width, height] = target.box;
    await page.screenshot({ path: file, clip: { x, y, width, height } });
    return;
  }
  let selector = target.selector;
  if (target.selectorAny) {
    selector = null;
    for (const candidate of target.selectorAny) {
      const locator = page.locator(candidate).first();
      if ((await locator.count()) && (await locator.isVisible().catch(() => false))) {
        selector = candidate;
        break;
      }
    }
    if (!selector) throw new Error(`no visible target among: ${target.selectorAny.join(", ")}`);
  }
  const locator = page.locator(selector).first();
  const box = await locator.boundingBox();
  if (!box) throw new Error(`target not visible: ${selector}`);
  const pad = target.padding ?? 0;
  const vp = page.viewportSize();
  const clip = {
    x: Math.max(0, Math.round(box.x - pad)),
    y: Math.max(0, Math.round(box.y - pad)),
    width: Math.min(vp.width - Math.max(0, Math.round(box.x - pad)), Math.round(box.width + pad * 2)),
    height: Math.min(vp.height - Math.max(0, Math.round(box.y - pad)), Math.round(box.height + pad * 2)),
  };
  await page.screenshot({ path: file, clip });
}

const report = loadReport();
report.generatedAt = new Date().toISOString();
report.base = base;
report.sources = { demo: gitHead(demoDir), aiti: gitHead(join(demoDir, "..", "aiti-ai") ) };

const browser = await chromium.launch({
  headless: true,
  executablePath: existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined,
});
let failed = 0;
let captured = 0;

for (const entry of entries) {
  for (const lang of langs) {
    if (entry.langs && !entry.langs.includes(lang)) continue;
    const file = outputPath(entry, lang);
    mkdirSync(dirname(file), { recursive: true });
    const context = await browser.newContext({
      viewport: entry.viewport ?? { width: 1440, height: 900 },
      deviceScaleFactor: entry.deviceScaleFactor ?? 1,
      locale: LANGS[lang].locale,
      colorScheme: entry.colorScheme ?? "dark",
      reducedMotion: "reduce",
      timezoneId: "UTC",
    });
    await context.addCookies([{ name: "pi-locale", value: LANGS[lang].storage, url: entry.base ?? base }]);
    await context.addInitScript((payload) => {
      try {
        localStorage.setItem("pi-locale", payload.locale);
        // Per-entry layout preferences (panel widths…) must land before the app
        // reads them, and after the previous document's unload handlers wrote
        // their own values back: an evaluate+reload would be overwritten.
        for (const [key, value] of Object.entries(payload.storage ?? {})) localStorage.setItem(key, value);
      } catch {}
    }, { locale: LANGS[lang].storage, storage: entry.storage ?? {} });
    const page = await context.newPage();
    // Page health: real errors block the shot; the Next dev overlay (dev only) is hidden anyway.
    const problems = [];
    const benign = [/Permissions policy violation: unload is not allowed/i];
    const noteProblem = (text) => {
      if (benign.some((pattern) => pattern.test(text))) return;
      problems.push(text);
    };
    page.on("pageerror", (error) => noteProblem(`pageerror: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error") noteProblem(`console: ${message.text().slice(0, 300)}`);
    });
    page.on("response", (response) => {
      if (response.status() >= 500) noteProblem(`http ${response.status()}: ${response.url()}`);
    });
    try {
      await page.goto((entry.base ?? base) + entry.url, { waitUntil: entry.devMode ? "load" : "networkidle", timeout: 60000 });
      if (entry.devMode) await page.locator("#session-sidebar").waitFor({ timeout: 30000 });
      // The Next dev overlay intercepts clicks near the bottom-left; hide it first.
      await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
      const signature = () => page.evaluate(() => ({
        text: document.body.innerText.length,
        nodes: document.querySelectorAll("*").length,
        floats: document.querySelectorAll("[data-ext-float]").length,
        dialogs: document.querySelectorAll('[role="dialog"]').length,
        filePanel: document.querySelector("#file-panel")?.getBoundingClientRect().width ?? 0,
      }));
      const before = entry.expectChange ? await signature() : null;
      await runActions(page, entry.actions, lang);
      await page.locator(entry.waitFor ?? "body").first().waitFor({ state: "visible", timeout: 20000 });
      await page.waitForTimeout(entry.wait ?? 600);
      await hideNoise(page, entry);
      await page.evaluate(() => document.fonts?.ready);
      await page.waitForTimeout(150);
      if (entry.expectChange) {
        const after = await signature();
        const changed = Math.abs(after.text - before.text) > 30 || Math.abs(after.nodes - before.nodes) > 10
          || after.floats !== before.floats || after.dialogs !== before.dialogs || Math.abs(after.filePanel - before.filePanel) > 50;
        if (!changed) problems.push("page unchanged after actions");
      }
      // Refuse to shoot a broken page: no error text in the target, no hard page errors.
      const targetSelector = typeof entry.target === "object" ? entry.target.selector : null;
      const targetBox = typeof entry.target === "object" ? entry.target.box : null;
      const targetText = targetBox
        ? await page.evaluate(([x, y, w, h]) => {
          const parts = [];
          for (const el of document.querySelectorAll("body *")) {
            if (el.children.length) continue;
            const r = el.getBoundingClientRect();
            if (r.width && r.x >= x && r.y >= y && r.right <= x + w && r.bottom <= y + h) parts.push(el.innerText || el.textContent || "");
          }
          return parts.join("\n");
        }, targetBox)
        : targetSelector ? await page.locator(targetSelector).first().innerText({ timeout: 5000 }).catch(() => "") : await page.locator("body").innerText();
      const errorText = targetText.match(/(加载失败|无法读取|无法加载|读取失败|出错了|发生错误|Failed to load|Failed to fetch|Error loading|Something went wrong|Cannot read propert)/i);
      if (errorText) problems.push(`error text in target: ${errorText[0]}`);
      if (entry.expectData && !new RegExp(entry.expectData).test(targetText)) problems.push(`expected data missing in target: /${entry.expectData}/`);
      if (entry.expectFrameData) {
        const [urlPart, pattern] = entry.expectFrameData;
        const frame = page.frames().find((candidate) => candidate.url().includes(urlPart));
        const frameText = frame ? await frame.locator("body").innerText({ timeout: 5000 }).catch(() => "") : "";
        if (!new RegExp(pattern).test(frameText)) problems.push(`expected data missing in frame ${urlPart}: /${pattern}/`);
      }
      if (entry.minChars && targetText.trim().length < entry.minChars) problems.push(`target too empty: ${targetText.trim().length} chars < ${entry.minChars}`);
      if (problems.length) throw new Error(problems.slice(0, 3).join(" | "));
      await shoot(page, entry, file);
      const bytes = readFileSync(file).length;
      report.entries[`${entry.id}:${lang}`] = {
        id: entry.id,
        lang,
        file: file.slice(outRoot.length + 1),
        bytes,
        sha256: sha256(file),
        capturedAt: new Date().toISOString(),
        env: entry.env ?? "demo",
      };
      captured++;
      writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n");
      console.log(`ok   ${entry.id} (${lang}) ${Math.round(bytes / 1024)}KB`);
    } catch (error) {
      failed++;
      console.log(`FAIL ${entry.id} (${lang}): ${String(error.message).split("\n")[0]}`);
      report.entries[`${entry.id}:${lang}`] = { id: entry.id, lang, file: file.slice(outRoot.length + 1), status: "failed", error: String(error.message).split("\n")[0] };
      writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n");
    } finally {
      await context.close();
    }
  }
}

writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n");
await browser.close();
console.log(`\n${captured} captured, ${failed} failed; report -> ${reportPath}`);
process.exit(failed === 0 ? 0 : 1);
