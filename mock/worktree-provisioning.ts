/**
 * Worktree provisioning / base-ref / cleanup mocks.
 *
 * The real host reads aiti.yaml, moves git refs and deletes worktrees. A static
 * demo has no repository, so this module answers those endpoints with a small
 * fictional workspace under the demo HOME. Shapes mirror lib/worktree-hooks.ts,
 * lib/worktree-base-ref.ts, lib/worktree-space.ts and lib/worktree-cleanup.ts.
 */
import { json, error, type MockRequest } from "./http";
import { PROJECT_BRANCH, PROJECT_ROOT, WORKTREE_BRANCH, WORKTREE_ROOT } from "./paths";

const MIB = 1024 ** 2;
const GIB = 1024 ** 3;

const hex = (seed: string, length: number) => seed.repeat(Math.ceil(length / seed.length)).slice(0, length);
const nowIso = () => new Date().toISOString();
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

const SETUP_SCRIPT = "npm install\ncp -n .env.example .env\nnpm run setup";
const ARCHIVE_SCRIPT = "rm -rf .cache/tmp\necho archived";
const SETUP_HASH = hex("3f9a1c07b7d24e8f", 64);
const ARCHIVE_HASH = hex("7c02e9aad41b8f30", 64);

const MAIN_OID = hex("42bdae6e", 40);
const UPSTREAM_OID = hex("ade311d0", 40);

const DOCS_WORKTREE = `${PROJECT_ROOT}-worktrees/docs-refresh`;
const OLD_WORKTREE = `${PROJECT_ROOT}-worktrees/old-experiment`;

interface DemoWorktree {
  path: string;
  branch: string;
  isMain: boolean;
  bytes: number;
  entries: number;
  dirty: boolean;
  merged: boolean | null;
  savedSessions: number;
  ageDays: number;
  top: Array<{ name: string; bytes: number; entries: number }>;
}

const DEMO_WORKTREES: DemoWorktree[] = [
  {
    path: PROJECT_ROOT,
    branch: PROJECT_BRANCH,
    isMain: true,
    bytes: Math.round(5.2 * GIB),
    entries: 182_400,
    dirty: true,
    merged: false,
    savedSessions: 298,
    ageDays: 0,
    top: [
      { name: "node_modules", bytes: Math.round(3.1 * GIB), entries: 121_000 },
      { name: ".next", bytes: Math.round(1.2 * GIB), entries: 41_000 },
      { name: "public", bytes: Math.round(0.4 * GIB), entries: 8_200 },
    ],
  },
  {
    path: WORKTREE_ROOT,
    branch: WORKTREE_BRANCH,
    isMain: false,
    bytes: 84 * MIB,
    entries: 5_600,
    dirty: false,
    merged: true,
    savedSessions: 0,
    ageDays: 45,
    top: [{ name: "node_modules", bytes: 78 * MIB, entries: 5_100 }],
  },
  {
    path: DOCS_WORKTREE,
    branch: "docs/refresh",
    isMain: false,
    bytes: 51 * MIB,
    entries: 3_100,
    dirty: false,
    merged: true,
    savedSessions: 0,
    ageDays: 10,
    top: [{ name: "node_modules", bytes: 47 * MIB, entries: 2_900 }],
  },
  {
    path: OLD_WORKTREE,
    branch: "experiment/old-layout",
    isMain: false,
    bytes: 640 * MIB,
    entries: 22_000,
    dirty: true,
    merged: false,
    savedSessions: 1,
    ageDays: 63,
    top: [{ name: "node_modules", bytes: 590 * MIB, entries: 20_800 }],
  },
];

export function hooksPayload() {
  return {
    projectRoot: PROJECT_ROOT,
    config: {
      setup: { script: SETUP_SCRIPT, hash: SETUP_HASH, shell: "bash" },
      archive: { script: ARCHIVE_SCRIPT, hash: ARCHIVE_HASH, shell: "bash" },
      sharedDirectories: ["node_modules", ".cache"],
      includePaths: [".env.local", ".vscode/settings.json"],
      startupPolicy: "start-immediately",
    },
    approved: { setup: false, archive: false },
    warnings: [] as string[],
  };
}

export function baseRefPayload(branch: string) {
  if (branch === PROJECT_BRANCH) {
    return {
      branch,
      localOid: MAIN_OID,
      remoteRef: "refs/remotes/origin/main",
      remoteShort: "origin/main",
      remoteOid: UPSTREAM_OID,
      ahead: 0,
      behind: 0,
      eligible: false,
      reason: "checked_out",
      checkedOutPath: PROJECT_ROOT,
    };
  }
  return {
    branch,
    localOid: MAIN_OID,
    remoteRef: "refs/remotes/origin/main",
    remoteShort: "origin/main",
    remoteOid: UPSTREAM_OID,
    ahead: 3,
    behind: 2,
    eligible: true,
  };
}

