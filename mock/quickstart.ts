/**
 * aiti-quickstart mock: the built-in demo projects (welcome page step 6).
 *
 * The release endpoint downloads two zips and extracts them into the user's
 * Documents folder — impossible on a static site. The captured replay predates
 * these routes (`demo/status` / `demo/release` appeared after the last capture),
 * so the dialog failed with a raw "Not found: …/demo/release" the first time a
 * visitor clicked "find or release".
 *
 * Simulate the find-or-release contract instead: the first click releases both
 * projects (state "created"), later clicks reuse them ("existing"), and a force
 * replace reports "updated" — the three states the dialog renders.
 *
 * Shapes mirror extensions/aiti-quickstart (server/demo-projects.ts
 * demoStatus / releaseDemos).
 */
import { type MockRequest, error, json } from "./http";
import { demoOnlyMessage } from "./unavailable";

/** Fictional workstation paths, in the same style as the other mocks. */
const DOCUMENTS = "/Users/demo/Documents";
const ROOT = `${DOCUMENTS}/aiti-projects`;
const DOCS_URL = "https://aiti.pw/guide/demo-projects.html";
const MANIFEST_BASE = "https://aiti.pw/demos";

/** Same ids/versions as the published https://aiti.pw/demos/manifest.json. */
const DEMOS = [
  { id: "gomoku-vue-demo", name: "Gomoku · aiti-devtools demo", version: "0.1.0" },
  { id: "aiti-extension-demo", name: "Extension showcase · aiti-ai extensions", version: "0.3.2" },
];

/** Folders "released" on this page load (the demo has no filesystem). */
const released = new Set<string>();

export async function quickstartRoute(request: MockRequest): Promise<Response> {
  const action = request.segments[3];
  const leaf = request.segments[4];
  // Only the demo-projects routes are mocked here; workspace history and the
  // examples config are already covered by the recorded replay table.
  if (action !== "demo") return error(demoOnlyMessage(), 404);

  if (request.method === "GET" && leaf === "status") {
    return json({
      ok: true,
      root: ROOT,
      documents: DOCUMENTS,
      items: DEMOS.map((demo) => ({
        id: demo.id,
        name: demo.name,
        dir: demo.id,
        path: `${ROOT}/${demo.id}`,
        exists: released.has(demo.id),
        ...(released.has(demo.id) ? { version: demo.version } : {}),
      })),
      docsUrl: DOCS_URL,
    });
  }

  if (request.method === "POST" && leaf === "release") {
    const body = await request.json<{ force?: unknown }>();
    const force = Array.isArray(body.force)
      ? body.force.filter((id): id is string => typeof id === "string")
      : body.force === true ? ["*"] : [];
    const items = DEMOS.map((demo) => {
      const fresh = !released.has(demo.id);
      const forced = force.includes("*") || force.includes(demo.id);
      if (fresh) released.add(demo.id);
      return {
        id: demo.id,
        name: demo.name,
        dir: demo.id,
        path: `${ROOT}/${demo.id}`,
        state: fresh ? "created" : forced ? "updated" : "existing",
        version: demo.version,
      };
    });
    return json({
      ok: true,
      root: ROOT,
      documents: DOCUMENTS,
      items,
      manifest: { base: MANIFEST_BASE, generatedAt: "2026-12-10T19:31:25.413Z" },
      docsUrl: DOCS_URL,
    });
  }

  return error(`Not found: ${request.path}`, 404);
}