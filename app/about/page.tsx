import type { Metadata } from "next";
import {
  ABOUT_JSON_LD,
  OG_IMAGE,
  SHARED_KEYWORDS,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
} from "../seo";

export const metadata: Metadata = {
  title: "About this demo",
  description:
    "What the Pi Web · aiti-ai demo is: a static showcase of the AITI Web workbench with the real UI and extension host, recorded mock data, bilingual tutorial sessions and the full extension catalog.",
  keywords: [...SHARED_KEYWORDS, "tutorial sessions", "interactive demo"],
  alternates: { canonical: "/about/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "About this demo · Pi Web · aiti-ai demo",
    description: SITE_DESCRIPTION,
    url: "/about/",
    locale: "en_US",
    alternateLocale: ["zh_CN"],
    images: [
      {
        url: OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "Pi Web · aiti-ai demo workbench with session list, chat and extension host",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "About this demo · Pi Web · aiti-ai demo",
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE],
  },
};

function AboutLinks() {
  return (
    <p className="about-links">
      <a href="/">Live demo</a>
      <a href="/forbidden-city-3d/">Forbidden City 3D explorer</a>
      <a href="https://aiti.pw/">aiti.pw</a>
      <a href="https://aiti.pw/guide/">Docs</a>
      <a href="https://video.aiti.pw/">Videos</a>
      <a href="https://github.com/aiti-ai/aiti-ai">Source (GitHub)</a>
      <a href="https://gitee.com/aiti-ai/aiti-ai">Source (Gitee)</a>
      <a href="/llms.txt">llms.txt</a>
    </p>
  );
}

export default function AboutPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ABOUT_JSON_LD).replace(/</g, "\\u003c") }}
      />
      <main className="about-shell">
        <article className="about-page" lang="en">
          <header>
            <p className="about-kicker">Pi Web · aiti-ai demo</p>
            <h1>About this demo</h1>
            <p className="about-lead">
              This site is a static, backend-free showcase of the <strong>AITI Web</strong> workbench
              (pi-web enhanced): the real UI and real extension host, backed by a recorded mock model.
              No server, no model calls, no install — everything runs in the browser.
            </p>
          </header>

          <section>
            <h2>What is real</h2>
            <ul>
              <li>The workbench UI synced from the aiti-ai source tree — sessions, chat, files, settings, panels and toolbars.</li>
              <li>The real extension host, slots, client loader and services, plus the full extension catalog with real client bundles.</li>
              <li>Bilingual tutorial conversations (English and 简体中文) covering the interface, files, models, branching, queues, worktrees, multi-agent backends, secrets and page debugging.</li>
              <li>A real file tree with Monaco editing, diffs, Markdown preview, Git status and Git history; model wizard, quotas, MCP providers, extension manager and more.</li>
            </ul>
          </section>

          <section>
            <h2>What is mocked</h2>
            <ul>
              <li>Responses under <code>/api/*</code> are recorded fixtures replayed by the browser; agent turns, model calls, terminals and bridges are not executed.</li>
              <li>Server-side extension logic does not run on this static host; panels that need it show recorded snapshots or degrade gracefully.</li>
            </ul>
          </section>

          <section>
            <h2>What you can explore</h2>
            <ul>
              <li><strong>Sessions</strong> — guided conversations from first launch to multi-agent workflows.</li>
              <li><strong>Extensions</strong> — the extension catalog and live panels rendered by the real extension host.</li>
              <li><strong>Files</strong> — workspace tree, editor, diffs, nested repositories and Git history over a mocked worktree.</li>
              <li><strong>Settings and models</strong> — model wizard, provider quotas, MCP, secrets and extension management.</li>
              <li><strong>New session</strong> — the floating draft pad, backend picker and onboarding demo projects.</li>
              <li><strong>Extras</strong> — service ports, containers, secret vault, model gateway, analytics and the 3D Forbidden City explorer.</li>
            </ul>
          </section>

          <section>
            <h2>About aiti</h2>
            <p>
              This demo is part of the aiti ecosystem — a personal AI development workbench powered by{" "}
              <a href="https://pi.dev">pi</a>: aiti-agent (self-hosted web workbench), aiti-devtools
              (page debugging injection) and a rich extension system.
            </p>
            <AboutLinks />
          </section>
        </article>

        <article className="about-page" lang="zh-CN">
          <header>
            <p className="about-kicker">Pi Web · aiti-ai 演示站</p>
            <h1>关于本演示</h1>
            <p className="about-lead">
              本站在浏览器中静态回放 <strong>AITI Web</strong> 工作台（pi-web 增强版）：真实的界面与真实的扩展宿主，配以录制好的模拟模型数据。无需服务器、不调用模型、无需安装。
            </p>
          </header>

          <section>
            <h2>哪些是真实的</h2>
            <ul>
              <li>工作台界面同步自 aiti-ai 源码树——会话、聊天、文件、设置、面板与工具条。</li>
              <li>真实的扩展宿主、插槽、客户端加载器与服务，以及带真实客户端 bundle 的完整扩展目录。</li>
              <li>中英双语教程会话，覆盖界面、文件、模型、分支、队列、worktree、多 agent 后端、密钥与页面调试。</li>
              <li>真实文件树与 Monaco 编辑、差异对比、Markdown 预览、Git 状态与历史；模型向导、配额、MCP、扩展管理等。</li>
            </ul>
          </section>

          <section>
            <h2>哪些是模拟的</h2>
            <ul>
              <li><code>/api/*</code> 下的响应是录制的静态数据，由浏览器回放；agent 回合、模型调用、终端与桥不会真正执行。</li>
              <li>扩展服务端逻辑不会在此静态站运行；依赖它的面板展示录制快照或优雅降级。</li>
            </ul>
          </section>

          <section>
            <h2>可以体验什么</h2>
            <ul>
              <li><strong>会话</strong>——从首次启动到多 agent 工作流的引导会话。</li>
              <li><strong>扩展</strong>——扩展目录与由真实扩展宿主渲染的面板。</li>
              <li><strong>文件</strong>——工作区文件树、编辑器、diff、嵌套仓库与 Git 历史。</li>
              <li><strong>设置与模型</strong>——模型向导、套餐余量、MCP、密钥与扩展管理。</li>
              <li><strong>新会话</strong>——浮动草稿面板、后端选择器与新手引导示例项目。</li>
              <li><strong>更多</strong>——服务端口、容器、密钥库、模型网关、分析面板与紫禁城 3D 探索。</li>
            </ul>
          </section>

          <section>
            <h2>关于 aiti</h2>
            <p>
              本演示是 aiti 生态的一部分——基于 <a href="https://pi.dev">pi</a> 的个人 AI 开发工作台：
              aiti-agent（自托管 Web 工作台）、aiti-devtools（页面调试注入）与丰富的扩展系统。
            </p>
            <AboutLinks />
          </section>
        </article>
      </main>
    </>
  );
}
