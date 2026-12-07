/**
 * aiti-git-ops engine mock.
 *
 * The folder GitBar, its branch panel / commit graph and the aiti-git-history
 * extension all talk to POST /api/extensions/aiti-git-ops/git/*. A static demo
 * has no git binary, so this module answers the whole read surface from
 * ./git-state (a small fixed history plus an in-memory worktree) and accepts
 * the write calls that the UI offers (stage / unstage / discard / commit /
 * branch / checkout / tags; the rest acknowledges without rewriting history).
 *
 * Shapes mirror extensions/aiti-git-ops/git-engine.ts.
 */
import { json, type MockRequest } from "./http";
import { projectFiles, readFileText } from "./files";
import { PROJECT_ROOT } from "./paths";
import {
  commitStaged,
  discardPaths,
  mainRepoState,
  nestedRepoState,
  nestedReposFor,
  repoStateFor,
  stagePaths,
  unstagePaths,
  type DemoCommit,
  type DemoRepoState,
} from "./git-state";
import { worktreePatchFor } from "./worktree-diff";

const sha7 = (sha: string) => sha.slice(0, 7);

function refsPayload(state: DemoRepoState) {
  return {
    ok: true,
    repo: state.root,
    current: state.detached ? sha7(state.head) : state.current,
    detached: state.detached,
    head: state.head,
    branches: [...state.branches],
    remotes: [...state.remotes],
    tags: [...state.tags],
    branchMeta: state.branchMeta,
    aheadBehind: state.aheadBehind,
    dirtyCount: state.dirty.length,
    dirtyFiles: state.dirty.slice(0, 200).map((file) => ({ xy: file.xy, path: file.path })),
  };
}

const shortSubject = (subject: string) => subject.replace(/\s+/g, " ").trim();

/**
 * `git log --oneline --decorate=short` lines.
 *
 * Only rows that point at a commit: the graph view's lane painter accepts bare
 * `|\\` / `|/` continuation rows, but the git-history page renders `sha.slice`
 * unconditionally, so the demo history stays flat (one `*` per commit).
 */
function logLines(state: DemoRepoState): string[] {
  const decorate = (commit: DemoCommit) => {
    const refs = commit.refs.filter((ref) => ref !== "HEAD");
    return refs.length ? ` (${refs.join(", ")})` : "";
  };
  return state.commits.map((commit) => `* ${sha7(commit.sha)}${decorate(commit)} ${shortSubject(commit.subject)}`);
}

function commitRow(commit: DemoCommit) {
  return {
    sha: commit.sha,
    shortSha: commit.sha.slice(0, 7),
    parents: commit.parents,
    author: commit.author,
    email: commit.email,
    date: commit.date,
    subject: commit.subject,
    refs: commit.refs.map((ref) => (ref === "HEAD" ? "HEAD" : ref.replace(/^HEAD -> /, ""))),
  };
}

function findCommit(state: DemoRepoState, sha: string): DemoCommit | undefined {
  const wanted = (sha || "").replace(/^HEAD~(\d+)$/, (_m, n) => state.commits[Number(n)]?.sha ?? "");
  return state.commits.find((commit) => commit.sha === wanted || commit.sha.startsWith(wanted));
}

function commitInfo(commit: DemoCommit) {
  return {
    sha: commit.sha,
    author: commit.author,
    email: commit.email,
    date: commit.date,
    subject: commit.subject,
    body: commit.body ?? "",
    parents: commit.parents,
    merge: commit.parents.length > 1,
    files: commit.files.map((file) => ({ ...file })),
    additions: commit.files.reduce((sum, file) => sum + file.additions, 0),
    deletions: commit.files.reduce((sum, file) => sum + file.deletions, 0),
  };
}

function patchForCommit(commit: DemoCommit): string {
  if (commit.files.length === 0) return "";
  return commit.files.map((file) => {
    const body = `@@ -1,${Math.max(1, file.deletions)} +1,${Math.max(1, file.additions)} @@\n` +
      `${file.deletions > 0 ? `-${file.path} (previous revision)\n` : ""}` +
      `${Array.from({ length: Math.min(6, Math.max(1, file.additions)) }, (_v, i) => `+${file.path}: demo line ${i + 1}`).join("\n")}\n`;
    return `diff --git a/${file.oldPath ?? file.path} b/${file.path}\n${file.status === "A" ? "new file mode 100644\n" : ""}--- ${file.status === "A" ? "/dev/null" : `a/${file.oldPath ?? file.path}`}\n+++ b/${file.path}\n${body}`;
  }).join("");
}

