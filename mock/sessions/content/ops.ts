import { PROJECT_ROOT } from "../../paths";
import { SESSION_IDS } from "../ids";
import type { SessionScript } from "../types";

const DOCS = {
  tunnels: "https://aiti.pw/extensions/service-tunnels.html",
  tunnelsEn: "https://aiti.pw/en/extensions/service-tunnels.html",
  uiEnv: "https://aiti.pw/extensions/aiti-ui-env.html",
  uiEnvEn: "https://aiti.pw/en/extensions/aiti-ui-env.html",
  containers: "https://aiti.pw/extensions/aiti-containers.html",
  containersEn: "https://aiti.pw/en/extensions/aiti-containers.html",
  inject: "https://aiti.pw/extensions/aiti-debug-inject.html",
  injectEn: "https://aiti.pw/en/extensions/aiti-debug-inject.html",
} as const;

export const opsSession: SessionScript = {
  id: SESSION_IDS.ops,
  cwd: PROJECT_ROOT,
  startedMinutesAgo: 260,
  name: {
    en: "A headless box, reachable from my phone",
    zh: "没有显示器的机器，从手机够得着",
  },
  steps: [
    { kind: "model", provider: "deepseek", modelId: "deepseek-flash" },
    { kind: "thinking", level: "medium" },
    {
      kind: "user",
      gapMinutes: 0.1,
      text: {
        en: "This workbench runs on a headless Linux box in a corner. How do I reach a dev server, open a GUI app and see what the machine is doing — from a laptop or a phone?",
        zh: "这个工作台跑在角落里一台无头 Linux 机器上。我怎么从笔记本或手机访问它的开发服务、打开一个 GUI 应用，还能看到机器的状态？",
      },
    },
    {
      kind: "assistant",
      rounds: [
        {
          thinking: {
            en: "Group by need: reach a port (tunnels), reach a GUI (ui-env), reach containers, and observe the host (sysmon/proc-tree). Keep the auth story explicit because that is the part people get wrong.",
            zh: "按需求分组：够到一个端口（隧道）、够到一个 GUI（ui-env）、够到容器，以及观察宿主（sysmon / proc-tree）。认证要讲清楚，这是最容易做错的部分。",
          },
          seconds: 15,
          text: {
            en: `Four different "reach it from outside" problems:

- **Ports** (\`service-tunnels\`) — discovers listening ports and says what service each one is; then exposes it in one of five modes (tunnel / virtual host / hybrid / router port-map / IPv6 direct). The auth gateway in front supports a portal, TOTP and face/voiceprint; DDNS resolution and a network health doctor are built in.
- **GUIs** (\`aiti-ui-env\`) — a four-state mode arbiter decides whether a newly launched app or MCP tool lands on a real desktop or on an Xvfb virtual display (Xvfb + openbox + picom + AT-SPI), with VNC-on-web and RDP-on-web. The VNC password is checked by the VNC server itself, so the bridge stays a pure passthrough.
- **Containers** (\`aiti-containers\`) — docker / podman / nerdctl: containers, compose projects, images, volumes, networks and \`system df\` cleanup, plus the same operations as agent tools.
- **The host** (\`aiti-sysmon\`) — CPU / memory / disk / network / temperature docked in the sidebar, sampling only while the panel is open. \`aiti-proc-tree\` goes one level deeper: every spawned terminal, tunnel, subagent and external agent with CPU / memory / age, and a kill that can take one process or a whole subtree.

\`aiti-debug-inject\` covers the odd case: inject another pi-web instance's debugger into this instance's pages.`,
            zh: `四个不同的「从外面够进来」的问题：

- **端口**（\`service-tunnels\`）——自动发现监听端口并识别各自是什么服务，再用五种模式之一暴露出去（隧道 / 虚拟主机 / 混合 / 路由器端口映射 / IPv6 直连）。前置认证网关支持门户、TOTP、人脸与声纹；DDNS 解析和网络体检也内置。
- **GUI**（\`aiti-ui-env\`）——四态模式裁决器决定新启动的应用或 MCP 工具落在真实桌面还是 Xvfb 虚拟显示（Xvfb + openbox + picom + AT-SPI），提供网页 VNC 与网页 RDP。VNC 密码由 VNC 服务本身校验，桥只做透传。
- **容器**（\`aiti-containers\`）——docker / podman / nerdctl：容器、compose 项目、镜像、卷、网络，以及 \`system df\` 清理；这些操作同时以 agent 工具暴露。
- **宿主**（\`aiti-sysmon\`）——CPU / 内存 / 磁盘 / 网络 / 温度停靠在侧栏，只在面板展开时采样。\`aiti-proc-tree\` 再深一层：每个派生出来的终端、隧道、子代理、外部 agent，带 CPU / 内存 / 存活时长，可以结束单个进程或整棵子树。

\`aiti-debug-inject\` 处理一个偏门场景：把另一个 pi-web 实例的调试能力注入到当前实例的页面里。`,
          },
        },
      ],
    },
    {
      kind: "user",
      gapMinutes: 2.1,
      text: {
        en: "If I expose one port to the internet, what am I actually exposing?",
        zh: "我把一个端口暴露到公网，到底暴露了什么？",
      },
    },
    {
      kind: "assistant",
      rounds: [
        {
          seconds: 9,
          text: {
            en: `Exactly one thing: the port you named, behind the tunnel's own auth. Nothing else on the machine becomes reachable, and the tunnel does not need the app to know it is behind a proxy.

Practical rules:

- Give each exposure its own auth (portal account or TOTP) instead of relying on the app's login page alone.
- Do not port-map the whole host to save time; the five modes exist so you can pick per service.
- A GUI session exposed over VNC keeps its own password — rotate it like any other credential.
- Watch the tunnels entry in the host health panel: an exposure you forgot about still shows up as a port with traffic.`,
            zh: `只暴露一件东西：你点名的那个端口，拦在隧道自己的认证后面。机器上其他东西不会因此可达，被暴露的应用也不需要知道自己在代理后面。

几条实用规则：

- 每个暴露面单独配认证（门户账号或 TOTP），不要只依赖应用自己的登录页。
- 别为了省事把整台主机做端口映射——五种模式的意义就是按服务挑。
- 走 VNC 的 GUI 会话有自己的密码，按凭据对待，定期换。
- 在宿主面板里盯着隧道条目：忘了关的暴露面，仍然会以一个「有流量的端口」露出来。`,
          },
        },
      ],
    },
    {
      kind: "user",
      gapMinutes: 1.5,
      text: {
        en: "Where can I read more?",
        zh: "哪里能看更多？",
      },
    },
    {
      kind: "assistant",
      rounds: [
        {
          seconds: 5,
          text: {
            en: `Docs: [service tunnels](${DOCS.tunnelsEn}) · [UI environments](${DOCS.uiEnvEn}) · [containers](${DOCS.containersEn}) · [debug injection](${DOCS.injectEn}).

The sidebar dock here is recorded, but it is the real panel layout — ports, containers and the process tree open from the same place.`,
            zh: `文档：[服务隧道](${DOCS.tunnels}) · [UI 环境](${DOCS.uiEnv}) · [容器管理](${DOCS.containers}) · [调试注入](${DOCS.inject})。

这个 demo 里侧栏停靠的面板是录制数据，但布局是真实的——端口、容器、进程树都从同一处打开。`,
          },
        },
      ],
    },
  ],
};
