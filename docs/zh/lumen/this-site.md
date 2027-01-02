---
id: "zh/lumen/this-site"
slug: "/zh/docs/lumen/this-site"
title: "本手册是如何构建的"
description: "了解 omnitron.dev 如何构建、验证并发布页面、本地搜索和 Markdown 导出。"
locale: "zh"
canonicalId: "lumen/this-site"
canonicalSha256: "2411a0b353e9e176"
---

# 本手册是如何构建的 {#how-this-manual-is-built}

本仓库直接使用 Lumen 的常规 CLI。其页面布局采用 Lumen 导航组件，并沿用 Omnitron Console 所使用的共享 Prism 视觉标识。

## 构建路径 {#the-build-path}

1. 原生 Xec `build` 任务会运行 Lumen，然后验证生成的路由。`lumen.config.ts` 声明了文档与页面目录、用于统一浏览器标签页标题的 `titleTemplate: '{title} · {site}'`、用于在全部 16 种语言区域中按语言生成每个分片为 1 MiB 的 `llms-full.txt` 目录的 `llmsFull: { mode: 'split', maxBytes: 1_048_576 }`、SSR 布局、共享 island 注册表以及客户端入口。
2. Lumen 会解析语料库、解析公开路由，并检查内部链接和锚点。
3. 公开受众投影（public audience projection）会生成 HTML、搜索数据以及 Markdown 导出文件。
4. 已注册的 React 示例（包括懒加载模块）会在构建期间结合页面上下文进行渲染。Vite 会打包所声明的客户端入口；`LumenShell` 会保持静态预览可见，直到其交互式替换内容提交完成。
5. 完整清单写入后，新构建完成的产物代数（generation）会替换上一代输出。若内容检查失败，则会保留上一代产物。

阅读或搜索这本静态手册无需任何应用 RPC。

构建、检查、预览、开发和语料导出命令都会加载同一个可执行项目图，包括 `import.meta.glob` 和原始源码导入。编程式集成会使用 `withLumenProject(root, async ({ config, build }) => { ... })`，并在该回调返回前完成其工作。

Vite 会将受信任的配置、布局和渲染器一同编译。本地组件与导入的包共享项目的 React peer 依赖。Lumen 在构建和预览启动期间会将已编译的服务端模块（包括懒加载导入）保留在内存中，从而省去每个 JavaScript chunk 的磁盘写入开销。不过，已发布的文件、清单以及预览快照仍需要占用磁盘空间。

浏览器资源通过 `clientEntry`、`stylesheets` 或 `publicDir` 引入。服务端布局或已注册示例导入的 CSS（包括其相对引用的字体和图片）会进入同一份经过验证的输出产物代数中。编译器会保留懒加载模块边界，因此构建不相关的静态预览时不会求值延迟加载的浏览器组件。服务端 JavaScript 导入资源 URL 时，需要使用内联资源或显式公开 URL；若输出文件发生冲突，构建将会失败。

### 预加载浏览器将使用的字体 {#client-asset-url}

假设某个客户端样式表引用了 `./book.woff2`，且该文件位于你的布局模块同级目录下。客户端构建可能会为其文件名添加内容哈希。在服务端布局中，向 `clientAssetUrl` 查询最终输出的 URL，即可确保预加载与样式表请求的是同一个文件。

```tsx
import type { LumenPageLayoutProps } from '@omnitron-dev/lumen';

export function Layout({ children, clientAssetUrl }: LumenPageLayoutProps) {
  const source = new URL(import.meta.resolve('./book.woff2'));
  const href = clientAssetUrl?.(source);
  return <>
    {href && <link rel="preload" as="font" type="font/woff2"
      crossOrigin="anonymous" href={href} />}
    <main>{children}</main>
  </>;
}
```

该查询不会生成任何新文件，返回的 URL 也已包含部署前缀。如果二进制文件已被内联、源文件对应多个输出、文件缺失，或客户端没有构建元数据，则应省略预加载。在浏览器的网络面板中按 `woff2` 过滤，即可验证冷访问时预加载与 CSS 是否共用同一次请求。

对于位于同一资源目录中的相同服务端与客户端样式表，Lumen 可以在两处复用同一个 URL。同时保留两个链接可以维持 CSS 层叠顺序。不同目录可能会以不同方式解析相对 URL，因此这类资源会保持独立。

