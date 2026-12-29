---
id: "zh/lumen/this-site"
slug: "/zh/docs/lumen/this-site"
title: "本手册的构建方式"
description: "了解 omnitron.dev 如何构建、验证并发布页面、本地搜索和 Markdown 导出。"
locale: "zh"
canonicalId: "lumen/this-site"
canonicalSha256: "49b182d3f56d0d06"
---

# 本手册的构建方式 {#how-this-manual-is-built}

本仓库使用 Lumen 的常规 CLI。其布局采用 Lumen 导航组件，并沿用 Omnitron Console 所使用的共享 Prism 标识。

## 构建路径 {#the-build-path}

1. 原生 Xec `build` 任务运行 Lumen，随后验证生成的路由。`lumen.config.ts` 声明了文档和页面目录、SSR 布局、共享孤岛（island）注册表以及客户端入口。
2. Lumen 解析文档语料，解析公开路由，并检查内部链接和锚点。
3. 面向公众的受众投影提供 HTML、搜索以及 Markdown 导出。
4. 已注册的 React 示例在构建期间随页面上下文一起渲染，包括懒加载模块。Vite 打包所声明的客户端入口；在交互式替换提交之前，`LumenShell` 会保持静态预览可见。
5. 完整清单写入完成后，新生成的代次（generation）会替换先前的输出。若内容检查失败，则会保留先前的代次。

阅读或搜索本静态手册无需任何应用 RPC。

构建、检查、预览、开发和语料导出命令都会加载相同的可执行项目图，包括 `import.meta.glob` 和原始源码导入。编程式集成使用 `withLumenProject(root, async ({ config, build }) => { ... })`，并在该回调返回前完成相应工作。

Vite 会将受信任的配置、布局和渲染器一并编译。本地组件和导入的包共享项目的 React 对等依赖。Lumen 在构建和预览启动期间将已编译的服务端模块保留在内存中，包括懒加载导入。这省去了每个 JavaScript 分块的磁盘写入。不过，已发布文件、清单和预览快照仍需要占用磁盘空间。

浏览器资源通过 `clientEntry`、`stylesheets` 或 `publicDir` 引入。服务端布局或已注册示例导入的 CSS（包括其相对路径的字体和图片）会进入同一个经过验证的输出代次。编译器会保留懒加载模块边界，因此在构建不相关的静态预览时不会对延迟加载的浏览器组件求值。服务端 JavaScript 导入资源 URL 时，需要内联资源或显式公共 URL；若生成的文件发生冲突，构建将会失败。

### 预加载浏览器将使用的字体 {#client-asset-url}

假设客户端样式表引用了 `./book.woff2`，且该文件位于你的布局模块旁。客户端构建可能会为其文件名添加内容哈希。在服务端布局中，向 `clientAssetUrl` 请求生成的 URL，从而确保预加载与样式表请求的是同一个文件。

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

此查询不会生成新文件。返回的 URL 已包含部署前缀。如果二进制文件已被内联、源文件映射到多个输出、文件缺失，或者客户端没有构建元数据，请省略预加载。在浏览器的网络面板中按 `woff2` 过滤，并验证在冷访问时预加载和 CSS 是否共享同一次请求。

对于同一资源目录中完全相同的服务端和客户端样式表，Lumen 可以在两处位置复用同一个 URL。同时保留两个链接可以维持层叠顺序。不同目录对相对 URL 的解析结果可能不同，因此这些资源会保持分离。

