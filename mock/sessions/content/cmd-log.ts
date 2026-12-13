import { PROJECT_ROOT } from "../../paths";
import { SESSION_IDS } from "../ids";
import type { SessionScript } from "../types";

// What the model sees: the two narrowed pipelines, nothing more.
const TAIL_OUTPUT = [
  ...Array.from({ length: 30 }, (_, i) => String(71 + i)),
  ...Array.from({ length: 5 }, (_, i) => String(1 + i)),
].join("\n");

/**
 * The full-log tour: a bash call whose command has two filtered pipelines, so
 * the Log button opens two captured tee files. The mock command-log API
 * (mock/cmd-log.ts) rebuilds each capture from this session's entries.
 */
export const cmdLogSession: SessionScript = {
  id: SESSION_IDS.cmdLog,
  cwd: PROJECT_ROOT,
  startedMinutesAgo: 26,
  name: { en: "Full command logs: what the filter ate", zh: "命令全量日志：被过滤掉的那段" },
  steps: [
    { kind: "model", provider: "claude-gateway", modelId: "claude-opus-5" },
    { kind: "thinking", level: "medium" },
    {
      kind: "user",
      gapMinutes: 0.1,
      text: {
        en: "Run `seq 100 | tail -30; seq 50 | head -5`. I only need the result for now, but keep the full output around in case I ask for more.",
        zh: "跑一下 `seq 100 | tail -30; seq 50 | head -5`。现在只要结果，不过完整输出先留着，万一我还要看。",
      },
    },
    {
      kind: "assistant",
      rounds: [
        {
          thinking: {
            en: "Two independent pipelines; the filters throw away most of each stream.",
            zh: "两条独立管道；大部分输出会被过滤命令丢掉。",
          },
          seconds: 3,
          tools: [{ name: "bash", args: { command: "seq 100 | tail -30; seq 50 | head -5" }, result: TAIL_OUTPUT, seconds: 1 }],
        },
        {
          seconds: 9,
          text: {
            en: "Done. The tool card shows only the narrowed result. Open **Log** on it: each captured tee file gets its own tab, with the complete upstream stream (the 100 numbers before `tail -30`, not just its 30 lines) — no need to re-run the command.",
            zh: "跑完了。工具卡只显示收窄后的结果。点卡片上的 **Log**：每个被捕获的 tee 文件一个 tab，里面是完整的上游输出（`tail -30` 之前的 100 行，而不只是它的 30 行）——不用重新执行命令。",
          },
        },
      ],
    },
  ],
};
