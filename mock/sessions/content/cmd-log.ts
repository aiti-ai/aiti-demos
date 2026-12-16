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
 * the Log button opens two captured tee files, plus a command that redirects
 * its own output into a file (the model only saw the tail) - the redirect
 * capture is that whole file. The mock command-log API (mock/cmd-log.ts)
 * rebuilds each capture from this session's entries.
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
      kind: "assistant",
      rounds: [
        {
          seconds: 2,
          text: {
            en: "Before we start: this session tours two command-log features, and here is where to find each one.\n\n- **The full command log**: expand a bash card and click **Log** - every captured tee file opens as its own tab (a redirect capture keeps the path the command wrote). The **Command log** dock from the composer toolbar lists a session's whole history: exit code, duration and captured bytes per command, with the full output per file on click.\n- **The estimated duration**: while a long command runs (past the threshold - 20s by default), its card gains an **Est** action that opens the run history, the estimated total and the expected finish time.",
            zh: "开始前：这个会话演示命令日志的两个特性，以及分别在哪里看。\n\n- **完整命令日志**：展开 bash 卡片点 **Log**，每个被捕获的 tee 文件一个 tab（重定向副本保留命令写入的原始路径）。输入框工具条的 **Command log** 停靠面板能按会话浏览全部历史：每条命令的 exit 码、耗时与捕获大小，点开单条看每个文件的全量输出。\n- **预计执行时间**：长命令运行超过阈值（默认 20s）时，卡片上会出现 **预估** 动作，打开运行历史、估计总时长和预计结束时间。",
          },
        },
      ],
    },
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
    {
      kind: "user",
      gapMinutes: 1.5,
      text: {
        en: "Now `npm run build > /tmp/piweb-build.log 2>&1; tail -3 /tmp/piweb-build.log` - the build output goes into the file, I only see the end.",
        zh: "再来 `npm run build > /tmp/piweb-build.log 2>&1; tail -3 /tmp/piweb-build.log`——构建输出全进了文件，我只看到结尾。",
      },
    },
    {
      kind: "assistant",
      rounds: [
        {
          thinking: {
            en: "The redirect swallows the build output; only the tail reaches me.",
            zh: "重定向把构建输出全吞了，到我手里的只有 tail 的几行。",
          },
          seconds: 4,
          tools: [{
            name: "bash",
            args: { command: "npm run build > /tmp/piweb-build.log 2>&1; tail -3 /tmp/piweb-build.log" },
            result: "   Collecting page data ...\n \u2713 Generating static pages (74/74)\n \u2713 Compiled successfully in 118s",
            seconds: 120,
          }],
        },
        {
          seconds: 8,
          text: {
            en: "The command wrote its own log to `/tmp/piweb-build.log`, so stdout only had the tail. Open **Log** on the card: the redirect capture is the whole build log, titled with the file the command wrote.",
            zh: "命令把自己的日志写到了 `/tmp/piweb-build.log`，所以 stdout 只有结尾几行。点卡片上的 **Log**：重定向捕获就是整个构建日志，标题就是命令写入的文件。",
          },
        },
      ],
    },
  ],
};
