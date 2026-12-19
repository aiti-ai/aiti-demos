/**
 * In-memory git state for the demo project.
 *
 * The folder tree, its GitBar, the commit graph and the aiti-git-history
 * extension all read through the aiti-git-ops engine. A static site has no
 * repository, so this module is that repository: a small, fixed history plus a
 * mutable worktree (stage / unstage / discard / commit all move it).
 *
 * The file contents behind these paths live in ./files (the repository
 * snapshot); this module only owns metadata, exactly like git's own index does.
 */
import { PROJECT_BRANCH, PROJECT_ROOT, SCRATCH_ROOT, WORKTREE_BRANCH, WORKTREE_ROOT } from "./paths";

/** A nested repository living inside the demo project (monorepo-style). */
export const NESTED_REPO_ROOT = `${PROJECT_ROOT}/examples/aiti-vite-demo`;
export const NESTED_REPO_NAME = "aiti-vite-demo";
/** Shallow nested repositories: one level under the project root. */
export const VENDOR_REPO_ROOT = `${PROJECT_ROOT}/vendor`;
export const PATCHES_REPO_ROOT = `${PROJECT_ROOT}/patches`;
/** A package with its own repository (deeper tree, still a normal submodule shape). */
export const BRIDGE_REPO_ROOT = `${PROJECT_ROOT}/packages/aiti-bridge`;

export interface DirtyFile {
  /** porcelain v1 two-letter status (" M", "M ", "??", ...). */
  xy: string;
  path: string;
}

export interface DemoCommitFile {
  path: string;
  status: string;
  additions: number;
  deletions: number;
  oldPath?: string;
}

export interface DemoCommit {
  sha: string;
  parents: string[];
  author: string;
  email: string;
  date: string;
  subject: string;
  body?: string;
  refs: string[];
  files: DemoCommitFile[];
}

export interface DemoRefMeta {
  sha: string;
  ts: number;
  up: string;
}

export interface DemoRepoState {
  root: string;
  current: string;
  detached: boolean;
  head: string;
  branches: string[];
  remotes: string[];
  tags: string[];
  branchMeta: Record<string, DemoRefMeta>;
  aheadBehind: [number, number] | null;
  dirty: DirtyFile[];
  commits: DemoCommit[];
}

const MAINTAINER = { author: "Demo Maintainer", email: "demo@aiti.pw" };