Lumen 在渲染页面时还会一并收集 Prism 的[主题初始化器](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)和[侧边栏定位脚本](../frontend/prism/components.md#sidebar-position)，两者都不需要额外添加第二个站点脚本。

### 替换完整的产物代数 {#replace-generation}

发布流程在移动上一代输出之前会持久化一份小型恢复日志。如果中途被中断，下一次构建或预览服务会在保留完整的新一代产物或恢复完整的上一代产物之前，校验所有权与文件哈希。`lumen serve` 在关闭前会一直持有经过验证的快照；如需预览后续构建结果，请重启它。在重新构建期间，切勿将其他开发服务器指向可变输出目录。该机制是在本地 macOS 或 Linux 文件系统上执行的可恢复目录替换，仅存在极短的重命名窗口；暂不支持在 Windows 上发布。

## 哪些部分具有交互性 {#what-is-interactive}

- 页眉可打开 Lumen 的本地搜索对话框。
- 常规 Prism 示例会在静态 HTML 中包含其初始预览和源码，并在事件处理程序就绪后启用控件。即时（immediate）示例允许异步加载触及 Lumen 的外层边界，由该边界保留完整的静态预览，而不会将其替换为加载占位符。需要仅限浏览器运行的库的示例会显式提供 **Load example**（加载示例）按钮，而不是在构建期间静默失败。
- [Lumen 架构浏览器](./architecture.md#explore-the-pipeline)使用相同的 Prism 示例注册表，展示可复现的编译器/语料库输出以及真实的本地 React 交互。
- API 索引可按包、导入路径和类型筛选生成的公开符号。
- 编写指南会在受限的 QuickJS worker 中运行可编辑的 JavaScript，并使用实际的浏览器引擎渲染 Mermaid 图表。
- 类型注解和数学公式排版均在构建期间生成，即使没有 JavaScript 也依然可读。
- 主题菜单提供 Light（浅色）、Dark（深色）和 System（跟随系统）选项。它会记住当前所选模式；选择 System 时会跟随操作系统偏好设置的变更。共享颜色 token 会在客户端挂载前生效，而 PrismProvider 负责实时主题更新。
- 页眉标志会在鼠标悬停或键盘聚焦时展开，并在之后收起；当系统启用了减少动态效果偏好时则保持静止。
- 仅当页面中存在对应的 island 时，才会获取 API 清单。
- 在桌面端和移动端，当前激活章节都会随文档阅读位置同步更新。面包屑导航会链接到已发布的父页面。在窄屏设备上，**On this page**（本页导航）会展开章节链接和 Markdown 导出选项；没有子章节的页面则提供 **Page options**（页面选项）。
- “上一页”和“下一页”严格按照左侧菜单的阅读顺序排列。当链接跨越分类边界时，方向提示行会标明目标分类名称。
- 导航和页面内容依然保持为常规链接和静态 HTML。主题与搜索控件会在其客户端处理程序就绪后启用；即使没有 JavaScript，文档与导航也依然可以正常使用。

API 清单由公开包清单和 TypeScript 重导出生成。它会检查每个入口点是否都配有指南，但并不保证每种行为都附带完整示例。

## 同时面向人与工具的页面 {#a-page-for-people-and-tools}

本节中的交互式阅读格式选项卡以及直接 Markdown 镜像链接需要 Lumen 0.4.8 或更高版本。

为编写指南选择一种格式。全部三个链接都属于静态文档的一部分。可使用方向键切换选项卡，或按 Home 和 End 键跳转到首尾选项卡。

:::tabs{label="公开阅读格式"}
:::tab{label="HTML" value="html"}
使用[编写指南](./authoring.md)体验图表与演练场。
:::
:::tab{label="Markdown" value="markdown"}
阅读[Markdown 版编写指南](/zh/docs/lumen/authoring.md)，以便复用其中的文本与代码。
:::
:::tab{label="智能体索引" value="agents"}
在[智能体索引](https://omnitron.dev/llms.txt)中查找公开文档。
:::
:::

下方的 Markdown 会生成这一组选项卡。如果希望同一页面上的多个选项卡组同步跟随读者的选择，请为它们添加共享的 `syncKey`，并为对应的选项赋予相同的 `value`。

```markdown
:::tabs{label="Public reading formats"}
:::tab{label="HTML" value="html"}
Use the [authoring guide](./authoring.md) to try the diagram and playground.
:::
:::tab{label="Markdown" value="markdown"}
Read the [authoring guide as Markdown](/docs/lumen/authoring.md) to reuse its text and code.
:::
:::tab{label="Agent index" value="agents"}
Find public documents in the [agent index](https://omnitron.dev/llms.txt).
:::
:::
```

## 保留公开链接 {#preserving-public-links}

迁移过程会将先前已构建站点的路由和锚点清单记录在 `migration/url-contract.json` 中。校验流程会将新输出与该契约进行比对，并检查所生成 HTML 中的内部链接（包括片段锚点目标）。修改内容时必须保留对外部有价值的锚点，或提供经过评审的显式重定向。

### 布局、搜索与迁移包 {#layout-search-and-migration-packages}

本站点使用 `@omnitron-dev/lumen-ui` 组合其页面外壳和本地搜索功能，并通过 `@omnitron-dev/lumen-migrate` 保持与 Docusaurus 路由的一致性：

| 入口点 | 核心导出 |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`（在全部 8 个内置语言目录中均包含 `translationMissing` 和 `sectionMissing`）, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` 与 `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

在命令行中运行 `@omnitron-dev/lumen-migrate`，即可转换现有的 Docusaurus 语料库并验证路由与锚点的精确一致性：

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**迁移契约与安全边界（`@omnitron-dev/lumen-migrate`）：**

- **暂存与目标目录所有权：** `docusaurus` 会先将文件转换到私有的 `.lumen-migrate-stage-*` 目录中并验证路由/锚点一致性，然后再以独占方式创建并占有**尚不存在**的 `targetDir`（`mkdir` 权限模式为 `0700`；已存在的目录——即使是空目录——以及符号链接均会被拒绝，且父目录必须已经存在）。向 `targetDir` 复制的过程**并非**原子级目录替换：若复制失败，系统会保留暂存路径和任何已占有但未完成的目标目录，以便运维人员排查。源路径与目标路径必须是彼此独立、互不重叠的物理路径；源目录始终保持只读。
- **转换范围与限制：** 当存在 `<sourceDir>/docs` 时优先选用该目录（否则选用 `<sourceDir>`），将 `.md`/`.mdx`/`.pdx` 文件转换为 `.pdx`，并按字节原样复制其他静态资源。配置和侧边栏解析严格采用静态方式——动态 JS/TS 表达式会显式报错失败，且不会转换自定义 React 组件、插件、主题和 `package.json`。准入限制（`DOCUMENTATION_LIMITS`）将输入上限设定为 `10,000` 个条目、`64` 层目录深度、单文件 `16 MiB` 以及总大小 `128 MiB`。只要发现任何缺失的路由或锚点不一致，`verify` 就会以退出码 `1` 退出。导出的核心类型包括 `MigrationOptions`、`MigrationResult`、`ParityReport`、`ConvertedLumenConfig`、`DocusaurusConfigInput`、`CrawledProjectUrls` 以及 `SidebarItem` 联合类型（`SidebarDocItem`、`SidebarCategoryItem`、`SidebarLinkItem`、`SidebarAutogeneratedItem`）。

## 交互式指南的工作原理 {#interactive-guides}

[HTTP 演练](../getting-started/quickstart.md#inside-the-call)使用了从已发布 SDK 中捕获的两次调用。两次调用都发往同一个本地 Titan 服务，唯一变化的是客户端请求的版本。无需运行实时 API，页面即可展示请求、响应以及相匹配的标识符。

[Stack 命令构建器](../omnitron/cli.md#inspect-one-stack)会在浏览器中格式化名称和只读选项。Lumen 会先在服务端渲染示例，并在你浏览到对应位置时激活交互控件。布局沿用共享的 Prism 调色板、标题导航以及复制控件。公共 SSR 样式在每次构建时仅生成一次内容指纹。普通代码清单会省略额外的行包裹元素，而带注释的示例则会保留它们。

## 源码与分发 {#source-and-distribution}

网站与框架位于独立的仓库中。读者无需账号即可使用 HTML、Markdown 和智能体索引。Pages 构建过程会从 [Omnitron 注册表](../getting-started/package-registry.md)匿名下载软件包，依据锁文件校验包管理器的归档文件，并通过 OSV 检查已锁定的软件包版本。只有通过验收的静态输出才会部署到 Pages。

CI 会根据网站锁文件安装已发布的 Lumen 和 Prism 版本，然后对照 `src/data/api-index.json` 中记录的精确 Omni 提交来校验文档。该提交可以包含较新的平台 API，但在推送网站之前必须已在 GitHub 上可用。API 索引会使用相同的修订版本来生成声明链接。本地源码检查成功并不代表 CI 能够拉取该提交。

对于开发检出副本，请使用常规的 Omnitron SDK 工作流；对于分发部署，则应使用已发布的软件包版本。未发布的 SDK 候选版本必须经过明确验证；本地依赖链接不能作为可复现注册表安装的依据。实时示例必须能够配合已锁定的渲染器正常运行。

有关项目工作流，请参阅[贡献指南](../community/contributing.md)；有关受支持的版本，请参阅[兼容性](../reference/compatibility.md)。


## 另请参阅 {#see-also}

- [Lumen 架构](./architecture.md)
- [运行示例](./showcase.md)
- [工程对比](./comparison.md)
- [文档编写](./authoring.md)
