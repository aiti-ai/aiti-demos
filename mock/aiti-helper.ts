/**
 * aiti-helper mock: the toolbox help-points tab reads
 * /api/extensions/aiti-helper/helpers (the host aggregates every extension's
 * declared ai.skills). The recording never captured that route, so answer with
 * the full canned list — one entry per declared skill across the tier, in the
 * real payload shape (aiti-helper/index.ts GET /helpers → { ok, helpers }).
 * Paths use the demo home convention (/Users/demo/...); SKILL.md bodies are
 * never embedded — the detail route renders from title/summary.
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
  {
    "id": "acp-agent-add",
    "title": "AI 帮我添加 ACP 后端 agent",
    "owner": "aiti-acp-agent",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-acp-agent/skills/acp-agent-add/SKILL.md"
  },
  {
    "id": "acp-agent-diagnose",
    "title": "AI 帮我排查 ACP agent 没注册上",
    "owner": "aiti-acp-agent",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-acp-agent/skills/acp-agent-diagnose/SKILL.md"
  },
  {
    "id": "asr-gpu",
    "title": "ASR 服务 GPU 加速适配（识别 GPU / 查版本 / 升级 / 回退）",
    "owner": "aiti-ai-input",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-ai-input/skills/asr-gpu/SKILL.md"
  },
  {
    "id": "asr-server",
    "title": "ASR 语音识别服务器（8767）运维",
    "owner": "aiti-ai-input",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-ai-input/skills/asr-server/SKILL.md"
  },
  {
    "id": "schedule-task",
    "title": "AI 帮我管理定时任务",
    "summary": "用 schedule_task 工具创建/查询/修改/删除定时计划；教 cron 写法与模式选择",
    "owner": "aiti-ai-schedule",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-ai-schedule/skills/schedule-task/SKILL.md"
  },
  {
    "id": "edge-tts-install",
    "title": "AI 帮我安装/验证 edge-tts 后端（各平台）",
    "summary": "各平台（Linux/macOS/Windows）安装 edge-tts + 验证 + 启用 + 排障，让 aiti-ai-speek 跟读模式用上服务端音质",
    "owner": "aiti-ai-speek",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-ai-speek/skills/edge-tts-install/SKILL.md"
  },
  {
    "id": "tts-local-install",
    "title": "本地 TTS 服务：怎么开启、配置、排障",
    "summary": "跟读模式的本地语音引擎（Hojo-TTS-Light 40M/80M）怎么在设置面板一键开启、第一次要下什么、没声音/启动失败怎么修；用户零命令",
    "owner": "aiti-ai-speek",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-ai-speek/skills/tts-local-install/SKILL.md"
  },
  {
    "id": "tts-voice-setup",
    "title": "本地语音音色：内置音色、克隆音色、试听",
    "summary": "本地引擎的音色设置：Hojo 40M 的 17 个内置音色、80M/Qwen3 的克隆音色（3-30 秒参考音频 + 转录）、试听与删除、常见失败（转录不一致、webm 录音、切 provider 后失效）",
    "owner": "aiti-ai-speek",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-ai-speek/skills/tts-voice-setup/SKILL.md"
  },
  {
    "id": "usage-report",
    "title": "AI 帮我解读 AI 用量统计",
    "owner": "aiti-ai-usage",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-ai-usage/skills/usage-report/SKILL.md"
  },
  {
    "id": "write-append",
    "title": "AI 帮我写追加系统提示词",
    "summary": "起草一条追加进系统提示词的规则（pi APPEND_SYSTEM.md），可直接写入全局（~/.pi/agent/）或项目（<cwd>/.pi/）",
    "owner": "aiti-append-system",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-append-system/skills/write-append/SKILL.md"
  },
  {
    "id": "setup",
    "title": "配置火山方舟 AK/SK，点亮 ark-plan 套餐余量",
    "summary": "引导获取火山引擎 AK/SK、写入 aiti-ark-usage 的 config.json（API key 查不了套餐余量，必须 AK/SK）、并用 test 探针验证 ark-plan 适配器出数。",
    "owner": "aiti-ark-usage",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-ark-usage/skills/setup/SKILL.md"
  },
  {
    "id": "config-instance",
    "title": "AI 帮我配置 cc-connect 实例 / 项目 / 平台",
    "summary": "从表单生成 config.toml——配置实例的 management/bridge 端口、项目（agent/工作目录/模型/平台凭据）",
    "owner": "aiti-channels",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-channels/skills/config-instance/SKILL.md"
  },
  {
    "id": "im-attachments",
    "title": "查看 / 提取通过 IM 渠道收到的附件文件",
    "summary": "定位 cc-connect 收到（用户经钉钉/飞书等聊天发给机器人）的附件文件，并读取/提取",
    "owner": "aiti-channels",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-channels/skills/im-attachments/SKILL.md"
  },
  {
    "id": "im-send",
    "title": "AI 帮我发 IM 消息（钉钉/飞书/微信…）",
    "summary": "经 cc-connect 向 IM 渠道发文本消息，并自动记录消息日志",
    "owner": "aiti-channels",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-channels/skills/im-send/SKILL.md"
  },
  {
    "id": "im-status",
    "title": "查看 IM 渠道状态 / 会话 / 消息日志",
    "summary": "汇总 cc-connect 进程状态、项目/平台、活跃会话、发消息记录",
    "owner": "aiti-channels",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-channels/skills/im-status/SKILL.md"
  },
  {
    "id": "install-cc",
    "title": "AI 帮我安装 / 更新 cc-connect",
    "summary": "检测当前/最新版本，安装或更新 cc-connect 二进制（justget 多源竞速 + gitee 镜像）",
    "owner": "aiti-channels",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-channels/skills/install-cc/SKILL.md"
  },
  {
    "id": "instance-manage",
    "title": "AI 帮我启动 / 停止 / 重启 cc-connect 实例",
    "summary": "启动/停止/重启 cc-connect 实例（default 或自建），多实例独立管理",
    "owner": "aiti-channels",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-channels/skills/instance-manage/SKILL.md"
  },
  {
    "id": "command-create",
    "title": "AI 帮我写命令",
    "owner": "aiti-cmd",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-cmd/skills/command-create/SKILL.md"
  },
  {
    "id": "command-fill",
    "title": "AI 帮我填命令表单",
    "owner": "aiti-cmd",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-cmd/skills/command-fill/SKILL.md"
  },
  {
    "id": "command-fix",
    "title": "AI 优化/修复命令",
    "owner": "aiti-cmd",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-cmd/skills/command-fix/SKILL.md"
  },
  {
    "id": "command-run",
    "title": "AI 帮我执行命令",
    "owner": "aiti-cmd",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-cmd/skills/command-run/SKILL.md"
  },
  {
    "id": "codehub-code",
    "title": "仓库 / 分支 / 克隆（多平台代码托管）",
    "summary": "用 aiti_codehub_repos / aiti_codehub_branches 浏览多平台仓库与分支，并指导克隆到工作区",
    "owner": "aiti-codehub",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-codehub/skills/codehub-code/SKILL.md"
  },
  {
    "id": "codehub-setup",
    "title": "平台接入配置（PAT / OAuth / 设备码向导）",
    "summary": "逐步指导用户配置四个平台的 PAT、云效 OAuth（DCR+PKCE）、GitHub/GitLab 设备码与多账号（别名/默认/删除）",
    "owner": "aiti-codehub",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-codehub/skills/codehub-setup/SKILL.md"
  },
  {
    "id": "codehub-workitems",
    "title": "工作项检索与开发动作（云效 / GitHub / GitLab / Jira / Linear / Azure Boards / TAPD / YouTrack / 飞书项目）",
    "summary": "用 aiti_codehub_* 工具跨平台查工作项/Issues、取详情与评论、按模板建分支、创建合并请求",
    "owner": "aiti-codehub",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-codehub/skills/codehub-workitems/SKILL.md"
  },
  {
    "id": "configs-commit",
    "title": "AI 帮我提交配置",
    "summary": "先看变更（含拦截明细），确认无敏感/超大文件后提交配置仓",
    "owner": "aiti-configs",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-configs/skills/configs-commit/SKILL.md"
  },
  {
    "id": "configs-restore",
    "title": "AI 帮我回滚配置",
    "summary": "查看历史版本，确认目标 commit 后走恢复协议五步走（固化现场→tag→checkout→写回源→复测→写 HEAD，不丢数据）",
    "owner": "aiti-configs",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-configs/skills/configs-restore/SKILL.md"
  },
  {
    "id": "containers-ops",
    "title": "容器排障（aiti-containers 面板 / docker & podman）",
    "summary": "用 aiti-containers 的 agent 工具定位容器、读日志、进容器验证，给出可执行的修复动作（危险操作先征得同意）",
    "owner": "aiti-containers",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-containers/skills/containers-ops/SKILL.md"
  },
  {
    "id": "jank-debug",
    "title": "调试页面卡顿（cpu-meter 现场分析）",
    "summary": "读取 aiti-cpu-meter 检测器现场（流畅度分/长任务/LoAF 脚本归因/卡顿快照），对照本仓历史卡顿案例定位主线程元凶，给出可执行修复建议",
    "owner": "aiti-cpu-meter",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-cpu-meter/skills/jank-debug/SKILL.md"
  },
  {
    "id": "doc-search",
    "title": "搜索文档中心",
    "summary": "在 workspace 文档中心做全文检索（FTS5 + 权重融合排序），返回带 snippet 高亮的文档清单（路径/标题/更新时间/tags）。支持 tag 过滤（如 方案、docs、design）。",
    "owner": "aiti-doc-center",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-doc-center/skills/doc-search/SKILL.md"
  },
  {
    "id": "install-soffice",
    "title": "AI 帮我在服务器安装 LibreOffice",
    "summary": "pi-web 所在服务器缺少 LibreOffice (soffice) 导致 .doc/.xls/.ppt 老格式无法在线转换 / PDF 预览时，AI 自动检测平台并安装（Linux 多发行版 / Windows winget / macOS brew），装完自动验证",
    "owner": "aiti-editor",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-editor/skills/install-soffice/SKILL.md"
  },
  {
    "id": "ext-create",
    "title": "AI 帮我建扩展",
    "summary": "从 ext-jsx-client 模板创建新扩展——复制/改名/写组件/构建/部署/生效，含坑速查",
    "owner": "aiti-extman",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-extman/skills/ext-create/SKILL.md"
  },
  {
    "id": "ext-modify",
    "title": "AI 帮我改扩展",
    "summary": "定位扩展源码→改 entry/client/server/i18n/skills→重建 JSX client（若有）→部署→reload",
    "owner": "aiti-extman",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-extman/skills/ext-modify/SKILL.md"
  },
  {
    "id": "ext-protocol-upgrade",
    "title": "AI 帮我升级扩展协议",
    "summary": "读协议规范与版本迁移手册 → 逐跳迁移源码 → 更新 package.json 声明 → 构建/测试/部署",
    "owner": "aiti-extman",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-extman/skills/ext-protocol-upgrade/SKILL.md"
  },
  {
    "id": "ext-publish",
    "title": "AI 帮我发布扩展",
    "summary": "发 npm 包到 npmjs（可被 extman 的 npm: 来源安装）→ 写 docs/extensions/<id>.md → 发 PR 进在线注册表",
    "owner": "aiti-extman",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-extman/skills/ext-publish/SKILL.md"
  },
  {
    "id": "extman-install",
    "title": "AI 帮我装扩展",
    "summary": "从 git/npm/本地/zip 安装，含发行者信任门控流程",
    "owner": "aiti-extman",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-extman/skills/extman-install/SKILL.md"
  },
  {
    "id": "extman-recommend",
    "title": "AI 帮我选扩展",
    "summary": "按能力描述在已装 + 在线注册表里推荐扩展，找不到就建议新建",
    "owner": "aiti-extman",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-extman/skills/extman-recommend/SKILL.md"
  },
  {
    "id": "extman-status",
    "title": "AI 帮我体检扩展",
    "summary": "读全量状态 + 在线注册表，汇报启停/加载失败/版本更新/功能开关",
    "owner": "aiti-extman",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-extman/skills/extman-status/SKILL.md"
  },
  {
    "id": "extman-toggle",
    "title": "AI 帮我启停/卸载/重载",
    "summary": "启停/卸载/重载扩展 + 逐项开关功能（features）",
    "owner": "aiti-extman",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-extman/skills/extman-toggle/SKILL.md"
  },
  {
    "id": "float-dialog-adapter",
    "title": "AI 帮我把弹窗接入浮动契约（拖拽/缩放/小屏全屏/最大化）",
    "owner": "aiti-float",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-float/skills/float-dialog-adapter/SKILL.md"
  },
  {
    "id": "pre-review",
    "title": "pre-review",
    "owner": "aiti-git-review",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-git-review/skills/pre-review/SKILL.md"
  },
  {
    "id": "rollback-session",
    "title": "回滚会话的文件变更（恢复到指定提交）",
    "summary": "用 aiti-git-trace 的安全机制把工作区文件恢复到追踪历史中的某个提交（先自动打 safety 存档，可再回滚）。涉及 storeRoot/sessionId/targetCommit 三个参数。",
    "owner": "aiti-git-trace",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-git-trace/skills/rollback-session/SKILL.md"
  },
  {
    "id": "trace-ops",
    "title": "查询会话的 AI 文件追踪操作",
    "summary": "读取 aiti-git-trace 台账，列出某会话被追踪的全部 AI 文件操作（op 编号/工具/变更文件），可用于「这个文件是谁改的」「这轮对话动了哪些文件」类问题。",
    "owner": "aiti-git-trace",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-git-trace/skills/trace-ops/SKILL.md"
  },
  {
    "id": "watch-path",
    "title": "管理关注路径（cwd 之外的追踪范围）",
    "summary": "查看/添加/删除 aiti-git-trace 的 workspace 级关注路径。关注路径中已识别的 git 仓会被副 store 正式追踪（cwd 之外的多仓场景）。",
    "owner": "aiti-git-trace",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-git-trace/skills/watch-path/SKILL.md"
  },
  {
    "id": "helper-history",
    "title": "AI 帮我整理历史",
    "owner": "aiti-helper",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-helper/skills/helper-history/SKILL.md"
  },
  {
    "id": "skill-manage",
    "title": "AI 帮我新增/修改 skill",
    "owner": "aiti-helper",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-helper/skills/skill-manage/SKILL.md"
  },
  {
    "id": "mail-setup",
    "title": "邮件 · 配置 SMTP / 帮我发邮件 / 查发送记录",
    "owner": "aiti-mail",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-mail/skills/mail-setup/SKILL.md"
  },
  {
    "id": "model-check",
    "title": "AI 帮我检查模型可用性",
    "summary": "探测各模型当前是否可用 / 429 限流 / 预计何时恢复，看历史识别可用窗口",
    "owner": "aiti-model-check",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-model-check/skills/model-check/SKILL.md"
  },
  {
    "id": "model-config",
    "title": "AI 帮我调整模型探测配置",
    "summary": "查看/修改 aiti-model-check 配置（modelsPath / probe / watch / history）",
    "owner": "aiti-model-check",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-model-check/skills/model-config/SKILL.md"
  },
  {
    "id": "ai-gateway",
    "title": "Export pi models to an external agent",
    "summary": "Issue a gateway token and hand the user an OpenAI-compatible base URL + key for qodercli / codex-like CLIs / openai SDK.",
    "owner": "aiti-model-gateway",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-model-gateway/skills/ai-gateway/SKILL.md"
  },
  {
    "id": "model-params-fill",
    "title": "AI 帮我补全模型参数（查权威数据 → 写 models-store → 回填参数）",
    "summary": "模型在所有数据源（models.json / 内置目录 / models.dev / OpenRouter / LiteLLM）都查不到参数、被保存成裸条目时，上网查权威数据（官方文档 / /models 接口 / models.dev），写入 ~/.pi/agent/models-store.json（运行时权威模型库），并把参数回填到模型向导的参数面板（浮窗，或双栏右侧详情内嵌面板），用户点击保存生效。",
    "owner": "aiti-model-wizard",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-model-wizard/skills/model-params-fill/SKILL.md"
  },
  {
    "id": "model-wizard",
    "title": "AI 帮我添加 AI 提供商/模型",
    "summary": "搜提供商目录 → 填 token → 测试连通 → 选模型 → 写入 models.json；支持单 key 与多 key（apiKeys，每个带 name/rpm，轮转防 429）",
    "owner": "aiti-model-wizard",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-model-wizard/skills/model-wizard/SKILL.md"
  },
  {
    "id": "configure-target",
    "title": "AI 帮我配置分享目标",
    "summary": "一步步拿到并填入 Gitee / ImgBB / 兰空 / OSS / Joplin / memos 等平台的 token 或密钥，再测活保存",
    "owner": "aiti-msg-share",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-msg-share/skills/configure-target/SKILL.md"
  },
  {
    "id": "import-sxcu",
    "title": "AI 帮我导入 ShareX .sxcu 配置",
    "summary": "校验 .sxcu 配置的兼容性并注册为新的分享目标（ShareX 官方仓 148 份配置可直接用）",
    "owner": "aiti-msg-share",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-msg-share/skills/import-sxcu/SKILL.md"
  },
  {
    "id": "troubleshoot",
    "title": "AI 帮我排查分享失败",
    "summary": "读分享历史定位失败原因（网络不可达 / token 失效 / 内容超限 / 服务已关停），给出换目标或修配置的建议",
    "owner": "aiti-msg-share",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-msg-share/skills/troubleshoot/SKILL.md"
  },
  {
    "id": "pair-usage",
    "title": "设备互连帮我发消息/传文件",
    "owner": "aiti-pair",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-pair/skills/pair-usage/SKILL.md"
  },
  {
    "id": "prompt-create",
    "title": "AI 帮我写 prompt",
    "owner": "aiti-prompts",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-prompts/skills/prompt-create/SKILL.md"
  },
  {
    "id": "ui-env-setup",
    "title": "AI 帮我选显示模式",
    "owner": "aiti-ui-env",
    "skillPath": "/Users/demo/.pi/web/extensions/aiti-ui-env/skills/ui-env-setup/SKILL.md"
  },
  {
    "id": "demo-humor",
    "title": "AI 帮我玩 demo 幽默彩蛋",
    "summary": "读取/切换 demo 扩展自带的幽默语料彩蛋",
    "owner": "demo",
    "skillPath": "/Users/demo/.pi/web/extensions/demo/skills/demo-humor/SKILL.md"
  },
  {
    "id": "demo-selfcheck",
    "title": "AI 帮我跑 demo 扩展自检",
    "summary": "逐项调用 demo 的 server api 检查各扩展点是否正常",
    "owner": "demo",
    "skillPath": "/Users/demo/.pi/web/extensions/demo/skills/demo-selfcheck/SKILL.md"
  },
  {
    "id": "agent-adapter",
    "title": "AI 帮我接入新 agent 的会话",
    "owner": "session-manager",
    "skillPath": "/Users/demo/.pi/web/extensions/session-manager/skills/agent-adapter/SKILL.md"
  },
  {
    "id": "session-archive",
    "title": "AI 帮我归档旧会话",
    "owner": "session-manager",
    "skillPath": "/Users/demo/.pi/web/extensions/session-manager/skills/session-archive/SKILL.md"
  },
  {
    "id": "session-find",
    "title": "AI 帮我找会话",
    "owner": "session-manager",
    "skillPath": "/Users/demo/.pi/web/extensions/session-manager/skills/session-find/SKILL.md"
  },
  {
    "id": "my-release-notes",
    "title": "起草发布说明",
    "summary": "从提交历史草拟双语 release notes",
    "owner": "aiti-helper",
    "user": true,
    "skillPath": "/Users/demo/.pi/agent/skills/my-release-notes/SKILL.md"
  }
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