/** Newest first, like `git log`. Shas are stable so ?rev= links keep working. */
const MAIN_COMMITS: DemoCommit[] = [
  {
    sha: "9f2c1ab7d4e0a6b8c1d2e3f4a5b6c7d8e9f0a1b2",
    parents: ["4d8e302a1b7c6d5e9f0a2b3c4d5e6f7a8b9c0d1e"],
    author: "Lin",
    email: "lin@example.com",
    date: "2026-12-06T09:41:00+08:00",
    subject: "docs: tutorial tour for the git surfaces",
    body: "Folder git bar, commit graph, nested repositories and the Git History page.",
    refs: ["HEAD -> main", "origin/main"],
    files: [
      { path: "README.md", status: "M", additions: 18, deletions: 2 },
      { path: "docs/git-surfaces.md", status: "A", additions: 96, deletions: 0 },
    ],
  },
  {
    sha: "4d8e302a1b7c6d5e9f0a2b3c4d5e6f7a8b9c0d1e",
    parents: ["7c1b0a4d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b"],
    author: "Ada Demo",
    email: "ada@example.com",
    date: "2026-12-05T18:12:00+08:00",
    subject: "feat(history): file history with rename following",
    body: "git log --follow with a status/numstat pair; merge commits stay at 0/0.",
    refs: [],
    files: [
      { path: "extensions/aiti-git-history/client/src/lib/labels.ts", status: "A", additions: 74, deletions: 0 },
      { path: "extensions/aiti-git-history/index.ts", status: "M", additions: 31, deletions: 4 },
    ],
  },
  {
    sha: "7c1b0a4d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b",
    parents: ["2e6d94f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2", "9b3e518c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a"],
    author: MAINTAINER.author,
    email: MAINTAINER.email,
    date: "2026-12-04T11:05:00+08:00",
    subject: "Merge branch 'feat/session-timer'",
    body: "",
    refs: [],
    files: [],
  },
  {
    sha: "2e6d94f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2",
    parents: ["9b3e518c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a"],
    author: "Ada Demo",
    email: "ada@example.com",
    date: "2026-12-03T16:48:00+08:00",
    subject: "feat(session): live timer in the stats panel",
    refs: ["feat/session-timer"],
    files: [
      { path: "components/SessionStats.tsx", status: "M", additions: 54, deletions: 9 },
      { path: "lib/format-duration.ts", status: "A", additions: 22, deletions: 0 },
    ],
  },
  {
    sha: "9b3e518c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a",
    parents: ["5a07c61e9d8c7b6a5f4e3d2c1b0a9f8e7d6c5b4a"],
    author: MAINTAINER.author,
    email: MAINTAINER.email,
    date: "2026-12-02T10:27:00+08:00",
    subject: "fix(session): keep queued messages after reconnect",
    body: "The queue lives in the session file; a fresh page replay must not drop it.",
    refs: ["fix/queue-recovery"],
    files: [
      { path: "components/ChatWindow.tsx", status: "M", additions: 41, deletions: 12 },
      { path: "lib/pending-queue.ts", status: "M", additions: 8, deletions: 3 },
    ],
  },
  {
    sha: "5a07c61e9d8c7b6a5f4e3d2c1b0a9f8e7d6c5b4a",
    parents: ["1f8e2d3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f"],
    author: "Ada Demo",
    email: "ada@example.com",
    date: "2026-11-28T14:36:00+08:00",
    subject: "feat(git-ops): unified git menu and commit graph",
    refs: [],
    files: [
      { path: "extensions/_shared/git-ops-client/git-menu.tsx", status: "A", additions: 210, deletions: 0 },
      { path: "extensions/_shared/git-ops-client/graph-view.tsx", status: "A", additions: 348, deletions: 0 },
      { path: "extensions/_shared/git-ops-client/branch-panel.tsx", status: "M", additions: 62, deletions: 28 },
    ],
  },
  {
    sha: "1f8e2d3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f",
    parents: ["8c4a0b2d6e8f1a3c5e7b9d0f2a4c6e8b0d1f3a5c"],
    author: MAINTAINER.author,
    email: MAINTAINER.email,
    date: "2026-11-25T19:02:00+08:00",
    subject: "chore: refresh the extension tier for the demo",
    refs: ["tag: v0.21.0"],
    files: [
      { path: "extensions/demo/package.json", status: "M", additions: 2, deletions: 2 },
      { path: "extensions/demo/dist/demo-client.mjs", status: "M", additions: 3, deletions: 3 },
    ],
  },
  {
    sha: "8c4a0b2d6e8f1a3c5e7b9d0f2a4c6e8b0d1f3a5c",
    parents: ["3d9f7b1a5c2e8d4f6a0b3c7e9d1f5a8b2c4e6d0f"],
    author: "Lin",
    email: "lin@example.com",
    date: "2026-11-22T08:55:00+08:00",
    subject: "feat(folder): nested git repositories in the tree",
    refs: [],
    files: [
      { path: "extensions/aiti-folder/client/src/nested-git.ts", status: "A", additions: 88, deletions: 0 },
      { path: "extensions/aiti-folder/client/src/folder-browser.tsx", status: "M", additions: 120, deletions: 18 },
    ],
  },
  {
    sha: "3d9f7b1a5c2e8d4f6a0b3c7e9d1f5a8b2c4e6d0f",
    parents: ["6b2e8d4f0a1c3e5d7f9b2a4c6e8d0f1a3b5c7e9d"],
    author: "Ada Demo",
    email: "ada@example.com",
    date: "2026-11-18T17:31:00+08:00",
    subject: "feat(models): wizard card for provider pairs",
    refs: [],
    files: [
      { path: "extensions/aiti-model-wizard/client/src/multi-key-status.tsx", status: "M", additions: 46, deletions: 11 },
    ],
  },
  {
    sha: "6b2e8d4f0a1c3e5d7f9b2a4c6e8d0f1a3b5c7e9d",
    parents: ["0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b"],
    author: MAINTAINER.author,
    email: MAINTAINER.email,
    date: "2026-11-14T12:10:00+08:00",
    subject: "docs: files, mentions and the editor",
    refs: ["tag: v0.20.0"],
    files: [
      { path: "README.md", status: "M", additions: 42, deletions: 6 },
      { path: "docs/files-and-editor.md", status: "A", additions: 88, deletions: 0 },
    ],
  },
  {
    sha: "0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b",
    parents: [],
    author: MAINTAINER.author,
    email: MAINTAINER.email,
    date: "2026-11-10T09:00:00+08:00",
    subject: "feat(ui): workspace selector in the sidebar",
    refs: [],
    files: [
      { path: "components/SessionSidebar.tsx", status: "M", additions: 73, deletions: 14 },
      { path: "app/globals.css", status: "M", additions: 26, deletions: 2 },
    ],
  },
];

