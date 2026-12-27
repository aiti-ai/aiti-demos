#!/usr/bin/env node
/**
 * Static-site regression tour (no backend).
 *
 *   node scripts/tour.mjs [--url http://127.0.0.1:30147]
 *
 * Without --url it serves out/ on an ephemeral port, then checks the shell,
 * a recorded session, settings, files and the real demo extension panel.
 */
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const demoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(demoDir, "out");
const args = process.argv.slice(2);
const urlArg = args.find((a) => a.startsWith("--url="))?.slice("--url=".length)
  ?? (args.includes("--url") ? args[args.indexOf("--url") + 1] : undefined);
// --resolve-ip: pin the host to one address (e.g. test a deploy when local DNS
// resolves the domain elsewhere).
const resolveIp = args.find((a) => a.startsWith("--resolve-ip="))?.slice("--resolve-ip=".length)
  ?? (args.includes("--resolve-ip") ? args[args.indexOf("--resolve-ip") + 1] : undefined);

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

function startStatic(dir) {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    let path = normalize(join(dir, decodeURIComponent(url.pathname)));
    if (!path.startsWith(dir)) { res.writeHead(403).end(); return; }
    if (existsSync(path) && statSync(path).isDirectory()) path = join(path, "index.html");
    if (!existsSync(path)) {
      const html = path.endsWith(".html") ? null : join(dir, "404.html");
      res.writeHead(404, { "content-type": "text/plain" }).end(html && existsSync(html) ? "not found" : "not found");
      return;
    }
    res.writeHead(200, { "content-type": mime[extname(path)] ?? "application/octet-stream" });
    createReadStream(path).pipe(res);
  });
  return new Promise((resolvePromise) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolvePromise({ server, base: `http://127.0.0.1:${address.port}` });
    });
  });
}

let staticServer = null;
let base = urlArg;
if (!base) {
  if (!existsSync(join(outDir, "index.html"))) {
    console.error("[tour] out/index.html missing — run npm run build first");
    process.exit(1);
  }
  ({ server: staticServer, base } = await startStatic(outDir));
}

// Normalize the base so `${base}/?x` never turns into `//?x` (which the static
// server answers with its own error page, breaking every later check).
if (base) base = base.replace(/\/+$/, "");

async function launchBrowser() {
  const launchArgs = resolveIp
    ? [`--host-resolver-rules=MAP ${new URL(urlArg ?? "http://127.0.0.1").hostname} ${resolveIp}`]
    : [];
  try {
    return await chromium.launch({ headless: true, args: launchArgs });
  } catch (error) {
    const fallback = process.env.PLAYWRIGHT_EXECUTABLE_PATH
      ?? ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable"].find((p) => existsSync(p));
    if (!fallback) throw error;
    return chromium.launch({ headless: true, executablePath: fallback, args: launchArgs });
  }
}

const browser = await launchBrowser();
const page = await (await browser.newContext({
  viewport: { width: 1440, height: 900 },
  locale: "en-US",
  // Pinning a host to an IP is used to test an origin whose certificate is not
  // issued yet (Pages before its custom-domain cert lands).
  ...(resolveIp ? { ignoreHTTPSErrors: true } : {}),
})).newPage();
const errors = [];
const failed = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
// Third-party trackers emit benign console noise (Baidu's hm.js trips the
// document "unload" permissions policy); it is not an app error.
const IGNORED_CONSOLE = [/Permissions policy violation: unload/i, /ERR_BLOCKED_BY_CLIENT/i];
// Analytics beacons are idle-loaded and best-effort: an outage of Baidu or
// Counterscale must not fail the demo build (CI saw hm.gif answer 500).
const ANALYTICS_HOSTS = [/^https?:\/\/hm\.baidu\.com\//i, /^https?:\/\/stats\.justdb\.ai\//i];
const isAnalytics = (url) => ANALYTICS_HOSTS.some((re) => re.test(url ?? ""));
page.on("console", (m) => {
  if (m.type() !== "error") return;
  const text = m.text();
  if (IGNORED_CONSOLE.some((re) => re.test(text))) return;
  if (isAnalytics(m.location()?.url)) return;
  errors.push(text.slice(0, 240));
});
page.on("response", (r) => { if (r.status() >= 400 && !isAnalytics(r.url())) failed.push(`${r.status()} ${r.url()}`); });


/** Navigate and let the app settle: a second goto while the shell is still
 *  booting leaves React mid-mount and every later check fails. */
async function go(url) {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.waitForFunction(
    () => document.querySelectorAll("[data-ext-id]").length >= 1,
    undefined,
    { timeout: 60_000 },
  ).catch(() => {});
  await page.waitForTimeout(700);
}

const results = [];
async function check(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`[tour] ok   ${name}`);
  } catch (error) {
    results.push({ name, ok: false, error: String(error).slice(0, 300) });
    console.log(`[tour] FAIL ${name}: ${String(error).slice(0, 200)}`);
  }
}

