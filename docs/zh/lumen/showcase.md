---
id: "zh/lumen/showcase"
slug: "/zh/docs/lumen/showcase"
title: "Lumen 示例展示"
description: "体验可运行的 Lumen 示例，了解哪些部分在构建期间渲染、哪些部分在浏览器中运行。"
locale: "zh"
canonicalId: "lumen/showcase"
canonicalSha256: "e2c20773cc58775f"
---

# Lumen 示例展示 {#lumen-showcase}

这些示例运行在当前 Lumen 发布站点内。每个示例都有明确的运行边界：文档导航、浏览器状态或隔离的 Worker。它们用于演示组件与集成方式，而非控制已部署的 Omnitron 实例。

## 跟踪发布流水线 {#follow-the-publishing-pipeline}

打开[交互式架构演练](./architecture.md#explore-the-pipeline)。其中的六个阶段针对两篇文档展示了实际捕获的 API 结果：解析后的节点、已解析的锚点、成功与失败的门禁（gate）运行、匿名投影以及发布产物。最后阶段还提供了一个带有显式静态/交互切换开关的实时 React 控件。

这是一个采用可复现夹具（fixture）的解释性模型，并不试图在浏览器中编译整个站点。使用 **Missing target** 查看真实诊断信息，并对比 **HTML**、**Markdown**、**Search** 与 **Agent index**，以了解各自的输出边界。

## 导航小型文档 {#navigate-a-small-document}

选择 **Prepare** 或 **Verify**，或使用按钮在两者之间切换。当前选中的章节是 Prism 的 `DocLayout` 和 `DocSidebar` 内部的 React 状态。这是一个可交互的组件预览，不会更改网站的路由。外围的侧边栏和页面链接才是当前站点的实际导航。

<PrismExample example="doc-layout" hydrate="visible" locale="zh" />

示例的源码面板展示了用于渲染该预览的同一个 TSX 模块。点击 Reset 会重新挂载组件。组件实现与展示代码之间的这种关联由网站的示例包装器提供，使用的是 Lumen UI 的 `ComponentExample`（`@omnitron-dev/lumen-ui/blocks`）。

## 编辑本地文档 {#edit-a-local-document}

修改编辑器中的文本并选择 **Save snapshot**。展开 **Saved Markdown** 即可查看捕获到的源码。该操作仅更新浏览器内存：刷新页面会丢弃编辑内容，也不会调用任何文档服务。

<PrismExample example="research-editor" hydrate="visible" locale="zh" />

Prism 的 `ResearchEditor` 会发出源码快照。生产环境的创作应用可以将该值连接到 Titan-Lumen 的版本感知服务，但必须自行提供身份认证、存储和冲突处理机制。预览中的耗时提示文本仅为示例内容，并非真实的性能测试数据。

## 执行有界计算 {#execute-a-bounded-computation}

修改乘数或数组，然后运行表达式。计算结果由浏览器 Worker 中全新启动的 QuickJS 实例生成，而非预先录制的输出。该示例无法访问 DOM、网络、文件系统或宿主凭据。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

语法错误会显示在结果区域中，再次运行则会启动一次全新的执行。该演练场仅用于演示 JavaScript 计算能力，不会导入 Omnitron SDK 或调用远程服务。

## 以多种格式阅读同一篇文档 {#read-one-document-in-several-formats}

以下标签页由 Lumen 文档指令生成。其内容已包含在静态 HTML 中；浏览器脚本为其添加了切换选择与键盘导航功能。你可以使用方向键切换标签页，或按 Home 键和 End 键跳转到首尾标签页。

:::tabs{label="查看同一篇 Lumen 文档"}
:::tab{label="HTML" value="html"}
阅读[架构文档](./architecture.md)，查看其中的标题、表格与导航结构。
:::
:::tab{label="Markdown" value="markdown"}
打开[架构文档的 Markdown 镜像](/zh/docs/lumen/architecture.md)，查看相同的公开正文内容。
:::
:::tab{label="Agent 索引" value="agents"}
使用 [Agent 索引](https://omnitron.dev/llms.txt)直接发现文档，无需抓取页面导航。
:::
:::

## 搜索当前出版物 {#search-this-publication}

打开页眉中的搜索控件并搜索 **Lumen architecture**，然后点击结果跳转到对应文档。客户端会从当前站点的发布产物中加载 Pagefind 资源，不涉及任何 Titan 搜索服务。[API 索引](../reference/api-index.mdx)是一个针对自动生成的符号清单的独立交互式视图，支持按包名和导入路径进行筛选。

搜索与筛选解决的是不同问题。全文搜索用于查找概念解释，而 API 索引用于定位公开导出项。两者均不代表其中描述的运行时行为已经过测试验证。

## 检查渲染边界 {#inspect-rendering-boundaries}

[写作指南](./authoring.md)包含一个在浏览器中实时渲染的 Mermaid 图表、构建时生成的 KaTeX 数学公式输出以及一个 Twoslash 类型查询。可以对比它们的初始 HTML 与激活后的状态：图表的源码回退内容、公式的排版 HTML 以及编译器生成的类型标注，各自对应着构建流水线的不同阶段。

关于实现细节，请参阅[本站点的构建实现](./this-site.md)。关于受支持的语法与组件注册方式，请参阅[写作指南](./authoring.md)。这些演示均复用了站点现有的 Prism 主题与 Lumen 孤岛（island）运行时，并未引入独立的应用框架。

## 另请参阅 {#see-also}

- [架构](./architecture.md)
- [写作示例](./authoring.md)
- [使用场景](./use-cases.md)
- [工程对比](./comparison.md)
- [本站点的实现](./this-site.md)
