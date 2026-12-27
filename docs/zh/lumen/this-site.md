---
id: "zh/lumen/this-site"
slug: "/zh/docs/lumen/this-site"
title: "本手册的构建方式"
description: "了解 omnitron.dev 如何构建、验证并发布其页面、本地搜索和 Markdown 导出。"
locale: "zh"
canonicalId: "lumen/this-site"
canonicalSha256: "4d5ab4940a12fe19"
---

# 本手册的构建方式 {#how-this-manual-is-built}

本仓库使用 Lumen 的常规 CLI。其页面布局采用 Lumen 导航组件，并沿用了 Omnitron Console 所使用的共享 Prism 标识。

## 构建流程 {#the-build-path}

1. 原生 Xec `build` 任务会运行 Lumen，然后验证生成的路由。`lumen.config.ts` 声明了文档与页面目录、SSR 布局、共享孤岛注册表以及客户端入口。
2. Lumen 会解析语料库、解析公开路由，并检查内部链接和锚点。
3. 公开受众投影负责提供 HTML、搜索和 Markdown 导出。
4. 在构建期间，已注册的 React 示例（包括懒加载模块）会结合页面上下文完成渲染。Vite 会打包所声明的客户端入口；在交互式替换提交完成前，`LumenShell` 会保持静态预览处于可见状态。
5. 在完整清单写入完成后，新的生成版本会替换之前的输出。如果内容检查失败，则会保留上一个生成版本。

阅读或搜索本静态手册无需任何应用 RPC。

构建、检查、预览、开发和语料库导出命令会加载相同的可执行项目图，包括 `import.meta.glob` 和原始源码导入。编程式集成使用 `withLumenProject(root, async ({ config, build }) => { ... })`，并在该回调返回前完成其工作。

Vite 会将受信任的配置、布局和渲染器一同编译。本地组件与导入的包共享项目的 React 对等依赖。Lumen 在构建和预览启动期间会将编译后的服务端模块（包括懒加载导入）保留在内存中，从而省去每个 JavaScript 代码块的磁盘写入操作。已发布的文件、资源清单和预览快照仍需要占用磁盘空间。

浏览器资源通过 `clientEntry`、`stylesheets` 或 `publicDir` 引入。服务端布局或已注册示例所导入的 CSS（包括其中引用的相对路径字体和图片）会进入同一个经过验证的输出生成版本。编译器会保留懒加载模块边界，因此在构建无关的静态预览时，不会对延迟加载的浏览器组件进行求值。服务端 JavaScript 导入资源 URL 时，必须使用内联资源或显式公共 URL；若生成的输出文件存在冲突，构建将会失败。

### 预加载浏览器将使用的字体 {#client-asset-url}

假设客户端样式表引用了 `./book.woff2`，且该文件位于你的布局模块同级目录下。客户端构建可能会为其文件名添加内容哈希。在服务端布局中，向 `clientAssetUrl` 查询最终输出的 URL，以确保预加载请求与样式表请求指向同一个文件。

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

此查询不会输出任何新文件，且返回的 URL 已包含部署前缀。如果二进制文件已被内联、源文件映射到了多个输出、文件缺失，或客户端缺少构建元数据，请省略预加载。在浏览器的网络面板中按 `woff2` 过滤，即可验证在冷访问时预加载与 CSS 是否共享同一个请求。

对于位于同一资源目录中的相同服务端和客户端样式表，Lumen 可以在两处位置复用同一个 URL。保留两个链接可维持 CSS 层叠顺序。不同目录对相对 URL 的解析结果可能不同，因此这类资源会保持独立。

