import { PROJECT_ROOT } from "../../paths";
import { SESSION_IDS } from "../ids";
import type { SessionScript } from "../types";

const DOCS = {
  configs: "https://aiti.pw/extensions/aiti-configs.html",
  configsEn: "https://aiti.pw/en/extensions/aiti-configs.html",
  backup: "https://aiti.pw/extensions/aiti-backup.html",
  backupEn: "https://aiti.pw/en/extensions/aiti-backup.html",
  recovery: "https://aiti.pw/extensions/aiti-recovery.html",
  recoveryEn: "https://aiti.pw/en/extensions/aiti-recovery.html",
  pair: "https://aiti.pw/extensions/aiti-pair.html",
  pairEn: "https://aiti.pw/en/extensions/aiti-pair.html",
} as const;

export const safetySession: SessionScript = {
  id: SESSION_IDS.safety,
  cwd: PROJECT_ROOT,
  startedMinutesAgo: 700,
  name: {
    en: "I broke it — what is the way back?",
    zh: "把它弄坏了，怎么回得去？",
  },
  steps: [
    { kind: "model", provider: "deepseek", modelId: "deepseek-flash" },
    { kind: "thinking", level: "medium" },
    {
      kind: "user",
      gapMinutes: 0.1,
      text: {
        en: "I let an agent edit my settings and extensions, and now the workbench will not start. What is the safety net?",
        zh: "我让 agent 改了设置和扩展，现在工作台起不来了。有兜底吗？",
      },
    },
    {
      kind: "assistant",
      rounds: [
        {
          thinking: {
            en: "Order by failure depth: configs (small config files, versioned), backup (large state), recovery (interrupted sessions), pair (second screen). Emphasize that the watchdog works without the app, and the recovery red line.",
            zh: "按故障深度排序：配置（小文件版本化）、备份（大状态数据）、恢复（中断的会话）、配对（第二块屏）。强调看门狗不依赖应用本身，以及恢复的红线。",
          },
          seconds: 13,
          text: {
            en: `Three layers, plus one red line:

- **Configs** (\`aiti-configs\`) — small config files are versioned in git. When an agent or an extension changes break something, there is a commit to revert to, a diff to inspect and one-click restore. If the workbench itself cannot boot, a command-line watchdog restores the last good state without needing the broken app.
- **Large state** (\`aiti-backup\`) — hard-link incremental snapshots of sessions and other state: one full time point per run plus a manifest, zero-copy links for unchanged files, per-run locking, keepCount rotation, and an automatic full-copy fallback on filesystems without hard links. It runs in its own process, so a busy workbench does not stall it.
- **Interrupted runs** (\`aiti-recovery\`) — queued messages from a killed session come back as a dialog, resolved one by one; the restart wizard handles interrupted sessions in two steps.
- **Red line**: recovery never delivers anything for you. Resuming sends "continue" and nothing else — you decide what gets re-sent.

And if you just want a second screen on the same conversation: \`aiti-pair\` pairs a phone browser, another computer or an agent session over the bridge to exchange messages and files.`,
            zh: `三层兜底，加一条红线：

- **配置**（\`aiti-configs\`）——小配置文件用 git 版本化。agent 或扩展把配置改坏时，有提交可以回、有 diff 可以看、一键还原。连工作台本身都起不来时，命令行看门狗能在不依赖坏掉的应用的情况下恢复到最后一份好状态。
- **大状态数据**（\`aiti-backup\`）——会话等状态做硬链接增量快照：每轮一个完整时间点加 manifest，未变化的文件零拷贝链接，每源一把运行锁，按 keepCount 轮转；目标盘不支持硬链接时自动退化为全量复制。备份跑在独立进程里，工作台再忙也不拖。
- **中断的运行**（\`aiti-recovery\`）——被杀掉的会话留下的排队消息以弹窗形式回来，逐条决定；重启向导分两步处理被中断的会话。
- **红线**：恢复永远不会替你投递。继续只发一句「继续」，重发哪些由你决定。

想给同一条会话再开一块屏：\`aiti-pair\` 通过桥把手机浏览器、另一台电脑或一个 agent 会话配对起来，互发消息和文件。`,
          },
        },
      ],
    },
    {
      kind: "user",
      gapMinutes: 1.9,
      text: {
        en: "What should I turn on first, on a fresh install?",
        zh: "全新安装里，先开哪个？",
      },
    },
    {
      kind: "assistant",
      rounds: [
        {
          seconds: 7,
          text: {
            en: `Configs first — it is cheap, it covers the failure you are most likely to cause yourself (a bad settings edit), and its watchdog is exactly what you need on the day the UI will not load.

Backups next, once you have sessions worth losing; set a destination that is not the same disk and a keepCount you can afford. Recovery is part of the restart flow and needs no decision from you now — but read the red line once, so nobody on your team assumes a restart re-sends messages by itself.`,
            zh: `先开配置——成本低，覆盖的正是最可能由自己造成的故障（改坏设置），而它的看门狗恰好在界面打不开的那天派上用场。

然后是备份：等你有了值得丢的会话再开，目标盘别跟源盘同一块，keepCount 选一个你负担得起的值。恢复属于重启流程的一部分，现在不用做决定——但那条红线读一遍：重启不会自己把消息重发出去，别让团队里有人这么以为。`,
          },
        },
      ],
    },
    {
      kind: "user",
      gapMinutes: 1.2,
      text: {
        en: "Links?",
        zh: "文档链接？",
      },
    },
    {
      kind: "assistant",
      rounds: [
        {
          seconds: 5,
          text: {
            en: `Docs: [configs](${DOCS.configsEn}) · [backup](${DOCS.backupEn}) · [recovery](${DOCS.recoveryEn}) · [pair](${DOCS.pairEn}).`,
            zh: `文档：[配置安全网](${DOCS.configs}) · [快照备份](${DOCS.backup}) · [恢复向导](${DOCS.recovery}) · [设备互连](${DOCS.pair})。`,
          },
        },
      ],
    },
  ],
};
