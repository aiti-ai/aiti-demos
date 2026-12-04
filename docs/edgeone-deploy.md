# EdgeOne Makers deployment (demo.aiti.pw) + GitHub Pages backup

How the demo is published today: **`demo.aiti.pw` is the primary entry on
EdgeOne Makers**, and **`demo-gh.aiti.pw` is a GitHub Pages backup** of the same
build (kept on purpose — an independent copy if EdgeOne or DNS misbehaves).
Both are published by `.github/workflows/demo.yml` on every push to `main`.

## Current setup

| Item | Value |
|---|---|
| Primary entry | `https://demo.aiti.pw` → EdgeOne Makers (custom domain on the `aiti-demos-cn` project) |
| Backup entry | `https://demo-gh.aiti.pw` → GitHub Pages (custom domain in repo Settings → Pages; `public/CNAME`) |
| LAN copy | the operator host's nginx serves the same `out/` at `demo.aiti.pw` (`scripts/deploy-demo.sh`) |
| Makers project | `aiti-demos-cn` · area `global` · provider `Upload` (direct upload) |
| Makers project id | `makers-3eufsxrmkaux` |
| Console | `console.cloud.tencent.com/edgeone/pages/project/makers-3eufsxrmkaux` |
| Workflow | `.github/workflows/demo.yml` — `build` → `deploy` (Pages backup) + `edgeone` (Makers) |
| Secret | `EDGEONE_API_TOKEN` (account-level Makers API token, max 1 year) |

Both targets publish from the same build, and the Pages `deploy` job is **kept
on purpose** (the backup). The `edgeone` job is skipped when the secret is
missing or the run is a pull request, so the Pages path never depends on it.

### The 25 MB per-file cap (and why nothing is dropped any more)

The free plan rejects **any single file over 25 MB**. `aiti-word-superdoc` used
to ship one minified vendor chunk of 26.6 MB (superdoc 2.34 inlines its DOCX
engine: `@superdoc/docx-engine` alone is 21.9 MB), which failed the whole upload.

The extension's Vite config now groups `node_modules` **by package** instead of
into one catch-all chunk, so the largest file is the engine at 21.9 MB and both
targets can publish the same tree. The `build` job still keeps the prune step as
a guard:

1. builds the full site and uploads it as the Pages artifact;
2. runs `node scripts/prune-oversize-extensions.mjs --limit-mb 25`, which first
   drops stale chunk generations (a tier assembled from a deployed tree carries
   every past hash — 90 MB of dead files for this extension alone) and then
   removes any extension that still has a file over the cap from both
   `public/api/extensions/` and `mock/data/extension-manifest.json`;
3. rebuilds with `npx next build` (no `prebuild`, so the pruned manifest is not
   regenerated) and uploads that tree as the `edgeone-site` artifact.

Useful flags: `--dry-run`, `--verbose` (largest file per extension),
`--keep-catalog` (keep the manifest card with `clientUrl: null` instead of
deleting the entry) and `--allow <id,id>` (never prune a known offender).

Both targets now serve all 68 extensions; the prune step is a no-op unless a
dependency upgrade pushes a chunk over the cap again.

### MIME types: EdgeOne serves `.mjs` as octet-stream

A direct-upload project does not rewrite response headers by itself, and by
default every `.mjs` under `/api/extensions/**` is served as
`application/octet-stream`. Browsers refuse to execute that as an ES module
(`Strict MIME type checking is enforced for module scripts`), so **every
extension client fails to load** — the sidebar never gets its session-manager
takeover, and the console shows `[ext] client bundle import failed — falling
back to per-extension bundles` for each bundle.

Fix: `edgeone.json` in the **uploaded tree** (not just the repo) declares the
content type:

```json
{ "headers": [ { "source": "/*.mjs", "headers": [ { "key": "Content-Type",
  "value": "text/javascript; charset=utf-8" } ] } ] }
```

`*` matches across `/`, so one rule covers nested `assets/dist/*.mjs`. The
workflow copies `edgeone.json` into `out/` before uploading for exactly this
reason. Verified against a throwaway project: without the file the header stays
`application/octet-stream`, with it the response is `text/javascript`.

### The project must be "direct upload"

CLI deploys are only accepted by projects whose provider is `Upload`. A
Git-integrated project is rejected with:

```
Project … exists but has Provider 'Github'. This project type does not support
direct folder or zip file deployment.
```

That is why the CI target is `aiti-demos-cn` and not the console-created
`aiti-demos` project.

## Default domain is not a public entry

On mainland networks, `<project>.edgeone.cool` only answers with a **preview
link** (`?eo_token=…`, valid 3 hours); plain requests return `401`. Do not share
it as the site URL. A custom domain is required for public access.

## GitHub Pages backup (`demo-gh.aiti.pw`)

The demo used to be served by Pages at `demo.aiti.pw`; after the EdgeOne switch
the Pages deployment was **not** removed — it now serves the backup domain:

- Pages source: **GitHub Actions** (`build_type: workflow`), custom domain
  `demo-gh.aiti.pw`, HTTPS enforced (GitHub-issued certificate, auto-renewed);
- DNS: `demo-gh.aiti.pw` → `aiti-ai.github.io` (CNAME);
- the build artifact carries `public/CNAME` = `demo-gh.aiti.pw`; a build step
  fails if that file drifts (a stale value makes GitHub retarget the domain);
- `https://demo.aiti.pw` must **not** be the Pages custom domain — it points at
  EdgeOne, and GitHub cannot serve a domain whose DNS it does not own.

The Pages artifact is uploaded from the **unpruned** build (before the 25 MB
prune step), so the backup always has the complete extension tier; the EdgeOne
artifact is the pruned rebuild. Do not "simplify" the workflow by dropping the
Pages job or the full-build/pruned-build split: that removes the backup and
forces the 25 MB cap on the primary tier.

## Rollback to Pages as the primary

If EdgeOne misbehaves, both of these are valid:

1. **Same domain**: change the Pages custom domain back to `demo.aiti.pw`
   (Settings → Pages), point its DNS at `aiti-ai.github.io`, and update
   `public/CNAME`. The EdgeOne project can stay bound (unused) for a later
   switch-back.
2. **Backup domain**: leave EdgeOne alone and share `https://demo-gh.aiti.pw`
   — it already serves the current build and needs no changes.

## Rollback

See "Rollback to Pages as the primary" above. The Pages artifact stays valid and
the backup domain keeps serving without any action.

## Error codes seen so far

| Symptom | Cause |
|---|---|
| `Provider 'Github' … Only projects with Provider 'Upload'` | project name collides with a Git-integrated project |
| `localPath does not exist` | `download-artifact` does not keep the uploaded top-level folder; deploy `site/` (with `site/out` fallback) |
| `401` on `<project>.edgeone.cool` | default domain requires a preview link (`eo_token`), 3 h TTL |
| `Failed to load module script … application/octet-stream` | `.mjs` served without a JS content type; ship `edgeone.json` inside the uploaded tree |
| Upload rejects one file | single file > 25 MB, see the prune step above |