Lumen 还会与页面渲染同步收集 Prism 的[主题初始化器](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)和[侧边栏定位](../frontend/prism/components.md#sidebar-position)。两者均无需额外的站点脚本。

### 替换完整代次 {#replace-generation}

发布流程在移走先前输出之前会持久化一份小型恢复日志。若发生中断，下一次构建或服务启动会在保留完整的新代次或恢复完整的旧代次之前，先验证所有权与文件哈希。`lumen serve` 在关闭前会持有已验证的快照；重启它即可预览后续构建。重新构建期间，请勿将其他开发服务器指向可变输出目录。这是本地 macOS 或 Linux 文件系统上的可恢复目录替换操作，存在短暂的重命名间隙；不支持在 Windows 上发布。

## 哪些部分具有交互性 {#what-is-interactive}

- 顶部栏可打开 Lumen 的本地搜索对话框。
- 普通 Prism 示例会在静态 HTML 中包含其初始预览和源码。处理程序就绪后，其控件便会启用。即时示例允许异步加载抵达 Lumen 的外层边界，由该边界保留完整的静态预览；它们不会用加载占位符替换预览。需要仅限浏览器运行的库的示例会明确提供 **加载示例**，而不是在构建期间静默失败。
- [Lumen 架构浏览器](./architecture.md#explore-the-pipeline)展示了可复现的编译器/语料输出以及真实的本地 React 交互，使用的正是同一个 Prism 示例注册表。
- API 索引按包、导入路径和类别筛选生成的公开符号。
- 编写指南会在受限的 QuickJS Worker 中运行可编辑的 JavaScript，并使用真实的浏览器引擎渲染 Mermaid 图表。
- 类型注解和数学公式排版在构建期间生成，即使没有 JavaScript 也依然可读。
- 主题菜单提供浅色、深色和跟随系统选项。它会记住当前所选模式；“跟随系统”会随操作系统偏好设置的变更而自动切换。共享颜色令牌在客户端挂载前即已生效，实时主题更新由 PrismProvider 负责。
- 顶部标识在悬停或键盘聚焦时会展开，并在之后复原。当用户请求减少动态效果时，它会保持静止。
- 仅当页面中存在 API 清单对应的孤岛（island）时，才会获取该清单。
- 当前激活的章节会在桌面端和移动端跟随文档滚动高亮。面包屑导航链接到已发布的父级页面。在窄屏设备上，**本页目录**会打开章节链接和 Markdown 导出。不包含子章节的页面则提供**页面选项**。
- “上一页”和“下一页”按左侧菜单的阅读顺序排列。当链接跨越分类边界时，方向行会标明目标分类名称。
- 导航和页面内容依然是普通链接与静态 HTML。主题和搜索控件会在其客户端处理程序就绪后启用；即使没有 JavaScript，文档和导航也依然可用。

API 清单由公开包的清单文件和 TypeScript 重导出生成。它会检查每个入口点是否都有对应的指南，但并不证明每项行为都有完整示例。

## 同时面向人与工具的页面 {#a-page-for-people-and-tools}

本节中的交互式阅读格式选项卡以及直接 Markdown 镜像链接需要 Lumen 0.4.8 或更高版本。

为编写指南选择一种格式。这三个链接均为静态文档的组成部分。可使用方向键切换选项卡，或使用 Home 和 End 键跳转至首尾两端。

:::tabs{label="公开阅读格式"}
:::tab{label="HTML" value="html"}
使用[编写指南](./authoring.md)试用图表与演练场。
:::
:::tab{label="Markdown" value="markdown"}
阅读 [Markdown 版编写指南](/zh/docs/lumen/authoring.md)以复用其中的文本与代码。
:::
:::tab{label="智能体索引" value="agents"}
在[智能体索引](https://omnitron.dev/llms.txt)中查找公开文档。
:::
:::

下方的 Markdown 会生成这一组选项卡。当需要让同一页面上的多个选项卡组同步跟随读者的选择时，可为它们添加共享的 `syncKey`，并为对应的选项赋予相同的 `value`。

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

迁移过程会将先前已构建站点的路由和锚点清单记录在 `migration/url-contract.json` 中。验证步骤会将新输出与该契约进行比对，并检查生成 HTML 中的内部链接（包括片段目标）。内容变更必须保留对外部有价值的锚点，或者提供经过评审的显式重定向。

### 布局、搜索与迁移包 {#layout-search-and-migration-packages}

本站点使用 `@omnitron-dev/lumen-ui` 组合页面外壳与本地搜索，并通过 `@omnitron-dev/lumen-migrate` 保持与 Docusaurus 路由的一致性：

| 入口点 | 主要导出 |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

从命令行运行 `@omnitron-dev/lumen-migrate`，即可转换现有的 Docusaurus 文档语料并验证路由和锚点的精确一致性：

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**迁移契约与安全边界（`@omnitron-dev/lumen-migrate`）：**

- **暂存与目标所有权：**`docusaurus` 会先将文件转换到一个私有的 `.lumen-migrate-stage-*` 目录中，并在验证路由/锚点一致性之后，才以独占方式创建**尚不存在的** `targetDir`（`mkdir` 权限模式为 `0700`；已存在的目录——即使是空目录——以及符号链接均会被拒绝，且父目录必须已存在）。复制到 `targetDir` **并非**原子性目录交换：若复制失败，则会同时保留暂存路径和已创建的不完整目标目录，以便操作员排查。源路径与目标路径必须是彼此独立、互不重叠的物理路径；源目录保持只读。
- **转换范围与限制：** 当 `<sourceDir>/docs` 存在时选择该目录（否则选择 `<sourceDir>`），将 `.md`/`.mdx`/`.pdx` 文件转换为 `.pdx`，并按字节原样复制其他资源。配置与侧边栏解析为严格静态解析——动态 JS/TS 表达式会显式报错失败，且不会转换自定义 React 组件、插件、主题和 `package.json`。准入上限（`DOCUMENTATION_LIMITS`）限制输入最多为 `10,000` 个条目、`64` 层目录深度、单文件 `16 MiB` 以及总计 `128 MiB`。只要存在任何缺失的路由或锚点不一致，`verify` 就会以退出码 `1` 退出。主要导出类型包括 `MigrationOptions`、`MigrationResult`、`ParityReport`、`ConvertedLumenConfig`、`DocusaurusConfigInput`、`CrawledProjectUrls` 以及 `SidebarItem` 联合类型（`SidebarDocItem`、`SidebarCategoryItem`、`SidebarLinkItem`、`SidebarAutogeneratedItem`）。

## 交互式指南的工作原理 {#interactive-guides}

[HTTP 演练](../getting-started/quickstart.md#inside-the-call)使用了来自已发布 SDK 的两次捕获调用。两者均发送至同一个本地 Titan 服务，变化的只有客户端请求的版本。无需连接在线 API，页面即可展示请求、响应及匹配的标识符。

[栈命令构建器](../omnitron/cli.md#inspect-one-stack)在浏览器中格式化名称和只读选项。Lumen 会先在服务端渲染示例，然后在你浏览到对应位置时激活交互控件。该布局采用共享的 Prism 调色板、标题导航以及复制控件。公共 SSR 样式在每次构建时仅生成一次指纹。普通代码清单会省略额外的行包装元素，而带注释的示例则会保留它们。

## 源码与分发 {#source-and-distribution}

网站与框架位于各自独立的代码仓库中。读者无需账号即可使用 HTML、Markdown 和代理索引。Pages 构建过程会从 [Omnitron 注册表](../getting-started/package-registry.md)匿名下载软件包。它会根据锁文件校验包管理器的压缩归档包，并使用 OSV 检查已锁定的软件包版本。只有通过验证的静态输出才会被部署到 Pages。

CI 会根据网站锁文件安装已发布的 Lumen 和 Prism 版本，随后对照 `src/data/api-index.json` 中记录的精确 Omni 提交版本验证文档。该提交可以包含较新的平台 API，但在推送网站更改之前，它必须已在 GitHub 上可用。API 索引会使用相同的修订版本来生成声明链接。本地源码检查通过，并不代表 CI 能够成功拉取到该提交。

对于开发检出版本，请遵循常规的 Omnitron SDK 工作流；对于正式分发，请使用已发布的软件包版本。未发布的 SDK 候选版本必须经过显式验证；本地依赖链接并不能证明从注册表安装是可复现的。实时示例必须能够与锁定的渲染器正常配合运行。

有关项目工作流，请参阅[贡献指南](../community/contributing.md)；有关受支持的版本，请参阅[兼容性](../reference/compatibility.md)。


## 另请参阅 {#see-also}

- [Lumen 架构](./architecture.md)
- [运行示例展示](./showcase.md)
- [工程对比](./comparison.md)
- [文档编写](./authoring.md)
