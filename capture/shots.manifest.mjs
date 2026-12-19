/**
 * Documentation screenshot manifest (consumed by capture/shots.mjs).
 *
 * Fields:
 *   id       unique slug; the output path is images/<lang>/<id>.png
 *   page     the aiti-docs page that will reference the image (docs/<page>)
 *   subject  what the image shows (one line, for humans)
 *   url      demo route to open
 *   actions  tiny action list: {click|clickRole|clickText|clickExactText|clickOptionalText|
 *            fill:[sel,val]|press|wait|waitFor|evaluate}; values may be {en, zh} maps
 *   target   "viewport" or { selector, padding }
 *   hide     extra CSS selectors hidden before the shot
 *   storage  localStorage entries written before the app boots (panel widths,
 *            demo feature flags) so a capture can shape its own layout
 *   expectData / expectFrameData / minChars  data assertions before shooting
 *   langs    optional subset of ["zh","en"] (default both)
 *   status   planned | captured (bookkeeping only)
 *
 * The extension-page entries are generated from the aiti-docs extension catalog
 * so a new extension automatically joins the shot list.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const demoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const docsDir = resolve(demoDir, "..", "aiti-docs", "docs");

const EXTMAN = '[data-ext-float-key="aiti-extman:panel"]';

const CORE = [
  {
    id: "home/hero",
    page: "README.md",
    subject: "工作台全貌：会话侧栏 + 聊天区 + 扩展工具条",
    url: "/",
    target: "viewport",
    status: "captured",
  },
  {
    id: "guide/quick-start-main",
    page: "guide/quick-start.md",
    subject: "新建会话：快速上手卡、输入框、模型/推理选择",
    url: "/",
    actions: [{ click: 'button[title*="Ctrl+Alt+N"]' }, { wait: 500 }],
    target: "viewport",
    status: "captured",
  },
  {
    id: "guide/quick-start-model-picker",
    page: "guide/quick-start.md",
    subject: "模型选择器：按服务商分组的模型列表",
    url: "/",
    actions: [
      { click: 'button[title*="Ctrl+Alt+N"]' },
      { clickRole: { en: "^Select model$", zh: "^选择模型$" } },
      { waitFor: 'div[role="listbox"]' },
      { wait: 300 },
    ],
    target: { selector: 'div[role="listbox"]', padding: 8 },
    status: "planned",
  },
  {
    id: "guide/quick-start-first-chat",
    page: "guide/quick-start.md",
    subject: "首轮对话：消息、工具卡与命令日志",
    url: "/",
    actions: [
      { clickText: { en: "Full command logs: what the filter ate", zh: "命令全量日志：被过滤掉的那段" } },
      { wait: 700 },
    ],
    target: "viewport",
    status: "planned",
  },
  {
    id: "guide/install-first-run",
    page: "guide/install.md",
    subject: "首启配置：添加模型的提供商搜索",
    url: "/",
    actions: [
      { clickRole: { en: "^(Models)$", zh: "^(模型)$" } },
      { waitFor: ".settings-dialog-surface" },
      { clickRole: { en: "Add model", zh: "添加模型" } },
      { wait: 600 },
    ],
    target: { selector: ".settings-dialog-surface", padding: 0 },
    status: "planned",
  },
  {
    id: "extensions/README",
    page: "extensions/README.md",
    subject: "扩展管理面板：目录 + 详情",
    url: "/",
    actions: [
      { clickRole: "^(Extensions|扩展)$" },
      { waitFor: EXTMAN },
      { wait: 400 },
    ],
    target: { selector: EXTMAN, padding: 0 },
    status: "captured",
  },
  {
    id: "extensions/session-manager",
    page: "extensions/session-manager.md",
    subject: "All Sessions 侧栏：多 agent 历史会话",
    url: "/",
    target: { selector: "#session-sidebar", padding: 0 },
    status: "captured",
  },
  {
    id: "guide/features-multi-agent",
    page: "guide/features.md",
    subject: "多 agent 同堂：一个侧栏汇集各家会话",
    url: "/",
    actions: [
      { clickText: { en: "Many agents, one sidebar", zh: "多个 agent，一个侧栏" } },
      { wait: 700 },
    ],
    target: "viewport",
    status: "planned",
  },
  {
    id: "guide/features-detached",
    page: "guide/features.md",
    subject: "会话脱离服务进程：子进程管理面板",
    url: "/",
    actions: [
      { click: { en: 'button[title^="Open the process tree"]:visible', zh: 'button[title^="打开子进程管理"]:visible' } },
      { waitFor: '[data-ext-float-key="aiti-proc-tree:panel"]' },
      { wait: 400 },
    ],
    target: { selector: '[data-ext-float-key="aiti-proc-tree:panel"]', padding: 0 },
    status: "planned",
  },
  {
    id: "products/app-center",
    page: "products/aiti-agent.md",
    subject: "应用中心：全部扩展应用一览",
    url: "/",
    actions: [
      { clickRole: { en: "^(App Center)$", zh: "^(应用中心)$" } },
      { wait: 500 },
    ],
    target: "viewport",
    status: "planned",
  },
  {
    id: "guide/features-composer",
    page: "guide/features.md",
    subject: "输入框与消息工作流：排队、插队与队列面板",
    alt: {
      zh: "并行工作教程：队列、插队与多文件夹的输入框工作流",
      en: "The parallel-work tutorial: queues, steering and multi-folder composer workflow",
    },
    url: "/",
    actions: [
      { clickText: { en: "Parallel work: queues, worktrees, many folders", zh: "并行工作：队列、Worktree 与多文件夹" } },
      { wait: 700 },
    ],
    target: "viewport",
    autoInsert: false,
    status: "planned",
  },
  {
    id: "extensions/aiti-model-check",
    page: "extensions/aiti-model-check.md",
    subject: "模型可用性检查：状态 / 余额 / 历史",
    alt: {
      zh: "模型可用性检查：按 provider 的状态、余额与历史",
      en: "Model availability check: status, balance and history per provider",
    },
    url: "/",
    actions: [
      { clickRole: { en: "^(Models)$", zh: "^(模型)$" } },
      { waitFor: ".settings-dialog-surface" },
      { clickRole: { en: "^(Check)$", zh: "^(检查)$" } },
      { wait: 700 },
    ],
    target: { selector: ".settings-dialog-surface", padding: 0 },
    expectData: "可用|available",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "guide/architecture",
    page: "guide/architecture.md",
    subject: "会话托管形态：服务重启后任务继续",
    alt: { zh: "会话托管：服务重启后任务继续运行", en: "Session hosting: work keeps running across a service restart" },
    url: "/",
    actions: [{ clickText: { en: "Does my run survive a restart?", zh: "服务重启，任务会断吗？" } }, { wait: 700 }],
    target: "viewport",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-git-trace",
    page: "extensions/aiti-git-trace.md",
    subject: "AI 改动的归因：哪句话、哪次操作改了哪些文件",
    alt: { zh: "AI 改动归因：会话、提示词与文件改动的关系", en: "AI change attribution: sessions, prompts and the files they changed" },
    url: "/",
    actions: [{ clickText: { en: "What did the agent actually change?", zh: "agent 到底改了什么？" } }, { wait: 700 }],
    target: "viewport",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-ui-env",
    page: "extensions/aiti-ui-env.md",
    subject: "无头机器的虚拟屏：手机也能连",
    alt: { zh: "无头服务器：虚拟显示与手机访问", en: "A headless box: virtual display reachable from a phone" },
    url: "/",
    actions: [{ clickText: { en: "A headless box, reachable from my phone", zh: "没有显示器的机器，从手机够得着" } }, { wait: 700 }],
    target: "viewport",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-folder",
    page: "extensions/aiti-folder.md",
    subject: "文件浏览、@ 引用与 Diff",
    alt: { zh: "文件浏览、@ 引用与 Diff 演示", en: "Files, @mentions and diffs" },
    url: "/",
    actions: [{ clickText: { en: "Files, @mentions and diffs", zh: "文件浏览、@ 引用与 Diff" } }, { wait: 700 }],
    target: "viewport",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-devtools",
    page: "extensions/aiti-devtools.md",
    subject: "页面调试：把 AI 请到页面现场",
    alt: { zh: "页面调试：把 AI 请到页面现场", en: "Page debugging: bringing AI onto the page" },
    url: "/",
    actions: [
      { click: { en: 'button[title="Search conversations"]', zh: 'button[title="搜索对话"]' } },
      { fill: ["#session-sidebar input", { en: "Debug the page you are building", zh: "调试你正在开发的页面" }] },
      { wait: 400 },
      { clickText: { en: "Debug the page you are building", zh: "调试你正在开发的页面" } },
      { wait: 700 },
    ],
    target: "viewport",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-subagents",
    page: "extensions/aiti-subagents.md",
    subject: "技能、插件与子代理",
    alt: { zh: "技能、插件与子代理", en: "Skills, plugins and subagents" },
    url: "/",
    actions: [
      { click: { en: 'button[title="Search conversations"]', zh: 'button[title="搜索对话"]' } },
      { fill: ["#session-sidebar input", { en: "Skills, plugins and subagents", zh: "技能、插件与子代理" }] },
      { wait: 400 },
      { clickText: { en: "Skills, plugins and subagents", zh: "技能、插件与子代理" } },
      { wait: 700 },
    ],
    target: "viewport",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-ai-input",
    page: "extensions/aiti-ai-input.md",
    subject: "输入增强：输入即命令的智能建议",
    alt: {
      zh: "输入增强：在输入框打「模型」即弹出命令与应用建议",
      en: "Input enhancer: typing a keyword pops up command and app suggestions",
    },
    url: "/",
    actions: [{ click: "textarea" }, { type: { en: "model", zh: "模型" } }, { wait: 700 }],
    target: { selector: "#aiti-suggest-popup", padding: 0 },
    expectData: "Suggestions|建议|模型|model",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-configs",
    page: "extensions/aiti-configs.md",
    subject: "配置弄坏了怎么回退：版本化与恢复",
    alt: { zh: "配置弄坏了怎么回退：版本化与恢复", en: "Breaking a config and getting back: versioning and recovery" },
    url: "/",
    actions: [
      { click: { en: 'button[title="Search conversations"]', zh: 'button[title="搜索对话"]' } },
      { fill: ["#session-sidebar input", { en: "I broke it — what is the way back?", zh: "把它弄坏了，怎么回得去？" }] },
      { wait: 400 },
      { clickText: { en: "I broke it — what is the way back?", zh: "把它弄坏了，怎么回得去？" } },
      { wait: 700 },
    ],
    target: "viewport",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-sheet-univer",
    page: "extensions/aiti-sheet-univer.md",
    subject: "不离开工作台：文档、表格与邮件面板",
    alt: { zh: "不离开工作台：文档、表格与邮件面板", en: "Specs, sheets and mail without leaving the workbench" },
    url: "/",
    actions: [
      { click: { en: 'button[title="Search conversations"]', zh: 'button[title="搜索对话"]' } },
      { fill: ["#session-sidebar input", { en: "Specs, sheets and mail without leaving", zh: "不离开工作台，看文档、改表格、发邮件" }] },
      { wait: 400 },
      { clickText: { en: "Specs, sheets and mail without leaving", zh: "不离开工作台，看文档、改表格、发邮件" } },
      { wait: 700 },
    ],
    target: "viewport",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-provider-usage",
    page: "extensions/aiti-provider-usage.md",
    subject: "模型额度与密钥：余额、配额与多 key",
    alt: { zh: "模型额度与密钥：余额、配额与多 key 管理", en: "Models, quotas and secrets: balance, quota and multi-key management" },
    url: "/",
    actions: [
      { click: { en: 'button[title="Search conversations"]', zh: 'button[title="搜索对话"]' } },
      { fill: ["#session-sidebar input", { en: "Models, quotas and secrets", zh: "模型、额度与密钥" }] },
      { wait: 400 },
      { clickText: { en: "Models, quotas and secrets", zh: "模型、额度与密钥" } },
      { wait: 700 },
    ],
    target: "viewport",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-editor",
    page: "extensions/aiti-editor.md",
    subject: "右侧文件面板：Markdown 预览 + 目录",
    alt: { zh: "右侧文件面板：Markdown 预览与目录", en: "Right file panel: Markdown preview with a table of contents" },
    url: "/",
    actions: [{ clickExactText: "README.md" }, { wait: 700 }],
    target: { selector: "#file-panel", padding: 0 },
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-toolbox",
    page: "extensions/aiti-toolbox.md",
    subject: "输入框工具箱：工具 / MCP / skills / 帮助点",
    alt: { zh: "输入框工具箱：工具、MCP、skills、帮助点、仓库与功能", en: "The composer toolbox: tools, MCP, skills, help points, registry and actions" },
    url: "/",
    actions: [
      { click: 'button[title*="Ctrl+Alt+N"]' },
      { wait: 500 },
      { clickTitle: { en: "Toolbox: browse and invoke tools / MCP / skills / help points / registry / actions", zh: "工具箱：浏览并调用工具 / MCP / skills / 帮助点 / 仓库 / 功能" } },
      { wait: 700 },
    ],
    target: { selector: '[data-ext-float-key="aiti-toolbox"]', padding: 0 },
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-draft-keeper",
    page: "extensions/aiti-draft-keeper.md",
    subject: "草稿持久化：刷新后输入框内容仍在",
    alt: {
      zh: "草稿持久化：浏览器刷新后，输入框里写到一半的提示词仍在",
      en: "Draft persistence: the half-written prompt is still in the composer after a reload",
    },
    url: "/",
    actions: [
      { click: "textarea" },
      { fill: ["textarea", { en: "Draft: half-written prompt, still here after reload", zh: "草稿：写到一半的提示词，刷新后还在" }] },
      { wait: 600 },
      { reload: true },
      { wait: 1200 },
    ],
    target: { selector: "fieldset.chat-input-shell", padding: 8 },
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-ctx-meter",
    page: "extensions/aiti-ctx-meter.md",
    subject: "上下文用量：点百分比打开会话信息面板",
    alt: {
      zh: "上下文用量：点输入区百分比打开会话信息面板（上下文占比、token、成本）",
      en: "Context usage: clicking the percentage opens the session info panel (context share, tokens, cost)",
    },
    url: "/",
    actions: [
      { click: 'button[title*="context:"]:visible' },
      { waitFor: ".session-info-popover" },
      { wait: 500 },
    ],
    target: { box: [360, 60, 1080, 236] },
    expectData: "Context|上下文",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-msg-smart",
    page: "extensions/aiti-msg-smart.md",
    subject: "消息智能操作弹层：复制/引用/填充/新会话/分享",
    alt: {
      zh: "消息智能操作弹层：复制、引用、填充、新会话、分享",
      en: "The message smart-action popup: copy, quote, fill, new session, share",
    },
    url: "/",
    actions: [
      { clickText: { en: "The screen has four areas", zh: "整个界面分为四个区域" } },
      { wait: 500 },
    ],
    target: { selector: "[data-msg-smart-card]", padding: 8 },
    deviceScaleFactor: 2,
    expectData: "Copy|复制",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-ark-usage",
    page: "extensions/aiti-ark-usage.md",
    subject: "额度面板里的 Volcano Ark Plan 额度行",
    alt: {
      zh: "Provider 额度面板：Volcano Ark Plan 的额度行（由 aiti-ark-usage 提供）",
      en: "Provider quota panel: the Volcano Ark Plan row supplied by aiti-ark-usage",
    },
    url: "/",
    actions: [
      { click: 'button[title*="context:"]:visible' },
      { waitFor: ".session-info-popover" },
      { wait: 1400 },
    ],
    target: { box: [360, 398, 1080, 382] },
    autoInsert: true,
    status: "planned",
  },
  {
    id: "guide/demo-gomoku",
    page: "guide/demo-projects.md",
    subject: "五子棋 demo：对弈棋盘 + 给 AI 的下棋简报",
    alt: {
      zh: "五子棋 demo：棋盘、给 AI 的下棋简报与三步上手说明",
      en: "The gomoku demo: the board, the brief for the AI and the three-step guide",
    },
    base: "http://127.0.0.1:5174",
    url: "/",
    actions: [
      { wait: 1500 },
      ...[[7, 7], [8, 8], [7, 8], [8, 7], [6, 6], [9, 9]].flatMap(([row, col]) => [{ click: `button.cell[data-row="${row}"][data-col="${col}"]` }, { wait: 300 }]),
      { wait: 800 },
      { selectOption: ['select:has(option[value="zh-CN"])', { en: "en", zh: "zh-CN" }] },
      { wait: 600 },
    ],
    target: "viewport",
    autoInsert: true,
    status: "planned",
  },
];

// Hand-designed extension feature entries: each opens the extension's own panel from a
// real entry (an App Center tile, a composer control, the message area) and clips to it.
// Never a metadata page, never an empty panel.
const appCenterTile = (label) => [
  { clickRole: { en: "^(App Center)$", zh: "^(应用中心)$" } },
  { wait: 350 },
  { fill: [{ en: 'input[placeholder^="Search apps"]', zh: 'input[placeholder^="搜索应用"]' }, label] },
  { wait: 350 },
  { clickTileAny: [label.zh, label.en] },
  { wait: 1200 },
];

const FEATURE = [
  {
    id: "extensions/aiti-git-review",
    page: "extensions/aiti-git-review.md",
    subject: "代码审核选择器：未提交变更 / 指定基线 / 两版本对比 + 已有审核任务",
    alt: {
      zh: "代码审核选择器：工作区未提交变更、指定基线或两版本对比，以及已有的审核任务",
      en: "The review picker: uncommitted worktree changes, a baseline or two-ref diff, plus existing review tasks",
    },
    url: "/",
    actions: appCenterTile({ en: "Review", zh: "审核" }),
    target: { selector: 'div[style*="min(680px"]', padding: 0 },
    expectData: "Probe|探测",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-git-history",
    page: "extensions/aiti-git-history.md",
    subject: "Git 历史：提交列表 + 文件历史 / Blame / Compare / Reflog 页签",
    alt: {
      zh: "Git 历史页：提交列表与筛选栏，文件历史、Blame、Compare、Reflog 页签",
      en: "The Git History page: the commit list with filters and the File history / Blame / Compare / Reflog tabs",
    },
    url: "/",
    actions: appCenterTile({ en: "History", zh: "历史" }),
    target: "viewport",
    expectData: "Commits|File history|提交|文件历史",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-helper",
    page: "extensions/aiti-helper.md",
    subject: "AI 助手面板：按扩展分组的技能库 + 一句话交给它做",
    alt: {
      zh: "AI 助手面板：按扩展分组的技能库，以及一句话交给它执行的输入框",
      en: "The AI Helper panel: a skill library grouped by extension and a one-line box to hand it a job",
    },
    url: "/",
    actions: appCenterTile({ en: "AI assistant", zh: "AI 助手" }),
    target: { box: [842, 70, 584, 581] },
    expectData: "General Skills|通用 Skills",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-hotkeys",
    page: "extensions/aiti-hotkeys.md",
    subject: "快捷键面板：按分组列出绑定、冲突与启用状态",
    alt: {
      zh: "快捷键面板：按分组列出的按键绑定、冲突与启用状态",
      en: "The keyboard shortcuts panel: bindings grouped by area, with conflicts and enable state",
    },
    url: "/",
    actions: appCenterTile({ en: "Keyboard shortcuts", zh: "快捷键" }),
    target: { selector: '[data-ext-float][data-ext-float-w="780"]', padding: 0 },
    expectData: "COMPOSER|composer.compact",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-model-recent",
    page: "extensions/aiti-model-recent.md",
    subject: "模型选择器顶部的「最近使用」分组",
    alt: {
      zh: "模型选择器顶部多出的「最近使用」分组（刚选过的模型排在最前）",
      en: "The Recently used group at the top of the model selector (the model just picked comes first)",
    },
    url: "/",
    actions: [
      { clickRole: "GPT-5\\.5" },
      { wait: 500 },
      { clickExactText: "DeepSeek V4 Pro" },
      { wait: 700 },
      { clickRole: "DeepSeek V4 Pro" },
      { waitFor: 'div[role="listbox"]' },
      { wait: 400 },
    ],
    target: { selector: 'div[role="listbox"]', padding: 6 },
    expectData: "RECENTLY USED|最近使用",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-msg-share",
    page: "extensions/aiti-msg-share.md",
    subject: "分享中心：可编辑预览 + 脱敏开关 + 保存到 / 分享目标",
    alt: {
      zh: "分享中心：可编辑的内容预览、页面信息与脱敏开关、保存到与分享目标",
      en: "The share center: an editable preview, page-info and redaction toggles, save-to and share targets",
    },
    url: "/",
    actions: appCenterTile({ en: "Share center", zh: "分享中心" }),
    target: { box: [310, 130, 820, 640] },
    expectData: "Share targets|分享目标",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-msg-anchor",
    page: "extensions/aiti-msg-anchor.md",
    subject: "消息锚点横幅：顶部常驻「当前屏幕内容来自哪条输入」",
    alt: {
      zh: "消息锚点横幅：滚动后顶部常驻显示当前屏幕内容来自哪条用户输入",
      en: "The message anchor banner: after scrolling, the top keeps showing which user input produced what is on screen",
    },
    url: "/",
    actions: [
      { evaluate: () => { const sc = document.querySelector("[data-chat-scroll]"); if (sc) sc.scrollTop = 700; } },
      { wait: 700 },
    ],
    target: { box: [786, 34, 510, 54] },
    deviceScaleFactor: 2,
    minChars: 5,
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-msg-nav",
    page: "extensions/aiti-msg-nav.md",
    subject: "右侧滚动导航条：到最早 / 上一个输入 / 下一个输入 / 到最新",
    alt: {
      zh: "右侧滚动导航条：到最早、上一个用户输入、下一个用户输入、到最新",
      en: "The right-side scroll nav: to earliest, previous user input, next user input, to latest",
    },
    url: "/",
    target: { box: [1272, 36, 64, 228] },
    deviceScaleFactor: 2,
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-quickstart",
    page: "extensions/aiti-quickstart.md",
    subject: "新会话的快速上手卡：目录、发送、@ 引用、模型与 demo 项目",
    alt: {
      zh: "新会话页的快速上手卡：选目录、发出第一条消息、@ 引用文件、切换模型与 demo 项目",
      en: "The quickstart card on a new session: pick a directory, send, @-mention files, switch models and demo projects",
    },
    url: "/",
    actions: [{ click: 'button[title*="Ctrl+Alt+N"]:visible' }, { wait: 900 }],
    target: { box: [470, 58, 860, 396] },
    minChars: 80,
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-float",
    page: "extensions/aiti-float.md",
    subject: "浮窗停靠方位：浮动窗口 / 左停靠 / 右停靠",
    alt: {
      zh: "浮窗的停靠方位菜单：浮动窗口、左停靠、右停靠",
      en: "The dock-position menu of a floating panel: floating window, left dock, right dock",
    },
    url: "/",
    actions: [
      { click: { en: 'button[title="Show file panel"]:visible', zh: 'button[title="显示文件面板"]:visible' } },
      { wait: 500 },
      { click: { en: 'button[title="Open Current Working Directory"]:visible', zh: 'button[title="打开当前工作目录"]:visible' } },
      { wait: 900 },
      { click: '#file-panel button[title^="Position"]:visible, #file-panel button[title^="位置"]:visible' },
      { wait: 500 },
    ],
    target: { box: [840, 28, 245, 66] },
    deviceScaleFactor: 2,
    expectData: "停靠方位|Dock position",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-append-system",
    page: "extensions/aiti-append-system.md",
    subject: "全局 / 项目 system prompt 追加：两个作用域的编辑与保存",
    alt: {
      zh: "追加系统提示词面板：全局与项目两个作用域，分别读取已有内容并保存",
      en: "The append-system-prompt panel: global and project scopes, each reading its current content and saving",
    },
    url: "/",
    actions: [
      { click: { en: 'button[title="Show file panel"]:visible', zh: 'button[title="显示文件面板"]:visible' } },
      { wait: 500 },
      { evaluate: () => { window.__aitiAppendSystemOpen && window.__aitiAppendSystemOpen(); } },
      { wait: 900 },
    ],
    target: { selector: "#file-panel", padding: 0 },
    expectData: "APPEND_SYSTEM|全局",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-custom-agent",
    page: "extensions/aiti-custom-agent.md",
    subject: "自定义后端注册中心：命令、参数前缀、env 与探活状态",
    alt: {
      zh: "自定义 Agent 面板：已注册后端列表，含驱动、命令、参数前缀与探活状态",
      en: "The custom agent panel: registered backends with driver, command, args prefix and probe state",
    },
    url: "/",
    actions: [
      ...appCenterTile({ en: "Custom Agents", zh: "自定义 Agent" }),
      { waitFor: '[data-ext-float-key="aiti-custom-agent:panel"]' },
      { wait: 700 },
    ],
    target: { selector: '[data-ext-float-key="aiti-custom-agent:panel"]', padding: 0 },
    expectData: "Claude \\(docker\\)|Aider",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-queue-keeper",
    page: "extensions/aiti-queue-keeper.md",
    subject: "排队面板：运行中会话的待发消息，可编辑、导入导出、发送",
    alt: {
      zh: "队列面板：运行中会话里排队的消息，带编辑、导入导出与发送操作",
      en: "The queue panel: messages queued behind a running turn, with edit, import/export and send",
    },
    url: "/",
    actions: [
      { click: { en: 'button[title="Search conversations"]', zh: 'button[title="搜索对话"]' } },
      { fill: ["#session-sidebar input", { en: "Links: confirm, then expose", zh: "链接：先确认，再暴露" }] },
      { wait: 400 },
      { clickText: { en: "Links: confirm, then expose", zh: "链接：先确认，再暴露" } },
      { wait: 2500 },
    ],
    target: { box: [461, 715, 833, 88] },
    expectData: "已排队|Queued|顺便|Also show",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-cmd",
    page: "extensions/aiti-cmd.md",
    subject: "终端窗口：运行中的 PTY 会话、真实命令输出与会话切换",
    alt: {
      zh: "aiti-cmd 终端窗口：运行中的 bash 会话带真实命令输出，顶部是会话页签与新建/新会话操作",
      en: "The aiti-cmd terminal window: a running bash session with real command output, session tabs and new-session actions",
    },
    url: "/",
    actions: [
      { wait: 800 },
      { evaluate: () => { window.__aitiCmd && window.__aitiCmd.openSession("s_demo_terminal", "build shell"); } },
      { waitFor: ".xterm", timeout: 30000 },
      { wait: 1200 },
    ],
    target: { selector: '[data-ext-float]:visible', padding: 0 },
    expectData: "npm run build|1990 passing",
    minChars: 80,
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-recovery",
    page: "extensions/aiti-recovery.md",
    subject: "重启恢复向导：上次进程中断的运行，逐条恢复或丢弃",
    alt: {
      zh: "重启恢复向导：上次进程中断的会话列表，可逐条恢复或丢弃",
      en: "The restart recovery wizard: sessions interrupted by the last process exit, each recoverable or discardable",
    },
    url: "/",
    actions: [
      { evaluate: () => { try { localStorage.setItem("demo-show-recovery", "1"); } catch {} } },
      { reload: true },
      { waitFor: '[role="dialog"]:visible' },
      { wait: 800 },
    ],
    target: { selector: '[role="dialog"]:visible', padding: 0 },
    expectData: "Welcome to Pi Web|Links: confirm",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-cpu-meter",
    page: "extensions/aiti-cpu-meter.md",
    subject: "渲染流畅度面板：实时分数、平均/最高/最低与时间窗口统计",
    alt: {
      zh: "渲染流畅度面板：实时评分、平均/最高/最低与 1/5/10 分钟窗口",
      en: "The render-fluency panel: live score, average/max/min and 1/5/10-minute windows",
    },
    url: "/",
    actions: [
      { evaluate: () => { try { localStorage.setItem("demo-show-cpu-meter", "1"); } catch {} } },
      { reload: true },
      { wait: 800 },
      { evaluate: () => { const fab = document.getElementById("aiti-cpu-meter-fab"); if (fab) fab.click(); } },
      { waitFor: "#aiti-cpu-meter-win" },
      { wait: 1500 },
    ],
    target: { selector: "#aiti-cpu-meter", padding: 0 },
    expectData: "流畅|Fluency",
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-pair",
    page: "extensions/aiti-pair.md",
    subject: "设备互连面板：在线/离线设备列表 + 消息记录 + 发送框",
    alt: {
      zh: "设备互连面板：在线与离线设备列表、历史消息与发送框",
      en: "The device-pair panel: online and offline devices, the message history and the send box",
    },
    url: "/",
    actions: [
      { evaluate: () => { window.__aitiBridgeIdentity = { instanceId: "ai-demo0host", secret: "" }; } },
      ...appCenterTile({ en: "Device pairing", zh: "设备配对" }),
      { waitFor: '[data-ext-float-key="aiti-pair:pair"]' },
      { wait: 900 },
      { click: '[data-ext-float-key="aiti-pair:pair"] [data-act="flt"]' },
      { wait: 500 },
    ],
    target: { selector: '[data-ext-float-key="aiti-pair:pair"]', padding: 0 },
    expectData: "Pixel 9|macbook-air|zcode",
    minChars: 80,
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-word-docx-preview",
    page: "extensions/aiti-word-docx-preview.md",
    subject: "Word 预览：分页渲染的 .docx（标题、表格、项目符号）",
    alt: {
      zh: "Word 预览：.docx 分页渲染，含标题、表格与项目符号列表",
      en: "Word preview: a .docx rendered page-by-page with headings, a table and bullet lists",
    },
    url: "/",
    actions: [
      { click: { en: 'button[title="Show file panel"]:visible', zh: 'button[title="显示文件面板"]:visible' } },
      { wait: 700 },
      { clickExactText: "quarterly-report.docx" },
      { wait: 2000 },
    ],
    target: { selector: "#file-panel", padding: 0 },
    expectData: "Quarterly Platform Report|Service metrics",
    minChars: 200,
    autoInsert: true,
    status: "planned",
  },
  // OnlyOffice editor: needs a local DocumentServer on 127.0.0.1:8803 with JWT
  // disabled (the mock serves /status + /config, the DS renders the document).
  // `demo-show-onlyoffice` gates the mock so every other capture keeps the
  // recorded "DocumentServer not running" state and its default arbitration.
  {
    id: "extensions/aiti-onlyoffice",
    page: "extensions/aiti-onlyoffice.md",
    subject: "OnlyOffice 编辑器：DocumentServer 打开 .docx，Word 深度保真编辑界面",
    alt: {
      zh: "OnlyOffice 编辑器：DocumentServer 打开 .docx，Word 深度保真编辑界面（功能区、样式栏、文档正文与状态栏）",
      en: "The OnlyOffice editor: the DocumentServer opening a .docx with the full Word-fidelity editing UI (ribbon, style bar, document body and status bar)",
    },
    url: "/",
    storage: { "pi-right-panel-width": "840", "pi-sidebar-width": "180", "demo-show-onlyoffice": "1" },
    actions: [
      { wait: 900 },
      { click: { en: 'button[title="Show file panel"]:visible', zh: 'button[title="显示文件面板"]:visible' } },
      { wait: 700 },
      { clickExactText: "quarterly-report.docx" },
      { wait: 1800 },
      { click: { en: 'button[title^="Open with"]:visible', zh: 'button[title^="打开方式"]:visible' } },
      { wait: 400 },
      { clickText: "Word（OnlyOffice）" },
      { press: "Escape" },
      { waitFor: "iframe" },
      { wait: 15000 },
      { frameClickOptionalText: ["8803", { en: "Got it", zh: "知道了" }] },
      { wait: 500 },
      { frameClick: ["8803", "#label-zoom"] },
      { wait: 400 },
      { frameEvaluate: ["8803", () => { const item = [...document.querySelectorAll(".menu-item")].find((el) => el.offsetParent && (el.textContent || "").trim() === "75%"); if (item) item.click(); }] },
      { wait: 1800 },
    ],
    target: { selector: "#file-panel", padding: 0 },
    hide: ['[data-openwith-dd="1"] > div'],
    expectFrameData: ["8803", "第1页|Page 1"],
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-word-superdoc",
    page: "extensions/aiti-word-superdoc.md",
    subject: "Word 编辑：.docx 打开即结构化文档，带编辑工具栏",
    alt: {
      zh: "Word 编辑：.docx 以结构化文档打开，带编辑工具栏与保存能力",
      en: "Word editing: a .docx opened as a structured document with the editing toolbar and save",
    },
    url: "/",
    storage: { "pi-right-panel-width": "840", "pi-sidebar-width": "180" },
    actions: [
      { wait: 900 },
      { click: { en: 'button[title="Show file panel"]:visible', zh: 'button[title="显示文件面板"]:visible' } },
      { wait: 700 },
      { clickExactText: "quarterly-report.docx" },
      { wait: 1800 },
      { click: { en: 'button[title^="Open with"]:visible', zh: 'button[title^="打开方式"]:visible' } },
      { wait: 400 },
      { clickText: "Word 编辑（SuperDoc）" },
      { wait: 8000 },
      { click: { en: 'button[title^="Edit mode"]', zh: 'button[title^="编辑模式"]' } },
      { wait: 1500 },
    ],
    target: { selector: "#file-panel", padding: 0 },
    hide: ['[data-openwith-dd="1"] > div'],
    expectData: "Quarterly Platform Report|Service metrics",
    minChars: 200,
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-codehub-joplin",
    page: "extensions/aiti-codehub-joplin.md",
    subject: "Joplin 作为 CodeHub 工作项源：Provider 选中 Joplin，notebook 作 scope，note/todo 成列表",
    alt: {
      zh: "Joplin 接入 CodeHub 工作项：Provider 选 Joplin（Demo notes），notebook 作为 scope，笔记与待办按更新时间列出",
      en: "Joplin as a CodeHub work-item source: the Joplin provider selected, notebooks as scopes, notes and todos listed by update time",
    },
    url: "/",
    actions: [
      { clickRole: { en: "^(App Center)$", zh: "^(应用中心)$" } },
      { wait: 400 },
      { fill: [{ en: 'input[placeholder^="Search apps"]', zh: 'input[placeholder^="搜索应用"]' }, "CodeHub"] },
      { wait: 400 },
      { clickTile: { en: "Work items", zh: "工作项" } },
      { wait: 1600 },
      { selectOption: ["select", "joplin"] },
      { wait: 1400 },
    ],
    target: { selector: "#file-panel", padding: 0 },
    expectData: "Joplin",
    minChars: 200,
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/demo",
    page: "extensions/demo.md",
    subject: "框架自检面板：逐项跑扩展点检查（API / core / counter / middleware / client / agent 工具）",
    alt: {
      zh: "框架自检面板：逐个扩展点运行检查并显示 ✓ 与延迟（API、core、计数器、middleware、client、agent 工具）",
      en: "The framework self-check panel: every extension point checked with a tick and latency (API, core, counter, middleware, client, agent tool)",
    },
    url: "/",
    actions: [
      { clickText: { zh: "demo 自检", en: "demo Self-check" } },
      { waitFor: '[data-ext-float]:visible' },
      { wait: 900 },
    ],
    target: { selector: "[data-ext-float]:visible", padding: 0 },
    expectData: "pong|sessions|count",
    minChars: 60,
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-testagent-native",
    page: "extensions/aiti-testagent-native.md",
    subject: "Windows 原生追踪面板：broker 在线、注入会话表与进程表",
    alt: {
      zh: "Windows 原生追踪面板：broker 在线，列出已注入的会话（pid/架构/能力）与可注入进程",
      en: "The Windows native trace panel: broker online, with injected sessions (pid/arch/capabilities) and attachable processes",
    },
    url: "/",
    actions: [
      { clickRole: { en: "^(App Center)$", zh: "^(应用中心)$" } },
      { wait: 400 },
      { fill: [{ en: 'input[placeholder^="Search apps"]', zh: 'input[placeholder^="搜索应用"]' }, "Win"] },
      { wait: 400 },
      { clickTile: "Win" },
      { wait: 1500 },
    ],
    target: { selector: "#file-panel", padding: 0 },
    expectData: "target.exe|ta-3f8a91",
    minChars: 80,
    autoInsert: true,
    status: "planned",
  },
  {
    id: "extensions/aiti-session-cards",
    page: "extensions/aiti-session-cards.md",
    subject: "会话请求卡：待处理的工具授权（允许一次 / 总是允许 / 拒绝）",
    alt: {
      zh: "会话请求卡：agent 请求修改设置文件时的工具授权卡，带允许一次、总是允许与拒绝",
      en: "The session request card: a tool-authorization request to edit the settings file, with allow once / always / deny",
    },
    url: "/",
    actions: [
      { evaluate: () => { try { localStorage.setItem("demo-show-session-card", "1"); } catch {} } },
      { reload: true },
      { wait: 1200 },
      { click: { en: 'button[title="Search conversations"]', zh: 'button[title="搜索对话"]' } },
      { fill: ["#session-sidebar input", { en: "I broke it", zh: "把它弄坏了" }] },
      { wait: 500 },
      { clickText: { en: "I broke it — what is the way back?", zh: "把它弄坏了，怎么回得去？" } },
      { wait: 1500 },
      { click: "textarea" },
      { type: { en: "Restore my settings, please.", zh: "帮我把设置改回来。" } },
      { press: "Enter" },
      { wait: 2600 },
    ],
    target: { selector: 'div[style*="position: fixed"][style*="width: 560px"]', padding: 0 },
    expectData: "工具授权|Edit",
    minChars: 40,
    autoInsert: true,
    status: "planned",
  },
];

// Extension pages: real feature panels discovered by capture/discover-ext-apps.mjs
// (app center -> declared UI label -> where the content landed). Entries without a
// discovered target are omitted: no metadata screenshots, no blind captures.
const appMapPath = join(demoDir, "capture", "ext-app-map.json");
const appMap = existsSync(appMapPath) ? JSON.parse(readFileSync(appMapPath, "utf8")) : {};
const TARGETS = {
  float: (m) => ({ selector: m.floatKey ? `[data-ext-float-key="${m.floatKey}"]` : "[data-ext-float]:visible", padding: 0 }),
  dialog: () => ({ selector: "[role=dialog]:visible", padding: 0 }),
  "file-panel": () => ({ selector: "#file-panel", padding: 0 }),
  sidebar: () => ({ selector: "#session-sidebar", padding: 0 }),
};

const EXPECT = { "aiti-acp-agent": "claude-code|gemini-cli" };

const coreIds = new Set([...CORE, ...FEATURE].map((entry) => entry.id));
const APP_CENTER = Object.entries(appMap)
  .filter(([extId, m]) => !coreIds.has(`extensions/${extId}`) && m.target !== "none" && m.labelEn && TARGETS[m.target])
  .map(([extId, m]) => ({
    id: `extensions/${extId}`,
    page: `extensions/${extId}.md`,
    subject: `${m.labelEn} 面板`,
    alt: {
      zh: `${m.labelZh} 功能面板（真实界面）`,
      en: `${m.labelEn} panel (real UI)`,
    },
    url: "/",
    actions: [
      { clickRole: { en: "^(App Center)$", zh: "^(应用中心)$" } },
      { wait: 300 },
      { fill: [{ en: 'input[placeholder^="Search apps"]', zh: 'input[placeholder^="搜索应用"]' }, { en: m.labelEn, zh: m.labelZh ?? m.labelEn }] },
      { wait: 350 },
      { clickTileAny: m.labelZh && m.labelZh !== m.labelEn ? [m.labelZh, m.labelEn] : [m.labelEn] },
      { wait: 800 },
    ],
    target: TARGETS[m.target](m),
    minChars: 80,
    expectData: EXPECT[extId],
    autoInsert: true,
    status: "planned",
  }));

// Agent backends: the new-session page's backend select plus the model catalog of
// that backend. One entry per extension page; the mock (/api/session-backends)
// carries a row per agent extension so each picker entry is real data.
const agentBackend = (extId, optionLabel, chipLabel, expectLabel = chipLabel) => ({
  id: `extensions/${extId}`,
  page: `extensions/${extId}.md`,
  subject: `${optionLabel}: 后端选择器与该后端的模型目录`,
  alt: {
    zh: `${optionLabel}：新建会话里选中该后端，并展开它的模型目录`,
    en: `${optionLabel}: the backend selected in a new session with its model catalog open`,
  },
  url: "/",
  actions: [
    { clickRole: { en: "^New$", zh: "^新建$" } },
    { wait: 500 },
    { selectOption: [`select:has(option:has-text(${JSON.stringify(optionLabel)}))`, optionLabel] },
    { wait: 900 },
    { clickExactText: chipLabel },
    { wait: 700 },
  ],
  target: { box: [420, 540, 900, 170] },
  expectData: expectLabel,
  autoInsert: true,
  status: "planned",
});

const AGENT_BACKENDS = [
  agentBackend("aiti-claude-code-agent", "Claude Code", "Claude Sonnet 4.5"),
  agentBackend("aiti-codex-agent", "Codex CLI", "GPT-5.1 Codex"),
  agentBackend("aiti-cursor-agent", "Cursor Agent", "Auto", "Composer 1"),
  agentBackend("aiti-qoder-agent", "Qoder CLI", "Qwen3 Coder Plus"),
  agentBackend("aiti-zcode-agent", "ZCode CLI (智谱)", "GLM-4.6"),
  agentBackend("aiti-omp-agent", "Oh My Pi (omp.sh) — pi fork", "Kimi K2.7 Code"),
  agentBackend("aiti-codebuddy-agent", "CodeBuddy Code", "Hunyuan Code"),
  agentBackend("aiti-pi-agent", "New pi subprocess (--mode rpc)", "Kimi K2.7 Code", "Claude Sonnet 4.5|GPT-5.1"),
];

// E2 (isolated real instance): toolbar entry -> whatever it opens, accepted only
// when the page actually changed (expectChange). No target selector is assumed,
// so the shot is the full workbench with the real panel open somewhere.
let E2_TOOLBAR = [];
try {
  const manifest = JSON.parse(readFileSync(join(demoDir, "mock/data/extension-manifest.json"), "utf8"));
  const list = Array.isArray(manifest) ? manifest : (manifest.extensions ?? []);
  const taken = new Set([...CORE, ...FEATURE, ...APP_CENTER].map((entry) => entry.id));
  const tr = (ext, lang, value) => {
    if (!value) return undefined;
    if (!value.startsWith("i18n:")) return value;
    const key = value.slice(5);
    const table = ext.ui?.i18n ?? {};
    return table[lang === "zh" ? "zh-CN" : "en"]?.[key] ?? table.en?.[key] ?? key;
  };
  E2_TOOLBAR = list.flatMap((ext) => {
    const id = `extensions/${ext.id}`;
    if (taken.has(id) || !existsSync(join(docsDir, "extensions", `${ext.id}.md`))) return [];
    const toolbar = ext.ui?.toolbar?.[0];
    if (!toolbar) return [];
    const titles = { en: tr(ext, "en", toolbar.title ?? toolbar.label), zh: tr(ext, "zh", toolbar.title ?? toolbar.label) };
    if (!titles.en) return [];
    return [{
      id,
      page: `extensions/${ext.id}.md`,
      subject: `${ext.name}: ${titles.en}`,
      alt: { zh: `${ext.name} 功能面板：${titles.zh}`, en: `${ext.nameEn ?? ext.name} feature panel: ${titles.en}` },
      base: "http://127.0.0.1:30148",
      env: "e2",
      devMode: true,
      url: "/",
      actions: [{ wait: 1200 }, { clickTitle: titles }, { wait: 900 }],
      target: "viewport",
      expectChange: true,
      autoInsert: true,
      status: "planned",
    }];
  });
} catch (error) {
  console.warn(`[shots.manifest] E2 toolbar entries unavailable: ${error.message}`);
}

export const SHOTS = [...CORE, ...FEATURE, ...APP_CENTER, ...AGENT_BACKENDS, ...E2_TOOLBAR];
