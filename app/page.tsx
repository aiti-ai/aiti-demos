import { Suspense } from "react";
import { DemoRoot } from "./DemoRoot";
import { BootSkeleton } from "./BootSkeleton";

/**
 * Server-rendered fallback summary for crawlers and AI readers that do not
 * execute JavaScript. Hidden by the browser whenever scripting is enabled.
 */
const NO_JS_SUMMARY = (
  <noscript>
    <style>{"#demo-boot{display:none!important}"}</style>
    <main className="demo-nojs">
      <h1>Pi Web · aiti-ai demo — interactive static showcase</h1>
      <p>
        A static, backend-free showcase of the AITI Web workbench: the real pi-web UI and real
        extension host, backed by a recorded mock model. No server, no model calls, no install.
      </p>
      <h2>What is real</h2>
      <ul>
        <li>Workbench UI synced from the aiti-ai source tree, plus the real extension host, slots, client loader and services.</li>
        <li>The full extension catalog with real client bundles and bilingual tutorial conversations.</li>
        <li>File tree, Monaco editing, diffs, Markdown preview, Git history, settings, models, quotas and more.</li>
      </ul>
      <h2>What is mocked</h2>
      <p>
        Model replies, agent turns, terminals and bridges are recorded fixtures replayed in the
        browser; server-side extension logic does not run here.
      </p>
      <p>
        <a href="/about/">About this demo</a> · <a href="/forbidden-city-3d/">Forbidden City 3D explorer</a> ·
        <a href="https://aiti.pw/">aiti.pw</a> · <a href="https://aiti.pw/guide/">Docs</a> ·
        <a href="https://video.aiti.pw/">Videos</a> ·
        <a href="https://github.com/aiti-ai/aiti-ai">Source</a>
      </p>
    </main>
  </noscript>
);

export default function Home() {
  return (
    <>
      <Suspense>
        <DemoRoot />
      </Suspense>
      <BootSkeleton />
      {NO_JS_SUMMARY}
    </>
  );
}