export function spacePayload() {
  const worktrees = DEMO_WORKTREES.map((entry) => ({
    path: entry.path,
    branch: entry.branch,
    isMain: entry.isMain,
    isCurrent: entry.isMain,
    bytes: entry.bytes,
    entries: entry.entries,
    topLevel: entry.top,
    omittedTopLevelCount: 0,
    omittedTopLevelBytes: 0,
    lastCommitAt: daysAgo(entry.ageDays),
    dirty: entry.dirty,
    merged: entry.merged,
    savedSessions: entry.savedSessions,
    activeSessions: entry.isMain ? 1 : 0,
    provisioning: false,
  }));
  return {
    scannedAt: nowIso(),
    repoRoot: PROJECT_ROOT,
    totalBytes: worktrees.reduce((sum, entry) => sum + entry.bytes, 0),
    worktreeCount: worktrees.length,
    scannedWorktreeCount: worktrees.length,
    unavailableWorktreeCount: 0,
    truncated: false,
    worktrees,
  };
}

export function cleanupPlanPayload() {
  const createdAt = new Date();
  const candidates = DEMO_WORKTREES.map((entry) => {
    const holds: Array<{ code: string; count?: number; days?: number }> = [];
    if (entry.isMain) holds.push({ code: "main_worktree" });
    if (entry.dirty) holds.push({ code: "dirty" });
    if (entry.merged === false) holds.push({ code: "unmerged" });
    if (entry.savedSessions > 0) holds.push({ code: "saved_session", count: entry.savedSessions });
    if (entry.ageDays < 30) holds.push({ code: "younger_than", days: 30 });
    return {
      path: entry.path,
      branch: entry.branch,
      bytes: entry.bytes,
      eligible: holds.length === 0,
      holds,
    };
  });
  const eligible = candidates.filter((candidate) => candidate.eligible);
  return {
    id: "plan_2f6c1a3e-9b40-4d2a-8e11-7c5d9a0b1e42",
    repoRoot: PROJECT_ROOT,
    createdAt: createdAt.toISOString(),
    expiresAt: new Date(createdAt.getTime() + 30 * 60_000).toISOString(),
    rulesHash: hex("91b2c3d4", 64),
    planHash: hex("a4f8d2c1e9b7", 64),
    rules: { minAgeDays: 30, requireMerged: true, requireClean: true, includeSavedSessions: false },
    analysisScannedAt: nowIso(),
    candidates,
    eligibleCount: eligible.length,
    reclaimableBytes: eligible.reduce((sum, candidate) => sum + candidate.bytes, 0),
  };
}

export function cleanupApplyPayload(planId: string) {
  return {
    planId,
    removed: [{ path: WORKTREE_ROOT, bytes: 84 * MIB }],
    kept: [
      { path: PROJECT_ROOT, holds: [{ code: "main_worktree" }, { code: "dirty" }] },
      { path: DOCS_WORKTREE, holds: [{ code: "younger_than", days: 30 }] },
      { path: OLD_WORKTREE, holds: [{ code: "dirty" }, { code: "unmerged" }] },
    ],
    failed: [],
    reclaimedBytes: 84 * MIB,
  };
}

async function hooksRoute(request: MockRequest): Promise<Response> {
  if (request.method !== "POST") return error("Method not allowed", 405);
  return json(hooksPayload());
}

async function baseRefRoute(request: MockRequest): Promise<Response> {
  if (request.method !== "POST") return error("Method not allowed", 405);
  const body = await request.json<{ branch?: string; action?: string }>();
  const branch = typeof body.branch === "string" && body.branch ? body.branch : "fix/queue-recovery";
  if (body.action === "sync") {
    return json({
      status: "synced",
      backupBranch: `backup/${branch}-20261220-153000`,
      newOid: UPSTREAM_OID,
    });
  }
  if (body.action === "undo") return json({ status: "restored", branchOid: MAIN_OID });
  return json(baseRefPayload(branch));
}

async function spaceRoute(request: MockRequest): Promise<Response> {
  if (request.method !== "POST") return error("Method not allowed", 405);
  return json(spacePayload());
}

async function cleanupRoute(request: MockRequest, action: string | undefined): Promise<Response> {
  if (request.method !== "POST") return error("Method not allowed", 405);
  if (action === "preview") return json(cleanupPlanPayload());
  if (action === "apply") {
    const body = await request.json<{ planId?: string }>();
    if (typeof body.planId !== "string") return error("planId and planHash are required", 400);
    return json(cleanupApplyPayload(body.planId));
  }
  return error("Not found", 404);
}

/** Returns a response for the provisioning subpaths, or null for the regular worktree handler. */
export function worktreeProvisioningRoute(request: MockRequest): Promise<Response> | null {
  const action = request.segments[2];
  if (action === "hooks") return hooksRoute(request);
  if (action === "base-ref") return baseRefRoute(request);
  if (action === "space") return spaceRoute(request);
  if (action === "cleanup") return cleanupRoute(request, request.segments[3]);
  return null;
}
