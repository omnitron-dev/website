---
id: "zh/lumen/this-site"
slug: "/zh/docs/lumen/this-site"
title: "本手册是如何构建的"
description: "了解 omnitron.dev 如何构建、验证并发布其页面、本地搜索和 Markdown 导出。"
locale: "zh"
canonicalId: "lumen/this-site"
canonicalSha256: "b9932b08d224ddab"
---

# 本手册是如何构建的 {#how-this-manual-is-built}

本仓库使用 Lumen 的常规 CLI。其布局采用 Lumen 导航组件以及 Omnitron Console 所使用的共享 Prism 视觉规范。

## 构建路径 {#the-build-path}

1. 原生 Xec `build` 任务会先运行 Lumen，然后验证生成的路由。`lumen.config.ts` 声明了文档和页面目录、SSR 布局、共享 island 注册表以及客户端入口。
2. Lumen 解析语料库，解析公开路由并检查内部链接和锚点。
3. 面向公开受众的投影输出提供 HTML、搜索和 Markdown 导出。
4. 已注册的 React 示例在构建期间结合页面上下文进行渲染，包括懒加载模块。Vite 会打包声明的客户端入口；在交互式替换提交完成之前，`LumenShell` 会保持静态预览可见。
5. 完整清单写入后，已完成的构建世代（generation）会替换上一代输出。若内容检查失败，则会保留上一代输出。

阅读或搜索这份静态手册无需任何应用 RPC。

构建、检查、预览、开发和语料库导出命令会加载同一套可执行项目图，包括 `import.meta.glob` 和原始源码导入。编程式集成则使用 `withLumenProject(root, async ({ config, build }) => { ... })`，并在该回调返回前完成其工作。

Vite 会将受信任的配置、布局和渲染器编译在一起。本地组件和导入的包共享项目的 React peer 依赖。Lumen 在构建和预览启动期间将编译后的服务端模块保存在内存中，包括懒加载导入。这为每个 JavaScript chunk 节省了一次磁盘写入。不过，已发布的文件、清单以及预览快照仍然需要占用磁盘空间。

浏览器资源通过 `clientEntry`、`stylesheets` 或 `publicDir` 进入构建流程。服务端布局或已注册示例导入的 CSS（包括其中的相对路径字体和图片）会进入同一套经过验证的输出世代。编译器会保留懒加载模块边界，因此在构建无关的静态预览时不会求值延迟加载的浏览器组件。服务端 JavaScript 导入资源 URL 时需要内联资产或显式的公开 URL；如果输出文件发生冲突，构建将会失败。

### 预加载浏览器将使用的字体 {#client-asset-url}

假设客户端样式表引用了 `./book.woff2`，且该文件位于你的布局模块旁边。客户端构建可能会使用内容哈希对其重命名。在服务端布局中，通过 `clientAssetUrl` 获取实际输出的 URL，从而确保预加载和样式表请求的是同一个文件。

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

该查询不会生成新文件，且返回的 URL 已包含部署前缀。如果二进制文件已被内联、源文件对应多个输出、文件缺失或客户端没有构建元数据，则应省略预加载。在浏览器的网络面板中按 `woff2` 过滤，确认冷访问时预加载与 CSS 共用同一个请求。

对于位于同一资产目录中且内容完全相同的服务端与客户端样式表，Lumen 可以在两个位置复用同一个 URL。保留两个链接可维持样式层叠顺序。不同目录对相对 URL 的解析方式可能不同，因此这类资源会保持分离。

