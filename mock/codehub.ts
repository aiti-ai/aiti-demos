/**
 * aiti-codehub mock: the research hub's work-item and repository docks read
 * /providers (platform catalogue), /config (accounts + global defaults),
 * /state (favorites / recents / usage), /workitems/* and /code/*.
 *
 * A static demo has no tokens, so one fictional GitHub account is configured
 * ("octo-demo") with three repositories, a small issue set and a file tree;
 * the other eight platforms stay as unconfigured virtual accounts, exactly how
 * a fresh install lists them. Read paths replay local data; every write that
 * would hit a real forge (create MR, clone, auth test) answers demo-only.
 *
 * Shapes mirror extensions/aiti-codehub/server/routes.ts + client/src/api.ts.
 */
import type { MockRequest } from "./http";
import { error, json } from "./http";
import { demoOnlyMessage } from "./unavailable";
import { SCRATCH_ROOT } from "./paths";
import platforms from "./data/codehub-providers.json";

type Platform = {
  id: string;
  label: string;
  contract: number;
  capabilities: unknown;
  auth: Record<string, unknown>;
  defaultBaseUrl?: string;
  defaults?: { branch: string; paste: string; ai: string };
};

const DESCRIPTORS = platforms as Platform[];

const GLOBAL_CONFIG = {
  pageSize: 50,
  excludeClosed: true,
  callbackMode: "page",
  oauthCallbackBase: "http://localhost:30146",
  localRoots: [SCRATCH_ROOT],
  templates: {
    branch: "{type}_{id}",
    paste: "#{id} {type} {title}\n{description}",
    ai: "#{id} {type} {title}\n{description}",
  },
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const ago = (offsetMs: number) => Date.now() - offsetMs;
const iso = (ms: number) => new Date(ms).toISOString();

/* ── the one configured account ─────────────────────────────────────────── */

const GH_INSTANCE_ID = "github";
const GH_USER = "octo-demo";
const JOPLIN_INSTANCE_ID = "joplin";
const JOPLIN_USER = "demo-notes";
const isConfigured = (id: string) => id === GH_INSTANCE_ID || id === JOPLIN_INSTANCE_ID;

function instanceOf(platform: Platform, configured: boolean) {
  const base = {
    id: platform.id,
    platform: platform.id,
    platformLabel: platform.label,
    alias: platform.label,
    isDefault: true,
    label: platform.label,
    contract: platform.contract,
    capabilities: platform.capabilities,
    auth: platform.auth,
    defaultBaseUrl: platform.defaultBaseUrl,
    defaults: platform.defaults,
    redirectUris: {},
  };
  if (!configured) {
    return {
      ...base,
      virtual: true,
      status: {
        authType: "pat",
        configured: false,
        hasToken: false,
        hasClientSecret: false,
        needsLogin: false,
        account: null,
        orgId: "",
        baseUrl: "",
        clientId: "",
      },
    };
  }
  const joplin = platform.id === JOPLIN_INSTANCE_ID;
  return {
    ...base,
    virtual: false,
    status: {
      authType: "pat",
      configured: true,
      hasToken: true,
      hasClientSecret: false,
      needsLogin: false,
      account: joplin
        ? { username: JOPLIN_USER, displayName: "Demo notes", extra: { "Notebooks": "4", "Notes": "9" } }
        : {
          username: GH_USER,
          displayName: "Octo Demo",
          extra: { "Organizations": "demo-labs", "Token scope": "repo, read:user" },
        },
      orgId: "",
      baseUrl: joplin ? "http://127.0.0.1:41184" : "https://api.github.com",
      clientId: "",
    },
  };
}

const CONFIG_PAYLOAD = {
  ok: true,
  global: GLOBAL_CONFIG,
  settings: {
    [GH_INSTANCE_ID]: {
      authType: "pat",
      alias: "GitHub",
      aliasAuto: false,
      ghHost: "github.com",
      ghUser: GH_USER,
      hasToken: true,
      hasRefreshToken: false,
      hasClientSecret: false,
      needsLogin: false,
      account: { username: GH_USER, displayName: "Octo Demo" },
      baseUrl: "https://api.github.com",
    },
    [JOPLIN_INSTANCE_ID]: {
      authType: "pat",
      alias: "Joplin",
      aliasAuto: false,
      ghHost: "",
      ghUser: JOPLIN_USER,
      hasToken: true,
      hasRefreshToken: false,
      hasClientSecret: false,
      needsLogin: false,
      account: { username: JOPLIN_USER, displayName: "Demo notes" },
      baseUrl: "http://127.0.0.1:41184",
    },
  },
  providers: DESCRIPTORS.map((platform) => instanceOf(platform, isConfigured(platform.id))),
  instances: DESCRIPTORS.map((platform) => instanceOf(platform, isConfigured(platform.id))),
};

/* ── repositories (work-item scopes are repos on GitHub) ────────────────── */

type RepoRow = {
  id: string;
  name: string;
  path: string;
  displayPath: string;
  namespace: string;
  description: string;
  defaultBranch: string;
  cloneSsh: string;
  cloneHttp: string;
  archived: boolean;
  updatedAt: number;
};

const REPOS: RepoRow[] = [
  {
    id: "demo-labs/pi-web-demo",
    name: "pi-web-demo",
    path: "demo-labs/pi-web-demo",
    displayPath: "demo-labs/pi-web-demo",
    namespace: "demo-labs",
    description: "Demonstration workbench — sessions, extensions and docks on a recorded backend",
    defaultBranch: "main",
    cloneSsh: "git@github.com:demo-labs/pi-web-demo.git",
    cloneHttp: "https://github.com/demo-labs/pi-web-demo.git",
    archived: false,
    updatedAt: ago(42 * MINUTE),
  },
  {
    id: "demo-labs/edge-worker",
    name: "edge-worker",
    path: "demo-labs/edge-worker",
    displayPath: "demo-labs/edge-worker",
    namespace: "demo-labs",
    description: "Edge worker that serves the static demo fixtures with the right content types",
    defaultBranch: "main",
    cloneSsh: "git@github.com:demo-labs/edge-worker.git",
    cloneHttp: "https://github.com/demo-labs/edge-worker.git",
    archived: false,
    updatedAt: ago(5 * HOUR),
  },
  {
    id: "octo-demo/dotfiles",
    name: "dotfiles",
    path: "octo-demo/dotfiles",
    displayPath: "octo-demo/dotfiles",
    namespace: "octo-demo",
    description: "Shell, tmux and editor configuration",
    defaultBranch: "main",
    cloneSsh: "git@github.com:octo-demo/dotfiles.git",
    cloneHttp: "https://github.com/octo-demo/dotfiles.git",
    archived: false,
    updatedAt: ago(2 * DAY),
  },
];

const repoById = new Map(REPOS.map((repo) => [repo.id, repo]));

/* ── Joplin notes (the Web Clipper Data API, mapped by aiti-codehub-joplin) ── */

const JOPLIN_ALL = "__all__";
const JOPLIN_SCOPES = [
  { id: JOPLIN_ALL, name: "All notes" },
  { id: "nb-eng", name: "Engineering" },
  { id: "nb-eng-standup", name: "Engineering / Standup" },
  { id: "nb-reading", name: "Reading list" },
];

type NoteRow = {
  id: string;
  scopeId: string;
  title: string;
  isTodo: boolean;
  done: boolean;
  updatedAt: number;
  body: string;
};

const JOPLIN_NOTES: NoteRow[] = [
  { id: "n1a2b3c4d5", scopeId: "nb-eng-standup", title: "Standup 2026-12-18: bridge reconnect fix", isTodo: false, done: false, updatedAt: ago(25 * MINUTE), body: "Fixed the bridge reconnect loop; the session list no longer flickers on resume.\n\n- root cause: stale endpoint after reload\n- fix: re-resolve on SSE error" },
  { id: "n2b3c4d5e6", scopeId: "nb-eng-standup", title: "Review the worktree diff before merging", isTodo: true, done: false, updatedAt: ago(40 * MINUTE), body: "- [ ] read the diff\n- [ ] run the extension tests" },
  { id: "n3c4d5e6f7", scopeId: "nb-eng-standup", title: "Write down the deploy checklist", isTodo: true, done: true, updatedAt: ago(2 * HOUR), body: "Deploy checklist is in the runbook notebook." },
  { id: "n4d5e6f7a8", scopeId: "nb-eng", title: "Idea: cache the extension manifest by content hash", isTodo: false, done: false, updatedAt: ago(3 * HOUR), body: "The manifest is static per deploy; hashing the file would skip a parse on every boot." },
  { id: "n5e6f7a8b9", scopeId: "nb-eng", title: "Flaky test: terminal resize races the xterm fit", isTodo: true, done: false, updatedAt: ago(5 * HOUR), body: "The fit addon fires before the container has its final size in the headless run." },
  { id: "n6f7a8b9c0", scopeId: "nb-eng", title: "Pin the docs build to the node version in .nvmrc", isTodo: true, done: false, updatedAt: ago(1 * DAY), body: "" },
  { id: "n7a8b9c0d1", scopeId: "nb-reading", title: "Read: designing event-driven UIs", isTodo: false, done: false, updatedAt: ago(2 * DAY), body: "Notes while reading the article on event buses." },
  { id: "n8b9c0d1e2", scopeId: "nb-reading", title: "Try the SQLite WAL tuning tips", isTodo: true, done: false, updatedAt: ago(3 * DAY), body: "wal_autocheckpoint, busy_timeout, and batching writes." },
  { id: "n9c0d1e2f3", scopeId: "nb-reading", title: "Bookmark: accessibility checklist", isTodo: false, done: false, updatedAt: ago(4 * DAY), body: "Contrast, focus order, reduced motion, keyboard traps." },
];

function mapNote(row: NoteRow) {
  const scope = { kind: "project", id: row.scopeId, label: JOPLIN_SCOPES.find((s) => s.id === row.scopeId)?.name ?? row.scopeId };
  return {
    id: row.id,
    key: row.id.slice(0, 8),
    title: row.title,
    type: row.isTodo ? "todo" : "note",
    status: row.isTodo ? (row.done ? "done" : "todo") : "note",
    state: row.done ? "closed" : "open",
    tags: [],
    description: row.body,
    descriptionFormat: "markdown" as const,
    createdAt: row.updatedAt,
    updatedAt: row.updatedAt,
    webUrl: `joplin://x-callback-url/openNote?id=${encodeURIComponent(row.id)}`,
    scope,
  };
}

function joplinRows(scopeId: string, keyword: string, states: string[], excludeTerminal: boolean) {
  let rows = scopeId === JOPLIN_ALL ? JOPLIN_NOTES : JOPLIN_NOTES.filter((note) => note.scopeId === scopeId);
  if (keyword) rows = rows.filter((note) => note.title.toLowerCase().includes(keyword) || note.body.toLowerCase().includes(keyword));
  if (states.length) rows = rows.filter((note) => states.includes(note.done ? "closed" : "open"));
  else if (excludeTerminal) rows = rows.filter((note) => !note.done);
  return [...rows].sort((a, b) => b.updatedAt - a.updatedAt);
}

/* ── work items (GitHub issues) ─────────────────────────────────────────── */

type IssueRow = {
  id: string;
  number: number;
  repoId: string;
  title: string;
  state: "open" | "closed";
  tags: string[];
  assignee?: string;
  creator: string;
  body: string;
  createdAt: number;
  updatedAt: number;
};

const ISSUES: IssueRow[] = [
  {
    id: "1041",
    number: 1041,
    repoId: "demo-labs/pi-web-demo",
    title: "Sidebar loses the worktree chip after a fast project switch",
    state: "open",
    tags: ["bug", "sidebar"],
    assignee: GH_USER,
    creator: GH_USER,
    body: [
      "Switching projects twice within ~200ms leaves the worktree chip on the previous project.",
      "",
      "Steps:",
      "1. Open a session in `pi-web`.",
      "2. Switch to `pi-cwd-20260918` and immediately back.",
      "3. The chip still lists the worktree branches of the second project.",
    ].join("\n"),
    createdAt: ago(3 * DAY),
    updatedAt: ago(42 * MINUTE),
  },
  {
    id: "1038",
    number: 1038,
    repoId: "demo-labs/pi-web-demo",
    title: "Dock panels should remember their height per slot",
    state: "open",
    tags: ["enhancement", "docks"],
    assignee: GH_USER,
    creator: "octo-maintainer",
    body: "Resizing a dock panel resets the height after a reload. Persist it per (extension, slot).",
    createdAt: ago(4 * DAY),
    updatedAt: ago(6 * HOUR),
  },
  {
    id: "1032",
    number: 1032,
    repoId: "demo-labs/pi-web-demo",
    title: "Add a keyboard shortcut hint to the composer",
    state: "open",
    tags: ["enhancement", "composer"],
    creator: GH_USER,
    body: "The composer shows `⌘↵` only in the tooltip. A faint hint in the footer would make it discoverable.",
    createdAt: ago(6 * DAY),
    updatedAt: ago(20 * HOUR),
  },
  {
    id: "1024",
    number: 1024,
    repoId: "demo-labs/pi-web-demo",
    title: "Extension icons 404 when the shared library already provides the file",
    state: "closed",
    tags: ["bug", "extensions"],
    assignee: "octo-maintainer",
    creator: GH_USER,
    body: "Toolbar glyphs of extensions that reference `icons/<name>.svg` from the shared library render blank.",
    createdAt: ago(9 * DAY),
    updatedAt: ago(3 * DAY),
  },
  {
    id: "1019",
    number: 1019,
    repoId: "demo-labs/pi-web-demo",
    title: "Session list flickers while typing in the search box",
    state: "closed",
    tags: ["bug", "session-manager"],
    creator: "octo-maintainer",
    body: "Each keystroke re-fetches the list and clears the previous rows for one frame.",
    createdAt: ago(12 * DAY),
    updatedAt: ago(8 * DAY),
  },
  {
    id: "412",
    number: 412,
    repoId: "demo-labs/edge-worker",
    title: "Cache headers drift between the CDN and the origin",
    state: "open",
    tags: ["bug", "infra"],
    assignee: GH_USER,
    creator: GH_USER,
    body: "`immutable` on hashed chunks is right, but the HTML shell is cached for an hour at the edge.",
    createdAt: ago(2 * DAY),
    updatedAt: ago(5 * HOUR),
  },
  {
    id: "408",
    number: 408,
    repoId: "demo-labs/edge-worker",
    title: "Emit a JSON manifest for the demo fixtures",
    state: "open",
    tags: ["enhancement"],
    creator: "octo-maintainer",
    body: "A single manifest would let the runtime check which fixtures exist without a directory listing.",
    createdAt: ago(7 * DAY),
    updatedAt: ago(2 * DAY),
  },
  {
    id: "77",
    number: 77,
    repoId: "octo-demo/dotfiles",
    title: "Split the zsh config into modules",
    state: "open",
    tags: ["refactor"],
    assignee: GH_USER,
    creator: GH_USER,
    body: "`zshrc` is ~900 lines. Move aliases, prompt and completion into `zsh/` modules.",
    createdAt: ago(15 * DAY),
    updatedAt: ago(2 * DAY),
  },
  {
    id: "64",
    number: 64,
    repoId: "octo-demo/dotfiles",
    title: "Add a tmux session picker script",
    state: "closed",
    tags: ["enhancement"],
    creator: GH_USER,
    body: "A `tmux-fzf` wrapper that lists sessions with the working directory.",
    createdAt: ago(30 * DAY),
    updatedAt: ago(21 * DAY),
  },
];

function mapIssue(row: IssueRow) {
  const repo = repoById.get(row.repoId);
  const scope = { kind: "repo", id: row.repoId, label: repo?.displayPath ?? row.repoId };
  return {
    id: row.id,
    key: String(row.number),
    number: row.number,
    title: row.title,
    type: "Issue",
    status: row.state,
    state: row.state,
    assignee: row.assignee,
    creator: row.creator,
    tags: row.tags,
    description: row.body,
    descriptionFormat: "markdown" as const,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    scope,
  };
}

const COMMENTS: Record<string, Array<{ id: string; author: string; body: string; createdAt: number }>> = {
  "1041": [
    {
      id: "c-1041-1",
      author: "octo-maintainer",
      body: "Reproduced — the chip reads the cached project list before the switch settles. Guard on the request's project id.",
      createdAt: ago(2 * HOUR),
    },
  ],
  "1038": [
    {
      id: "c-1038-1",
      author: GH_USER,
      body: "Storage key: `pi:ext-dock-height:<extId>:<slot>`. Reset button in the ⋮ menu.",
      createdAt: ago(5 * HOUR),
    },
  ],
  "1024": [
    {
      id: "c-1024-1",
      author: "octo-maintainer",
      body: "Fixed by materializing the shared icon library into each extension tree at build time.",
      createdAt: ago(3 * DAY),
    },
  ],
};

/* ── pull requests & discussions (capability-gated tabs in the repo workspace) ── */

const PR_SCOPE = { kind: "repo", id: "demo-labs/pi-web-demo", label: "demo-labs/pi-web-demo" };

const PULL_REQUESTS = [
  {
    id: "pr-1044", key: "1044", number: 1044,
    title: "feat(session): per-session timer chip",
    type: "PullRequest", state: "open", status: "open",
    pr: { sourceBranch: "feat/session-timer", targetBranch: "main", draft: false },
    creator: "octo-maintainer",
    tags: [],
    description: "Adds the per-session timer chip behind `feature.sessionTimer`. Ships the store slice and the composer affordance; docs follow in a separate pass.",
    descriptionFormat: "markdown" as const,
    createdAt: ago(2 * DAY), updatedAt: ago(3 * HOUR), scope: PR_SCOPE,
  },
  {
    id: "pr-1039", key: "1039", number: 1039,
    title: "release: v0.19.0",
    type: "PullRequest", state: "closed", status: "merged",
    pr: { sourceBranch: "release/v0.19", targetBranch: "main", merged: true },
    creator: "octo-maintainer",
    tags: ["release"],
    description: "Version bump, changelog and the fixture layout docs recorded for the 0.19 cut.",
    descriptionFormat: "markdown" as const,
    createdAt: ago(4 * DAY), updatedAt: ago(2 * DAY), scope: PR_SCOPE,
  },
  {
    id: "pr-1035", key: "1035", number: 1035,
    title: "draft(docs): fixture layout guide",
    type: "PullRequest", state: "open", status: "draft",
    pr: { sourceBranch: "docs/fixture-layout", targetBranch: "main", draft: true },
    creator: GH_USER,
    tags: ["docs"],
    description: "Work in progress: where fixtures live, how shards are cut, and how to regenerate them.",
    descriptionFormat: "markdown" as const,
    createdAt: ago(26 * HOUR), updatedAt: ago(9 * HOUR), scope: PR_SCOPE,
  },
];

const DISCUSSION_CATEGORIES = [
  { id: "general", name: "General" },
  { id: "ideas", name: "Ideas" },
  { id: "q-a", name: "Q&A" },
];

const DISCUSSIONS = [
  {
    id: "disc-12", key: "12", number: 12,
    title: "Ideas: pin a repo workspace per session",
    type: "Discussion", state: "open", status: "open",
    creator: "octo-maintainer",
    tags: ["Ideas"],
    description: "Remembering the last repo per provider is nice; would a per-session pin be even better? Curious how often people switch between two repos in one sitting.",
    descriptionFormat: "markdown" as const,
    createdAt: ago(3 * DAY), updatedAt: ago(30 * HOUR), scope: PR_SCOPE,
  },
  {
    id: "disc-9", key: "9", number: 9,
    title: "Q&A: does the Local tab need the git-ops engine?",
    type: "Discussion", state: "open", status: "answered",
    creator: GH_USER,
    tags: ["Q&A"],
    description: "The Local tab reads branch / dirty files through aiti-git-ops — is that engine required, or does it degrade gracefully without it?",
    descriptionFormat: "markdown" as const,
    createdAt: ago(6 * DAY), updatedAt: ago(5 * DAY), scope: PR_SCOPE,
  },
];

const codehubItemById = (id: string) =>
  PULL_REQUESTS.find((row) => row.id === id) ?? DISCUSSIONS.find((row) => row.id === id) ?? null;

/* ── repository files (a small, plausible tree) ─────────────────────────── */

const TREE: Record<string, Array<{ name: string; path: string; type: "file" | "dir"; size?: number }>> = {
  "": [
    { name: "app", path: "app", type: "dir" },
    { name: "components", path: "components", type: "dir" },
    { name: "docs", path: "docs", type: "dir" },
    { name: "lib", path: "lib", type: "dir" },
    { name: "README.md", path: "README.md", type: "file", size: 1240 },
    { name: "package.json", path: "package.json", type: "file", size: 980 },
  ],
  app: [
    { name: "layout.tsx", path: "app/layout.tsx", type: "file", size: 2210 },
    { name: "page.tsx", path: "app/page.tsx", type: "file", size: 640 },
  ],
  components: [
    { name: "AppShell.tsx", path: "components/AppShell.tsx", type: "file", size: 48400 },
    { name: "ExtSlots.tsx", path: "components/ExtSlots.tsx", type: "file", size: 12600 },
  ],
  docs: [{ name: "architecture.md", path: "docs/architecture.md", type: "file", size: 3100 }],
  lib: [
    { name: "api.ts", path: "lib/api.ts", type: "file", size: 8600 },
    { name: "ext-ui-store.ts", path: "lib/ext-ui-store.ts", type: "file", size: 15400 },
  ],
};

const FILES: Record<string, string> = {
  "README.md": [
    "# pi-web-demo",
    "",
    "Demonstration workbench for the AITI Web extension host.",
    "",
    "```bash",
    "npm ci",
    "npm run dev      # recorded backend on :30146",
    "npm run build    # static export in out/",
    "```",
    "",
    "Debuggable in the browser; every `/api/*` response is replayed from fixtures.",
  ].join("\n"),
  "package.json": [
    "{",
    '  "name": "pi-web-demo",',
    '  "version": "0.19.0",',
    '  "private": true,',
    '  "scripts": {',
    '    "dev": "next dev -p 30146",',
    '    "build": "next build"',
    "  },",
    '  "dependencies": {',
    '    "next": "16.3.6",',
    '    "react": "19.2.0"',
    "  }",
    "}",
  ].join("\n"),
  "app/page.tsx": [
    'import { DemoRoot } from "./DemoRoot";',
    "",
    "export default function Page() {",
    "  return <DemoRoot />;",
    "}",
  ].join("\n"),
  "app/layout.tsx": [
    'import "./globals.css";',
    "",
    "export const metadata = { title: 'Pi Web · aiti-ai demo (mock data)' };",
    "",
    "export default function RootLayout({ children }: { children: React.ReactNode }) {",
    "  return (",
    '    <html lang="en">',
    "      <body>{children}</body>",
    "    </html>",
    "  );",
    "}",
  ].join("\n"),
  "components/AppShell.tsx": [
    "/** Top bar, sidebar, chat column and the right panel. */",
    'import { useExtSlotItems } from "@/lib/ext-ui-store";',
    "",
    "export function AppShell() {",
    "  const toolbarExtItems = useExtSlotItems(\"toolbar\");",
    "  return <main data-toolbar={toolbarExtItems.length} />;",
    "}",
  ].join("\n"),
  "components/ExtSlots.tsx": [
    "/** Slot renderer: declarative items first, registered items override by (extId,id). */",
    "export function ExtSlot({ slot }: { slot: string }) {",
    '  return <div data-ext-slot={slot} />;',
    "}",
  ].join("\n"),
  "lib/api.ts": [
    "export async function apiGet<T>(path: string): Promise<T> {",
    "  const res = await fetch(`/api${path}`, { cache: \"no-store\" });",
    "  if (!res.ok) throw new Error(`HTTP ${res.status}`);",
    "  return res.json() as Promise<T>;",
    "}",
  ].join("\n"),
  "lib/ext-ui-store.ts": [
    "/**\n * Extension UI store: slot items registered by client bundles survive HMR\n * because the store lives on globalThis.\n */",
    "type Item = { id: string; extId?: string; render?: unknown };",
    "const store: Record<string, Item[]> = {};",
    "",
    "export function registerItems(slot: string, items: Item[]): void {",
    "  store[slot] = [...(store[slot] ?? []), ...items];",
    "}",
  ].join("\n"),
  "docs/architecture.md": [
    "# Architecture",
    "",
    "The demo is the real workbench UI over a recorded backend.",
    "",
    "| Layer | Source |",
    "|---|---|",
    "| UI | aiti-ai `components/` |",
    "| Extension host | real registry + client loader |",
    "| `/api/*` | in-page mocks |",
  ].join("\n"),
};

/* ── branches, commits ──────────────────────────────────────────────────── */

const BRANCHES = [
  {
    name: "main",
    default: true,
    protected: true,
    commit: { id: "9f2c1a7", shortId: "9f2c1a7", title: "docs: record the fixture layout", author: "Octo Demo", date: iso(ago(42 * MINUTE)) },
  },
  {
    name: "feat/session-timer",
    default: false,
    protected: false,
    commit: { id: "3d8e5b0", shortId: "3d8e5b0", title: "feat(session): per-session timer chip", author: "Octo Demo", date: iso(ago(2 * DAY)) },
  },
  {
    name: "release/v0.19",
    default: false,
    protected: true,
    commit: { id: "b41a9e2", shortId: "b41a9e2", title: "release: v0.19.0", author: "octo-maintainer", date: iso(ago(6 * DAY)) },
  },
];

const COMMITS = [
  {
    sha: "9f2c1a7d4b8e2f6a0c3d5e7f9a1b3c5d7e9f1a3b",
    shortSha: "9f2c1a7",
    title: "docs: record the fixture layout",
    message: "docs: record the fixture layout\n\nOne table row per layer so the audience can tell real UI from replayed data.",
    author: "Octo Demo",
    date: iso(ago(42 * MINUTE)),
    stats: { additions: 18, deletions: 2, total: 20 },
  },
  {
    sha: "5b7d9f1a3c5e7b9d1f3a5c7e9b1d3f5a7c9e1b3d",
    shortSha: "5b7d9f1",
    title: "fix(docks): persist panel height per slot",
    message: "fix(docks): persist panel height per slot\n\nHeight now survives a reload; the ⋮ menu resets it.",
    author: "Octo Demo",
    date: iso(ago(6 * HOUR)),
    stats: { additions: 64, deletions: 12, total: 76 },
  },
  {
    sha: "c3e5a7b9d1f3e5a7c9b1d3f5e7a9c1b3d5f7e9a1",
    shortSha: "c3e5a7b",
    title: "feat(sidebar): worktree chip seeds on the first frame",
    message: "feat(sidebar): worktree chip seeds on the first frame\n\nAvoids a native-sidebar flash while the takeover bundle is in flight.",
    author: "octo-maintainer",
    date: iso(ago(2 * DAY)),
    stats: { additions: 121, deletions: 47, total: 168 },
  },
];

/** One file inside a demo commit (patch optional, like a binary/large change). */
type CommitFileRow = {
  path: string;
  status: "added" | "modified" | "deleted";
  additions: number;
  deletions: number;
  patch?: string;
};

const COMMIT_FILES: CommitFileRow[] = [
  {
    path: "docs/architecture.md",
    status: "modified" as const,
    additions: 18,
    deletions: 2,
    patch: [
      "@@ -1,6 +1,12 @@",
      " # Architecture",
      " ",
      "-The demo is the real UI over a mock backend.",
      "+The demo is the real workbench UI over a recorded backend.",
      "+",
      "+| Layer | Source |",
      "+|---|---|",
      "+| UI | aiti-ai `components/` |",
      "+| Extension host | real registry + client loader |",
    ].join("\n"),
  },
];

/* ── request helpers ────────────────────────────────────────────────────── */

function pageOf<T>(items: T[], request: MockRequest, defaultSize = 50) {
  const page = Number(request.query("page") ?? 1) || 1;
  const pageSize = Number(request.query("pageSize") ?? defaultSize) || defaultSize;
  const start = (page - 1) * pageSize;
  return {
    ok: true,
    items: items.slice(start, start + pageSize),
    page,
    pageSize,
    total: items.length,
    hasMore: start + pageSize < items.length,
  };
}

function listOf(value: string | null): string[] {
  return (value ?? "").split(",").map((part) => part.trim()).filter(Boolean);
}

function repoRefRow(repoId: string) {
  return REPOS.find((repo) => repo.id === repoId) ?? null;
}

function jsonBody(request: MockRequest): Promise<Record<string, unknown>> {
  return request.json<Record<string, unknown>>().catch(() => ({}));
}

const STATE: {
  favorites: Record<string, { projects: string[]; repos: string[]; branches: string[] }>;
  recents: Array<Record<string, unknown>>;
  usage: Record<string, { sentToAIAt?: number; pastedAt?: number; branch?: string; branchAt?: number }>;
} = {
  favorites: { [GH_INSTANCE_ID]: { projects: [], repos: ["demo-labs/pi-web-demo"], branches: ["feat/session-timer"] } },
  recents: [
    {
      provider: GH_INSTANCE_ID,
      kind: "workitem",
      id: "1041",
      label: "#1041 Sidebar loses the worktree chip after a fast project switch",
      sub: "demo-labs/pi-web-demo",
      scopeKind: "repo",
      scopeId: "demo-labs/pi-web-demo",
      at: ago(50 * MINUTE),
      count: 4,
      score: 91,
    },
    {
      provider: GH_INSTANCE_ID,
      kind: "repo",
      id: "demo-labs/edge-worker",
      label: "demo-labs/edge-worker",
      sub: "demo-labs",
      at: ago(5 * HOUR),
      count: 2,
      score: 46,
    },
  ],
  usage: {
    "github:1041": { sentToAIAt: ago(55 * MINUTE), pastedAt: ago(58 * MINUTE) },
    "github:1038": { branch: "feat/session-timer", branchAt: ago(6 * HOUR) },
  },
};

/* ── router ─────────────────────────────────────────────────────────────── */

const DEFAULT_COMMIT_RULE = {
  enabled: false,
  mode: "off",
  template: "{type} {ref}: {title}",
  layout: "auto",
  pattern: "",
  skipSources: [] as string[],
  requireNeedsSession: false,
};

const commitRules = new Map<string, { scope: string; kind: string; rule: Record<string, unknown> }>();
const sessionBindings = new Map<string, { sessionId: string; cwd: string; items: Array<Record<string, unknown>>; repos: string[]; updatedAt: number }>();

function commitRuleFor(scope: string): { scope: string; kind: string; rule: Record<string, unknown> } {
  const existing = commitRules.get(scope);
  if (existing) return existing;
  const row = { scope, kind: "repo", rule: { ...DEFAULT_COMMIT_RULE } };
  commitRules.set(scope, row);
  return row;
}

function bindingFor(sessionId: string, cwd = ""): { sessionId: string; cwd: string; items: Array<Record<string, unknown>>; repos: string[]; updatedAt: number } {
  let row = sessionBindings.get(sessionId);
  if (!row) {
    row = { sessionId, cwd, items: [], repos: cwd ? [cwd] : [], updatedAt: Date.now() };
    sessionBindings.set(sessionId, row);
  }
  if (cwd && !row.cwd) row.cwd = cwd;
  return row;
}

function resolveRuleFor(cwd: string, sessionId: string) {
  const rule = commitRuleFor(cwd || "demo").rule;
  const binding = sessionId ? bindingFor(sessionId, cwd) : null;
  return {
    repoKey: cwd || "demo-labs/pi-web-demo",
    resolvedFrom: "repo",
    chain: cwd ? [cwd] : [],
    kind: "repo",
    rule,
    items: binding?.items ?? [],
    hasSession: !!sessionId,
  };
}

export async function codehubRoute(request: MockRequest): Promise<Response> {
  const seg = request.segments; // api / extensions / aiti-codehub / <head> / <sub> / <leaf>
  const head = seg[3] ?? "";
  const sub = seg[4] ?? "";
  const leaf = seg[5] ?? "";
  const method = request.method;

  /* ── commit policy / session work-item binding (used by the folder commit dialog and rule panel) ── */
  if (head === "session-workitems") {
    if (method === "GET") {
      const sessionId = request.query("sessionId") ?? "";
      if (!sessionId) return json({ ok: false, error: "sessionId is required" }, 400);
      return json({ ok: true, binding: bindingFor(sessionId) });
    }
    if (method === "POST") {
      const body = await jsonBody(request);
      const sessionId = String(body.sessionId ?? "");
      if (!sessionId) return json({ ok: false, error: "sessionId is required" }, 400);
      const binding = bindingFor(sessionId, String(body.cwd ?? ""));
      if (Array.isArray(body.add)) {
        for (const raw of body.add) {
          if (!raw || typeof raw !== "object") continue;
          const item = raw as Record<string, unknown>;
          const key = String(item.key ?? item.id ?? "");
          if (!key) continue;
          const ref = `#${key}`;
          if (!binding.items.some((it) => it.ref === ref)) {
            binding.items.push({
              ref,
              key,
              title: String(item.title ?? ""),
              type: item.type ? String(item.type) : undefined,
              status: item.status ? String(item.status) : undefined,
              provider: item.provider ? String(item.provider) : undefined,
              url: item.url ? String(item.url) : undefined,
              scope: item.scope,
              boundAt: Date.now(),
            });
          }
        }
      }
      if (Array.isArray(body.remove)) {
        const remove = new Set(body.remove.map(String));
        binding.items = binding.items.filter((it) => !remove.has(String(it.ref)) && !remove.has(String(it.key ?? "")));
      }
      if (Array.isArray(body.order)) {
        const order = body.order.map(String);
        binding.items.sort((a, b) => {
          const ai = order.indexOf(String(a.ref));
          const bi = order.indexOf(String(b.ref));
          return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
        });
      }
      if (body.touchRepo && !binding.repos.includes(String(body.touchRepo))) binding.repos.push(String(body.touchRepo));
      binding.updatedAt = Date.now();
      return json({ ok: true, binding });
    }
  }

  if (head === "commit-rule") {
    const scope = request.query("scope") ?? "";
    if (method === "GET" && request.query("list") === "1") {
      if (!commitRules.has(scope || "demo")) commitRuleFor(scope || "demo");
      return json({ ok: true, rules: [...commitRules.values()] });
    }
    if (method === "GET") {
      if (!scope) return json({ ok: false, error: "scope is required" }, 400);
      return json({ ok: true, rule: commitRuleFor(scope) });
    }
    if (method === "POST") {
      const body = await jsonBody(request);
      const scopeKey = String(body.scope ?? "");
      if (!scopeKey) return json({ ok: false, error: "scope is required" }, 400);
      const existing = commitRuleFor(scopeKey);
      const nextRule = body.rule && typeof body.rule === "object" ? body.rule as Record<string, unknown> : {};
      const saved = { scope: scopeKey, kind: body.kind === "meta" || body.kind === "workspace" ? String(body.kind) : existing.kind, rule: { ...existing.rule, ...nextRule } };
      commitRules.set(scopeKey, saved);
      return json({ ok: true, rule: saved });
    }
    if (method === "DELETE") {
      return json({ ok: true, removed: !!commitRules.delete(scope) });
    }
  }

  if (head === "commit-policy" && method === "POST") {
    const body = await jsonBody(request);
    const action = String(body.action ?? sub ?? "");
    const cwd = String(body.cwd ?? "");
    const sessionId = String(body.sessionId ?? "");
    if (action === "resolve") return json({ ok: true, resolved: resolveRuleFor(cwd, sessionId) });
    if (action === "prepare") {
      const resolved = resolveRuleFor(cwd, sessionId);
      return json({ ok: true, result: { changed: false, message: String(body.message ?? ""), items: resolved.items, rule: resolved.rule } });
    }
    if (action === "validate") return json({ ok: true, result: { blocked: false, reason: "", items: sessionId ? bindingFor(sessionId).items : [] } });
    if (action === "preview") return json({ ok: true, result: { message: String(body.message ?? ""), valid: true, layout: "auto" } });
    if (action === "get-rule") return json({ ok: true, rule: commitRuleFor(String(body.scope ?? cwd ?? "demo")) });
    if (action === "set-rule") {
      const scope = String(body.scope ?? cwd ?? "demo");
      const existing = commitRuleFor(scope);
      const nextRule = body.rule && typeof body.rule === "object" ? body.rule as Record<string, unknown> : {};
      const saved = { ...existing, rule: { ...existing.rule, ...nextRule } };
      commitRules.set(scope, saved);
      return json({ ok: true, rule: saved });
    }
    return json({ ok: false, error: `unknown commit-policy action: ${action}` }, 404);
  }

  if (head === "commit-prepare" && method === "POST") {
    const body = await jsonBody(request);
    const resolved = resolveRuleFor(String(body.cwd ?? ""), String(body.sessionId ?? ""));
    return json({ ok: true, result: { changed: false, message: String(body.message ?? ""), items: resolved.items, rule: resolved.rule } });
  }
  if (head === "commit-validate" && method === "POST") {
    const body = await jsonBody(request);
    const items = body.sessionId ? bindingFor(String(body.sessionId)).items : [];
    return json({ ok: true, result: { blocked: false, reason: "", items } });
  }
  if (head === "commit-preview" && method === "POST") {
    const body = await jsonBody(request);
    return json({ ok: true, result: { message: String(body.message ?? ""), valid: true, layout: "auto" } });
  }
  if (head === "project-settings" && method === "POST") {
    const body = await jsonBody(request);
    const cwd = String(body.cwd ?? "");
    const sessionId = String(body.sessionId ?? "");
    const resolved = resolveRuleFor(cwd, sessionId);
    const binding = sessionId ? bindingFor(sessionId, cwd) : null;
    return json({
      ok: true,
      cwd,
      repoKey: resolved.repoKey,
      watch: { available: false, reason: demoOnlyMessage(), repos: [] },
      hooks: [],
      rule: { resolvedFrom: resolved.resolvedFrom, chain: resolved.chain, kind: resolved.kind, rule: resolved.rule },
      pending: [],
      session: sessionId ? { sessionId, items: binding?.items ?? [], repos: binding?.repos ?? [] } : null,
      hasSession: !!sessionId,
    });
  }
  if (head === "note" && method === "POST") {
    const body = await jsonBody(request);
    const id = String(body.id ?? "note").replace(/[^a-zA-Z0-9._-]/g, "-");
    return json({ ok: true, relPath: `notes/demo-${id}.md`, path: `${String(body.cwd ?? "demo")}/notes/demo-${id}.md` });
  }

  if (method === "GET" && head === "providers") return json({ ok: true, providers: DESCRIPTORS });
  if (method === "GET" && head === "config") return json(CONFIG_PAYLOAD);
  if (method === "GET" && head === "state" && !sub) return json({ ok: true, ...STATE });
  if (method === "POST" && head === "state" && sub === "favorite") return json({ ok: true, active: true });
  if (method === "POST" && head === "state" && sub === "usage") return json({ ok: true, usage: STATE.usage["github:1041"] });
  if (method === "POST" && head === "state" && sub === "recent") return json({ ok: true, recents: STATE.recents });

  if (head === "workitems") {
    const provider = request.query("provider") ?? GH_INSTANCE_ID;
    if (method === "GET" && sub === "scopes") {
      const q = (request.query("q") ?? "").trim().toLowerCase();
      if (provider === JOPLIN_INSTANCE_ID) {
        const rows = JOPLIN_SCOPES.filter((scope) => !q || scope.name.toLowerCase().includes(q));
        return json(pageOf(rows, request, 100));
      }
      const rows = REPOS.filter((repo) => !q || repo.description.toLowerCase().includes(q) || repo.path.toLowerCase().includes(q));
      return json(pageOf(rows, request, 100));
    }
    if (method === "POST" && sub === "counts") {
      const body = await jsonBody(request);
      const scopes = Array.isArray(body.scopes) ? (body.scopes as Array<Record<string, unknown>>) : [];
      const counts: Record<string, unknown> = {};
      for (const scope of scopes) {
        const id = String(scope.scopeId ?? scope.id ?? "");
        if (!id) continue;
        if (String(body.provider ?? "") === JOPLIN_INSTANCE_ID) {
          const open = joplinRows(id, "", [], true).length;
          counts[id] = { open, changed: id === "nb-eng-standup" ? 1 : 0, seenAt: null };
          continue;
        }
        const open = ISSUES.filter((issue) => issue.repoId === id && issue.state === "open").length;
        counts[id] = { open, changed: id === "demo-labs/pi-web-demo" ? 2 : 0, seenAt: null };
      }
      return json({ ok: true, counts, partial: false });
    }
    if (method === "POST" && sub === "seen") {
      const body = await jsonBody(request);
      return json({ ok: true, seen: { scopeId: String(body.scopeId ?? ""), scopeKind: "repo", seenAt: Date.now() } });
    }
    if (method === "GET" && sub && leaf === "comments") {
      return json({ ok: true, comments: COMMENTS[sub] ?? [] });
    }
    if (method === "GET" && sub) {
      if (provider === JOPLIN_INSTANCE_ID) {
        const note = JOPLIN_NOTES.find((row) => row.id === sub);
        if (!note) return json({ ok: false, code: "not_found", error: `No note ${sub} in this demo` }, 404);
        return json({ ok: true, item: mapNote(note), usage: {} });
      }
      const issue = ISSUES.find((row) => row.id === sub);
      if (!issue) {
        const extra = codehubItemById(sub);
        if (extra) return json({ ok: true, item: extra, usage: {} });
        return json({ ok: false, code: "not_found", error: `No issue ${sub} in this demo` }, 404);
      }
      return json({ ok: true, item: mapIssue(issue), usage: STATE.usage[`github:${sub}`] ?? {} });
    }
    if (method === "GET" && !sub) {
      const scopeId = request.query("scopeId") ?? (provider === JOPLIN_INSTANCE_ID ? JOPLIN_ALL : "demo-labs/pi-web-demo");
      const keyword = (request.query("keyword") ?? "").trim().toLowerCase();
      const states = listOf(request.query("states"));
      if (provider === JOPLIN_INSTANCE_ID) {
        const rows = joplinRows(scopeId, keyword, states, request.query("excludeTerminal") === "1");
        const page = pageOf(rows, request, 50);
        return json({ ...page, items: page.items.map(mapNote) });
      }
      const labels = listOf(request.query("labels"));
      const assignee = request.query("assignee") ?? "";
      const excludeTerminal = request.query("excludeTerminal") === "1";
      let rows = ISSUES.filter((issue) => issue.repoId === scopeId);
      if (keyword) rows = rows.filter((issue) => issue.title.toLowerCase().includes(keyword) || issue.body.toLowerCase().includes(keyword) || String(issue.number).includes(keyword));
      const wantedStates = states.length ? states : excludeTerminal ? ["open"] : [];
      if (wantedStates.length) rows = rows.filter((issue) => wantedStates.includes(issue.state));
      if (labels.length) rows = rows.filter((issue) => labels.every((label) => issue.tags.includes(label)));
      if (assignee) rows = rows.filter((issue) => issue.assignee === assignee);
      rows = [...rows].sort((a, b) => b.updatedAt - a.updatedAt);
      const page = pageOf(rows, request, 50);
      return json({ ...page, items: page.items.map(mapIssue) });
    }
  }

  if (method === "GET" && head === "pullrequests") {
    const state = request.query("state") ?? "open";
    let rows = PULL_REQUESTS;
    if (state === "open") rows = rows.filter((pr) => pr.state === "open");
    if (state === "closed") rows = rows.filter((pr) => pr.state === "closed");
    rows = [...rows].sort((a, b) => b.updatedAt - a.updatedAt);
    return json(pageOf(rows, request, 50));
  }

  if (head === "discussions") {
    if (method === "GET" && sub === "categories") return json({ ok: true, categories: DISCUSSION_CATEGORIES });
    if (method === "GET" && !sub) return json(pageOf([...DISCUSSIONS].sort((a, b) => b.updatedAt - a.updatedAt), request, 50));
    if (method === "GET" && sub) {
      const row = DISCUSSIONS.find((d) => d.id === sub);
      return row ? json({ ok: true, item: row, usage: {} }) : json({ ok: false, code: "not_found", error: `No discussion ${sub} in this demo` }, 404);
    }
  }

  if (head === "code") {
    if (method === "GET" && sub === "namespaces") {
      const namespaces = [
        { id: "demo-labs", name: "demo-labs", path: "demo-labs", kind: "org" },
        { id: GH_USER, name: GH_USER, path: GH_USER, kind: "user" },
      ];
      return json(pageOf(namespaces, request, 100));
    }
    if (method === "GET" && sub === "repos") {
      const ns = request.query("ns") ?? "";
      const view = request.query("view") ?? "mine";
      const q = (request.query("q") ?? "").trim().toLowerCase();
      let rows = REPOS.filter((repo) => (ns ? repo.namespace === ns : true));
      if (view === "starred") rows = rows.filter((repo) => STATE.favorites[GH_INSTANCE_ID].repos.includes(repo.id));
      if (view === "forks") rows = [];
      if (q) rows = rows.filter((repo) => repo.path.toLowerCase().includes(q) || repo.description.toLowerCase().includes(q));
      return json(pageOf(rows, request, 50));
    }
    if (method === "GET" && sub === "search") {
      const q = (request.query("q") ?? "").trim().toLowerCase();
      const rows = q ? REPOS.filter((repo) => repo.path.toLowerCase().includes(q) || repo.description.toLowerCase().includes(q)) : [];
      return json(pageOf(rows, request, 30));
    }
    if (method === "GET" && sub === "branches") {
      const repoId = request.query("repoId") ?? "";
      const q = (request.query("q") ?? "").trim().toLowerCase();
      const rows = repoId ? BRANCHES.filter((branch) => !q || branch.name.toLowerCase().includes(q)) : [];
      return json(pageOf(rows, request, 100));
    }
    if (method === "GET" && sub === "repo") {
      const id = request.query("id") ?? "";
      const repo = repoRefRow(id);
      return repo ? json({ ok: true, repo }) : json({ ok: false, error: "unknown repo" }, 404);
    }
    if (method === "POST" && sub === "tree") {
      const body = await jsonBody(request);
      const path = String(body.path ?? "").replace(/^\/+|\/+$/g, "");
      const entries = TREE[path];
      if (!entries) return json({ ok: false, code: "not_found", error: `No directory /${path} in the demo repository` }, 404);
      return json({ ok: true, entries: entries.map((entry) => ({ ...entry, sha: "f00dbabe" })) });
    }
    if (method === "POST" && sub === "file") {
      const body = await jsonBody(request);
      const path = String(body.path ?? "").replace(/^\/+/, "");
      const text = FILES[path];
      if (text === undefined) return json({ ok: false, code: "not_found", error: `No file ${path} in the demo repository` }, 404);
      return json({ ok: true, kind: "text", text, size: text.length, path, truncated: false });
    }
    if (method === "POST" && sub === "commits") {
      const body = await jsonBody(request);
      const pageSize = Number(body.pageSize ?? 30) || 30;
      const pageNo = Number(body.page ?? 1) || 1;
      const start = (pageNo - 1) * pageSize;
      return json({ ok: true, items: COMMITS.slice(start, start + pageSize), page: pageNo, pageSize, total: COMMITS.length, hasMore: false });
    }
    if (method === "POST" && sub === "commit") {
      const body = await jsonBody(request);
      const sha = String(body.sha ?? "");
      const row = COMMITS.find((commit) => commit.sha === sha || commit.shortSha === sha);
      if (!row) return json({ ok: false, code: "not_found", error: `No commit ${sha} in the demo repository` }, 404);
      return json({ ok: true, commit: { ...row, files: COMMIT_FILE_BY_SHA[row.shortSha] ?? COMMIT_FILES } });
    }
    if (method === "POST" && sub === "blob-ticket") {
      return json({ ok: false, error: demoOnlyMessage() }, 200);
    }
    if (method === "POST" && sub === "local") {
      const body = await jsonBody(request);
      const cwd = String(body.cwd ?? "");
      return json({ ok: true, found: cwd.length > 0, path: cwd.length > 0 ? `${SCRATCH_ROOT}/pi-web-demo` : undefined, remote: "git@github.com:demo-labs/pi-web-demo.git" });
    }
  }

  if (method === "GET" && (head === "gh" || head === "oauth" || head === "instances")) {
    return json({ ok: false, error: demoOnlyMessage() }, 200);
  }
  if (method === "POST") return json({ ok: false, error: demoOnlyMessage() }, 200);
  return error(`Not found: ${request.path}`, 404);
}

const COMMIT_FILE_BY_SHA: Record<string, CommitFileRow[]> = {
  "9f2c1a7": COMMIT_FILES,
  "5b7d9f1": [
    {
      path: "lib/ext-ui-store.ts",
      status: "modified",
      additions: 42,
      deletions: 8,
      patch: [
        "@@ -410,6 +410,14 @@",
        " export function getExtUiItems(slot: ExtSlotName) {",
        "   const store = getStore();",
        "+  // Dock height survives a reload: persist per (extId, slot).",
        "+  const heights = readDockHeights();",
        "+  for (const item of store.items[slot] ?? []) {",
        "+    if (item.extId && heights[`${item.extId}:${slot}`]) {",
        "+      item.meta = { ...item.meta, height: heights[`${item.extId}:${slot}`] };",
        "+    }",
        "+  }",
        "   return store.items[slot] ?? [];",
        " }",
      ].join("\n"),
    },
    { path: "components/AppShell.tsx", status: "modified", additions: 22, deletions: 4 },
  ],
  "c3e5a7b": [
    {
      path: "components/AppShell.tsx",
      status: "modified",
      additions: 96,
      deletions: 41,
      patch: [
        "@@ -3560,10 +3560,22 @@",
        "   const toolbarExtItems = useExtSlotItems(\"toolbar\");",
        "+  // Seed the worktree chip before the takeover bundle lands, so the",
        "+  // native sidebar never flashes in between.",
        "+  const worktreeSeed = useMemo(() => readWorktreeSeed(cwd), [cwd]);",
        "   return (",
        "     <header>",
        "       <WorktreeChip seed={worktreeSeed} />",
      ].join("\n"),
    },
    { path: "lib/api.ts", status: "modified", additions: 25, deletions: 6 },
  ],
};
