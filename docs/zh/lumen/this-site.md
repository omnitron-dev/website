---
id: "zh/lumen/this-site"
slug: "/zh/docs/lumen/this-site"
title: "本手册的构建方式"
description: "了解 omnitron.dev 如何构建、验证并发布其页面、本地搜索及 Markdown 导出内容。"
locale: "zh"
canonicalId: "lumen/this-site"
canonicalSha256: "bd5c28a7a50e36d9"
---

# 本手册的构建方式 {#how-this-manual-is-built}

本仓库直接调用 Lumen 的常规 CLI。其页面布局采用 Lumen 导航组件，以及 Omnitron Console 所使用的共享 Prism 视觉规范。

## 构建路径 {#the-build-path}

1. 原生 Xec `build` 任务会运行 Lumen，随后验证生成的路由。`lumen.config.ts` 中声明了文档和页面目录、SSR 布局、共享孤岛（island）注册表以及客户端入口。
2. Lumen 解析文档语料库、解析公开路由，并检查内部链接和锚点。
3. 公开受众投影（public audience projection）负责提供 HTML、搜索索引以及 Markdown 导出内容。
4. 已注册的 React 示例（包括懒加载模块）会在构建期间结合页面上下文完成渲染。Vite 会打包所声明的客户端入口；`LumenShell` 会保持静态预览可见，直到其交互式替换内容提交挂载完成。
5. 在完整清单写入完成后，新生成的完整版本会替换此前的输出。如果内容检查失败，则会保留上一代输出。

阅读或搜索这份静态手册不需要任何应用 RPC。

构建、检查、预览、开发和语料导出命令都会加载同一套可执行项目图（project graph），包括 `import.meta.glob` 和原始源码导入。编程式集成则使用 `withLumenProject(root, async ({ config, build }) => { ... })`，并在该回调返回前完成所有工作。

Vite 会将受信任的配置、布局和渲染器一并编译。本地组件与导入的包共享项目的 React peer 依赖。Lumen 在构建和预览启动期间会将已编译的服务端模块（包括懒加载导入）保留在内存中，从而省去每个 JavaScript chunk 的磁盘写入开销。不过，已发布文件、清单以及预览快照仍然需要占用磁盘空间。

浏览器资源通过 `clientEntry`、`stylesheets` 或 `publicDir` 引入。服务端布局或已注册示例所导入的 CSS（包括其中的相对路径字体和图片）都会进入同一份经验证的输出生成版本中。编译器会保留懒加载模块边界，因此延迟加载的浏览器组件不会在构建无关静态预览时被求值。服务端 JavaScript 导入资源 URL 时，必须使用内联资产或显式的公开 URL；如果生成的输出文件存在冲突，构建将会失败。

### 预加载浏览器将使用的字体 {#client-asset-url}

假设某个客户端样式表引用了 `./book.woff2`，而该文件就位于布局模块旁边。客户端构建可能会为其文件名添加内容哈希。在服务端布局中，可以通过 `clientAssetUrl` 查询最终输出 URL，从而确保预加载与样式表请求的是同一个文件。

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

该查询不会生成新文件，且返回的 URL 已包含部署前缀。如果二进制文件已被内联、源文件映射到了多个输出、文件缺失，或者客户端缺少构建元数据，请省略预加载。在浏览器的网络面板中按 `woff2` 筛选，即可验证冷访问时预加载与 CSS 是否共用了同一次请求。

对于同一资产目录下的相同服务端和客户端样式表，Lumen 可以在两个位置复用同一个 URL。保留这两个链接可维持样式层叠顺序。由于不同目录对相对 URL 的解析结果可能不同，这些资源仍会保持各自独立。

