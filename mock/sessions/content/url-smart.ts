import { PROJECT_ROOT } from "../../paths";
import { SESSION_IDS } from "../ids";
import type { SessionScript } from "../types";

/**
 * URL confirmation + quick expose tour.
 *
 * Both URL shapes are present: a bare https link and a local dev-server link.
 * Clicking either opens the confirm card (Open is a second click); the local one
 * also offers Expose, backed by the service-tunnels mock in mock/service-tunnels.ts
 * (status / detect / expose / tunnel-stop / ipv6-addresses).
 */
export const urlSmartSession: SessionScript = {
  id: SESSION_IDS.urlSmart,
  cwd: PROJECT_ROOT,
  startedMinutesAgo: 12,
  name: { en: "Links: confirm, then expose", zh: "链接：先确认，再暴露" },
  steps: [
    { kind: "model", provider: "claude-gateway", modelId: "claude-sonnet-5" },
    { kind: "thinking", level: "medium" },
    {
      kind: "user",
      gapMinutes: 0.1,
      text: {
        en: "I started a local dev server at http://127.0.0.1:5173/ and I'm reading https://example.com/docs. How do I open them safely, and can I reach the local one from my phone?",
        zh: "我在本机起了个开发服务器 http://127.0.0.1:5173/，同时在读 https://example.com/docs。怎么安全打开？本地这个能从手机访问吗？",
      },
    },
    {
      kind: "assistant",
      rounds: [
        {
          thinking: {
            en: "Both links go through the confirmation card. The loopback one is the interesting case: it can be exposed from the same card.",
            zh: "两个链接都会先走确认卡。回环地址才是重点：它可以直接在同一张卡里暴露。",
          },
          seconds: 3,
        },
        {
          seconds: 10,
          text: {
            en: `Click either link and the first thing you get is a confirmation card: the full URL, **Copy**, and **Open**. Nothing navigates until you press Open a second time.

The local one (http://127.0.0.1:5173/) also gets an **Expose** button:

- pick a mode: \`tunnel\` / \`proxy\` / \`both\` / \`portmap\` / \`ipv6\` (all five are always listed);
- pick the tunnel type, the auth provider and the site when the provider manages users;
- fill in whatever parameters the tunnel/provider schema asks for, plus Port and Base Path;
- press Expose. The resulting public URL is composed back onto the original path/query and shown in the same card, with Copy and a second confirmation before opening.

This demo runs the whole flow against a service-tunnels mock, so no backend is needed: try it on the loopback link above.`,
            zh: `点任意链接，先出现的是确认卡：完整 URL、**复制**、**打开**。再点一次「打开」才会真正跳转。

本地地址（http://127.0.0.1:5173/）还多一个 **暴露** 按钮：

- 选方式：\`tunnel\` / \`proxy\` / \`both\` / \`portmap\` / \`ipv6\`（五种始终全部列出）；
- 选隧道类型、认证 provider，以及 provider 管理用户时的站点；
- 按 tunnel/provider 的 schema 填参数，并确认端口与 Base Path；
- 点「暴露」。结果公网 URL 会拼回原 path/query 显示在同一张卡里，带复制，打开前同样要二次确认。

本 demo 的整条流程走 service-tunnels mock，不需要后端：直接点上面的回环地址试试。`,
          },
        },
      ],
    },
    {
      kind: "user",
      gapMinutes: 1,
      text: {
        en: "What will the expose result look like here?",
        zh: "这里的暴露结果会显示成什么？",
      },
    },
    {
      kind: "assistant",
      rounds: [
        {
          seconds: 5,
          text: {
            en: `The mock answers a cloudflared expose with \`https://demo-cloudflared.example.invalid\`; the card appends the original path/query so the result stays usable. It also lists the local URL and a \`*.pi.localhost\` alternative, and the exposed port appears under "Already exposed" with a Stop button.

A real instance returns the actual tunnel or vhost URL, and the same Stop button tears the expose down.`,
            zh: `mock 对 cloudflared 暴露返回 \`https://demo-cloudflared.example.invalid\`；卡片会把原 path/query 拼上，结果可直接使用。同时还会列出本地 URL 和一个 \`*.pi.localhost\` 备选地址，已暴露的端口出现在「已暴露」里，带「停止暴露」按钮。

真实实例返回的是实际隧道或 vhost 地址，同一个「停止暴露」按钮负责拆除。`,
          },
        },
      ],
    },
  ],
};