const ts = (iso: string) => Math.floor(Date.parse(iso) / 1000);

function metaFor(commits: DemoCommit[], ref: string, up = ""): DemoRefMeta {
  const commit = commits.find((row) => row.refs.some((r) => r === ref || r === `tag: ${ref}` || r === `HEAD -> ${ref}`)) ?? commits[0];
  return { sha: commit.sha.slice(0, 12), ts: ts(commit.date), up };
}

const MAIN_HEAD = MAIN_COMMITS[0].sha;

const NESTED_COMMITS: DemoCommit[] = [
  {
    sha: "d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3",
    parents: ["a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0"],
    author: "Ada Demo",
    email: "ada@example.com",
    date: "2026-11-20T15:24:00+08:00",
    subject: "docs: how to embed the launcher",
    refs: ["HEAD -> main"],
    files: [{ path: "README.md", status: "M", additions: 9, deletions: 1 }],
  },
  {
    sha: "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0",
    parents: [],
    author: MAINTAINER.author,
    email: MAINTAINER.email,
    date: "2026-11-19T09:12:00+08:00",
    subject: "chore: import the standalone vite example",
    refs: [],
    files: [
      { path: "index.html", status: "A", additions: 19, deletions: 0 },
      { path: "package.json", status: "A", additions: 16, deletions: 0 },
      { path: "vite.config.js", status: "A", additions: 12, deletions: 0 },
    ],
  },
];

/** The mutable worktree states, keyed by repository root. */
const REPO_STATES = new Map<string, DemoRepoState>();

function initialState(root: string, commits: DemoCommit[], current: string, dirty: DirtyFile[], aheadBehind: [number, number] | null, remotes: string[] = ["origin/main"]): DemoRepoState {
  const branches = [...new Set([
    current,
    ...commits.flatMap((c) => c.refs
      .filter((r) => !r.startsWith("tag:") && !r.startsWith("HEAD") && !r.startsWith("origin/"))
      .map((r) => r.replace(/\s+$/, ""))),
  ])].filter(Boolean);
  const tags = commits.flatMap((c) => c.refs.filter((r) => r.startsWith("tag: ")).map((r) => r.slice(5)));
  const branchMeta: Record<string, DemoRefMeta> = {};
  for (const branch of branches) branchMeta[branch] = metaFor(commits, branch, branch === current && remotes.includes("origin/main") ? "origin/main" : "");
  for (const remote of remotes) branchMeta[remote] = metaFor(commits, remote.replace("origin/", ""));
  for (const tag of tags) branchMeta[tag] = metaFor(commits, `tag: ${tag}`);
  return {
    root,
    current,
    detached: false,
    head: commits[0].sha,
    branches: branches.sort((a, b) => (a === current ? -1 : b === current ? 1 : a.localeCompare(b))),
    remotes,
    tags,
    branchMeta,
    aheadBehind,
    dirty: [...dirty],
    commits: [...commits],
  };
}

REPO_STATES.set(PROJECT_ROOT, initialState(PROJECT_ROOT, MAIN_COMMITS, PROJECT_BRANCH, [
  // A staged edit plus an unstaged one, so both buckets of the changes panel
  // have rows; the two untracked files are the tutorial session's new module.
  { xy: "M ", path: "README.md" },
  { xy: " M", path: "components/AppShell.tsx" },
  { xy: "??", path: "lib/format-duration.ts" },
  { xy: "??", path: "lib/format-duration.test.mjs" },
], [2, 1]));

REPO_STATES.set(WORKTREE_ROOT, initialState(WORKTREE_ROOT, MAIN_COMMITS, WORKTREE_BRANCH, [], null));

/* The CodeHub repo workspace's demo clone (/pi-cwd-20260918/pi-web-demo): a
 * checkout of the fictional GitHub repo with two local edits, so the
 * workspace's Local tab shows branch / dirty files / ahead-behind instead of
 * em-dashes. */
REPO_STATES.set(`${SCRATCH_ROOT}/pi-web-demo`, initialState(`${SCRATCH_ROOT}/pi-web-demo`, MAIN_COMMITS, "main", [
  { xy: " M", path: "components/ExtSlots.tsx" },
  { xy: "??", path: "docs/fixture-layout.md" },
], [0, 3]));