此外，Lumen 还会在渲染页面时收集 Prism 的[主题初始化器](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)和[侧边栏定位](../frontend/prism/components.md#sidebar-position)，两者均无需额外的站点脚本。

### 替换完整生成版本 {#replace-generation}

发布流程会在移动旧输出之前先持久化一个小型恢复日志。如果发生中断，下一次构建或启动服务时会先验证归属关系和文件哈希，再决定保留完整的新生成版本，还是恢复完整的上一代版本。`lumen serve` 在关闭前会一直持有已验证的快照；要预览后续构建结果，请重启该命令。请勿在重新构建期间将其他开发服务器指向可变输出目录。这是基于本地 macOS 或 Linux 文件系统的可恢复目录替换机制，仅存在短暂的重命名窗口期；Windows 平台不支持该发布方式。

## 哪些内容支持交互 {#what-is-interactive}

- 页眉可打开 Lumen 的本地搜索对话框。
- 普通的 Prism 示例会在静态 HTML 中包含其初始预览和源码，并在事件处理程序就绪后启用交互控件。立即加载（immediate）的示例允许异步加载触及 Lumen 的外层边界，由该边界保留完整的静态预览，而不会将其替换为加载占位符。依赖纯浏览器库的示例会显式提供 **加载示例** 按钮，而不会在构建期间静默失败。
- [Lumen 架构浏览器](./architecture.md#explore-the-pipeline)使用相同的 Prism 示例注册表，展示可复现的编译器/语料库输出以及真实的本地 React 交互。
- API 索引可按包名、导入路径和符号类型筛选生成的公开符号。
- 编写指南会在受限的 QuickJS Worker 中运行可编辑的 JavaScript 代码，并使用真实的浏览器引擎渲染 Mermaid 图表。
- 类型标注和数学公式排版均在构建期间生成，无需 JavaScript 即可正常阅读。
- 主题菜单提供“浅色”、“深色”和“跟随系统”选项。它会记住当前所选模式；选择“跟随系统”时，主题会随操作系统偏好设置的更改而同步变化。共享颜色令牌在客户端挂载前即会生效，实时主题更新则由 PrismProvider 负责管理。
- 页眉徽标会在鼠标悬停或键盘聚焦时展开，并在离开后恢复原状；当系统请求减弱动态效果（reduced motion）时则保持静止。
- 仅当页面上存在 API 孤岛时，才会获取 API 清单。
- 桌面端与移动端均会跟踪当前阅读的激活章节。面包屑导航会链接到已发布的父级页面。在窄屏设备上，**本页内容** 会打开章节链接和 Markdown 导出入口；没有章节划分的页面则会提供 **页面选项**。
- “上一页”和“下一页”按阅读顺序沿左侧菜单依次推进。当链接跨越分类边界时，方向指示行会标明目标分类名称。
- 导航与页面内容本身仍是普通链接和静态 HTML。主题和搜索控件会在其客户端处理程序就绪后启用；即使禁用 JavaScript，文档和导航依然可以正常使用。

API 清单根据公开包清单（manifest）和 TypeScript 重导出信息生成。它会检查每个入口点是否都有对应的指南，但并不证明每项行为都配备了完整的示例。

## 面向人与工具的页面 {#a-page-for-people-and-tools}

本节中的交互式阅读格式选项卡以及直接指向 Markdown 镜像的链接需要 Lumen 0.4.8 或更高版本。

为编写指南选择一种格式。这三个链接均属于静态文档的一部分。你可以使用方向键切换选项卡，或按 Home 键和 End 键跳转至首尾两端。

:::tabs{label="公开阅读格式"}
:::tab{label="HTML" value="html"}
使用[编写指南](./authoring.md)体验图表与交互式演练场。
:::
:::tab{label="Markdown" value="markdown"}
阅读[编写指南的 Markdown 版本](/zh/docs/lumen/authoring.md)，以便复用其中的文本和代码。
:::
:::tab{label="智能体索引" value="agents"}
在[智能体索引](https://omnitron.dev/llms.txt)中查找公开文档。
:::
:::

下方的 Markdown 代码可生成这组选项卡。当同一页面中的多个选项卡组需要让读者的选择保持同步时，请为它们添加相同的 `syncKey`，并为对应选项设置相同的 `value`。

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

迁移过程会将此前已构建站点的路由和锚点清单记录在 `migration/url-contract.json` 中。验证步骤会将新输出与该契约进行比对，并检查所生成 HTML 中的内部链接（包括片段目标）。内容变更时必须保留外部仍有使用价值的锚点，或提供经过评审的显式重定向。

### 布局、搜索与迁移包 {#layout-search-and-migration-packages}

本站通过 `@omnitron-dev/lumen-ui` 组合页面外壳与本地搜索功能，并通过 `@omnitron-dev/lumen-migrate` 保持与 Docusaurus 路由的一致性：

| 入口点 | 核心导出 |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `formatParityReport` |

从命令行运行 `@omnitron-dev/lumen-migrate`，可通过原子化暂存方式转换现有的 Docusaurus 语料库，并验证路由与锚点的精确一致性：

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

## 交互式指南的工作原理 {#interactive-guides}

[HTTP 调用分步演示](../getting-started/quickstart.md#inside-the-call)使用了两次从已发布 SDK 捕获的调用记录。两者都发送至同一个本地 Titan 服务，仅客户端请求的版本有所不同。因此无需实时 API，页面即可展示请求、响应及匹配的标识符。

[堆栈命令构建器](../omnitron/cli.md#inspect-one-stack)可在浏览器中格式化名称和只读选项。Lumen 会在服务端渲染示例，并在你浏览到对应区域时激活交互控件。其布局沿用了共享的 Prism 调色板、标题导航和复制控件。公共 SSR 样式在每次构建中仅生成一次指纹哈希。普通代码清单会省略额外的行包装元素，而带注释的示例则会保留它们。

## 源码与分发 {#source-and-distribution}

文档网站与框架位于不同的仓库中。读者无需账号即可使用 HTML、Markdown 和智能体索引。Pages 构建流程会从[Omnitron 包仓库](../getting-started/package-registry.md)匿名下载所需的包，根据锁文件校验包管理器归档文件，并使用 OSV 检查已锁定的包版本。只有通过验收的静态输出才会被发布到 Pages。

CI 会从网站锁文件中安装已发布的 Lumen 和 Prism 版本，随后对照 `src/data/api-index.json` 中记录的精确 Omni 提交来验证文档。该提交可以包含更新的平台 API，但在推送网站代码之前，它必须已经可以在 GitHub 上获取。API 索引使用同一修订版本来生成声明链接。仅在本地源码检查通过，并不代表 CI 也能拉取到该提交。

在开发检出目录中请使用标准的 Omnitron SDK 工作流，在分发时则使用已发布的包版本。未发布的 SDK 候选版本必须经过显式资格验证；本地依赖链接不能作为包仓库安装可复现的证明。实时示例必须能够在已锁定的渲染器下正常工作。

有关项目工作流，请参阅[贡献指南](../community/contributing.md)；有关受支持的版本，请参阅[兼容性](../reference/compatibility.md)。

## 另请参阅 {#see-also}

- [Lumen 架构](./architecture.md)
- [功能展示](./showcase.md)
- [工程对比](./comparison.md)
- [编写指南](./authoring.md)
