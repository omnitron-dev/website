---
id: "zh/lumen/authoring"
slug: "/zh/docs/lumen/authoring"
title: "使用 Lumen 编写文档"
description: "编写包含链接、标签页、可运行示例、数学公式和图表的 Lumen 页面。"
locale: "zh"
canonicalId: "lumen/authoring"
canonicalSha256: "3287fa2847a3c2bd"
---

# 使用 Lumen 编写文档 {#authoring-with-lumen}

保持文档作为静态 HTML 时的实用性。仅在交互有助于读者查看结果时添加孤岛（island）。

## 稳定的路由与标题 {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

前导斜杠会将 `slug` 设为站点的绝对路由。相对 slug 会基于文档所在目录进行解析。`index.md` 使用其父级路由。`id` 用于在语料库和侧边栏中命名文档，与公开路由相互独立。

当其他页面或外部读者需要依赖某个链接时，请使用显式标题 ID。重复的自动标题会被赋予唯一的数字后缀。重复的显式 ID 会导致报错。

## 单一数据源，多端阅读 {#one-source-multiple-readers}

:::note{title="保持契约可见"}
请在示例旁说明状态归属、前置条件、失败行为以及清理方式。搜索功能和智能体导出所看到的是同一棵公开文档树。
:::

```markdown
:::note{title="Keep the contract visible"}
State ownership, prerequisites, failure behavior and cleanup next to the example. Search and agent exports see the same public document tree.
:::
```

```mermaid
flowchart LR
  Source[Document source] --> AST[Typed AST]
  AST --> HTML[Static HTML]
  AST --> Search[Local search]
  AST --> Markdown[Markdown mirror]
```

展开图表下方的 **Diagram source** 即可查看其 Mermaid 输入源码。这与浏览器实际渲染的输入完全一致。

Mermaid 图表使用真实的浏览器渲染引擎（包括其 ELK 布局）。静态 HTML 会保留可读的图表源码。客户端会注册 `MermaidDiagram`，并在该孤岛进入可见区域时加载渲染引擎；无效的图表会显示错误提示并保留原始源码。共享辅助函数可从 `@omnitron-dev/lumen-ast/diagrams` 获取。进行 SVG 渲染时需要浏览器 DOM；目前 PDF 和 Markdown 导出会保留图表源码。包含标点符号的标签请用引号括起来，例如 `A["Infrastructure (Docker / bare-metal)"]`。Mermaid 转义代码使用 `#quot;` 或 `#40;`，不要添加 HTML 的 `&` 前缀。在窄屏设备上，可以水平滚动查看图表或展开其源码。

## 文件树 {#file-trees}

使用内置的文件树块来展示目录结构。文件名请放在行内代码中，说明文字使用普通 Markdown 编写。从 Lumen 0.4.8 开始，包含子项的文件夹会使用支持键盘访问的原生折叠控件，并默认处于展开状态。

:::filetree{title="my-service/"}
- `src/` — 应用源码
  - `main.ts` — 入口文件
  - `modules/`
    - `users.module.ts` — 功能模块
- `package.json` — 依赖项与命令
:::

复制以下 Markdown 即可复现该文件树：

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

该块会渲染为静态 HTML。嵌套列表、文件名和注释在搜索、Markdown 和 PDF 导出中均保持可读；文件不会伪装成链接。这是一项 Lumen 构建指令。Prism ResearchEditor 会将其作为不透明源码保留；独立的 ResearchDocument 阅读器会报告未知指令，而不会将其渲染为文件树。

## 选择性 React 孤岛 {#selective-react-islands}

PDX 微件声明字面量 props。站点的客户端入口通过 `LumenShell` 注册对应的 React 组件；共享门户运行时会在声明的触发时机激活该组件。

```jsx
<ApiExplorer hydrate="load" />
```

本站点的 [API 浏览器](../reference/api-index.mdx) 就是一个可运行的孤岛，其背后由自动生成的公开导出清单驱动。文档的其余部分则保持服务端渲染，无需 JavaScript 即可正常阅读。

支持的激活触发器包括 `load`、`idle`、`visible` 和 `interaction`。Props 通过 `@omnitron-dev/lumen-ast/islands` 跨越 SSR 与浏览器共享的严格 JSON 边界。不支持的值、循环引用以及过大的 props 会显式报错，而不会静默转换为其他值。文档中的任意表达式不属于应用代码。请在受信任的客户端入口中导入并注册应用组件。

## 组件源码 {#component-source}

使用 `@omnitron-dev/lumen-ui/blocks` 中的 `ComponentExample`，可以将受信任的 React 预览与其对应的实现模块并排展示：

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="版本要求"}
`ComponentExample` 及其原生的源码折叠（Source）与重置（Reset）控件自 Lumen 0.4.8 起提供。预览错误隔离、渐进式语法高亮以及 `@omnitron-dev/lumen-ast/highlight` 入口则需要 Lumen 0.4.9 或更高版本。
:::