REPO_STATES.set(NESTED_REPO_ROOT, initialState(NESTED_REPO_ROOT, NESTED_COMMITS, "main", [
  { xy: " M", path: "index.html" },
], null));

// ── Shallow nested repositories ───────────────────────────────────────────
// These sit one level under the repository root (vendor, patches) so the tree
// shows the nested-repository badge without expanding examples/ first.
const VENDOR_COMMITS: DemoCommit[] = [
  {
    sha: "a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4",
    parents: ["0f1e2d3c4b5a69788796a5b4c3d2e1f009182736"],
    author: "Lin",
    email: "lin@example.com",
    date: "2026-11-29T10:18:00+08:00",
    subject: "chore: sync the npm vendor mirror",
    refs: ["HEAD -> main"],
    files: [{ path: "npm/README.md", status: "M", additions: 4, deletions: 1 }],
  },
  {
    sha: "0f1e2d3c4b5a69788796a5b4c3d2e1f009182736",
    parents: [],
    author: MAINTAINER.author,
    email: MAINTAINER.email,
    date: "2026-11-28T16:02:00+08:00",
    subject: "chore: import the vendored npm tarball",
    refs: [],
    files: [
      { path: "npm/aiti-ti-ddns-0.2.0.tgz", status: "A", additions: 0, deletions: 0 },
      { path: "npm/README.md", status: "A", additions: 11, deletions: 0 },
    ],
  },
];

const PATCHES_COMMITS: DemoCommit[] = [
  {
    sha: "b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5",
    parents: ["1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b"],
    author: "Ada Demo",
    email: "ada@example.com",
    date: "2026-12-01T09:44:00+08:00",
    subject: "patch: next 16.4.6 route-handler headers",
    refs: ["HEAD -> main"],
    files: [{ path: "next+16.4.6.patch", status: "A", additions: 38, deletions: 0 }],
  },
  {
    sha: "1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b",
    parents: [],
    author: MAINTAINER.author,
    email: MAINTAINER.email,
    date: "2026-11-26T14:20:00+08:00",
    subject: "chore: add the agent-core race test",
    refs: [],
    files: [{ path: "pi-agent-core-race.test.mjs", status: "A", additions: 64, deletions: 0 }],
  },
];

const BRIDGE_COMMITS: DemoCommit[] = [
  {
    sha: "c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6",
    parents: ["2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c"],
    author: "Lin",
    email: "lin@example.com",
    date: "2026-11-27T11:07:00+08:00",
    subject: "feat(bridge): register MCP shims at boot",
    refs: ["HEAD -> release/0.2", "tag: bridge-v0.2.0"],
    files: [
      { path: "bin/aiti-mcp-register.mjs", status: "M", additions: 22, deletions: 6 },
      { path: "bin/aiti-mcp-shim.cjs", status: "M", additions: 9, deletions: 3 },
    ],
  },
  {
    sha: "2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c",
    parents: [],
    author: MAINTAINER.author,
    email: MAINTAINER.email,
    date: "2026-11-24T18:35:00+08:00",
    subject: "docs: bridge README and the shim contract",
    refs: ["main"],
    files: [{ path: "README.md", status: "M", additions: 17, deletions: 2 }],
  },
];

REPO_STATES.set(VENDOR_REPO_ROOT, initialState(VENDOR_REPO_ROOT, VENDOR_COMMITS, "main", [
  { xy: "??", path: "demo-sdk/README.md" },
  { xy: "??", path: "demo-sdk/index.js" },
], null, []));

REPO_STATES.set(PATCHES_REPO_ROOT, initialState(PATCHES_REPO_ROOT, PATCHES_COMMITS, "main", [
  { xy: "??", path: "0001-demo-widget.patch" },
], null, []));

REPO_STATES.set(BRIDGE_REPO_ROOT, initialState(BRIDGE_REPO_ROOT, BRIDGE_COMMITS, "release/0.2", [
  { xy: "??", path: "demo-notes.md" },
], null, ["origin/main"]));

/** The repository that owns `cwd`, longest root first (nested repos win). */
export function repoStateFor(cwd: string): DemoRepoState | null {
  const wanted = (cwd || "").replace(/\\/g, "/").replace(/\/+$/, "");
  if (!wanted) return null;
  let best: DemoRepoState | null = null;
  for (const state of REPO_STATES.values()) {
    const matches = wanted === state.root || wanted.startsWith(`${state.root}/`);
    if (matches && (!best || state.root.length > best.root.length)) best = state;
  }
  return best;
}

