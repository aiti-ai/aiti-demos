# aiti-demos

> **AITI Web** 的静态演示站——真实的工作台界面 + 真实的扩展宿主，数据来自录制好的 mock 模型。无需服务端、不调模型、不用安装。**在线体验：<https://demo.aiti.pw/>**

[English](./README.md) · 简体中文

官网 <https://aiti.pw> · 演示站 <https://demo.aiti.pw> · 源码 <https://github.com/aiti-ai/aiti-ai>

![aiti-demos —— 以静态站形式运行的 AITI Web 工作台](./docs/demo-hero.png)

## 关于 aiti

本项目是 **aiti** 生态的组成部分——以 [pi](https://pi.dev) 为引擎的个人 AI 开发工作台与本地调试注入生态：**aiti-agent**（自托管 Web 工作台，基于开源项目 [pi-web](https://github.com/aiti-ai/aiti-ai) 构建）+ 各开发工具内的调试注入（aiti-devtools）+ 丰富的扩展体系。

- 工作台 / 生态仓库: <https://github.com/aiti-ai/aiti-ai>
- 官网: <https://aiti.pw>
- 本演示站: <https://demo.aiti.pw>

演示里可以直接点开的内容：

- **会话**：16 条教程对话（中英双语），覆盖界面速览、文件与 `@` 引用、模型与推理强度、分支、队列、Worktree、多 Agent 后端、密钥管理与页面调试。
- **扩展**：真实的完整扩展层——目录里 87 个扩展、74 个真实 client bundle 由真实扩展宿主加载（应用中心、停靠面板、设置接管、工具条）。
- **视频工作室（Video Studio）**：真实扩展面板（按需加载），**运行时直连** [video.aiti.pw](https://video.aiti.pw/)（无本地快照）：工作区与 12 个工程、中英双语 `scene.json`、步骤/资产/导出/产物面板；海报/字幕/成片均直链远端，report/timeline 在浏览器现场生成；录制/预演/合成与写入为浏览器内模拟（刷新复原）；原生媒体请求由 Service Worker 重定向到远端。
- **PPT 导出（aiti-ppt）**：真实扩展面板——示例 deck 库、分页懒加载预览、单页源码编辑（内存态）与模拟 PPTX 导出/下载。
- **文件**：真实的文件树，Monaco 编辑、`⇋ HEAD` 差异对比、Markdown 预览、Git 变更状态——已暂存/未暂存双桶、分支 ahead/behind、`examples/` 下的嵌套仓库，以及 Git 历史页（提交 / 文件历史 / blame / 版本对比 / reflog，数据走共享 git-ops 引擎 mock）。
- **设置**：模型向导（含启用/禁用卡片）、模型健康检查、MCP、服务商、配额、扩展管理器。
- **新建会话**：工具栏「新建」默认打开**浮动草稿垫**——先写提示、附图片/文件、粘贴截图、调聊天选项、定时发送；「关闭」保留草稿，「最小化」收进角落条，刷新页面草稿也不丢。草稿垫的「回首页」进入全页新会话：后端列表（模型选择器风格）列出扩展注册的 agent（ACP claude-code / codex / gemini / cursor / opencode、pi 子进程、Oh My Pi、ZCode、attach、echo），另有一个未安装示例与重新扫描入口；每个后端有各自的模型目录。引导卡的内置 demo 项目（第 6 步）可点「查找或释放」，两个示例工程落在 `~/Documents/aiti-projects`（演示语义：首次点击为释放，之后为复用）。
- **其他**：服务端口、分享方式、新模型发现、系统状态、子进程树（虚构的生态进程列表）、容器管理（Docker/Podman 面板，回放假图片/卷/网络）、加密密钥库（两条示例条目，值明显为假）、模型网关（Token / 别名 / 用量，虚构内存状态）、宿主升级面板（版本对比 + 预下载预检）、输入框工具箱（浏览并调用内置 / 扩展 / MCP 工具、skills、帮助点、skills 仓库与应用中心功能，手写 mock 支撑）、研发平台（工作项/仓库，一个示例 GitHub 账号已连接，目录覆盖 9 家平台、其余显示未配置）、访问统计、服务商用量（统计行的额度 chip 和会话信息面板的「剩余额度」区块回放各家配额报表，含火山方舟套餐行；「模型、额度与密钥」会话兼作后端配额演示）。
- **回官网**：右下角悬浮的「安装」胶囊（可关闭）+ 顶栏常驻的「安装」入口（英文界面显示 Install），来自本仓私有的 `extensions/demo-banner/`。

## 哪些是真的，哪些是 mock

| 层 | 本演示站 |
|---|---|
| 工作台界面（`app/`、`components/`、`hooks/`、`lib/`） | **真** —— 从 aiti-ai 源仓同步 |
| 扩展宿主、插槽、client loader、服务 | **真** |
| 扩展 client bundle（73 个来自 aiti-ai + 1 个本仓） | **真** —— 逐个从各包 `dist/` 原样复制 |
| `extensions/demo-banner/`（本仓） | **真扩展，仅演示用** —— 指向 aiti.pw 的安装入口，由同一个宿主加载 |
| `/api/*` 响应 | **mock** —— 从真实实例录制、脱敏后在浏览器内回放；Video Studio / PPT / UI Env 等新面板由手写 mock 提供（部分写入仅内存态） |
| Agent 回合、模型调用、终端、桥 | **不执行** —— 用脚本或录制帧表达 |

扩展的服务端逻辑不在这里运行。需要它的面板显示录制快照或降级；演示里的「能力图谱」会标明哪些是真实交互、哪些只是展示。

## 本地运行

```bash
# 需要同级目录有 aiti-ai 检出（或用 AITI_SRC 指向它）
git clone https://github.com/aiti-ai/aiti-ai ../aiti-ai

npm ci
npm run dev      # 同步前端 + 扩展层 + 文件快照，然后 next dev 于 :30146
npm run build    # 静态导出到 out/
```

维护命令：

```bash
npm run sync                 # 从 ../aiti-ai 同步界面到 generated/（gitignore）
npm run sync:check           # 校验 generated/ 是否落后（CI 用）
npm run extensions           # 从 ../aiti-ai/extensions 重建静态扩展层
npm run audit                # fixture / 密钥审计（路径、token、内网 IP）
npm run tour                 # 对 out/ 跑 Playwright 回归
npm run perf                 # 启动性能测量（首绘 / 请求数 / JS 体积 / 就绪时间）
npm run deploy               # 可选：把导出发布到自建静态根目录
```

## 部署

`demo.aiti.pw` 是主演示站（EdgeOne Makers CDN）。**`demo-gh.aiti.pw` 是 GitHub Pages 备份**，与主站是同一份构建——故意保留，EdgeOne/DNS 出问题时
演示站仍可用。每次 push 到 `main`，`Demo` workflow 同时产出两个目标：

1. 检出本仓 **以及** `aiti-ai/aiti-ai`（界面从它同步）；
2. `npm run build` → 同步前端、构建扩展层、快照仓库文件、`next build` → `out/`；
3. `npm run audit`（fixture / 密钥审计）与 `npm run tour`（Playwright 冒烟）必须通过；
4. 上传 Pages 产物并部署到 Pages 自定义域 `demo-gh.aiti.pw`（`public/CNAME`），随后把同一份
   `out/` 镜像到 EdgeOne 项目（仅 main；PR 只构建不发布）。

CI 构建的两点说明：扩展 client bundle 取自 npm 已发布 tarball（`AITI_DIST_SOURCE=npm`），因为全新克隆没有构建好的 `dist/`——只在包内分发、未上 npm 的扩展仍会出现在目录里，但没有 client；导出使用空 basePath，因为两个自定义域都在根路径服务（`public/CNAME`）。

`scripts/deploy-demo.sh` 可以把同一份 `out/` 发布到自建静态根目录——导出是纯静态产物，不依赖服务端；CDN 相关细节见 `docs/edgeone-deploy.md`。

### 启动性能

界面是纯客户端渲染（整页 bailout 到 CSR），冷加载时若只等 JS 执行完就是一段白屏。因此静态 HTML 里带了
**启动骨架**（`app/BootSkeleton.tsx` + `mock/boot-skeleton.ts`）：左栏、会话行、正文列、输入框的几何
形状跟着首帧（约 0.1s）就出来，真实外壳挂载后淡出；骨架与真实布局同尺寸，交接时不重排。

构建另把宿主的 eager 扩展 client 预打包成一个内容寻址文件（`/api/extensions/client-bundle-<rev>.mjs`），
并把几 MB 的 mock 数据移出主 chunk、改为按需加载，因此冷加载约 **70 个请求 / 约 2.7MB JS**（此前约
100 个请求 / 10MB）。第三方统计（百度 + Counterscale）改为 `load` 之后空闲加载，不与界面抢连接。

`npm run perf` 用于测量（首次内容绘制、DOMContentLoaded、侧栏会话出现的时刻、请求数、JS 传输量、
是否命中批量 bundle）；加 `--url` 与 `--resolve-ip` 可测线上副本（可指定解析地址）。

`deploy/aiti-demos.conf` 是自建托管时的 nginx 参考配置：对带 hash 的构建产物设一年 immutable，
对 `/api/*`、`/demo-files/*` 这两个静态 mock 树设 10 分钟 TTL，刷新时约 30 个扩展资源直接复用而
不再逐个复验。GitHub Pages 会忽略这些头，用它自己的 10 分钟缓存。

### SEO 与 AI 可发现性

导出的静态站带完整 metadata（`canonical`、Open Graph、Twitter 卡片、robots）与 JSON-LD（首页
`WebApplication` + `WebSite` + `Organization`，`/about/` 为 `AboutPage`），另有 1200×630 分享图
`public/og-image.png`。由于工作台主体是客户端渲染，构建还提供面向爬虫与 AI 的可读入口：静态双语
`/about/` 页、首页 HTML 中的 `<noscript>` 摘要，以及 `public/forbidden-city-3d/` 的元数据。
`scripts/build-seo.mjs` 在 `next build` 之后运行，向 `out/` 写出 `robots.txt`（允许 AI 爬虫）、
`sitemap.xml`、`llms.txt` 与 `llms-full.txt`。

## 实现方式

```text
app/                     极薄的 Next.js 静态导出外壳
generated/               从 aiti-ai 同步的界面（gitignore；sync --check 防漂移）
public/api/extensions/   真实扩展 dist + 图标，按宿主自己的资源 URL 提供
mock/                    浏览器内后端
  sessions/              教程会话脚本（双语）
  model/routes.json      录制的响应，按路由回放
  model/routes.en.json   含中文路由的英文覆盖表
  boot-seed.ts           演示用文件夹、重 chunk 预热
  analytics.ts           百度统计 + Counterscale（DEMO_ANALYTICS=off 可关）
capture/                 录制器（Playwright + CDP）与编译脱敏脚本
scripts/                 同步、扩展层、审计、覆盖检查、tour、部署、SEO 产物生成
public/demo-video-sw.js   Video Studio 原生媒体请求重定向 Worker（直连 video.aiti.pw）
```

录制器驱动一个**真实且隔离的实例**（独立 agent 目录、项目目录与端口），抓取每个 `/api/*` 响应、SSE 帧和扩展资源；`capture/compile.mjs` 再统一归一化路径与标识、清洗凭据，产出 mock 模型。`capture/raw/` 从不离开本机，只有脱敏后的 fixture 会提交。

## 隐私

- 录制数据在编译期脱敏：操作者路径、内部域名、内网地址、服务商清单、打码 key 片段与余额全部替换为演示值。
- `scripts/audit-fixtures.mjs` 会对残留的路径/token/内网地址直接判失败，并在 CI 中运行。
- 演示完全在浏览器内运行：没有凭据，也不会有对外的 agent 调用。

## 访问统计

与文档站同一套路：百度统计（`hm.js`，用**本演示站自己的属性 id**，数据不与文档站混在一起；官方 snippet 写法）与自托管 Counterscale（`data-site-id`）。构建时加 `DEMO_ANALYTICS=off` 可完全关闭。

## 文档

- 文档站: <https://aiti.pw/>
- 扩展注册表: <https://aiti.pw/extensions/> · 机器可读 <https://aiti.pw/extensions.json>
- 本演示的内部方案（中文）：策略仓中的 aiti-demos 方案文档

## License

MIT
