---
id: "zh/lumen/showcase"
slug: "/zh/docs/lumen/showcase"
title: "Lumen 示例展示"
description: "体验可运行的 Lumen 示例，了解哪些部分在构建时渲染，哪些部分在浏览器中运行。"
locale: "zh"
canonicalId: "lumen/showcase"
canonicalSha256: "0f2d055460d110e3"
---

# Lumen 示例展示 {#lumen-showcase}

这些示例直接运行在当前 Lumen 发布站点中。每个示例都有明确的运行边界：文档导航、浏览器状态或隔离的 Worker。它们用于展示组件与集成方式，而非控制已部署的 Omnitron 实例。

## 跟踪发布流水线 {#follow-the-publishing-pipeline}

打开[交互式架构演示](./architecture.md#explore-the-pipeline)。其中的六个阶段展示了针对两份文档实际捕获的 API 结果：解析后的节点、已解析的锚点、成功与失败的门控检查运行、匿名投影以及发布产物。最后阶段还添加了一个带有显式静态/交互切换开关的实时 React 控件。

这是一个基于可复现测试固件的说明性模型，并不假装在浏览器中编译站点。使用 **Missing target**（缺失目标）可以查看真实的诊断信息，并对比 **HTML**、**Markdown**、**Search**（搜索）和 **Agent index**（Agent 索引）来了解输出边界。

## 浏览小型文档 {#navigate-a-small-document}

选择 **Prepare**（准备）或 **Verify**（验证），或使用按钮在两者之间切换。当前选中的章节由 Prism 的 `DocLayout` 和 `DocSidebar` 内部的 React 状态维护。这是一个可交互的组件预览，不会改变网站的路由；而外围的侧边栏和页面链接则是当前站点真实的导航。

<PrismExample example="doc-layout" hydrate="visible" locale="zh" />

示例的源码面板展示的正是用于渲染该预览的同一个 TSX 模块。点击 Reset（重置）会重新挂载组件。实现代码与展示源码之间的这种关联由网站的示例包装器提供，底层使用了 Prism 的 `ComponentExample`。

## 编辑本地文档 {#edit-a-local-document}

修改编辑器中的文本，然后选择 **Save snapshot**（保存快照）。展开 **Saved Markdown**（已保存的 Markdown）即可查看捕获到的源码。此操作仅更新浏览器内存：刷新页面会丢失编辑内容，且不会调用任何文档服务。

<PrismExample example="research-editor" hydrate="visible" locale="zh" />

Prism 的 `ResearchEditor` 会输出一份源码快照。生产环境的创作应用可以将该值接入 Titan-Lumen 支持版本修订的服务，但必须自行提供身份认证、存储和冲突处理机制。预览中的耗时语句仅为示例文本，并非真实的性能测试结果。

## 执行有界计算 {#execute-a-bounded-computation}

修改乘数或数组，然后运行该表达式。计算结果由浏览器 Worker 中全新启动的 QuickJS 执行环境实时生成，而非预先录制的输出。该示例无法访问 DOM、网络、文件系统或宿主凭据。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

语法错误会直接显示在结果区域中，随后的运行会启动一次全新的执行。此演练场（Playground）用于演示 JavaScript 计算，不会导入 Omnitron SDK，也不会调用远程服务。

## 以多种格式阅读同一份文档 {#read-one-document-in-several-formats}

下方的标签页由 Lumen 文档指令生成。其内容已包含在静态 HTML 中；浏览器端脚本则为其添加了切换选择与键盘导航交互。可以使用方向键切换标签页，或使用 Home 键与 End 键跳转到首尾项。

:::tabs{label="查看同一份 Lumen 文档"}
:::tab{label="HTML" value="html"}
阅读包含标题、表格和导航的[架构文档](./architecture.md)。
:::
:::tab{label="Markdown" value="markdown"}
打开[架构文档的 Markdown 镜像](/zh/docs/lumen/architecture.md)，查看相同的公开文本内容。
:::
:::tab{label="Agent 索引" value="agents"}
使用 [Agent 索引](https://omnitron.dev/llms.txt) 发现文档，无需抓取站点导航。
:::
:::

## 搜索当前发布站点 {#search-this-publication}

打开页面顶部的搜索控件，搜索 **Lumen 架构**，然后点击某条结果跳转到实际文档。客户端会从当前站点的发布输出中加载 Pagefind 资源，不涉及任何 Titan 搜索服务。[API 索引](../reference/api-index.mdx) 则是基于生成的符号清单构建的独立交互式视图，支持按包名和导入路径进行筛选。

搜索与筛选解决的是不同的问题。全文搜索用于查找概念说明；API 索引用于定位公开导出的符号。两者均不代表文档中所描述的运行时行为已经过测试验证。

## 检查渲染边界 {#inspect-rendering-boundaries}

[编写指南](./authoring.md) 中包含在浏览器端真实渲染的 Mermaid 图表、构建时生成的 KaTeX 公式输出以及 Twoslash 类型查询。对比它们的初始 HTML 与激活后的状态，可以发现图表的源码回退内容、公式的排版 HTML 以及编译器生成的类型注解分别对应了流水线的不同阶段。

有关实现细节，请参阅[本站点的构建方式](./this-site.md)。有关支持的语法与注册方式，请参阅[编写指南](./authoring.md)。这些演示均复用站点现有的 Prism 主题与 Lumen 孤岛（island）运行时，并未引入独立的应用框架。

## 另请参阅 {#see-also}

- [架构](./architecture.md)
- [编写示例](./authoring.md)
- [使用场景](./use-cases.md)
- [工程对比](./comparison.md)
- [本站点的实现](./this-site.md)
