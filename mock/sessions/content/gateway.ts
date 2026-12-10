import { PROJECT_ROOT } from "../../paths";
import { SESSION_IDS } from "../ids";
import type { SessionScript } from "../types";

const DOCS = {
  gateway: "https://aiti.pw/extensions/aiti-model-gateway.html",
  gatewayEn: "https://aiti.pw/en/extensions/aiti-model-gateway.html",
} as const;

export const gatewaySession: SessionScript = {
  id: SESSION_IDS.gateway,
  cwd: PROJECT_ROOT,
  startedMinutesAgo: 210,
  name: {
    en: "Use these models from other tools",
    zh: "把这里的模型给别的工具用",
  },
  steps: [
    { kind: "model", provider: "deepseek", modelId: "deepseek-flash" },
    { kind: "thinking", level: "low" },
    {
      kind: "user",
      gapMinutes: 0.1,
      text: {
        en: "Claude Code in my terminal and a small script of mine both have their own API keys. Can they use the models I already configured here instead?",
        zh: "我终端里的 Claude Code 和自己写的小脚本各自配了一套 API key。能不能直接用我在这里配好的模型？",
      },
    },
    {
      kind: "assistant",
      rounds: [
        {
          thinking: {
            en: "Explain the gateway as: same model config exported as a standard API, its own tokens, protocol coverage, and how it links back to usage accounting.",
            zh: "把网关讲清楚：同一份模型配置导出成标准 API、它自己签发的 token、协议覆盖面，以及如何并回用量总账。",
          },
          seconds: 13,
          text: {
            en: `Yes — \`aiti-model-gateway\` serves the models in \`~/.pi/agent/models.json\` as a standard API, so a client only changes its base URL:

- **Protocols**: OpenAI chat completions (streaming + tools), Anthropic Messages, OpenAI Responses and Gemini \`generateContent\`; plus a models list and image generation. Claude Code only needs \`ANTHROPIC_BASE_URL\`; Codex-style clients use \`/responses\`.
- **Credentials**: the gateway issues its own tokens (\`aigw_…\`), stored as \`sha256(salt:token)\` only and revocable one by one. The real provider keys never leave pi-web.
- **Inside the workbench**: when you create a session on an external backend, the model picker grows a **pi: model** group — the same routing, no extra config. Aliases map hardcoded names (\`gpt-4o\` and friends) onto whatever you actually have.
- **Accounting**: gateway traffic is booked in **AI usage** under the gateway dimension; agents that already write their own token logs are not counted twice.

Docs: [model gateway](${DOCS.gatewayEn})`,
            zh: `可以——\`aiti-model-gateway\` 把 \`~/.pi/agent/models.json\` 里的模型按标准 API 提供出来，客户端只改 base URL：

- **协议**：OpenAI chat completions（流式 + tools）、Anthropic Messages、OpenAI Responses、Gemini \`generateContent\`，另有模型列表和图像生成。Claude Code 只认 \`ANTHROPIC_BASE_URL\`；Codex 那类客户端走 \`/responses\`。
- **凭据**：网关自己签发 token（\`aigw_…\`），只存 \`sha256(salt:token)\`，可以逐个吊销。真实的 provider key 不出 pi-web。
- **工作台内部**：在外部 agent 后端上新建会话时，模型选择器里会多出 **pi: 模型** 分组——同一套路由，不用额外配置。给硬编码 \`gpt-4o\` 这类名字的客户端配别名，就能映射到你实际有的模型。
- **并账**：网关流量按「网关」维度记进 **AI 用量**；自带 token 落盘的 agent 不会重复计一遍。

文档：[模型网关](${DOCS.gateway})`,
          },
        },
      ],
    },
    {
      kind: "user",
      gapMinutes: 1.6,
      text: {
        en: "If I make it reachable from another machine, what actually protects the quota?",
        zh: "如果我从别的机器访问它，真正保护额度的是什么？",
      },
    },
    {
      kind: "assistant",
      rounds: [
        {
          seconds: 7,
          text: {
            en: `The token — not the network. The host's CORS/origin gate exists for the devtools bridge and does not protect this endpoint once it is reachable, so treat the gateway like any other API:

- keep **requireToken** on and hand each client its own \`aigw_\` token, so revoking one does not break the others;
- watch the gateway dimension in AI usage for traffic you did not expect;
- if it is exposed beyond localhost, put it behind a tunnel with its own auth (TOTP) rather than a bare port.

Local-only clients can stay on \`127.0.0.1\`; the token still works and nothing else changes.`,
            zh: `保护额度的是 token，不是网络。宿主的 CORS/origin 闸门是给 devtools 桥用的，网关一旦可达，它并不保护这个端点——所以按普通 API 对待：

- 打开 **requireToken**，给每个客户端发自己的 \`aigw_\` token，吊销一个不影响其他；
- 在 AI 用量里盯「网关」维度，出现没预期的流量能立刻看到；
- 要暴露到 localhost 之外，挂在带独立认证（TOTP）的隧道后面，而不是裸开端口。

只在本机用的客户端留在 \`127.0.0.1\` 就行，token 照样生效，别的都不用改。`,
          },
        },
      ],
    },
  ],
};