export function mainRepoState(): DemoRepoState {
  return REPO_STATES.get(PROJECT_ROOT)!;
}

export function nestedRepoState(): DemoRepoState {
  return REPO_STATES.get(NESTED_REPO_ROOT)!;
}

/** Direct child directories of `dir` that carry their own .git. */
export function nestedReposFor(dir: string): { path: string; name: string }[] {
  const wanted = (dir || "").replace(/\\/g, "/").replace(/\/+$/, "");
  const rows: Record<string, Array<{ path: string; name: string }>> = {
    [PROJECT_ROOT]: [
      { path: VENDOR_REPO_ROOT, name: "vendor" },
      { path: PATCHES_REPO_ROOT, name: "patches" },
    ],
    [`${PROJECT_ROOT}/examples`]: [{ path: NESTED_REPO_ROOT, name: NESTED_REPO_NAME }],
    [`${PROJECT_ROOT}/packages`]: [{ path: BRIDGE_REPO_ROOT, name: "aiti-bridge" }],
  };
  return rows[wanted] ?? [];
}

/** Every repository root the mocks know about (longest paths are nested repos). */
export function allRepoRoots(): string[] {
  return [...REPO_STATES.keys()].sort((a, b) => b.length - a.length);
}

/** Repository-relative path → the path under the demo project snapshot. */
export function projectRelative(state: DemoRepoState, rel: string): string {
  if (state.root === PROJECT_ROOT) return rel.replace(/\\/g, "/");
  return `${state.root.slice(PROJECT_ROOT.length + 1)}/${rel.replace(/\\/g, "/")}`;
}

export function stagePaths(state: DemoRepoState, paths: string[]): void {
  const wanted = new Set(paths.map((p) => p.replace(/\\/g, "/")));
  for (const file of state.dirty) {
    if (!wanted.has(file.path)) continue;
    if (file.xy === "??") file.xy = "A ";
    else if (file.xy === " M") file.xy = "M ";
  }
}

export function unstagePaths(state: DemoRepoState, paths: string[]): void {
  const wanted = new Set(paths.map((p) => p.replace(/\\/g, "/")));
  for (const file of state.dirty) {
    if (!wanted.has(file.path)) continue;
    if (file.xy[0] !== " ") file.xy = ` ${file.xy[1] === " " ? "M" : file.xy[1]}`;
  }
}

export function discardPaths(state: DemoRepoState, paths: string[]): void {
  const wanted = new Set(paths.map((p) => p.replace(/\\/g, "/")));
  state.dirty = state.dirty.filter((file) => !wanted.has(file.path));
}

export function commitStaged(state: DemoRepoState, message: string): { ok: true; sha: string; summary: string } {
  const staged = state.dirty.filter((file) => file.xy[0] !== " " && file.xy[0] !== "?");
  const files = staged.map((file) => ({
    path: file.path,
    status: file.xy[0] === "A" ? "A" : "M",
    additions: 1,
    deletions: 0,
  }));
  const sha = `${Date.now().toString(16)}${"0".repeat(40)}`.slice(0, 40);
  state.commits.unshift({
    sha,
    parents: [state.head],
    author: "You (demo)",
    email: "you@demo.local",
    date: new Date().toISOString(),
    subject: message,
    body: "",
    refs: ["HEAD -> main"],
    files,
  });
  state.head = sha;
  state.branchMeta[state.current] = { sha: sha.slice(0, 12), ts: Math.floor(Date.now() / 1000), up: "origin/main" };
  state.dirty = state.dirty.filter((file) => !staged.includes(file));
  return { ok: true, sha, summary: `[${state.current} ${sha.slice(0, 7)}] ${message} (${files.length} file${files.length === 1 ? "" : "s"})` };
}

/** Whole-worktree additions/deletions for the status chips. */
export function dirtyTotals(state: DemoRepoState): { additions: number; deletions: number } {
  let additions = 0;
  let deletions = 0;
  for (const file of state.dirty) {
    if (file.xy === "??") additions += 1;
    else if (file.path === "README.md") { additions += 2; deletions += 0; }
    else if (file.path === "components/AppShell.tsx") { additions += 2; deletions += 10; }
    else { additions += 3; deletions += 1; }
  }
  return { additions, deletions };
}
