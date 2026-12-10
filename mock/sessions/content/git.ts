import { PROJECT_ROOT } from "../../paths";
import { SESSION_IDS } from "../ids";
import type { SessionScript } from "../types";

const DOCS = {
  review: "https://aiti.pw/extensions/aiti-git-review.html",
  reviewEn: "https://aiti.pw/en/extensions/aiti-git-review.html",
  trace: "https://aiti.pw/extensions/aiti-git-trace.html",
  traceEn: "https://aiti.pw/en/extensions/aiti-git-trace.html",
  ops: "https://aiti.pw/extensions/aiti-git-ops.html",
  opsEn: "https://aiti.pw/en/extensions/aiti-git-ops.html",
} as const;

export const gitSession: SessionScript = {
  id: SESSION_IDS.git,
  cwd: PROJECT_ROOT,
  startedMinutesAgo: 105,
  name: {
    en: "What did the agent actually change?",
    zh: "agent 到底改了什么？",
  },
  steps: [
    { kind: "model", provider: "openai-codex", modelId: "gpt-5.5" },
    { kind: "thinking", level: "medium" },
    {
      kind: "user",
      gapMinutes: 0.1,
      text: {
        en: "The agent just refactored half a module. Before I trust it I want to see exactly what changed — and which sentence of mine caused it.",
        zh: "agent 刚把半个模块重构了一遍。在我信任它之前，我要看清楚到底改了什么——以及是我哪句话让它改的。",
      },
    },
    {
      kind: "assistant",
      rounds: [
        {
          thinking: {
            en: "Separate three questions: what is in the working tree now (review), where did each change come from (trace), and what is allowed to write to git (ops).",
            zh: "区分三个问题：工作区现在有什么（审核）、每处改动的来路（追溯）、谁有权写 git（操作引擎）。",
          },
          seconds: 13,
          text: {
            en: `Three separate tools, one after the other:

- **Review the diff** (\`aiti-git-review\`) — a Monaco diff workspace over uncommitted changes with four modes (side-by-side / merged / new-only / outline). Annotate any line as **must / suggest / question**; anchors re-map themselves while the file keeps changing, so a note does not drift to the wrong line mid-review. A summary checklist closes the review.
- **Trace the cause** (\`pi-git-trace\`) — a separate trace repo at the project root (\`.aiti-trace\`, auto-initialized even if the project is not a git repo). Every operation gets a numbered before/after commit, so a line can be answered with *which message, which op, which file* — and rolled back per op rather than by hand.
- **Write to git** (\`aiti-git-ops\`) — the whitelisted write engine (checkout precheck, stash, plan breakpoints, audit) used by the folder panel and session manager, so a commit or stash always goes through the same guarded path.

The point of the split: review never writes, and the tool that writes never improvises.`,
            zh: `三件工具，前后衔接：

- **看 diff**（\`aiti-git-review\`）——对未提交改动开一个 Monaco 对比工作区，四种模式（并排 / 合并 / 仅新增 / 大纲）。任意一行可以标 **必须改 / 建议 / 疑问**；评审过程中文件继续变，锚点会自己重映射，标注不会飘到错误的行上。最后用一张总结清单收尾。
- **追来路**（\`pi-git-trace\`）——项目根下另开一个追溯仓（\`.aiti-trace\`，项目本身不是 git 仓也会自动初始化）。每个操作都有编号的 before / after 提交，所以「这行是哪句话、哪个操作改的」查得到；回滚也能按操作回，而不是手工翻。
- **写 git**（\`aiti-git-ops\`）——白名单写引擎（checkout 预检、stash、方案断点、审计），文件夹面板和会话管理器都走它，提交和 stash 只有一条受控路径。

分开的意义：评审永远不写盘，写盘的工具永远不即兴发挥。`,
          },
        },
      ],
    },
    {
      kind: "user",
      gapMinutes: 1.7,
      text: {
        en: "If I like two thirds of it, can I keep those changes and drop the rest?",
        zh: "如果我只认三分之二，能不能留下这部分、丢掉其余？",
      },
    },
    {
      kind: "assistant",
      rounds: [
        {
          seconds: 8,
          text: {
            en: `Yes, in two steps that keep the ledger honest:

1. **Annotate instead of editing by hand** — mark the lines you reject as **must**, plus a sentence on what you want instead, and let the agent redo just those. The annotations are anchored to the diff, so it does not re-touch what you already accepted.
2. **Roll back by op when needed** — the trace ledger keeps a before/after commit per operation, so rejecting a whole operation is a ledger action, not a manual revert. The working tree and the ledger stay in sync either way.

What you should not do is \`git checkout --\` by hand mid-review: the review anchors and the trace ledger both assume the working tree only changes through annotated edits or op rollbacks.`,
            zh: `可以，两步之内账目还是清的：

1. **用标注代替手工改**——把不认的行标成 **必须改**，再写一句你要的效果，让 agent 只重做这些。标注锚在 diff 上，已经采认的部分不会被再动一遍。
2. **必要时按操作回滚**——追溯仓给每个操作留了 before / after 提交，所以要丢掉整个操作是「账本动作」，不是手工还原。工作区和账本两种情况都同步。

不该做的是评审中途手工 \`git checkout --\`：评审锚点和追溯账本都假设工作区只会通过带标注的修改或整操作回滚来变化。`,
          },
        },
      ],
    },
    {
      kind: "user",
      gapMinutes: 1.2,
      text: {
        en: "And where do I read all this later?",
        zh: "这些内容以后在哪儿看？",
      },
    },
    {
      kind: "assistant",
      rounds: [
        {
          seconds: 5,
          text: {
            en: `Docs: [git review](${DOCS.reviewEn}) · [git trace](${DOCS.traceEn}) · [git ops](${DOCS.opsEn}).

The review workspace opens from the changed-files entry next to the file explorer; the trace ledger is browsable per file, per op or per session. In this static demo the diff and annotations are recorded, so clicking around will not touch the real files.`,
            zh: `文档：[Git 审核](${DOCS.review}) · [Git 追溯](${DOCS.trace}) · [Git 操作](${DOCS.ops})。

评审工作区从文件浏览器旁的「变更文件」入口打开；追溯账本可以按文件、按操作或按会话浏览。这个静态 demo 里的 diff 和标注都是录制的，点来点去不会动到真实文件。`,
          },
        },
      ],
    },
  ],
};
