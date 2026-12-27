---
id: "zh/lumen/this-site"
slug: "/zh/docs/lumen/this-site"
title: "本手册是如何构建的"
description: "了解 omnitron.dev 如何构建、验证并发布其页面、本地搜索和 Markdown 导出。"
locale: "zh"
canonicalId: "lumen/this-site"
canonicalSha256: "b7bdf30933c84ff5"
---

# 本手册是如何构建的 {#how-this-manual-is-built}

本仓库使用 Lumen 的标准 CLI。其布局采用了 Lumen 导航组件以及 Omnitron Console 所用的共享 Prism 视觉标识。

## 构建流程 {#the-build-path}

1. 原生 Xec `build` 任务运行 Lumen，随后验证生成的路由。`lumen.config.ts` 声明了文档和页面目录、SSR 布局、共享群岛注册表以及客户端入口。
2. Lumen 解析语料库、解析公开路由，并检查内部链接和锚点。
3. 面向公众的受众投影提供 HTML、搜索以及 Markdown 导出。
4. 已注册的 React 示例（包括懒加载模块）会在构建期间连同页面上下文一起渲染。Vite 打包所声明的客户端入口；`LumenShell` 会保持静态预览可见，直到其可交互替换版本提交完成。
5. 在完整清单写入后，已完成的构建代次会替换之前的输出。如果内容检查失败，则会保留上一代输出。

阅读或搜索这本静态手册无需任何应用 RPC。

构建、检查、预览、开发和语料库导出命令都会加载同一个可执行项目图，包括 `import.meta.glob` 和原始源码导入。编程式集成使用 `withLumenProject(root, async ({ config, build }) => { ... })`，并在该回调返回前完成其工作。

Vite 会将受信任的配置、布局和渲染器一起编译。本地组件与导入的包共享项目的 React 对等依赖。Lumen 在构建和预览启动期间会将编译后的服务端模块（包括懒加载导入）保留在内存中，从而省去每个 JavaScript chunk 的磁盘写入操作。已发布的文件、清单以及预览快照仍然需要占用磁盘空间。

浏览器资源通过 `clientEntry`、`stylesheets` 或 `publicDir` 引入。服务端布局或已注册示例导入的 CSS（包括其中引用的相对路径字体和图片）会进入同一个经过验证的输出代次。编译器会保留懒加载模块边界，因此在构建无关的静态预览时不会对延迟加载的浏览器组件求值。服务端 JavaScript 导入资源 URL 时需要内联资产或显式的公共 URL；如果生成的文件发生冲突，构建将会失败。

### 预加载浏览器将使用的字体 {#client-asset-url}

假设客户端样式表引用了 `./book.woff2`，且该文件位于布局模块旁边。客户端构建可能会使用内容哈希对其重命名。在服务端布局中，向 `clientAssetUrl` 查询生成后的 URL，以确保预加载和样式表请求的是同一个文件。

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

此查询不会生成新文件。返回的 URL 已包含部署前缀。如果二进制文件已被内联、源文件映射为多个输出、文件缺失或客户端没有构建元数据，则应省略预加载。在浏览器的网络面板中按 `woff2` 过滤，即可验证首次冷访问时预加载和 CSS 是否共享同一次请求。

对于同一资产目录中相同的服务端和客户端样式表，Lumen 可以在两个位置复用同一个 URL。保留两个链接可以维持层叠顺序。不同目录对相对 URL 的解析可能不同，因此这些资源会保持独立。

