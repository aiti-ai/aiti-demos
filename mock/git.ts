/**
 * Git working-tree view of the demo project.
 *
 * The worktree state itself (which rows are staged / untracked, what the folder
 * GitBar shows) lives in ./git-state, shared with the aiti-git-ops engine mock.
 * This module only turns that state into the host's /api/git/status shape,
 * with the unified diff from ./worktree-diff.
 */
import type { GitFileDiffResponse, GitFileStatus, GitStatusResponse } from "@/lib/git-types";
import { allRepoRoots, projectRelative, repoStateFor } from "./git-state";
import { PROJECT_ROOT } from "./paths";
import { worktreePatchFor } from "./worktree-diff";

export interface ChangedFile {
  path: string;
  status: "modified" | "untracked";
}

/** Changes under one repository root, in the state the engine would report. */
export async function changedFiles(root?: string): Promise<ChangedFile[]> {
  const state = repoStateFor(root ?? PROJECT_ROOT);
  if (!state) return [];
  // Nested repositories are separate worktrees: their rows never appear in the
  // parent's status (the tree shows them on the nested directory instead).
  return state.dirty
    .map((file) => ({ path: file.path, status: file.xy === "??" ? "untracked" as const : "modified" as const }))
    .sort((a, b) => a.path.localeCompare(b.path));
}

function statusOf(xy: string): { status: "modified" | "untracked"; code: "M" | "A" | "U"; indexStatus: string; worktreeStatus: string } {
  const x = xy[0] ?? " ";
  const y = xy[1] ?? " ";
  if (xy === "??") return { status: "untracked", code: "U", indexStatus: "?", worktreeStatus: "?" };
  return { status: "modified", code: xy[0] === "A" ? "A" : "M", indexStatus: x, worktreeStatus: y };
}

export async function gitStatus(cwd: string): Promise<GitStatusResponse> {
  const state = repoStateFor(cwd);
  if (!state) return { isGitRepository: false, repositoryRoot: null, files: [], additions: 0, deletions: 0 };
  let additions = 0;
  let deletions = 0;
  const files: GitFileStatus[] = [];
  for (const entry of state.dirty) {
    const change = entry.xy === "??" ? "untracked" : "modified";
    const patch = await worktreePatchFor(projectRelative(state, entry.path), change);
    additions += patch.additions;
    deletions += patch.deletions;
    files.push({ filePath: `${state.root}/${entry.path}`, ...statusOf(entry.xy) });
  }
  return { isGitRepository: true, repositoryRoot: state.root, files, additions, deletions };
}

async function patchFor(root: string, relative: string): Promise<{ patch: string; additions: number; deletions: number } | null> {
  const state = repoStateFor(root);
  if (!state) return null;
  const entry = state.dirty.find((file) => file.path === relative);
  if (!entry) return null;
  return worktreePatchFor(projectRelative(state, relative), entry.xy === "??" ? "untracked" : "modified");
}

export async function gitDiff(filePath: string): Promise<GitFileDiffResponse> {
  const normalized = filePath.replace(/\\/g, "/");
  // Longest root first: a nested repository under vendor/ must win over the
  // project root that also prefixes the path.
  for (const root of allRepoRoots()) {
    if (!normalized.startsWith(`${root}/`)) continue;
    const relative = normalized.slice(root.length + 1);
    const change = (await changedFiles(root)).find((candidate) => candidate.path === relative);
    if (!change) return { supported: false };
    const patch = await patchFor(root, relative);
    if (!patch) return { supported: false };
    return { supported: true, status: change.status, patch: patch.patch };
  }
  return { supported: false };
}
