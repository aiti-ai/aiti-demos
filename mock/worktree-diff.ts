/**
 * Worktree patches for the demo repository.
 *
 * The demo's "working tree" is the repository snapshot plus the tutorial
 * sessions' edits (./files). Both /api/git/status and the git-ops engine need
 * the same unified diff for those rows, so the generator lives here once.
 */
import { diffOps, unifiedHunks } from "./diff";
import { projectFiles, readFileText, originalText } from "./files";
import { PROJECT_ROOT } from "./paths";

export interface WorktreePatch {
  patch: string;
  additions: number;
  deletions: number;
}

/** Unified diff for one repository-relative path, as the status panel shows it. */
export async function worktreePatchFor(rel: string, status: "modified" | "untracked"): Promise<WorktreePatch> {
  const files = await projectFiles(PROJECT_ROOT);
  const file = files.find((candidate) => candidate.path === rel);
  const current = file ? await readFileText(file) : "";
  if (status === "untracked") {
    const lines = current.replace(/\n$/, "").split("\n");
    return {
      patch: `diff --git a/${rel} b/${rel}\nnew file mode 100644\n--- /dev/null\n+++ b/${rel}\n@@ -0,0 +1,${lines.length} @@\n${lines.map((line) => `+${line}`).join("\n")}`,
      additions: lines.length,
      deletions: 0,
    };
  }
  const before = (await originalText(rel)) ?? current;
  const diff = unifiedHunks(diffOps(before, current), 3);
  return {
    patch: `diff --git a/${rel} b/${rel}\nindex 4be9cdb..6137e7a 100644\n--- a/${rel}\n+++ b/${rel}\n${diff.text}\n`,
    additions: diff.additions,
    deletions: diff.deletions,
  };
}