Lumen 在渲染页面时还会收集 Prism 的[主题初始化器](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)和[侧边栏定位脚本](../frontend/prism/components.md#sidebar-position)，两者均无需额外的站点脚本。

### 替换完整的生成版本 {#replace-generation}

发布过程会在移动上一输出之前持久化一份小型恢复日志。如果发生中断，下一次构建或服务启动会先校验归属权与文件哈希，然后再决定保留完整的新生成版本还是恢复完整的上一生成版本。`lumen serve` 会持续持有已验证的快照直至关闭；如需预览后续构建，请重启该服务。在重新构建期间，请勿将另一个开发服务器指向该可变输出目录。这是在本地 macOS 或 Linux 文件系统上实现的可恢复目录替换机制，仅存在短暂的重命名间隙；暂不支持 Windows 平台发布。

## 交互功能 {#what-is-interactive}

- 顶部导航栏可打开 Lumen 的本地搜索对话框。
- 常规 Prism 示例会在静态 HTML 中包含其初始预览和源码，并在事件处理程序就绪后启用交互控件。立即加载类示例允许异步加载触达 Lumen 的外层边界（由该边界保留完整的静态预览），而不会将其替换为加载占位符。依赖仅限浏览器环境的库的示例会明确提供**加载示例**（Load example）按钮，而不是在构建期间静默失败。
- [Lumen 架构浏览器](./architecture.md#explore-the-pipeline)使用相同的 Prism 示例注册表，展示可复现的编译器/语料库输出以及真实的本地 React 交互。
- API 索引按包、导入路径和符号类型筛选已生成的公开符号。
- 编写指南在受限的 QuickJS Worker 中运行可编辑的 JavaScript，并使用实际的浏览器引擎渲染 Mermaid 图表。
- 类型注解和数学公式排版均在构建期间生成，即使禁用 JavaScript 也可正常阅读。
- 主题菜单提供浅色（Light）、深色（Dark）和跟随系统（System）三种模式，并会记住用户的选择；选择“跟随系统”时，主题会随操作系统的外观偏好自动切换。共享颜色令牌会在客户端挂载前应用，而 PrismProvider 负责实时主题更新。
- 顶部徽标在鼠标悬停或键盘聚焦时会展开，并在离开后恢复原状；当系统启用了减弱动态效果时，它将保持静止。
- 仅当页面中存在对应的孤岛组件时，才会获取 API 清单。
- 在桌面端和移动端，当前激活的章节都会随文档滚动自动更新。面包屑导航链接到已发布的父级页面。在窄屏设备上，**本页目录**（On this page）会打开章节链接和 Markdown 导出入口；没有子章节的页面则提供**页面选项**（Page options）。
- “上一篇”和“下一篇”按阅读顺序沿左侧菜单排列。当链接跨越分类边界时，方向指示行会标明目标分类的名称。
- 导航和页面正文始终保持为常规链接和静态 HTML。主题和搜索控件会在其客户端处理程序就绪后启用；即使没有 JavaScript，文档阅读与导航功能仍可正常使用。

API 清单根据公开包的清单文件和 TypeScript 重导出生成。它会检查每个入口点是否都配有指南，但并不保证每种行为都附带完整示例。

## 同时面向阅读者与工具的页面 {#a-page-for-people-and-tools}

本节中的交互式阅读格式标签页及直达 Markdown 镜像链接需要 Lumen 0.4.8 或更高版本。

为编写指南选择一种阅读格式。所有三个链接均为静态文档的一部分。可使用方向键切换标签页，或按 Home 键和 End 键跳转至首尾标签页。

:::tabs{label="公开阅读格式"}
:::tab{label="HTML" value="html"}
使用[编写指南](./authoring.md)体验图表和演练场。
:::
:::tab{label="Markdown" value="markdown"}
阅读 [Markdown 版编写指南](/zh/docs/lumen/authoring.md)，以便复用其中的文本与代码。
:::
:::tab{label="智能体索引" value="agents"}
在[智能体索引](https://omnitron.dev/llms.txt)中查找公开文档。
:::
:::

下方的 Markdown 代码会生成该标签页组。如果希望同一页面中的多个标签页组同步跟随读者的选择，请为它们添加相同的 `syncKey`，并为对应的选项设置相同的 `value`。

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

迁移流程会将之前已构建站点的路由和锚点清单记录在 `migration/url-contract.json` 中。验证步骤会将新输出与该契约进行比对，并检查生成的 HTML 中的内部链接（包括片段目标）。内容变更必须保留对外部有用的锚点，或者提供经过评审的显式重定向。

### 布局、搜索与迁移包 {#layout-search-and-migration-packages}

本站点使用 `@omnitron-dev/lumen-ui` 组合其页面外壳和本地搜索功能，并通过 `@omnitron-dev/lumen-migrate` 保持与 Docusaurus 路由的一致性：

| 入口点 | 核心导出 |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` 与 `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `formatParityReport` |

## 交互式指南的工作原理 {#interactive-guides}

[HTTP 演练](../getting-started/quickstart.md#inside-the-call)使用了从已发布 SDK 中捕获的两次调用。两次调用均发送至同一个本地 Titan 服务，仅客户端请求的版本有所不同。该页面无需实时 API 即可展示请求、响应以及匹配的标识符。

[栈命令构建器](../omnitron/cli.md#inspect-one-stack)在浏览器中格式化名称和只读选项。Lumen 先在服务端渲染示例，然后在用户滚动到对应区域时激活控件。页面布局采用共享的 Prism 调色板、标题导航和复制控件。公共 SSR 样式在每次构建时仅生成一次内容指纹。普通代码清单会省略额外的行包裹元素，而带有注解的示例则会保留它们。

## 源码与分发 {#source-and-distribution}

网站与框架分别位于独立的仓库中。读者无需账号即可使用 HTML、Markdown 和智能体索引。Pages 构建过程会从 [Omnitron 包注册表](../getting-started/package-registry.md)匿名下载所需包，依据锁文件校验包管理器归档文件的完整性，并使用 OSV 检查已锁定的包版本。只有通过验证的静态输出才会被部署到 Pages。

CI 会根据网站锁文件安装已发布的 Lumen 和 Prism 版本，随后对照 `src/data/api-index.json` 中记录的精确 Omni 提交记录验证文档。该提交可以包含较新的平台 API，但在推送网站更改之前，它必须已经在 GitHub 上可用。API 索引同样使用该修订版本生成声明链接。本地源码检查通过并不代表 CI 也能拉取到该提交。

在开发检出环境中使用常规的 Omnitron SDK 工作流，在分发时则使用已发布的包版本。尚未发布的 SDK 候选版本必须经过显式验证；本地依赖链接不能作为包注册表可复现安装的依据。实时示例必须能够配合已锁定的渲染器正常运行。

有关项目工作流程请参阅[贡献指南](../community/contributing.md)，有关受支持的版本请参阅[兼容性](../reference/compatibility.md)。


## 另请参阅 {#see-also}

- [Lumen 架构](./architecture.md)
- [功能展示](./showcase.md)
- [工程对比](./comparison.md)
- [文档编写](./authoring.md)
