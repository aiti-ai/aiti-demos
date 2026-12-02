/**
 * aiti-helper mock: the toolbox help-points tab reads
 * /api/extensions/aiti-helper/helpers (the host aggregates every extension's
 * declared ai.skills). The recording never captured that route, so answer with
 * canned demo-labs help points in the real payload shape
 * (aiti-helper/index.ts GET /helpers → { ok, helpers: Helper[] }).
 */
import type { MockRequest } from "./http";
import { demoOnlyMessage } from "./unavailable";
import { error, json } from "./http";

type Helper = {
  id: string;
  title: string;
  summary?: string;
  owner?: string;
  user?: boolean;
  skillPath?: string;
  action?: unknown;
};

const HELPERS: Helper[] = [
  { id: "containers-ops", title: "容器排障手册", summary: "容器起不来 / 端口不通 / compose 分组的排查步骤", owner: "aiti-containers" },
  { id: "cmd-favorites-guide", title: "命令收藏快速上手", summary: "常用命令分组、参数占位符与一键执行", owner: "aiti-cmd" },
  { id: "session-archive-guide", title: "会话归档指南", summary: "一键归档、待归档宽限与批量管理", owner: "session-manager" },
  { id: "review-checklist", title: "代码评审清单", summary: "提交前的逐项检查与 AI 精修闭环", owner: "aiti-git-review" },
  { id: "worktree-branch-flow", title: "Worktree 分支工作流", summary: "新建会话选分支 / worktree 的时机与套路", owner: "session-manager" },
  { id: "my-release-notes", title: "起草发布说明", summary: "从提交历史草拟双语 release notes", owner: "aiti-helper", user: true, skillPath: "/Users/demo/.pi/agent/skills/my-release-notes/SKILL.md" },
];

const detailBody = (helper: Helper | undefined) =>
  helper
    ? `# ${helper.title}\n\n${helper.summary ?? ""}\n\n## 何时用\n\n- 任务与「${helper.title}」直接相关时\n- 需要按固定套路排查/操作时\n`
    : "";

export function aitiHelperRoute(request: MockRequest): Response {
  const sub = request.segments[3] ?? "";
  if (sub === "helpers" && request.method === "GET") {
    return json({ ok: true, helpers: HELPERS });
  }
  if (sub === "skill" && request.method === "GET") {
    const id = request.segments[4] ?? "";
    const helper = HELPERS.find((h) => h.id === id);
    if (!helper) return json({ ok: false, error: `帮助点不存在: ${id}` }, 404);
    return json({
      ok: true,
      helper: { id: helper.id, title: helper.title, summary: helper.summary, action: helper.action },
      meta: { name: helper.id, title: helper.title },
      body: detailBody(helper),
      tools: null,
    });
  }
  if (request.method === "GET") return json({ ok: true, skills: [] });
  return error(demoOnlyMessage(), 501);
}