Lumen 在渲染页面时还会收集 Prism 的[主题初始化器](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)和[侧边栏定位](../frontend/prism/components.md#sidebar-position)。这两者都不需要额外的站点脚本。

### 替换完整构建代次 {#replace-generation}

发布过程会在移动上一代输出之前持久化一个小型恢复日志。如果在过程中发生中断，下一次构建或预览服务会在保留完整的新代次或恢复完整的上一代之前，先校验所有权和文件哈希。`lumen serve` 会持续持有一个已验证的快照直至关闭；如需预览后续构建，请重启该服务。在重新构建期间，请勿将其他开发服务器指向可变输出目录。这是本地 macOS 或 Linux 文件系统上的可恢复目录替换机制，仅存在极短的重命名间隙；不支持在 Windows 上发布。

## 哪些内容是可交互的 {#what-is-interactive}

- 顶栏可以打开 Lumen 的本地搜索对话框。
- 普通的 Prism 示例会在静态 HTML 中包含其初始预览和源码，并在事件处理程序就绪后启用控件。即时示例允许异步加载抵达 Lumen 的外层边界，由该边界保留完整的静态预览，而不会将其替换为加载占位符。需要仅限浏览器库的示例会明确提供 **加载示例**（Load example）按钮，而不是在构建期间静默失败。
- [Lumen 架构浏览器](./architecture.md#explore-the-pipeline)展示可复现的编译器/语料库输出以及真实的本地 React 交互，并使用相同的 Prism 示例注册表。
- API 索引按包名、导入路径和类型筛选生成的公开符号。
- 编写指南会在受限的 QuickJS Worker 中运行可编辑的 JavaScript，并使用真实的浏览器引擎渲染 Mermaid 图表。
- 类型注解和数学公式排版在构建期间生成，即使没有 JavaScript 也可正常阅读。
- 主题菜单提供浅色（Light）、深色（Dark）和跟随系统（System）三种模式，并会记住用户的选择；跟随系统模式会随操作系统偏好设置的更改而自动切换。共享颜色令牌会在客户端挂载前生效，并由 PrismProvider 负责实时主题更新。
- 顶栏徽标会在鼠标悬停或键盘聚焦时展开，并在之后复原。当系统开启减少动态效果时，徽标将保持静止。
- 仅当页面上存在对应的群岛组件时，才会获取 API 清单。
- 在桌面端和移动端上，当前激活的章节指示都会随文档滚动同步更新。面包屑导航链接到已发布的父级页面。在窄屏设备上，**本页目录**（On this page）会打开章节链接和 Markdown 导出入口；没有章节的页面则提供 **页面选项**（Page options）。
- 上一页和下一页遵循左侧菜单的阅读顺序。当链接跨越分类边界时，方向指示行会标明目标分类的名称。
- 导航和页面内容始终保持为普通链接和静态 HTML。主题和搜索控件会在其客户端处理程序就绪后启用；即使禁用 JavaScript，文档和导航依然可以正常使用。

API 清单由公开包清单（manifest）和 TypeScript 重导出自动生成。它会检查每个入口点是否都配有指南，但并不保证每种行为都拥有完整示例。

## 兼顾读者与工具的页面 {#a-page-for-people-and-tools}

本节中的交互式阅读格式选项卡和直接 Markdown 镜像链接需要 Lumen 0.4.8 或更高版本。

为编写指南选择一种阅读格式。这三个链接均属于静态文档的一部分。使用方向键切换选项卡，或按 Home 键和 End 键跳转到首尾两端。

:::tabs{label="公开阅读格式"}
:::tab{label="HTML" value="html"}
使用[编写指南](./authoring.md)体验图表与演练场。
:::
:::tab{label="Markdown" value="markdown"}
以 [Markdown 格式阅读编写指南](/zh/docs/lumen/authoring.md)，方便复用其中的文本和代码。
:::
:::tab{label="Agent 索引" value="agents"}
在 [Agent 索引](https://omnitron.dev/llms.txt)中查找公开文档。
:::
:::

下方的 Markdown 代码生成了这组选项卡。当同一页面上的多个选项卡组需要同步跟随读者的选择时，可为它们添加相同的 `syncKey`，并为对应的选项指定相同的 `value`。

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

迁移过程会将旧版已构建站点的路由和锚点清单记录在 `migration/url-contract.json` 中。验证步骤会将新输出与该契约进行比对，并检查生成 HTML 中的内部链接（包括片段目标）。内容变更必须保留对外部有用的锚点，或提供经过审查的显式重定向。

## 交互式指南的工作原理 {#interactive-guides}

[HTTP 调用详解](../getting-started/quickstart.md#inside-the-call)使用了来自已发布 SDK 的两次捕获调用。两者都发送至同一个本地 Titan 服务，仅客户端请求的版本有所不同。该页面无需实时 API 即可展示请求、响应及对应的标识符。

[栈命令构建器](../omnitron/cli.md#inspect-one-stack)在浏览器中格式化名称和只读选项。Lumen 先在服务端渲染示例，然后在用户滚动到该位置时激活控件。页面布局采用共享的 Prism 调色板、标题导航和复制控件。公共 SSR 样式在每次构建时仅生成一次指纹哈希。普通代码清单会省略额外的行包装器，而带有注解的示例则会保留它们。

## 源码与分发 {#source-and-distribution}

网站与框架分别位于独立的仓库中。读者无需账号即可使用 HTML、Markdown 和 Agent 索引。Pages 构建会从 [Omnitron 注册表](../getting-started/package-registry.md)匿名下载软件包，依据锁文件校验包管理器归档包，并使用 OSV 检查锁定的包版本。只有通过验证的静态输出才会被部署到 Pages。

CI 会从网站锁文件中安装已发布的 Lumen 和 Prism 版本，随后对照 `src/data/api-index.json` 中记录的精确 Omni 提交哈希来验证文档。该提交可以包含较新的平台 API，但在推送网站更改之前，该提交必须已经存在于 GitHub 上。API 索引使用同一修订版本来生成声明链接。本地源码检查成功并不代表 CI 也能拉取到该提交。

在开发签出环境下请使用常规的 Omnitron SDK 工作流，而在分发时请使用已发布的软件包版本。未发布的 SDK 候选版本必须经过显式资格验证；本地依赖链接不能作为可复现注册表安装的依据。实时示例必须能够配合锁定的渲染器正常运行。

请参阅[贡献指南](../community/contributing.md)了解项目工作流，参阅[兼容性说明](../reference/compatibility.md)了解受支持的版本。

## 另请参阅 {#see-also}

- [Lumen 架构](./architecture.md)
- [实际应用展示](./showcase.md)
- [工程对比](./comparison.md)
- [编写指南](./authoring.md)