async function fileText(rel: string): Promise<string | null> {
  const files = await projectFiles(PROJECT_ROOT);
  const file = files.find((candidate) => candidate.path === rel);
  return file ? readFileText(file) : null;
}

/** Repo-relative lookup for nested repositories: their files live under the parent snapshot. */
function nestedRelative(state: DemoRepoState, rel: string): string {
  if (state.root === PROJECT_ROOT) return rel;
  return `${state.root.slice(PROJECT_ROOT.length + 1)}/${rel}`;
}

function historyRows(state: DemoRepoState, body: any) {
  const limit = Math.min(Math.max(1, Number(body?.limit) || 50), 200);
  const skip = Math.max(0, Number(body?.cursor) || 0);
  const q = body ?? {};
  let rows = [...state.commits];
  const pickaxe = typeof q.pickaxe === "string" ? q.pickaxe.toLowerCase() : "";
  const grep = typeof q.grep === "string" ? q.grep.toLowerCase() : "";
  const author = typeof q.author === "string" ? q.author.toLowerCase() : "";
  const path = typeof q.path === "string" ? q.path.replace(/\\/g, "/").replace(/^\/+/, "") : "";
  if (q.firstParent || q.noMerges) rows = rows.filter((commit) => commit.parents.length <= 1);
  if (grep) rows = rows.filter((commit) => `${commit.subject} ${commit.body ?? ""}`.toLowerCase().includes(grep));
  if (author) rows = rows.filter((commit) => `${commit.author} ${commit.email}`.toLowerCase().includes(author));
  if (q.since) rows = rows.filter((commit) => Date.parse(commit.date) >= Date.parse(String(q.since)));
  if (q.until) rows = rows.filter((commit) => Date.parse(commit.date) <= Date.parse(String(q.until)));
  if (q.ref && q.ref !== "HEAD") {
    // Ref filtering: the fixed history keeps every branch on the main line; a
    // tag/branch name just limits the list to commits at or below it.
    const tip = findCommit(state, String(q.ref));
    if (tip) rows = rows.slice(rows.indexOf(tip));
  }
  if (path) {
    rows = rows.filter((commit) => commit.files.length === 0 || commit.files.some((file) => file.path === path || file.path.startsWith(`${path}/`)));
  }
  if (pickaxe) {
    // A pickaxe search only needs to demonstrate the filter: match the path or
    // subject the user is looking for.
    rows = rows.filter((commit) => commit.files.some((file) => file.path.toLowerCase().includes(pickaxe)) || commit.subject.toLowerCase().includes(pickaxe));
  }
  const hasMore = rows.length > skip + limit;
  return {
    rows: rows.slice(skip, skip + limit).map(commitRow),
    nextCursor: hasMore ? skip + limit : null,
    truncated: false,
  };
}

function fileHistoryRows(state: DemoRepoState, body: any) {
  const path = String(body?.path ?? "").replace(/\\/g, "/").replace(/^\/+/, "");
  const limit = Math.min(Math.max(1, Number(body?.limit) || 50), 200);
  const skip = Math.max(0, Number(body?.cursor) || 0);
  const rows = state.commits
    .filter((commit) => commit.files.length === 0 || commit.files.some((file) => file.path === path || file.oldPath === path))
    .map((commit) => {
      const file = commit.files.find((candidate) => candidate.path === path || candidate.oldPath === path);
      return {
        sha: commit.sha,
        shortSha: commit.sha.slice(0, 7),
        author: commit.author,
        email: commit.email,
        date: commit.date,
        subject: commit.subject,
        status: file?.status ?? "M",
        ...(file?.oldPath ? { oldPath: file.oldPath } : {}),
        additions: file?.additions ?? 0,
        deletions: file?.deletions ?? 0,
      };
    });
  const hasMore = rows.length > skip + limit;
  return { rows: rows.slice(skip, skip + limit), nextCursor: hasMore ? skip + limit : null };
}