Lumen 还会与页面渲染同步收集 Prism 的[主题初始化器](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)和[侧边栏定位](../frontend/prism/components.md#sidebar-position)。两者都不需要额外的站点脚本。

### 替换完整的构建世代 {#replace-generation}

发布流程在移动上一代输出之前会持久化一个小型恢复日志。如果发生中断，下一次构建或预览服务会先验证所有权和文件哈希，再决定保留完整的新世代还是恢复完整的上一代。`lumen serve` 在关闭前会一直持有已验证的快照；要预览后续构建，请重启该命令。在重建期间，请勿将另一个开发服务器指向该可变输出目录。这是基于本地 macOS 或 Linux 文件系统的可恢复目录替换机制，存在极短的重命名窗口期；不支持 Windows 发布。

## 哪些部分是交互式的 {#what-is-interactive}

- 顶部导航栏可打开 Lumen 的本地搜索对话框。
- 常规 Prism 示例在静态 HTML 中即包含初始预览和源码。处理程序就绪后，其控件会自动启用。即时（immediate）示例允许异步加载直达 Lumen 的外层边界，由该边界保留完整的静态预览，而不会将其替换为加载占位符。依赖纯浏览器库的示例会显式提供 **加载示例** 按钮，而不是在构建期间静默失败。
- [Lumen 架构浏览器](./architecture.md#explore-the-pipeline)使用同一套 Prism 示例注册表，展示了可复现的编译器/语料库输出以及真实的本地 React 交互。
- API 索引支持按包名、导入路径和类型筛选生成的公开符号。
- 编写指南会在受限的 QuickJS worker 中运行可编辑的 JavaScript，并使用真实的浏览器引擎渲染 Mermaid 图表。
- 类型注解和数学排版在构建期间生成，无需 JavaScript 即可正常阅读。
- 主题菜单提供浅色、深色和跟随系统三种模式。它会记住用户选择的模式；“跟随系统”模式会随操作系统偏好设置的变化而同步更新。共享颜色 token 会在客户端挂载前生效，并由 PrismProvider 负责实时主题更新。
- 顶部导航栏标志在悬停或键盘聚焦时会展开，并在之后复原。当系统启用减少动态效果（reduced motion）时，它将保持静止。
- 仅当页面上存在 API 清单对应的 island 时，才会获取 API 清单。
- 当前激活的章节会随桌面端和移动端上的文档滚动同步更新。面包屑导航会链接至已发布的父级页面。在窄屏设备上，**本页目录**会打开章节链接与 Markdown 导出入口；没有章节的页面则会提供**页面选项**。
- “上一页”和“下一页”按阅读顺序遵循左侧菜单。当链接跨越分类边界时，方向提示行会标明目标分类名称。
- 导航与页面内容始终保持为普通链接和静态 HTML。主题与搜索控件会在客户端处理程序就绪后启用；即使没有 JavaScript，文档和导航依然可以正常使用。

API 清单由公开包的清单文件和 TypeScript 重新导出生成。它会检查每个入口点是否都有对应指南，但并不证明每项行为都拥有完整示例。

## 同时面向人与工具的页面 {#a-page-for-people-and-tools}

本节中的交互式阅读格式标签页和直接 Markdown 镜像链接需要 Lumen 0.4.8 或更高版本。

请为编写指南选择一种阅读格式。这三个链接都是静态文档的一部分。使用方向键切换标签页，或按 Home 键和 End 键跳转至首尾项。

:::tabs{label="公开阅读格式"}
:::tab{label="HTML" value="html"}
使用[编写指南](./authoring.md)体验图表和演练场。
:::
:::tab{label="Markdown" value="markdown"}
阅读[编写指南的 Markdown 版本](/zh/docs/lumen/authoring.md)以复用其文本和代码。
:::
:::tab{label="Agent 索引" value="agents"}
在 [Agent 索引](https://omnitron.dev/llms.txt)中查找公开文档。
:::
:::

下方的 Markdown 会生成这一组标签页。当同一页面上的多个标签页组需要同步跟随读者的选择时，请为它们添加相同的 `syncKey`，并为对应的选项设置相同的 `value`。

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

迁移过程会在 `migration/url-contract.json` 中记录先前构建站点的路由和锚点清单。校验流程会将新输出与该契约进行比对，并检查生成 HTML 中的内部链接（包括片段目标）。内容变更必须保留对外部有用的锚点，或者提供经审查的显式重定向。

### 布局、搜索与迁移包 {#layout-search-and-migration-packages}

本站基于 `@omnitron-dev/lumen-ui` 组合其页面外壳与本地搜索功能，并通过 `@omnitron-dev/lumen-migrate` 保持与 Docusaurus 路由的对等性：

| 入口点 | 主要导出 |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`（包含全部 8 个内置语言目录中的 `translationMissing` 和 `sectionMissing`）, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

从命令行运行 `@omnitron-dev/lumen-migrate`，即可转换现有的 Docusaurus 语料库并验证精确的路由与锚点对等性：

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**迁移契约与安全边界（`@omnitron-dev/lumen-migrate`）：**

- **暂存与目标目录所有权：** `docusaurus` 会先将文件转换到一个私有的 `.lumen-migrate-stage-*` 目录中并验证路由/锚点对等性，然后再以独占方式创建并认领一个**尚不存在**的 `targetDir`（`mkdir` 模式为 `0700`；已存在的目录——即使是空目录——以及符号链接都会被拒绝，且父目录必须已存在）。向 `targetDir` 复制的过程**并非**原子级目录交换：若复制失败，暂存路径以及已认领的不完整目标目录都会保留，以供操作员检查。源目录与目标目录必须是彼此分离、互不重叠的物理路径；源目录始终保持只读。
- **转换范围与限制：** 若存在 `<sourceDir>/docs` 则优先选择该目录（否则选择 `<sourceDir>`），将 `.md`/`.mdx`/`.pdx` 文件转换为 `.pdx`，其余资产则逐字节复制。配置和侧边栏解析严格采用静态方式——动态 JS/TS 表达式会显式报错，且不会转换自定义 React 组件、插件、主题和 `package.json`。准入边界（`DOCUMENTATION_LIMITS`）将输入限制在最多 `10,000` 个条目、`64` 层目录深度、单文件 `16 MiB` 以及总计 `128 MiB`。若存在任何缺失路由或锚点对等性不匹配，`verify` 将以退出码 `1` 退出。主要导出类型包括 `MigrationOptions`、`MigrationResult`、`ParityReport`、`ConvertedLumenConfig`、`DocusaurusConfigInput`、`CrawledProjectUrls` 以及 `SidebarItem` 联合类型（`SidebarDocItem`、`SidebarCategoryItem`、`SidebarLinkItem`、`SidebarAutogeneratedItem`）。

## 交互式指南的工作原理 {#interactive-guides}

[HTTP 演示流程](../getting-started/quickstart.md#inside-the-call)使用了两条从已发布 SDK 捕获的调用记录。两条调用均发往同一个本地 Titan 服务，仅客户端请求的版本有所不同。页面无需连接实时 API 即可展示请求、响应及对应的标识符。

[堆栈命令构建器](../omnitron/cli.md#inspect-one-stack)会在浏览器中格式化名称和只读选项。Lumen 会先在服务端渲染一个示例，然后在你交互到达该区域时激活控件。其布局采用共享的 Prism 调色板、标题导航和复制控件。公共 SSR 样式在每次构建时仅计算一次指纹。普通代码列表会省略额外的行包装元素，而带注解的示例则会保留它们。

## 源码与分发 {#source-and-distribution}

文档网站与框架位于各自独立的仓库中。读者无需账号即可使用 HTML、Markdown 以及代理索引。Pages 构建流程会从 [Omnitron 软件包仓库](../getting-started/package-registry.md)匿名下载软件包，依据锁文件校验包管理器的压缩归档包，并使用 OSV 检查已锁定的软件包版本。只有通过验收的静态输出才会被发布到 Pages。

CI 会根据文档网站的锁文件安装已发布的 Lumen 和 Prism 版本，随后对照 `src/data/api-index.json` 中记录的精确 Omni 提交来校验文档。该提交可以包含更新的平台 API，但在推送文档网站之前，该提交必须已经存在于 GitHub 上。API 索引使用同一修订版本来生成声明链接。本地源码检查通过并不代表 CI 能够拉取到该提交。

对于开发检出版本，请使用标准的 Omnitron SDK 工作流；对于正式分发，请使用已发布的软件包版本。未发布的 SDK 候选版本必须经过显式验证；本地依赖链接不能作为软件源可复现安装的依据。实时示例必须能够配合已锁定的渲染器正常运行。

请参阅[贡献指南](../community/contributing.md)了解项目工作流，并参阅[兼容性](../reference/compatibility.md)了解受支持的版本。


## 另请参阅 {#see-also}

- [Lumen 架构](./architecture.md)
- [功能展示](./showcase.md)
- [工程对比](./comparison.md)
- [文档编写](./authoring.md)
