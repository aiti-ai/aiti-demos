#!/usr/bin/env node
/**
 * Generate static SEO/AI discovery files into the Next export directory:
 *   robots.txt, sitemap.xml, llms.txt, llms-full.txt
 *
 * Usage: node scripts/build-seo.mjs [outDir=out]
 * Runs after `next build` (and after the pruned rebuild in CI).
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const demoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(demoDir, process.argv[2] ?? "out");
const SITE = "https://demo.aiti.pw";
const today = new Date().toISOString().slice(0, 10);

if (!existsSync(join(outDir, "index.html"))) {
  console.error(`[seo] missing ${join(outDir, "index.html")} — run next build first`);
  process.exit(1);
}

const robots = `# demo.aiti.pw robots.txt
# AI crawlers are welcome (search, answer engines and training/archival crawlers).
# LLM-friendly index: ${SITE}/llms.txt
# Full text: ${SITE}/llms-full.txt

User-agent: *
Allow: /

User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: GPTBot
User-agent: ClaudeBot
User-agent: Claude-SearchBot
User-agent: PerplexityBot
User-agent: Perplexity-User
User-agent: Google-Extended
User-agent: Applebot-Extended
User-agent: Bytespider
User-agent: CCBot
Allow: /

Sitemap: ${SITE}/sitemap.xml
`;

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE}/</loc>
    <lastmod>${today}</lastmod>
  </url>
  <url>
    <loc>${SITE}/about/</loc>
    <lastmod>${today}</lastmod>
  </url>
  <url>
    <loc>${SITE}/forbidden-city-3d/</loc>
    <lastmod>${today}</lastmod>
  </url>
</urlset>
`;

const llmsTxt = `# Pi Web · aiti-ai demo

> Static, backend-free showcase of the AITI Web workbench: the real pi-web UI and real extension host, backed by a recorded mock model. No server, no model calls, no install.
> AITI Web 工作台静态演示：真实 UI 与真实扩展宿主 + 录制好的模拟数据，无需服务器、不调用模型、无需安装。

## Start here

- [Live demo](${SITE}/): interactive workbench shell (client-rendered; see /about/ for static text)
- [About this demo](${SITE}/about/): what is real vs mocked, feature map and links (English + 中文)
- [Forbidden City 3D explorer](${SITE}/forbidden-city-3d/): procedural Three.js 3D exploration (dusk / snow)
- [Full text corpus](${SITE}/llms-full.txt): plain-text About page + README
- [Sitemap](${SITE}/sitemap.xml)
- [Source repository](https://github.com/aiti-ai/aiti-ai) · [aiti.pw](https://aiti.pw/) · [Docs](https://aiti.pw/guide/) · [Videos](https://video.aiti.pw/)

## What is real vs mocked

- Real: workbench UI synced from the aiti-ai source tree; extension host, slots, client loader and services; the full extension catalog with real client bundles; bilingual tutorial sessions; file tree / Monaco editing / diffs / Git history / settings / model wizard / quotas / MCP / secret vault / service ports / containers / model gateway / analytics / 3D explorer.
- Mocked: \`/api/*\` responses are recorded fixtures replayed in the browser; agent turns, model calls, terminals and bridges are not executed; server-side extension logic does not run here.

## Tutorial sessions (English / 简体中文)

Sessions cover the interface, files and @ mentions, models, branching, queues, worktrees, multi-agent backends, secrets and page debugging. The full catalogue is visible in the in-page session list and described on /about/.

## Links

- aiti ecosystem: https://aiti.pw/
- Docs / guide: https://aiti.pw/guide/ · https://aiti.pw/llms.txt
- Video demos: https://video.aiti.pw/
- Source: https://github.com/aiti-ai/aiti-ai · https://gitee.com/aiti-ai/aiti-ai

## Machine-readable / AI notes

- Rendered pages include canonical URLs, Open Graph / Twitter metadata and JSON-LD (WebApplication, WebSite, Organization, AboutPage).
- This demo is client-rendered for interaction; static /about/ and /llms-full.txt are the best text-first sources.
- AI crawlers are explicitly allowed in \`/robots.txt\`; sitemap: ${SITE}/sitemap.xml.
`;

function htmlToText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_match, href, label) => {
      const url = href.startsWith("/") ? `${SITE}${href}` : href;
      return `[${label.replace(/<[^>]+>/g, "").trim()}](${url})`;
    })
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|h[1-6]|li|section|article|header|ul|ol|div)>/gi, "\n")
    .replace(/<li\b[^>]*>/gi, "- ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractAboutText() {
  const file = join(outDir, "about", "index.html");
  if (!existsSync(file)) return "";
  const html = readFileSync(file, "utf8");
  const main = html.match(/<main\b[^>]*class="about-shell"[^>]*>([\s\S]*?)<\/main>/i);
  return htmlToText(main ? main[1] : html);
}

const aboutText = extractAboutText();
const readmePath = join(demoDir, "README.md");
const readme = existsSync(readmePath) ? readFileSync(readmePath, "utf8").trim() : "";
const readmeZhPath = join(demoDir, "README.zh-CN.md");
const readmeZh = existsSync(readmeZhPath) ? readFileSync(readmeZhPath, "utf8").trim() : "";
const forbiddenSection = `## Forbidden City 3D explorer

URL: ${SITE}/forbidden-city-3d/

AI-built procedural Three.js 3D exploration of the Forbidden City's central axis: dusk and snow modes, guided tour, landmarks, and Chinese/English toggle. Rendered fully in the browser with WebGL. The rendered film is available at https://video.aiti.pw/forbidden-city-3d/.`;

const llmsFull = [
  "# Pi Web · aiti-ai demo — full text",
  "",
  `Source: ${SITE}/about/ and README.md`,
  "",
  "## About this demo",
  "",
  aboutText,
  "",
  "---",
  "",
  forbiddenSection,
  "",
  "---",
  "",
  "# README",
  "",
  readme,
  "",
  ...(readmeZh ? ["---", "", "# README (简体中文)", "", readmeZh, ""] : []),
  "---",
  "",
  "# LLMs index",
  "",
  llmsTxt,
  "",
].join("\n");

writeFileSync(join(outDir, "robots.txt"), robots, "utf8");
writeFileSync(join(outDir, "sitemap.xml"), sitemap, "utf8");
writeFileSync(join(outDir, "llms.txt"), llmsTxt, "utf8");
writeFileSync(join(outDir, "llms-full.txt"), llmsFull, "utf8");
console.log("[seo] wrote robots.txt, sitemap.xml, llms.txt, llms-full.txt");

// aiti-pair file download: the static demo answers every upload with the fixed
// fileId `pair-handoff.txt` and never stores upload bytes, so the download link
// resolves to this small fixture. Copy it into public/ (next dev) and out/ (the
// current export; next build already copied public/ before this script runs).
const PAIR_FIXTURE_SRC = join(demoDir, "fixtures", "pair-handoff.txt");
const PAIR_FILE_REL = "api/extensions/aiti-devtools/mcp/bridge/pair/file/pair-handoff.txt";
if (existsSync(PAIR_FIXTURE_SRC)) {
  for (const target of [join(demoDir, "public", PAIR_FILE_REL), join(outDir, PAIR_FILE_REL)]) {
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(PAIR_FIXTURE_SRC, target);
  }
  console.log(`[seo] copied pair file fixture to ${PAIR_FILE_REL}`);
} else {
  console.warn(`[seo] missing ${PAIR_FIXTURE_SRC}; pair file downloads will 404`);
}
