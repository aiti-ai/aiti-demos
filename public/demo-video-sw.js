/* global self, fetch, Response, URL */
/**
 * aiti-demos media redirect worker for the Video Studio mock.
 *
 * Native <video>/<img>/<audio>/<iframe> requests bypass the page's window.fetch
 * mock, so this root-scope worker handles Video Studio API media requests and
 * points them straight at the public video.aiti.pw assets (no local snapshot).
 * Subtitles/report/timeline previews are fetched/generated on demand.
 */
const SOURCE = "https://video.aiti.pw";
const BASE_PREFIX = self.location.pathname.replace(/demo-video-sw\.js$/, "");
const SCOPE_PATH = `${BASE_PREFIX}api/extensions/aiti-video-studio/`;
const TAIL_RE = /^clip-\d+-\d+\.(?:mp4|gif)$/;

self.addEventListener("install", () => {
  void self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(SCOPE_PATH)) return;
  const sub = url.pathname.slice(SCOPE_PATH.length);
  const isArtifact = sub === "artifact";
  const isAsset = sub === "projects/asset" || sub === "projects/asset-thumb";
  const isDesktopPreview = sub === "desktop/capture-preview";
  if (!isArtifact && !isAsset && !isDesktopPreview) return;
  event.respondWith(handle(request, url, sub));
});

function slugOf(project) {
  const raw = String(project || "");
  return raw.includes("/") ? raw.slice(raw.lastIndexOf("/") + 1) : raw;
}

function langOfRun(run) {
  return String(run || "").endsWith("en-US") ? "en-US" : "zh-CN";
}

function langBase(lang) {
  return lang === "en-US" ? "en/" : "";
}

function remotePage(slug, lang) {
  return `${SOURCE}/${langBase(lang)}${slug}/`;
}

function textResponse(text, type) {
  return new Response(text, { status: 200, headers: { "content-type": type, "cache-control": "no-store" } });
}

async function handle(request, url, sub) {
  const project = slugOf(url.searchParams.get("project") || "");
  if (sub === "desktop/capture-preview") {
    return Response.redirect(`${SOURCE}/feature-tour-showcase/poster.jpg`, 302);
  }
  if (sub === "artifact") {
    const run = url.searchParams.get("run") || "";
    const file = url.searchParams.get("file") || "";
    const lang = langOfRun(run);
    const base = langBase(lang);
    if (file === "final.mp4" || TAIL_RE.test(file) || ["final-9x16.mp4", "final-1x1.mp4", "final.gif"].includes(file)) {
      return Response.redirect(`${SOURCE}/${base}${project}/video.mp4`, 302);
    }
    if (file === "final.srt" || file === "final.vtt") {
      const ext = file.endsWith(".vtt") ? "vtt" : "srt";
      const remote = `${SOURCE}/${base}${project}/subtitles.${lang}.${ext}`;
      try {
        const res = await fetch(remote, { cache: "no-store" });
        if (res.ok) {
          const body = await res.text();
          return textResponse(body, ext === "vtt" ? "text/vtt; charset=utf-8" : "text/plain; charset=utf-8");
        }
      } catch { /* fall through */ }
      return textResponse(`Subtitles are currently unavailable from video.aiti.pw (${remote}).`, "text/plain; charset=utf-8");
    }
    if (file === "report.md") {
      return textResponse([
        `# ${project} · ${lang}`,
        "",
        `- Source: ${remotePage(project, lang)}`,
        `- Run: ${run}`,
        "- Static demo: data is loaded live from video.aiti.pw; recording/composition are simulated in the browser.",
        "",
      ].join("\n"), "text/markdown; charset=utf-8");
    }
    if (file === "chapters.txt") {
      return textResponse(`# ${project} · ${lang}\n\nSee the video timeline in the panel for live chapter data.\n`, "text/plain; charset=utf-8");
    }
    if (file.endsWith(".json")) {
      return textResponse(JSON.stringify({ ok: true, project, run, file, source: remotePage(project, lang) }, null, 2), "application/json; charset=utf-8");
    }
    return fetch(request);
  }
  const path = url.searchParams.get("path") || "";
  if (sub === "projects/asset-thumb") {
    const isImage = /\.(png|jpe?g|webp|gif|svg|avif)$/i.test(path);
    const lang = path.includes(".en-US.") ? "en-US" : "zh-CN";
    if (isImage && path.startsWith("assets/poster.")) {
      return Response.redirect(`${SOURCE}/${langBase(lang)}${project}/poster.jpg`, 302);
    }
    if (!isImage) {
      return Response.redirect(`${SOURCE}/${project}/poster.jpg`, 302);
    }
  }
  if (path.startsWith("assets/poster.")) {
    const lang = path.includes(".en-US.") ? "en-US" : "zh-CN";
    return Response.redirect(`${SOURCE}/${langBase(lang)}${project}/poster.jpg`, 302);
  }
  if (path.startsWith("assets/")) {
    return Response.redirect(`${SOURCE}/${project}/source/${path}`, 302);
  }
  return Response.redirect(`${SOURCE}/${project}/poster.jpg`, 302);
}