源码折叠使用原生折叠控件，在水合（hydration）完成前即可阅读。点击 Reset 会重新挂载预览组件，同时保持源码面板处于展开状态；客户端渲染错误会被限制在预览区域内，从而确保 Source 和 Reset 控件依然可用。复制控件会保留原始文本、注释和换行符。[Prism 组件目录](../frontend/prism/components.md) 也采用了相同的展示框架。

`CodeBlock` 会在源码进入可见区域时添加浅色与深色语法高亮颜色。它使用浏览器安全的 `@omnitron-dev/lumen-ast/highlight` 入口，该入口导出 `highlightCode` 及字面量词元（token）类型，并按需加载所需的语言语法。TypeScript 编译器和 Twoslash 不会打包进客户端产物中。未知语言会保持纯文本显示；若语法下载失败，则会在完整源码旁显示相应状态。

自 0.4.12 起，语法高亮颜色不再受机器负载影响。词法分析采用确定性的输入预算：最多 2,500 行（对于更大的代码块则处理前 400 行）、每行最多 2,048 个字符，总计最多 131,072 个字符。一旦遇到超出预算的第一行，分析会在该行之前停止，并将该行及后续所有源码保留为纯文本。复制操作始终会保留完整的原始源码与行尾符。

## 查看推断类型 {#inspect-inferred-types}

`typescript twoslash` 代码块会向真实的 TypeScript 语言服务请求分析。脱字符指向前一行中的符号：

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上方的类型标注是在本站点构建期间自动生成的，而非手写的类型标签。分析过程在独立的虚拟文件中使用编译器自带的标准库；它不会执行代码，也不会导入本网站的工作区依赖。

## 数学文档 {#mathematical-documents}

行内数学公式（例如 $E = mc^2$）和独立公式块均使用 KaTeX 渲染：

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

本站点的客户端入口导入了 `@omnitron-dev/prism/components/research/styles.css`，因此 Vite 会将共享数学样式表及其字体随其他本地资源一同发布，无需依赖任何字体 CDN。

如需生成论文，请将 `pdf.paperSections` 设置为所需的文档 ID 或源文件路径，然后运行：

```bash
lumen pdf --outDir papers
```

该命令会使用离线 Typst 编译器为每个选定的公开文档生成一个 PDF 文件。输出目录为必填项；如果公开文档选择为空，或存在未知的 `pdf.paperSections` 条目，命令会在编译前失败。文档 ID 决定了该目录中的 PDF 文件名；绝对路径和路径穿越会被拒绝。不支持的数学命令会显式报错。HTML 中的 `katexMacros` 不会定义 PDF 宏；图表块在 PDF 输出中会保留其源码。

使用 `lumen types --outDir generated` 可以导出公开文档 ID、路由以及数学对象 ID 的 TypeScript 联合类型。故意留空的语料库会生成 `never` 联合类型。这两个导出命令都会拒绝解析错误，并通过 Lumen 的已验证发布器完整替换上一次的生成结果。如果编译失败，则会保留先前的输出。请为每次导出使用专用目录，并与静态站点输出目录及其祖先或子孙目录保持隔离。

配置的源目录（默认为 `docs`）必须存在。它可以为空，包括仅在 `pagesDir` 中包含内容的站点；显式配置的页面目录也必须存在。缺失目录会被视为错误，而非空语料库。

## 运行隔离示例 {#run-an-isolated-example}

这段 JavaScript 代码片段运行在带有无权限 QuickJS 运行时的专用浏览器 Worker 中。它无法访问网络、DOM、文件系统或宿主凭据。编辑该代码片段只会更改当前本地示例，不会调用任何 Omnitron 服务。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上方编辑器启动时加载的正是此 PDX 微件中的字面量 `code` 值：

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

运行初始表达式将输出 `[2, 4, 6]`。修改乘数后再次运行即可查看新结果。重新加载页面可重置表达式。超时或无效表达式会显示在结果区域中；随后的运行将重新开启一次全新的执行。

## 阅读宽幅内容 {#reading-wide-content}

代码、表格、图表以及 API 符号列表均保留各自的原生滚动行为。内部滚动条保持纤细，并在鼠标悬停或键盘聚焦时显现，而不会改变页面布局。触控模式和高对比度模式下会保留原生可见性。使用 Tab 键导航至代码块、表格或图表，然后通过方向键滚动；文件树则使用其现有的折叠控件。即使没有客户端 JavaScript，静态 HTML 依然可用。

在 Markdown 表格中，短横线分隔行用于标识表头列。在末尾添加冒号可将数值列右对齐，在两端添加冒号则可使其居中对齐。本手册包含用于在 HTML 和 PDF 中保留这些对齐设置的 Lumen 渲染器修复。其 Markdown 镜像也会保留原始对齐方式。你可以在[包列表](../reference/packages.md)中查看实际表格效果。

## 验证结果 {#verify-the-result}

编写文档时运行 `lumen check`，然后构建并检查实际输出结果。解析器接受了某个微件并不代表其注册组件已成功加载；请在生产预览环境中实际测试它。同时检查键盘焦点、窄视口以及浅色和深色两种配色主题。


## 另请参阅 {#see-also}

- [架构与验证边界](./architecture.md)
- [功能展示](./showcase.md)
- [使用场景](./use-cases.md)
- [本站点的构建](./this-site.md)