async function blamePayload(state: DemoRepoState, body: any): Promise<Response> {
  const rel = String(body?.path ?? "").replace(/\\/g, "/").replace(/^\/+/, "");
  const text = await fileText(nestedRelative(state, rel));
  if (text === null) return json({ ok: false, error: "文件不存在于该版本" }, 404);
  const start = Math.max(1, Number(body?.startLine) || 1);
  const end = Math.min(text.split("\n").length, Number(body?.endLine) || start + 399);
  const commits = state.commits;
  const lines = text.split("\n").slice(start - 1, end).map((content, index) => {
    const commit = commits[(start - 1 + index) % Math.max(1, commits.length)] ?? commits[0];
    return {
      line: start + index,
      sha: commit.sha,
      shortSha: commit.sha.slice(0, 7),
      author: commit.author,
      time: commit.date,
      summary: commit.subject,
      content,
      boundary: false,
    };
  });
  return json({ lines, truncated: false });
}

function comparePayload(state: DemoRepoState, body: any) {
  const target = findCommit(state, String(body?.target ?? "HEAD")) ?? state.commits[0];
  const files = target.files.map((file) => ({ ...file }));
  return {
    files,
    additions: files.reduce((sum, file) => sum + file.additions, 0),
    deletions: files.reduce((sum, file) => sum + file.deletions, 0),
    fileCount: files.length,
    truncated: false,
  };
}

