# aiti-demos

> Static showcase of **AITI Web** — the real workbench UI and the real extension host, backed by a recorded mock model. No server, no model calls, no install. **Live: <https://demo.aiti.pw/>**

English · [简体中文](./README.zh-CN.md)

Site <https://aiti.pw> · Demo <https://demo.aiti.pw> · Source <https://github.com/aiti-ai/aiti-ai>

![aiti-demos — the AITI Web workbench running as a static site](./docs/demo-hero.png)

## About aiti

This project is part of the **aiti** ecosystem — a personal AI development workbench powered by [pi](https://pi.dev): **aiti-agent** (a self-hosted web workbench built on the open-source [pi-web](https://github.com/aiti-ai/aiti-ai)) plus debug injection into mainstream dev tools (aiti-devtools) and a rich extension system.

- Workbench & monorepo: <https://github.com/aiti-ai/aiti-ai>
- Site: <https://aiti.pw>
- This demo: <https://demo.aiti.pw>

What you can click in the demo:

- **Sessions** — 16 tutorial conversations (English / 简体中文) covering the interface, files and `@` mentions, models, branching, queues, worktrees, multi-agent backends, secrets and page debugging.
- **Extensions** — the real full tier: 87 extensions in the catalog, 74 real client bundles loaded by the real extension host (app center, docks, settings takeovers, toolbars).
- **Video Studio** — the real extension panel (lazy-loaded) reading [video.aiti.pw](https://video.aiti.pw/) live at runtime (no local snapshot): workspaces with 12 projects, bilingual `scene.json` scenes, steps/assets/export/runs tabs; posters, subtitles and published MP4s are linked directly from video.aiti.pw, while report/timeline text is generated in the browser; record/dry-run/compose and edits are simulated in memory (reset on reload); native media requests redirect to the remote assets through a service worker.
- **PPT Export (aiti-ppt)** — the real extension panel: sample deck library, lazy paged preview, single-slide source editing (in memory) and a simulated PPTX export/download.
- **Files** — a real file tree with Monaco editing, `⇋ HEAD` diffs, Markdown preview and Git status: a staged + unstaged worktree, branch ahead/behind, a nested repository under `examples/`, and the Git History page (commits, file history, blame, compare, reflog) over the shared git-ops engine mock.
- **Settings** — the model wizard (including the enable/disable card), model health check, MCP, providers, quotas, extension manager.
- **New session** — the toolbar New opens the **floating draft pad** (write the prompt, attach images/files, paste, pick chat options, schedule a delayed send; Close parks the draft, Minimize docks it to a corner bar, and the pad survives a page refresh). The pad's Home action opens the full new-session page, where the backend picker (model-selector style) lists the extension-registered agents (ACP claude-code / codex / gemini / cursor / opencode, pi spawn, Oh My Pi, ZCode, attach, echo) plus a not-installed row and the rescan entry; each backend answers with its own model catalog. The onboarding guide's built-in demo projects (step 6) find-or-release reports both sample projects in `~/Documents/aiti-projects` (simulated: the first click releases, later clicks reuse them).
- **Extras** — service ports, share targets, new-model discovery, system status, the child-process tree (a fictional ecosystem process list), the container stack (Docker/Podman panel over canned images/volumes/networks), the encrypted secret vault (two example aliases; values are obviously fake), the model gateway (tokens / aliases / usage over an in-memory gateway state), the host upgrade panel (version compare + prefetch preflight), the composer toolbox (browse and invoke built-in / extension / MCP tools, skills, help points, the skills registry and app-center actions over the hand-written mocks), the research hub (work items / repositories over one connected example GitHub account, nine platforms in the catalogue with the rest shown unconfigured), live analytics, provider usage (the stats-row quota chip and the session-info "remaining quota" panel replay canned per-provider reports, including the Volcano Ark plan row; "Models, quotas and secrets" doubles as the backend-quota demo).
- **Way out** — a floating `Install` pill (bottom right, dismissible) plus a permanent `Install` entry in the top bar (localized, e.g. 安装 in Chinese), both from a demo-only extension in this repo (`extensions/demo-banner/`).

## What is real and what is mocked

| Layer | In this demo |
|---|---|
| Workbench UI (`app/`, `components/`, `hooks/`, `lib/`) | **Real** — synced from the aiti-ai source tree |
| Extension host, slots, client loader, services | **Real** |
| Extension client bundles (73 from aiti-ai + 1 local) | **Real** — copied verbatim from each package's `dist/` |
| `extensions/demo-banner/` (this repo) | **Real extension, demo-only** — a floating install entry pointing at aiti.pw, loaded by the same host |
| `/api/*` responses | **Mocked** — recorded from a real instance, sanitized, then replayed in the browser; newer panels (Video Studio / PPT / UI Env) use hand-written mocks (some writes are in-memory only) |
| Agent turns, model calls, terminals, bridges | **Not executed** — canned scripts or recorded frames |

Server-side extension logic does not run here. Panels that need it show recorded snapshots or degrade; the "capability map" in the demo says which is which.

## Install / run locally

```bash
# a sibling aiti-ai checkout is required (or point AITI_SRC at one)
git clone https://github.com/aiti-ai/aiti-ai ../aiti-ai

npm ci
npm run dev      # sync frontend + extension tier + file snapshot, then next dev on :30146
npm run build    # static export in out/
```

Maintenance commands:

```bash
npm run sync                 # pull the UI from ../aiti-ai into generated/ (gitignored)
npm run sync:check           # fail if generated/ is stale (used by CI)
npm run extensions           # rebuild the static extension tier from ../aiti-ai/extensions
npm run audit                # fixture / secret audit (paths, tokens, private IPs)
npm run tour                 # Playwright regression against out/
npm run perf                 # boot-performance run (requests / JS / ready time)
npm run deploy               # optional: publish the export to a self-hosted static root
```

## Deployment

`demo.aiti.pw` is the primary demo (EdgeOne Makers CDN). **`demo-gh.aiti.pw` is a GitHub Pages
backup** of the identical build — kept on
purpose so the demo survives an EdgeOne/DNS outage. The `Demo` workflow produces both on every push
to `main`:

1. checks out this repo **and** `aiti-ai/aiti-ai` (the UI is synced from it);
2. `npm run build` → sync frontend, build the extension tier, snapshot repo files, `next build` → `out/`;
3. `npm run audit` (fixture / secret audit) and `npm run tour` (Playwright smoke test) must pass;
4. uploads the Pages artifact and deploys it to the Pages custom domain `demo-gh.aiti.pw`
   (`public/CNAME`), then mirrors the same `out/` to the EdgeOne project (main only; pull requests
   build without publishing).

Two notes about the CI build: extension client bundles come from the published npm tarballs
(`AITI_DIST_SOURCE=npm`) because a fresh clone has no built `dist/` — bundled-only extensions that
are not on npm still appear in the catalog without a client; and the export runs with an empty base
path because both custom domains serve from the root (`public/CNAME`).

`scripts/deploy-demo.sh` publishes the same `out/` to a self-hosted static root. The export has no
server-side runtime, so any static host works; `docs/edgeone-deploy.md` covers the CDN specifics.

### Boot performance

The app is client-rendered (the page bails out to CSR), so on a cold load nothing would paint until
the whole client graph had been parsed and executed. The static HTML therefore ships a **boot
skeleton** (`app/BootSkeleton.tsx` + `mock/boot-skeleton.ts`): the workbench chrome — rail, session
rows, transcript column, composer — paints with the first frame (~0.1s) and fades out when the real
shell mounts. Same geometry as the real shell, so there is no reflow at the hand-over.

The build pre-bundles the host's eager extension clients into one content-addressed file
(`/api/extensions/client-bundle-<rev>.mjs`), keeps the multi-megabyte mock fixtures out of the main
chunk and lazy-loads them, so a cold load is ~70 requests / ~2.7MB of JS instead of ~100 requests /
~10MB. Third-party analytics (Baidu, Counterscale) are appended after the window's `load` event at
idle priority, so they never compete with the demo's own boot.

`npm run perf` measures it (first contentful paint, DOMContentLoaded, time until the session list is
populated, request count, JS transfer, and whether the batch bundle is in use); pass `--url` and
`--resolve-ip` to measure a deployed copy through a pinned address.

`deploy/aiti-demos.conf` is a reference nginx config for self-hosting the export: it caches the
hashed build output for a year and gives the recorded `/api/*` and `/demo-files/*` trees a 10-minute
TTL, so a reload reuses ~30 extension assets instead of revalidating them. GitHub Pages ignores those
headers and pins its own (10 minutes).

### SEO and AI discoverability

The exported site ships full metadata (`canonical`, Open Graph, Twitter card, robots), JSON-LD
(`WebApplication` + `WebSite` + `Organization` on the home page, `AboutPage` on `/about/`) and a
1200×630 share image (`public/og-image.png`). Because the workbench itself is client-rendered, the
build also provides text-first entry points for crawlers and AI readers: a static bilingual
`/about/` page, a `<noscript>` summary in the home page HTML, and metadata on
`public/forbidden-city-3d/`. `scripts/build-seo.mjs` runs after `next build` and writes
`robots.txt` (AI crawlers allowed), `sitemap.xml`, `llms.txt` and `llms-full.txt` into `out/`.

## How it is built

```text
app/                     thin Next.js static-export shell
generated/               UI synced from aiti-ai (gitignored; sync --check guards drift)
public/api/extensions/   real extension dist + icons, served at the host's own asset URLs
mock/                    the in-browser backend
  sessions/              tutorial session scripts (bilingual)
  model/routes.json      recorded responses, replayed per route
  model/routes.en.json   English overrides for the CJK-bearing routes
  boot-seed.ts           demo folders, heavy-chunk warm-up
  analytics.ts           Baidu Analytics + Counterscale (DEMO_ANALYTICS=off disables)
capture/                 the recorder (Playwright + CDP) and the compiler that sanitizes captures
scripts/                 sync, extension tier, audit, coverage, tour, deploy, SEO output
public/demo-video-sw.js  service worker redirecting native Video Studio media requests to video.aiti.pw
```

The recorder drives a **real, isolated instance** (its own agent dir, project and ports), captures every `/api/*` response plus SSE frames and extension assets, then `capture/compile.mjs` normalizes paths and identifiers, scrubs credentials, and writes the mock model. `capture/raw/` never leaves the machine; only sanitized fixtures are committed.

## Privacy

- Recorded data is sanitized at compile time: operator paths, internal domains, RFC1918 addresses, provider inventories, masked key fragments and balances are replaced with demo values.
- `scripts/audit-fixtures.mjs` fails the build on any path, token or private address that survives, and runs in CI.
- The demo runs entirely in the browser: no credentials, no outbound agent calls.

## Analytics

The demo reports page views like the docs site does: Baidu Analytics (`hm.js`, with the demo **own** property id, so its traffic stays out of the docs reports — Baidu's official snippet) and a self-hosted Counterscale tracker (`data-site-id`). Build with `DEMO_ANALYTICS=off` to ship without either.

## Documentation

- Documentation: <https://aiti.pw/>
- Extension registry: <https://aiti.pw/extensions/> · machine-readable <https://aiti.pw/extensions.json>
- Internal plan for this demo (Chinese): `aiti-demos` plan in the policy workspace

## License

MIT
