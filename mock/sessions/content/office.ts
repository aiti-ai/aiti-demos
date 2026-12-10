import { PROJECT_ROOT } from "../../paths";
import { SESSION_IDS } from "../ids";
import type { SessionScript } from "../types";

const DOCS = {
  docCenter: "https://aiti.pw/extensions/aiti-doc-center.html",
  docCenterEn: "https://aiti.pw/en/extensions/aiti-doc-center.html",
  editor: "https://aiti.pw/extensions/aiti-editor.html",
  editorEn: "https://aiti.pw/en/extensions/aiti-editor.html",
  sheet: "https://aiti.pw/extensions/aiti-sheet-univer.html",
  sheetEn: "https://aiti.pw/en/extensions/aiti-sheet-univer.html",
  superdoc: "https://aiti.pw/extensions/aiti-word-superdoc.html",
  superdocEn: "https://aiti.pw/en/extensions/aiti-word-superdoc.html",
  onlyoffice: "https://aiti.pw/extensions/aiti-onlyoffice.html",
  onlyofficeEn: "https://aiti.pw/en/extensions/aiti-onlyoffice.html",
  mail: "https://aiti.pw/extensions/aiti-mail.html",
  mailEn: "https://aiti.pw/en/extensions/aiti-mail.html",
  channels: "https://aiti.pw/extensions/aiti-channels.html",
  channelsEn: "https://aiti.pw/en/extensions/aiti-channels.html",
} as const;

export const officeSession: SessionScript = {
  id: SESSION_IDS.office,
  cwd: PROJECT_ROOT,
  startedMinutesAgo: 430,
  name: {
    en: "Specs, sheets and mail without leaving",
    zh: "不离开工作台，看文档、改表格、发邮件",
  },
  steps: [
    { kind: "model", provider: "claude-gateway", modelId: "claude-sonnet-5" },
    { kind: "thinking", level: "medium" },
    {
      kind: "user",
      gapMinutes: 0.1,
      text: {
        en: "I keep switching out of the workbench to read an old spec, tweak a spreadsheet or send a status mail. What can I do in here?",
        zh: "我老是得跳出去读旧方案、改表格、发进度邮件。这里面能做到什么程度？",
      },
    },
    {
      kind: "assistant",
      rounds: [
        {
          thinking: {
            en: "Group by artifact type: markdown collection (doc center), code/text files (editor), spreadsheets, Word tiers, then outgoing channels (mail, IM). Note which ones need external services.",
            zh: "按材料类型分组：Markdown 集合（文档中心）、代码/文本（编辑器）、表格、Word 三档，然后是外向通道（邮件、IM）。标明哪些需要外部服务。",
          },
          seconds: 14,
          text: {
            en: `Four artifact types, all in the same window:

- **Markdown** (\`aiti-doc-center\`) — collects the workspace's markdown into one searchable library: FTS5 trigram full-text (works for Chinese without word segmentation), a two-layer tag system fed by seven sources, four views, smart sorting, and the reverse lookup "which sessions wrote this file".
- **Code and plain text** (\`aiti-editor\`) — Monaco takes over editing and saving, with an mtime-conflict 409 instead of silently overwriting, whitelist and size checks, archive extraction, and one image viewer that treats message images and file images the same (zoom, pinch, info).
- **Spreadsheets** (\`aiti-sheet-univer\`) — .xlsx / .xlsm preview and edit (exceljs for data, Univer for the grid); .xls / .ods open read-only with a one-click convert.
- **Word, in three tiers** — \`aiti-word-docx-preview\` renders without editing, \`aiti-word-superdoc\` adds real docx editing (installed on demand), \`aiti-onlyoffice\` runs OnlyOffice DocumentServer for full-fidelity docx / xlsx / pptx (off by default).

Outward, two channels: **mail** (\`aiti-mail\`, a zero-dependency SMTP client with a send log in SQLite and a config/test/log dialog) and **IM** (\`aiti-channels\`, which hosts cc-connect and gives projects, channels and sessions panels plus a socket API for outbound messages).`,
            zh: `四类材料，同一个窗口：

- **Markdown**（\`aiti-doc-center\`）——把工作区里的 markdown 收成一个可搜索的资料库：FTS5 trigram 全文检索（中文不用分词），七种来源汇成的两层 tag 体系，四种视图，智能排序，还能反查「这个文件是哪几条会话写的」。
- **代码与纯文本**（\`aiti-editor\`）——Monaco 接管编辑与保存；外部改动过会返回 409 而不是悄悄覆盖；带白名单与体积校验、压缩包解压，以及一个统一的图片查看器（消息里的图和文件里的图同等对待：缩放、双指、信息面板）。
- **表格**（\`aiti-sheet-univer\`）——.xlsx / .xlsm 可预览可编辑（exceljs 管数据、Univer 管网格）；.xls / .ods 只读打开并可一键转换。
- **Word 三档**——\`aiti-word-docx-preview\` 只渲染不编辑，\`aiti-word-superdoc\` 加真正的 docx 编辑（按需安装），\`aiti-onlyoffice\` 跑 OnlyOffice DocumentServer 做 docx / xlsx / pptx 高保真（默认关闭）。

往外两条通道：**邮件**（\`aiti-mail\`，零依赖 SMTP 客户端，SQLite 发送记录 + 配置/测试/记录弹窗）和 **IM**（\`aiti-channels\`，托管 cc-connect，提供项目 / 通道 / 会话面板和出站 socket API）。`,
          },
        },
      ],
    },
    {
      kind: "user",
      gapMinutes: 1.8,
      text: {
        en: "Which of these need something installed or an account before they work?",
        zh: "这些里哪些要先装东西或配账号才能用？",
      },
    },
    {
      kind: "assistant",
      rounds: [
        {
          seconds: 7,
          text: {
            en: `Honest split:

- **Works immediately**: doc center (local index), editor (Monaco is bundled), spreadsheet preview, docx preview.
- **Needs your own credentials**: mail needs an SMTP account and a sender; IM needs a bot on the other side.
- **Needs a component**: Word editing needs SuperDoc installed; OnlyOffice needs its DocumentServer container and is off by default.

Nothing here uploads documents to a third party on its own — the doc index is local, and the only outbound pieces are the ones you configured.`,
            zh: `分清楚：

- **开箱即用**：文档中心（本地索引）、编辑器（Monaco 随包）、表格预览、docx 预览。
- **要你自己的凭据**：邮件需要 SMTP 账号和发件人；IM 需要对面有机器人。
- **要装组件**：Word 编辑需要装 SuperDoc；OnlyOffice 需要它的 DocumentServer 容器，而且默认关闭。

这里的组件不会自己把文档传到第三方——文档索引在本地，往外走的只有你亲手配过的那几条。`,
          },
        },
      ],
    },
    {
      kind: "user",
      gapMinutes: 1.3,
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
            en: `Docs: [doc center](${DOCS.docCenterEn}) · [editor](${DOCS.editorEn}) · [spreadsheets](${DOCS.sheetEn}) · [SuperDoc](${DOCS.superdocEn}) · [OnlyOffice](${DOCS.onlyofficeEn}) · [mail](${DOCS.mailEn}) · [IM channels](${DOCS.channelsEn}).`,
            zh: `文档：[文档中心](${DOCS.docCenter}) · [编辑器](${DOCS.editor}) · [在线表格](${DOCS.sheet}) · [SuperDoc](${DOCS.superdoc}) · [OnlyOffice](${DOCS.onlyoffice}) · [邮件](${DOCS.mail}) · [IM 渠道](${DOCS.channels})。`,
          },
        },
      ],
    },
  ],
};
