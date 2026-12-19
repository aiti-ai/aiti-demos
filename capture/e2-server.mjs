#!/usr/bin/env node
/**
 * Start an isolated real pi-web instance for documentation shots (E2).
 *
 *   PI_WEB_EXTENSIONS_DIR=~/.pi/web-dev/extensions node capture/e2-server.mjs [--port 30148]
 *
 * Seeds a throwaway agent dir / project / sessions / models under capture/runs/,
 * then starts a dedicated dev server with its own distDir. No real pi data is read.
 */
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { startCaptureServer } from "./server.mjs";

const demoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const port = Number(args.includes("--port") ? args[args.indexOf("--port") + 1] : 30148);
const runId = args.includes("--run") ? args[args.indexOf("--run") + 1] : "e2";
const seed = JSON.parse(execFileSync(process.execPath, [join(demoDir, "capture", "seed.mjs"), "--run", runId], { encoding: "utf8" }));
const server = await startCaptureServer({
  root: resolve(demoDir, "..", "aiti-ai"),
  seed,
  port,
  logFile: join(demoDir, "capture", "runs", runId, "server.log"),
});
console.log(JSON.stringify({ base: server.base, runDir: seed.runDir, projectDir: seed.projectDir, agentDir: seed.agentDir }));
const stop = () => { try { server.stop(); } catch {} process.exit(0); };
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
await new Promise(() => {});
