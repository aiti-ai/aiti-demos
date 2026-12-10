import { PROJECT_ROOT } from "../../paths";
import { SESSION_IDS } from "../ids";
import type { SessionScript } from "../types";

const DOCS = {
  usage: "https://aiti.pw/extensions/aiti-ai-usage.html",
  usageEn: "https://aiti.pw/en/extensions/aiti-ai-usage.html",
  quota: "https://aiti.pw/extensions/aiti-provider-usage.html",
  quotaEn: "https://aiti.pw/en/extensions/aiti-provider-usage.html",
} as const;

export const usageSession: SessionScript = {
  id: SESSION_IDS.usage,
  cwd: PROJECT_ROOT,
  startedMinutesAgo: 470,
  name: {
    en: "Where do the tokens go?",
    zh: "token 都花在哪儿了？",
  },
  steps: [
    { kind: "model", provider: "openai-codex", modelId: "gpt-5.5" },
    { kind: "thinking", level: "medium" },
    {
      kind: "user",
      gapMinutes: 0.1,
      text: {
        en: "I run four providers with two keys each, and I also use Claude Code and Codex in the terminal. Where do I see what I actually spend, and on what?",
        zh: "我用了四家 provider、每家两把 key，终端里还跑 Claude Code 和 Codex。哪里能看到我到底花了多少、花在什么上？",
      },
    },
    {
      kind: "assistant",
      rounds: [
        {
          thinking: {
            en: "The question is about spend attribution, not just a total. Cover the usage report dimensions and views, where external agents' numbers come from, then the live numbers (quota, health, context, smoothness).",
            zh: "用户问的是花费归属，不只是一个总数。讲用量报表的维度与视图、外部 agent 的数据来源，再讲几个实时数字（额度、健康度、上下文、流畅度）。",
          },
          seconds: 14,
          text: {
            en: `**AI usage** (\`aiti-ai-usage\`) is the ledger:

- **Dimensions**: workspace / provider / model / key / hour (0–23) / date. Combine any of them, then read the result as a cross-tab heat table, a flat detail table or an SVG Sankey of the flow; every view exports CSV (with BOM, so Excel opens it cleanly).
- **Storage**: its own SQLite — idempotent detail rows plus daily rollup partitions, written from events, no polling.
- **External agents too**: Claude / Qoder / CodeBuddy / ZCode usage files are ingested, and codex / opencode / cursor token counts are attributed to a model — not just pi's own traffic.

Around it, four numbers that are easier to watch than a report:

- **Provider usage** (\`aiti-provider-usage\`) — 16 adapters, multi-key aware; the session info panel expands "remaining quota" for the provider you are using, and a 5-minute TTL overview covers the rest.
- **Model health** (\`aiti-model-check\`) — a tiny probe per model: usable / 429 / error, Retry-After parsed, a history of usable windows, and a reminder when a long limit expires.
- **Context meter** (\`aiti-ctx-meter\`) — the ratio next to the composer, four color steps, breathing when critical.
- **Smoothness** (\`aiti-cpu-meter\`) — a 0–100 main-thread score, so a slow UI is not blamed on the model.

Per-session stats (tokens, cost, tool calls, active time) also export as a standalone HTML page, and **git trace** ties each file change back to the conversation that caused it.

Docs: [AI usage](${DOCS.usageEn}) · [provider usage](${DOCS.quotaEn})`,
            zh: `**AI 用量**（\`aiti-ai-usage\`）是总账：

- **维度**：workspace / provider / model / key / 小时（0–23）/ 日期。任意组合之后，用三种方式读：交叉热力表、扁平明细表、手绘 SVG 桑基图；每种视图都能导 CSV（带 BOM，Excel 直接打开不乱码）。
- **存储**：独立 SQLite——明细幂等主键 + 日汇总分区，事件驱动写入，不做轮询。
- **外部 agent 也算**：Claude / Qoder / CodeBuddy / ZCode 的用量文件会被摄入，codex / opencode / cursor 的 token 数会归因到模型——不只是 pi 自己的流量。

围绕总账还有四个比报表更好盯的数字：

- **提供商余额**（\`aiti-provider-usage\`）——16 个适配器、多 key 感知；会话信息面板把当前这家 provider 的「剩余额度」置顶展开，5 分钟 TTL 的总览覆盖其余。
- **模型健康度**（\`aiti-model-check\`）——每个模型发一颗极小探针：可用 / 429 / 异常，解析 Retry-After，记录可用窗口历史，长期限流到期主动提醒。
- **上下文比例条**（\`aiti-ctx-meter\`）——输入框旁的占用比例，四档色阶，critical 时呼吸提示。
- **流畅度**（\`aiti-cpu-meter\`）——0–100 的主线程评分，界面卡的时候不会先怀疑模型。

会话级统计（token、成本、工具调用、活跃时长）还能导成独立 HTML；**git trace** 把每个文件改动对应回是哪句对话、哪个操作产生的。

文档：[AI 用量](${DOCS.usage}) · [提供商余额](${DOCS.quota})`,
          },
        },
      ],
    },
    {
      kind: "user",
      gapMinutes: 1.4,
      text: {
        en: "If I only watch one thing day to day, what should it be?",
        zh: "日常如果只盯一个数，盯什么？",
      },
    },
    {
      kind: "assistant",
      rounds: [
        {
          seconds: 6,
          text: {
            en: `For cost: the **key** dimension in the usage report — a shared key is usually what makes a monthly bill look unexplained. For work: the **context meter**, because a session that keeps hitting compaction costs both tokens and quality, and the point where it turns is visible before the reply gets worse.

Both are one click from the composer, so you do not have to open a report to notice.`,
            zh: `看钱：用量报表里的 **key** 维度——多出来的月度账单，通常就是某把共用 key 打出来的。看活：**上下文比例条**，一条会话反复触发压缩，既烧 token 也掉质量，拐点在回复变差之前就能看见。

这两个都离输入框一次点击，不用为了「发现异常」专门去开报表。`,
          },
        },
      ],
    },
  ],
};
