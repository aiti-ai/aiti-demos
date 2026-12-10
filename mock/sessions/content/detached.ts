import { PROJECT_ROOT } from "../../paths";
import { SESSION_IDS } from "../ids";
import type { SessionScript } from "../types";

const DOCS = {
  badge: "https://aiti.pw/extensions/aiti-agent-badge.html",
  badgeEn: "https://aiti.pw/en/extensions/aiti-agent-badge.html",
  features: "https://aiti.pw/guide/features.html",
  featuresEn: "https://aiti.pw/en/guide/features.html",
} as const;

export const detachedSession: SessionScript = {
  id: SESSION_IDS.detached,
  cwd: PROJECT_ROOT,
  startedMinutesAgo: 44,
  name: {
    en: "Does my run survive a restart?",
    zh: "服务重启，任务会断吗？",
  },
  steps: [
    { kind: "model", provider: "openai-codex", modelId: "gpt-5.5" },
    { kind: "thinking", level: "medium" },
    {
      kind: "user",
      gapMinutes: 0.1,
      text: {
        en: "If I restart pi-web in the middle of a long refactor, does the agent stop?",
        zh: "如果我在一个长重构跑到一半时重启 pi-web，agent 会停吗？",
      },
    },
    {
      kind: "assistant",
      rounds: [
        {
          thinking: {
            en: "Distinguish the three hosting modes by process owner and restart behavior, say where the switch lives, then cover the two operational caveats: idle reaping and switching only while idle.",
            zh: "按「进程归属」和「重启后行为」区分三种托管模式，说明切换入口，再讲两个运维细节：空闲回收和只能空闲时切换。",
          },
          seconds: 15,
          text: {
            en: `It depends on where the session is hosted. The **agent badge** next to the composer shows the current mode and can switch it (a running turn must be stopped first):

| Hosting | Process | If pi-web restarts |
| --- | --- | --- |
| **in-process** | the pi-web host itself | the run stops; the session file is kept |
| **subprocess** | a dedicated \`pi --mode rpc\` child | the child exits with the host |
| **subprocess · survives restarts** | the agent-starter wrapper (systemd-run or a plain detached process on Linux/macOS, \`Win32_Process.Create\` + a pipe endpoint on Windows) | the wrapper keeps running and the UI reattaches to the same session |

Detached hosting is not "start and forget". The wrapper reaps a session once no client is attached and it has produced no output for the idle timeout, so a forgotten tab does not pin a process forever. The choice is also remembered as a preference marker, so the next cold open starts the same way instead of falling back silently.

After a restart the session's queued messages come back as a decision, not as an action: resend / drop / later, per entry. Nothing is delivered automatically.

Docs: [agent badge](${DOCS.badgeEn}) · [detached sessions](${DOCS.featuresEn})`,
            zh: `取决于会话托管在哪。输入框旁的 **agent 徽标**会显示当前模式，也能直接切换（本轮还在跑时要先停）：

| 托管方式 | 进程归属 | pi-web 重启后 |
| --- | --- | --- |
| **同进程** | pi-web 宿主本身 | 本轮中断；会话文件保留 |
| **子进程** | 独立的 \`pi --mode rpc\` 子进程 | 子进程随宿主退出 |
| **子进程分离** | agent-starter 的 wrapper（Linux/macOS 走 systemd-run 或普通脱离进程，Windows 走 \`Win32_Process.Create\` + 管道端点） | wrapper 继续跑，界面重新接回同一个会话 |

分离托管不是「起完就不管」：一旦没有客户端附着、且空闲超时内没有任何输出，wrapper 会回收这个会话，忘掉的标签页不会永久占住一个进程。托管选择会写成偏好标记，下次冷启动按同样方式拉起，而不是悄悄退回同进程。

重启之后，这个会话排队中的消息会以「逐条决定」的形式回来：重发 / 丢弃 / 稍后。不会自动投递。

文档：[agent 徽标](${DOCS.badge}) · [会话脱离](${DOCS.features})`,
          },
        },
      ],
    },
    {
      kind: "user",
      gapMinutes: 1.9,
      text: {
        en: "So which one should be the default for me?",
        zh: "那我该默认用哪一种？",
      },
    },
    {
      kind: "assistant",
      rounds: [
        {
          seconds: 6,
          text: {
            en: `Interactive sessions: **in-process** — lowest overhead, and the run only matters while you are watching it. Anything you would hate to lose to a deploy (a migration, a long test-fix loop): **subprocess · survives restarts**. **Plain subprocess** is the middle ground when you want the run isolated from the host but do not need it to outlive a restart.

External backends follow the same idea with two modes (\`subprocess\` / \`subprocess · survives restarts\`) and no in-process option; a backend that cannot detach is shown as read-only instead of offering a switch that would not work.`,
            zh: `交互式会话用 **同进程**——开销最小，而且这类运行只在你看着它的时候有意义。经不起一次部署打断的（数据迁移、长时间的「测试→修」循环）用 **子进程分离**。**普通子进程**是中间档：想让本轮跑在宿主之外隔离，但不要求活过重启。

外部 agent 后端同理，只有两档（\`子进程\` / \`子进程分离\`），没有同进程可选；不支持脱离的后端会显示为只读，而不是给一个切了也不会生效的开关。`,
          },
        },
      ],
    },
  ],
};