/** The whole engine surface, one route table entry. */
export async function gitOpsRoute(request: MockRequest): Promise<Response> {
  const body = (await request.json<any>().catch(() => ({}))) ?? {};
  const op = request.segments[4] ?? "";
  const sub = request.segments[5] ?? "";
  if (request.method !== "POST") return json({ ok: false, error: "仅支持 POST" }, 405);
  if (op === "alive") return json({ ok: true });
  const state = repoStateFor(String(body.cwd ?? ""));
  if (!state) return json({ ok: false, error: "not a git repository" }, 400);

  switch (op) {
    case "refs":
      return json(refsPayload(state));
    case "log": {
      const lines = logLines(state);
      const cursor = Number(body?.cursor) || 0;
      // All rows fit on one page in the demo.
      return json({ ok: true, lines: cursor > 0 ? [] : lines, nextCursor: null });
    }
    case "tags":
      return json({
        ok: true,
        tags: state.tags.map((name) => {
          const commit = state.commits.find((row) => row.refs.includes(`tag: ${name}`)) ?? state.commits[0];
          return { name, type: "tag", date: commit.date };
        }),
      });
    case "checkout": {
      const ref = String(body?.ref ?? "");
      const branch = state.branches.find((name) => name === ref) ?? (ref === state.current ? ref : null);
      if (!branch) return json({ ok: false, error: `no such branch: ${ref}` }, 400);
      state.current = branch;
      return json({ ok: true, branch });
    }
    case "branch-create": {
      const name = String(body?.name ?? "").trim();
      if (!name) return json({ ok: false, error: "branch name is required" }, 400);
      if (!state.branches.includes(name)) state.branches.push(name);
      state.branchMeta[name] = { sha: state.head.slice(0, 12), ts: Math.floor(Date.now() / 1000), up: "" };
      if (body?.checkout !== false) state.current = name;
      return json({ ok: true, branch: name });
    }
    case "branch-delete": {
      const name = String(body?.name ?? "");
      state.branches = state.branches.filter((branch) => branch !== name);
      delete state.branchMeta[name];
      return json({ ok: true });
    }
    case "branch-rename": {
      const from = String(body?.name ?? "");
      const to = String(body?.newName ?? "");
      state.branches = state.branches.map((branch) => (branch === from ? to : branch));
      if (state.current === from) state.current = to;
      if (state.branchMeta[from]) {
        state.branchMeta[to] = state.branchMeta[from];
        delete state.branchMeta[from];
      }
      return json({ ok: true, branch: to });
    }
    case "merge-base":
      return json({ ok: true, mergeBase: state.commits[state.commits.length - 1]?.sha ?? state.head });
    case "tag-create": {
      const name = String(body?.name ?? "").trim();
      if (!name) return json({ ok: false, error: "tag name is required" }, 400);
      if (!state.tags.includes(name)) state.tags.push(name);
      const ref = String(body?.ref ?? "HEAD");
      const commit = findCommit(state, ref) ?? state.commits[0];
      state.branchMeta[name] = { sha: commit.sha.slice(0, 12), ts: Math.floor(Date.now() / 1000), up: "" };
      return json({ ok: true });
    }
    case "commit-show": {
      const commit = findCommit(state, String(body?.sha ?? "HEAD"));
      if (!commit) return json({ ok: false, error: "unknown revision" }, 404);
      return json({ ok: true, ...commitInfo(commit) });
    }
    case "commit-diff": {
      const commit = findCommit(state, String(body?.sha ?? "HEAD"));
      if (!commit) return json({ ok: false, error: "unknown revision" }, 404);
      return json({ ok: true, patch: patchForCommit(commit), truncated: false });
    }
    case "stage":
      stagePaths(state, Array.isArray(body?.paths) ? body.paths.map(String) : []);
      return json({ ok: true });
    case "unstage":
      unstagePaths(state, Array.isArray(body?.paths) ? body.paths.map(String) : []);
      return json({ ok: true });
    case "discard":
      discardPaths(state, Array.isArray(body?.paths) ? body.paths.map(String) : []);
      return json({ ok: true, quarantined: [] });
    case "ignore-add":
      discardPaths(state, Array.isArray(body?.paths) ? body.paths.map(String) : []);
      return json({ ok: true });
    case "commit": {
      const message = String(body?.message ?? "").trim() || "chore: update the working tree";
      const result = commitStaged(state, message);
      return json(result);
    }
    case "plan":
      if (sub === "execute") return json({ ok: true, results: [] });
      if (sub === "rollback") return json({ ok: true });
      break;
    case "stash":
      if (sub === "list") {
        return json({
          ok: true,
          items: state.dirty.length
            ? [{ ref: "stash@{0}", sha: "b3e5f7a9c1d2e4f6a8b0c2d4e6f8a0b2c4d6e8f0", date: "2026-12-06T10:02:00+08:00", message: "WIP on main: demo worktree" }]
            : [],
        });
      }
      if (sub === "files") return json({ ok: true, tracked: state.dirty.filter((file) => file.xy !== "??").map((file) => file.path), untracked: state.dirty.filter((file) => file.xy === "??").map((file) => file.path) });
      if (sub === "push") return json({ ok: true, hadChanges: state.dirty.length > 0 });
      if (sub === "apply" || sub === "drop" || sub === "branch") return json({ ok: true });
      break;
    case "push":
    case "pull":
    case "fetch":
      return json({ ok: true, message: "static demo — no remote operations" });
    case "history":
      return json(historyRows(state, body));
    case "file-history":
      return json(fileHistoryRows(state, body));
    case "blame":
      return blamePayload(state, body);
    case "file-show": {
      const rel = String(body?.path ?? "").replace(/\\/g, "/").replace(/^\/+/, "");
      const text = await fileText(nestedRelative(state, rel));
      if (text === null) return json({ ok: false, error: "文件不存在于该版本" }, 404);
      return json({ ok: true, content: text, bytes: new TextEncoder().encode(text).length, truncated: text.length > 400_000, binary: false });
    }
    case "compare":
      return json(comparePayload(state, body));
    case "diff-file": {
      const rel = String(body?.path ?? "").replace(/\\/g, "/").replace(/^\/+/, "");
      const dirty = state.dirty.find((file) => file.path === rel);
      if (dirty) {
        const patch = await worktreePatchFor(rel, dirty.xy === "??" ? "untracked" : "modified");
        return json({ ok: true, patch: patch.patch, truncated: false, binary: false });
      }
      const commit = findCommit(state, String(body?.target ?? "HEAD")) ?? state.commits[0];
      return json({ ok: true, patch: patchForCommit(commit), truncated: false, binary: false });
    }
    case "reflog": {
      const rows = state.commits.slice(0, 8).map((commit, index) => ({
        sha: commit.sha,
        shortSha: commit.sha.slice(0, 7),
        selector: `HEAD@{${index}}`,
        action: index === 0 ? "commit" : "commit",
        subject: commit.subject,
        author: commit.author,
        date: commit.date,
      }));
      return json({ rows, nextCursor: null });
    }
    case "revert":
    case "reset-soft":
    case "cherry-pick":
      return json({ ok: true, message: "static demo — history is fixed" });
    default:
      break;
  }
  return json({ ok: false, error: `not found: git/${op}${sub ? "/" + sub : ""}` }, 404);
}

/** Folder's nested-repository scan (POST /api/extensions/aiti-folder/nested-git). */
export async function folderNestedGitRoute(request: MockRequest): Promise<Response> {
  const body = (await request.json<any>().catch(() => ({}))) ?? {};
  const repos = nestedReposFor(String(body?.dir ?? ""));
  return json({ ok: true, repos });
}

/** Exposed for tests/tour probes. */
export function demoGitFixtures() {
  return { main: mainRepoState(), nested: nestedRepoState() };
}
