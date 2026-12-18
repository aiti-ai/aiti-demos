/**
 * Canonical pi-web directory resolver for this repo — the standalone equivalent
 * of @aiti-ai/ext-shared/paths. Every ~/.pi derivation lives here so the leak
 * gates (gates/check-hardcoded-home-paths) have a single audited place.
 */
import { homedir } from "node:os";
import { join } from "node:path";

const firstNonEmpty = (...vals) => vals.map((v) => v?.trim()).find(Boolean);

/**
 * Deployed extensions root: PI_WEB_EXTENSIONS_DIR (the host's canonical env)
 * > repo-specific capture/deploy overrides > ~/.pi/web/extensions.
 */
export function deployedExtensionsDir(env = process.env) {
  return (
    firstNonEmpty(env.PI_WEB_EXTENSIONS_DIR, env.AITI_DEPLOYED_EXTENSIONS_DIR, env.AITI_CAPTURE_EXTENSIONS_DIR) ??
    join(homedir(), ".pi", "web", "extensions")
  );
}