try {
  await go(base);
  await check("shell", async () => {
    await page.getByRole("button", { name: "Settings", exact: true }).last().waitFor({ timeout: 30_000 });
  });
  await check("session", async () => {
    await go(`${base}/?session=019d7e3a-5c10-7a41-8f2e-0a1b2c3d4e01`);
    // A cold load over the public host compiles/fetches 56 extension bundles
    // before the transcript mounts; wait for the content, not a fixed budget.
    await page.getByText(/Welcome! Pi Web is a browser UI/).first().waitFor({ timeout: 60_000 }).catch(async (e) => {
      const info = await page.evaluate(() => ({
        url: location.href,
        len: document.body.innerText.length,
        entries: document.querySelectorAll("[data-entry-id]").length,
        head: document.body.innerText.slice(0, 160).replace(/\n+/g, " | "),
      }));
      throw new Error(`${e.message.split("\n")[0]} :: ${JSON.stringify(info)}`);
    });
  });
  await check("running-sessions", async () => {
    // The running channel feeds the sidebar rows: a bash tool stage, a
    // responding stage, the RPC origin badge and the queued-count badge all
    // come from mock/running.ts through /api/agent/running.
    await go(base);
    await page.waitForSelector("[data-sm-session-row]", { timeout: 30_000 });
    await page.waitForFunction(() => {
      const chips = [...document.querySelectorAll("[data-sm-run-stage-chip]")]
        .map((el) => el.getAttribute("data-sm-run-stage-chip"));
      const origins = [...document.querySelectorAll("[data-sm-run-origin]")]
        .map((el) => el.getAttribute("data-sm-run-origin"));
      const queued = [...document.querySelectorAll("[data-sm-row-queued]")]
        .map((el) => Number(el.getAttribute("data-sm-row-queued")));
      return chips.includes("tool") && chips.includes("responding")
        && origins.includes("rpc") && queued.some((n) => n >= 1);
    }, undefined, { timeout: 30_000 });
  });
  await check("settings", async () => {
    await page.getByRole("button", { name: "Settings", exact: true }).last().click();
    const dialog = page.getByRole("dialog", { name: "Settings" });
    await dialog.getByText("General", { exact: false }).first().waitFor({ timeout: 20_000 });
    await dialog.getByText("Models", { exact: true }).first().click({ timeout: 5_000 });
    await page.waitForTimeout(600);
    const close = dialog.locator('button[aria-label="Close"], button[title="Close"]').last();
    if (await close.count()) await close.click({ timeout: 5_000 }).catch(() => {});
    await page.keyboard.press("Escape").catch(() => {});
    await dialog.waitFor({ state: "hidden", timeout: 10_000 }).catch(() => {});
  });
  await check("files", async () => {
    const files = page.getByText("Files", { exact: true }).first();
    if (await files.count()) await files.click({ timeout: 5_000 });
    await page.getByText("README.md", { exact: false }).first().waitFor({ timeout: 20_000 });
  });
  await check("git", async () => {
    // The folder dock reads the aiti-git-ops engine: dirty rows, branch sync
    // state and nested repositories. Two of them (vendor, patches) sit one
    // level under the project root, so the tree shows their badges without
    // expanding anything; examples/aiti-vite-demo and packages/aiti-bridge are
    // the deeper ones.
    await go(base);
    await page.getByTitle("4 changed files").first().waitFor({ timeout: 30_000 });
    const bar = await page.evaluate(() => ({
      push: Boolean(document.querySelector('[title="Push commits"]')),
      pull: Boolean(document.querySelector('[title="Pull (ff-only)"]')),
      branch: [...document.querySelectorAll("button, span")].some((el) => (el.textContent || "").trim() === "main"),
    }));
    if (!bar.push || !bar.pull || !bar.branch) throw new Error(`git bar incomplete: ${JSON.stringify(bar)}`);
    // Shallow nested repos: the root listing itself carries their badges.
    await page.waitForFunction(
      () => [...document.querySelectorAll("[title]")].filter((el) => /Nested git repository/.test(el.getAttribute("title") || "")).length >= 2,
      undefined,
      { timeout: 30_000 },
    );
    // Deeper ones: expanding examples/packages adds aiti-vite-demo and aiti-bridge.
    for (const dir of ["examples", "packages"]) {
      await page.evaluate((name) => {
        const row = [...document.querySelectorAll("*")].find((el) => el.children.length === 0 && (el.textContent || "").trim() === name);
        row?.click();
      }, dir);
      await page.waitForTimeout(600);
    }
    await page.waitForFunction(
      () => [...document.querySelectorAll("[title]")].filter((el) => /Nested git repository/.test(el.getAttribute("title") || "")).length >= 4,
      undefined,
      { timeout: 30_000 },
    );
  });
  await check("backends", async () => {
    // 0.24: the backend dropdown is a model-selector-style listbox (role=option
    // rows, disabled rows as aria-disabled) — the old <select> is gone. And the
    // toolbar New now opens the floating draft pad; the full new-session page
    // (which hosts the backend picker) is the pad's Home action.
    await go(base);
    await page.getByRole("button", { name: "New", exact: true }).first().click({ timeout: 10_000 });
    const padHome = page.locator("[data-ext-float] button", { hasText: /^Home$|回首页$/ }).first();
    await padHome.click({ timeout: 15_000 });
    await page.locator("button[aria-haspopup='listbox']").first().click({ timeout: 20_000 });
    await page.waitForFunction(
      () => [...document.querySelectorAll("[role='option']")].some((option) => /ACP: claude-code/.test(option.textContent || "")),
      undefined,
      { timeout: 30_000 },
    );
    const counts = await page.evaluate(() => {
      const options = [...document.querySelectorAll("[role='option']")];
      return { total: options.length, disabled: options.filter((option) => option.getAttribute("aria-disabled") === "true").length };
    });
    if (counts.total < 10 || counts.disabled < 1) throw new Error(`backend dropdown incomplete: ${JSON.stringify(counts)}`);
  });
  await check("aiti-pw-entry", async () => {
    // The demo-only extension (extensions/demo-banner) puts a floating pill and a
    // permanent top-bar entry in place; both must point at the site.
    const entry = await page.evaluate(() => {
      const pill = document.querySelector("[data-demo-banner]");
      const bar = document.querySelector("[data-demo-banner-toolbar]");
      return {
        pill: Boolean(pill),
        bar: Boolean(bar),
        label: pill?.getAttribute("aria-label")
          ?? bar?.getAttribute("aria-label")
          ?? bar?.getAttribute("title")
          ?? "",
      };
    });
    if (!entry.pill && !entry.bar) throw new Error("no aiti.pw entry rendered");
    if (!/aiti/i.test(entry.label)) throw new Error(`entry label unexpected: ${entry.label}`);
  });

  await check("extension-tier", async () => {
    // Return to the app document first: earlier steps may have left the tab on a
    // viewer URL where the mock network layer is not installed.
    await go(base);    // Data-level proof that the real extension tier loaded: the manifest answers
    // with every catalogued extension and the host mounted extension entries.
    const tier = await page.evaluate(async () => {
      const res = await fetch("/api/extensions/manifest");
      const type = res.headers.get("content-type") ?? "";
      const text = await res.text();
      if (!type.includes("json")) {
        // Not the mock: the network layer was bypassed (fresh document, no install).
        return { error: `manifest not mocked: HTTP ${res.status} ${type}`, body: text.slice(0, 60) };
      }
      const manifest = JSON.parse(text);
      return {
        total: (manifest.extensions || []).length,
        withClient: (manifest.extensions || []).filter((e) => e.clientUrl).length,
        mounted: document.querySelectorAll("[data-ext-id]").length,
      };
    });
    if (tier.error) throw new Error(tier.error + " | " + (tier.body ?? ""));
    if (tier.total < 50 || tier.withClient < 40) {
      throw new Error(`extension tier incomplete: ${JSON.stringify(tier)}`);
    }
    await page.waitForFunction(
      () => document.querySelectorAll("[data-ext-id]").length >= 5,
      undefined,
      { timeout: 60_000 },
    );
  });

  await check("new-panels", async () => {
    // The four surfaces added with the 0.19 sync (containers, secret vault,
    // work items, child-process tree): open each through the registered
    // toolbar/command entry — the same path a user click takes — and assert the
    // mocked data actually rendered instead of an empty/errored panel.
    // Panels are closed between checks: two full-screen floats at once can
    // leave the second one docked/hidden, which says nothing about the data.
    await go(base);
    // This repo's catalog can be ahead of the aiti-ai ref CI checks out (a new
    // extension promoted in a newer ref): its row stays catalog-only there, with
    // no client to materialize. Only assert panels whose client exists.
    const clientIds = await page.evaluate(async () => {
      const res = await fetch("/api/extensions/manifest");
      const manifest = await res.json();
      return (manifest.extensions || []).filter((e) => e.clientUrl).map((e) => e.id);
    });
    const hasClient = (id) => clientIds.includes(id);
    const closeFloats = async () => {
      await page.evaluate(() => {
        for (const el of [...document.querySelectorAll("[data-ext-float]")].reverse()) {
          const btn = [...el.querySelectorAll("button")].find((b) => /^(✕|×)$/.test((b.innerText || "").trim()));
          if (btn) { btn.click(); return; }
        }
      });
      await page.waitForTimeout(250);
    };
    const openAndWait = async (kind, id, needle) => {
      await page.evaluate(
        ({ kind, id }) => {
          // Lazy extensions (codehub) may not have materialized yet: fall back to
          // the manifest static item, whose click forwarder materializes the
          // client and then forwards the click.
          const store = globalThis.__piWebExtUI ?? {};
          const registered = kind === "command" ? store.items?.commands : store.items?.toolbar;
          const statics = store.staticItems?.toolbar ?? [];
          const item = (registered ?? []).find((it) => it.id === id)
            ?? (kind === "toolbar" ? statics.find((it) => it.id === id) : undefined);
          item?.meta?.onClick?.();
        },
        { kind, id },
      );
      // textContent (not innerText): a panel that opened docked/hidden still
      // proves the mock answered — the assertion is about data, not placement.
      await page.waitForFunction(
        (text) => document.body.textContent.includes(text),
        needle,
        { timeout: 30_000 },
      ).catch(async (error) => {
        const info = await page.evaluate(() => ({
          floats: [...document.querySelectorAll("[data-ext-float]")].map((el) => el.innerText.slice(0, 120)),
          panels: [...document.querySelectorAll("[data-ext-item]")]
            .map((el) => ({ id: el.getAttribute("data-ext-item"), visible: el.getBoundingClientRect().height > 0 })),
          body: document.body.innerText.slice(0, 160).replace(/\n+/g, " | "),
        }));
        throw new Error(`${id}: ${String(error).split("\n")[0]} :: ${JSON.stringify(info)}`);
      });
      await closeFloats();
    };
    await openAndWait("command", "aiti-containers:containers-command", "demo-stack-web-1");
    await openAndWait("toolbar", "aiti-secret-vault:aiti-secret-vault-open", "demo-openai-key");
    await openAndWait("toolbar", "aiti-codehub:open-workitems", "#1041");
    await openAndWait("toolbar", "aiti-proc-tree:aiti-proc-tree-open", "pi-web server");
    // 0.19.1 train: the model gateway (lazy client, mocked admin API) and the
    // host upgrade panel (app-update + preflight over the static demo).
    if (hasClient("aiti-model-gateway")) {
      await openAndWait("toolbar", "aiti-model-gateway:gw-toolbar", "Base URL for external agents");
    } else {
      console.log("[tour] skip aiti-model-gateway panel (catalog-only in this tier)");
    }
    if (hasClient("aiti-updater")) {
      await openAndWait("toolbar", "aiti-updater:aiti-updater-open", "Check again");
    } else {
      console.log("[tour] skip aiti-updater panel (catalog-only in this tier)");
    }
    // 0.20 train: the toolbox lives in the composerTools slot (not toolbar),
    // over the hand-written mocks (agent tools / skills / mcp / helper).
    // 0.24: the static composer entry renders as the compact "Tools" button —
    // the full Toolbox description lives on aria-label, so match that.
    if (hasClient("aiti-toolbox")) {
      await page.click("button[aria-label*='Toolbox']");
      await page.waitForFunction(
        (text) => document.body.textContent.includes(text),
        "Built-in tools",
        { timeout: 30_000 },
      );
      await closeFloats();
    } else {
      console.log("[tour] skip aiti-toolbox panel (catalog-only in this tier)");
    }
  });

  await check("video-studio-ppt", async () => {
    // 0.25 train: Video Studio over the live video.aiti.pw catalog
    // (lazy client, service-worker media redirect) + the aiti-ppt deck library
    // and simulated export. Also smoke the aiti-ui-env mock used by VNC.
    await go(base);
    await page.waitForFunction(async () => {
      if (!("serviceWorker" in navigator)) return true;
      try { await navigator.serviceWorker.ready; } catch { return true; }
      return Boolean(navigator.serviceWorker.controller);
    }, undefined, { timeout: 20_000 }).catch(() => {});
    await page.evaluate(() => {
      const store = globalThis.__piWebExtUI ?? {};
      const item = (store.staticItems?.toolbar ?? []).find((it) => it.id === "aiti-video-studio:aiti-video-studio-open");
      item?.meta?.onClick?.({});
    });
    await page.waitForSelector("[data-vs-panel]", { timeout: 30_000 });
    await page.waitForFunction(
      () => document.querySelectorAll("[data-vs-project]").length >= 10,
      undefined,
      { timeout: 30_000 },
    );
    const projectIds = await page.evaluate(() => [...document.querySelectorAll("[data-vs-project]")].map((el) => el.getAttribute("data-vs-project")));
    if (!projectIds.includes("feature-tour-showcase") || !projectIds.some((id) => String(id).startsWith("w-aitivideos/"))) {
      throw new Error(`video-studio projects incomplete: ${JSON.stringify(projectIds.slice(0, 8))}`);
    }
    // Scene tab: the bilingual scene comes from video.aiti.pw.
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll("[data-vs-tabs] button")].find((b) => /^Scene/.test((b.innerText || "").trim()));
      btn?.click();
    });
    await page.waitForFunction(
      () => {
        const panel = document.querySelector("[data-vs-panel]");
        return Boolean(panel?.querySelector(".cm-editor")) && /11\s+steps/i.test(panel?.innerText || "");
      },
      undefined,
      { timeout: 20_000 },
    );
    const sceneProbe = await page.evaluate(async () => {
      const res = await fetch("/api/extensions/aiti-video-studio/scene?project=feature-tour-showcase");
      const data = await res.json();
      return JSON.stringify(data.scene || {});
    });
    if (!sceneProbe.includes("This part is real browser replay")) {
      throw new Error("video-studio scene mock missing video.aiti.pw narration");
    }
    // Assets tab: the poster thumbnail loads through the service worker redirect.
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll("[data-vs-tabs] button")].find((b) => /^Assets/.test((b.innerText || "").trim()));
      btn?.click();
    });
    await page.waitForFunction(
      () => [...document.querySelectorAll("[data-vs-panel] img")].some((img) => img.complete && img.naturalWidth > 0),
      undefined,
      { timeout: 20_000 },
    );
    // Runs tab: play the published video.aiti.pw final.mp4 through the mock artifact URL.
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll("[data-vs-tabs] button")].find((b) => /^Runs/.test((b.innerText || "").trim()));
      btn?.click();
    });
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll("[data-vs-panel] button")].find((b) => /Final video|成片/.test(b.innerText || ""));
      btn?.click();
    });
    await page.waitForFunction(
      () => {
        const video = document.querySelector("[data-vs-panel] video");
        return Boolean(video) && video.readyState >= 1 && video.videoWidth > 0;
      },
      undefined,
      { timeout: 30_000 },
    );
    // Simulated record job: starts, emits event-bus frames and ends done.
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll("[data-vs-panel] button")].find((b) => /Record \+ compose|录制\+合成/.test(b.innerText || ""));
      btn?.click();
    });
    await page.waitForFunction(
      () => /done/.test(document.querySelector("[data-vs-panel]")?.innerText || ""),
      undefined,
      { timeout: 15_000 },
    );
    await page.evaluate(() => {
      const panel = document.querySelector("[data-vs-panel]");
      const btn = [...(panel?.querySelectorAll("button") ?? [])].find((b) => /^✕$/.test((b.innerText || "").trim()));
      btn?.click();
    });
    await page.waitForTimeout(250);
    // aiti-ppt: open through the pages item, load the demo deck, export a sample download.
    await page.evaluate(() => {
      const store = globalThis.__piWebExtUI ?? {};
      const item = (store.items?.pages ?? []).find((it) => it.id === "aiti-ppt:aiti-ppt-panel");
      item?.meta?.open?.();
    });
    await page.waitForSelector(".ppt-mask", { timeout: 30_000 });
    await page.waitForFunction(() => document.querySelectorAll(".ppt-lib-item").length >= 2, undefined, { timeout: 20_000 });
    await page.evaluate(() => document.querySelector(".ppt-lib-item")?.click());
    await page.waitForFunction(
      () => {
        const frame = document.querySelector(".ppt-mask iframe");
        const text = frame?.contentDocument?.body?.textContent || "";
        return /HTML|演示|Product|AI/.test(text);
      },
      undefined,
      { timeout: 20_000 },
    );
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll(".ppt-mask button")].find((b) => /^导出 PPTX$/.test((b.innerText || "").trim()));
      btn?.click();
    });
    await page.waitForFunction(
      () => /已导出|Download/.test(document.querySelector(".ppt-mask")?.textContent || ""),
      undefined,
      { timeout: 20_000 },
    );
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll(".ppt-mask button")].find((b) => /^✕$/.test((b.innerText || "").trim()));
      btn?.click();
    });
    // aiti-ui-env: graph eagerness aligned with metadata (clientImmediately:true),
    // so its toolbar entry is present and the panel opens over the mock API.
    await page.evaluate(() => {
      const store = globalThis.__piWebExtUI ?? {};
      const item = (store.items?.toolbar ?? []).find((it) => it.extId === "aiti-ui-env");
      item?.meta?.onClick?.({});
    });
    await page.waitForFunction(
      () => /Display environment|显示环境/.test(document.body.innerText)
        && /Virtual displays|虚拟屏|虚拟 VNC/.test(document.body.innerText),
      undefined,
      { timeout: 20_000 },
    );
    await page.evaluate(() => {
      for (const el of [...document.querySelectorAll("[data-ext-float]")].reverse()) {
        const btn = [...el.querySelectorAll("button")].find((b) => /^(✕|×)$/.test((b.innerText || "").trim()));
        if (btn) { btn.click(); return; }
      }
    });
    const uienv = await page.evaluate(async () => {
      const res = await fetch("/api/extensions/aiti-ui-env/status");
      return res.json();
    });
    if (!Array.isArray(uienv?.modes) || !uienv?.displayConfig) {
      throw new Error(`ui-env mock incomplete: ${JSON.stringify(uienv).slice(0, 160)}`);
    }
  });

  await check("git-history", async () => {
    // The git-history page reads the engine's history / branches / compare
    // surfaces; it is lazy, so open it through the app center card (the real
    // materialize path) and assert the recorded commit rows rendered.
    await go(base);
    await page.getByRole("button", { name: "App Center" }).first().click({ timeout: 10_000 });
    await page.locator('[data-app-card="action:aiti-git-history:aiti-git-history-open"] button').first()
      .click({ timeout: 10_000 });
    await page.getByText("docs: tutorial tour for the git surfaces").first().waitFor({ timeout: 30_000 });
    const tabs = await page.evaluate(() => ({
      tabs: ["Commits", "File history", "Blame", "Compare", "Reflog"].every((label) => document.body.innerText.includes(label)),
      branches: [...document.querySelectorAll("option")].some((option) => /feat\/session-timer/.test(option.textContent || "")),
    }));
    if (!tabs.tabs || !tabs.branches) throw new Error(`git-history chrome incomplete: ${JSON.stringify(tabs)}`);
  });

  await check("search-everywhere", async () => {
    // Newest extension in the tier: a centered palette over commands, sessions
    // and files. Open it with the double-Shift gesture (synthetic presses stay
    // inside the detector's timing window) and assert one result per provider.
    await go(base);
    await page.evaluate(() => new Promise((resolve) => {
      // The detector follows IntelliJ's ModifierKeyDoubleClickHandler: a complete
      // Shift down -> up -> down -> up sequence, firing on the second release.
      const fire = (type, shiftKey) => window.dispatchEvent(new KeyboardEvent(type, {
        key: "Shift", code: "ShiftLeft", shiftKey, bubbles: true,
      }));
      fire("keydown", true);
      fire("keyup", false);
      setTimeout(() => {
        fire("keydown", true);
        fire("keyup", false);
        setTimeout(resolve, 50);
      }, 120);
    }));
    await page.waitForSelector('[role="dialog"] input', { timeout: 15_000 });
    await page.evaluate(() => {
      const input = document.querySelector('[role="dialog"] input');
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      setter.call(input, "session");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.waitForFunction(
      () => [...document.querySelectorAll('[role="option"]')].some((option) => /session/i.test(option.textContent || "")),
      undefined,
      { timeout: 15_000 },
    );
    await page.mouse.click(8, 8).catch(() => {});
  });
} finally {
  await browser.close();
  staticServer?.close();
}

const failedChecks = results.filter((r) => !r.ok);
console.log(`[tour] ${results.length - failedChecks.length}/${results.length} checks passed, ${errors.length} console error(s), ${failed.length} HTTP failure(s)`);
if (errors.length) console.log(errors.slice(0, 10).join("\n"));
if (failed.length) console.log([...new Set(failed)].slice(0, 10).join("\n"));
if (failedChecks.length || errors.length) process.exitCode = 1;
