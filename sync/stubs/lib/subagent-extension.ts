// Demo copy: only the type shapes the synced client graph imports plus minimal
// function stubs. The real module registers Agent tools inside the server-side
// pi runtime; the static site never runs those paths.
import type {
  ExtensionContext,
  LoadExtensionsResult,
} from "@earendil-works/pi-coding-agent";
import type { SubagentProfile, SubagentRunInfo } from "./subagents.ts";
import type { SubagentProgress } from "./subagent-progress.ts";

export interface SubagentToolDetails {
  kind: "pi-web-subagent";
  sessionId: string;
  profile: string;
  description: string;
  status: SubagentRunInfo["status"];
  runInBackground: boolean;
  createdAt: string;
  completedAt?: string;
  error?: string;
  worktreePath?: string;
  worktreeBranch?: string;
  worktreeCleanupError?: string;
}

export interface StartSubagentRequest {
  parentContext: ExtensionContext;
  parentToolCallId: string;
  profile: string;
  task: string;
  inputFiles?: string[];
  description: string;
  runInBackground?: boolean;
  model?: string;
  isolation?: "worktree";
  signal?: AbortSignal;
  onUpdate?: (run: SubagentRunInfo) => void;
}

export interface ResumeSubagentRequest {
  parentContext: ExtensionContext;
  parentToolCallId: string;
  sessionId: string;
  task: string;
  description: string;
  runInBackground?: boolean;
  signal?: AbortSignal;
  onUpdate?: (run: SubagentRunInfo) => void;
}

export interface SubagentExecution {
  run: SubagentRunInfo;
  completion: Promise<SubagentRunInfo>;
}

export interface SubagentExtensionRuntime {
  start(request: StartSubagentRequest): Promise<SubagentExecution>;
  resume(request: ResumeSubagentRequest): Promise<SubagentExecution>;
  get(sessionId: string): Promise<SubagentRunInfo | null>;
  steer(sessionId: string, message: string): Promise<void>;
  abort(sessionId: string): Promise<void>;
  notifyParent(run: SubagentRunInfo): Promise<void>;
  markResultConsumed(run: Pick<SubagentRunInfo, "sessionId" | "completedAt">): void;
  getProgress(sessionId: string, parentSessionId: string): SubagentProgress | undefined;
}

export type SubagentProfileProvider = () => readonly SubagentProfile[];
export type SubagentEnabledProvider = () => boolean;

export function subagentToolDetails(_run: SubagentRunInfo): SubagentToolDetails {
  return undefined as unknown as SubagentToolDetails;
}
export function subagentNotificationText(_run: SubagentRunInfo): string { return ""; }
export function createSubagentExtension(..._args: unknown[]): any { return null; }
export function preferPiWebSubagentExtension(base: LoadExtensionsResult): LoadExtensionsResult { return base; }
