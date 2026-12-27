---
id: "zh/lumen/authoring"
slug: "/zh/docs/lumen/authoring"
title: "使用 Lumen 编写文档"
description: "编写包含链接、标签页、可运行示例、数学公式和图表的 Lumen 页面。"
locale: "zh"
canonicalId: "lumen/authoring"
canonicalSha256: "3fafe58efdbc5dbe"
---

# 使用 Lumen 编写文档 {#authoring-with-lumen}

请确保文档作为静态 HTML 时本身就具备实用性，仅在交互有助于读者查看结果的位置添加孤岛组件。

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

前导斜杠会将 `slug` 设为绝对站点路由；相对 `slug` 则基于文档所在目录进行解析。`index.md` 使用其父级路由。`id` 用于在语料库和侧边栏中标识该文档，它与公开路由相互独立。

当其他页面或外部读者依赖某个链接时，请使用显式标题 ID。重复的自动标题会自动附加唯一的数字后缀，而重复的显式 ID 则会报错。

## 单一来源，多种阅读方式 {#one-source-multiple-readers}

:::note{title="让契约保持可见"}
请在示例旁说明状态归属、前置条件、失败行为以及清理逻辑。搜索索引与 Agent 导出内容使用的是同一套公开文档树。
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

展开绘图下方的 **Diagram source** 即可查看其 Mermaid 输入源码，这与浏览器实际渲染的输入完全一致。

Mermaid 图表使用真实的浏览器引擎（包括其 ELK 布局）。静态 HTML 会保留可读的图表源码。客户端会注册 `MermaidDiagram`，并在该孤岛进入视口可见范围时加载引擎；无效图表会显示错误信息并保留原始源码。共享辅助函数可从 `@omnitron-dev/lumen-ast/diagrams` 获取。进行 SVG 渲染需要浏览器 DOM 环境；PDF 和 Markdown 导出目前保留图表源码。对于包含标点符号的标签，请使用引号包裹，例如 `A["Infrastructure (Docker / bare-metal)"]`。Mermaid 转义代码使用 `#quot;` 或 `#40;`，不要带 HTML 的 `&` 前缀。在窄屏设备上，可以横向滚动图表或展开查看其源码。

## 文件树 {#file-trees}

请使用内置的文件树块来展示目录结构。文件名应放在行内代码中，说明文字使用普通 Markdown 编写。自 Lumen 0.4.8 起，包含子项的文件夹会使用原生的、支持键盘无障碍访问的折叠/展开控件，且默认处于展开状态。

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

该区块会渲染为静态 HTML。嵌套列表、文件名与注释在搜索、Markdown 和 PDF 导出中均保持可读；文件不会伪装成链接。这是一个 Lumen 构建指令。Prism ResearchEditor 会将其保留为不透明源码；独立的 ResearchDocument 阅读器会报告未知指令，而不会将其渲染为文件树。

## 选择性 React 孤岛 {#selective-react-islands}

PDX 小部件声明字面量 props。站点的客户端入口通过 `LumenShell` 注册对应的 React 组件，共享的 portal 运行时会在声明的触发时机激活该组件。

```jsx
<ApiExplorer hydrate="load" />
```

本站在 [API 浏览器](../reference/api-index.mdx)中使用的就是一个基于生成的公开导出清单运行的实时孤岛组件。文档的其余部分仍保持服务端渲染，即使没有 JavaScript 也可以正常阅读。

支持的激活触发器包括 `load`、`idle`、`visible` 和 `interaction`。
Props 通过 `@omnitron-dev/lumen-ast/islands` 跨越 SSR 与浏览器共享的严格 JSON 边界进行传递。不支持的值、循环引用以及超大 props 会显式报错，而不会被静默转换为其他值。文档中的任意表达式不属于应用代码；请务必在受信任的客户端入口中导入并注册应用组件。

## 组件源码 {#component-source}

使用 `@omnitron-dev/lumen-ui/blocks` 中的 `ComponentExample`，可以将受信任的 React 预览界面与其精确的实现模块并排展示：

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="版本要求"}
`ComponentExample` 及其原生“Source”折叠面板和“Reset”重置控件自 Lumen 0.4.8 起提供。预览错误隔离、渐进式语法高亮以及 `@omnitron-dev/lumen-ast/highlight` 入口要求 Lumen 0.4.9 或更高版本。
:::

“Source”使用原生折叠控件，在水合（hydration）完成前即可阅读。“Reset”会重新挂载预览界面并保持源码面板处于展开状态；客户端渲染错误会被限制在预览区域内，从而确保“Source”和“Reset”控件依然可用。复制控件会完整保留原始文本、注释和换行符。[Prism 组件目录](../frontend/prism/components.md)同样采用了这一框架。

`CodeBlock` 会在源码进入可见区域时添加浅色和深色主题的语法高亮颜色。它使用浏览器安全的 `@omnitron-dev/lumen-ast/highlight` 入口，该入口导出 `highlightCode` 和字面量 token 类型，并按需加载所需的语言语法。TypeScript 编译器和 Twoslash 不会打包进客户端产物中。未知语言会保持纯文本显示；若语法下载失败，会在完整源码旁显示状态提示。

自 0.4.12 起，语法高亮颜色不再受机器负载影响。分词（tokenization）采用确定性输入预算：最多 2,500 行（对于更大的代码块则处理前 400 行）、每行最多 2,048 个字符、总计最多 131,072 个字符。它会在首个超出预算的行之前停止处理，并将该行及后续所有源码保留为纯文本。复制操作始终保留完整的原始源码与换行符。

## 查看推断类型 {#inspect-inferred-types}

`typescript twoslash` 代码围栏会请求真实的 TypeScript 语言服务进行分析。脱字符（`^`）指向前一行中的目标符号：

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上方展示的类型标注是在本站构建期间自动生成的，而非手写的类型标签。分析过程在独立的虚拟文件中使用编译器自带的标准库，既不会执行代码，也不会导入本站的工作区依赖。

## 数学文档 {#mathematical-documents}

行内数学公式（例如 $E = mc^2$）与独立公式块均使用 KaTeX 渲染：

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

本站的客户端入口导入了 `@omnitron-dev/prism/components/research/styles.css`，因此 Vite 会将共享数学样式表及其字体与其他本地静态资源一同发布，无需依赖外部字体 CDN。

若要生成论文 PDF，请将 `pdf.paperSections` 设置为所需的文档 ID 或源文件路径，然后运行：

```bash
lumen pdf --outDir papers
```

该命令会使用离线 Typst 编译器为每个选定的公开文档生成一个 PDF 文件。必须指定输出目录；若公开文档选择为空或 `pdf.paperSections` 中存在未知条目，会在编译前直接失败。文档 ID 决定了该目录中的 PDF 文件名；绝对路径和路径遍历都会被拒绝。不支持的数学命令会显式报错。HTML 中的 `katexMacros` 不会定义 PDF 宏；图表块在 PDF 输出中会保留其源码。

使用 `lumen types --outDir generated` 可以导出公开文档 ID、路由和数学对象 ID 的 TypeScript 联合类型。刻意置空的语料库会生成 `never` 联合类型。上述两个导出命令都会拒绝解析错误，并通过 Lumen 经过验证的发布器完整替换上一次生成的结果。若编译失败，则会保留先前的输出。请为每次导出使用专用目录，使其与静态站点输出目录及其上级或下级目录相互隔离。

配置的源目录（默认为 `docs`）必须存在。它可以为空，包括仅在 `pagesDir` 中包含内容的站点；显式配置的 pages 目录也必须存在。目录缺失会被视为错误，而非空语料库。

## 运行隔离示例 {#run-an-isolated-example}

这段 JavaScript 代码片段运行在一个配备无权限 QuickJS 运行时的专用浏览器 Worker 中，无法访问网络、DOM、文件系统或宿主凭据。编辑该代码片段只会更改当前本地示例，不会调用任何 Omnitron 服务。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上方的编辑器以该 PDX 小部件中的字面量 `code` 值作为初始内容：

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

运行初始表达式会输出 `[2, 4, 6]`。修改乘数并再次运行，刷新页面即可重置表达式。超时或无效表达式会显示在结果区域中；随后的运行将开启一次全新的执行环境。

## 阅读宽幅内容 {#reading-wide-content}

代码块、表格、图表和 API 符号列表各自保留原生的滚动条。内部滚动条保持纤细，并在鼠标悬停或键盘聚焦时显现，同时不会改变页面布局。触控设备和高对比度模式下会保留原生可见性。使用 Tab 键导航至代码块、表格或图表后，即可使用方向键滚动；文件树则沿用其现有的折叠/展开控件。在禁用客户端 JavaScript 的情况下，静态 HTML 依然可以正常使用。

在 Markdown 表格中，短横线行用于标示列标题。在末尾添加冒号可使数值列右对齐，在两端均添加冒号可使该列居中对齐。本手册已集成在 HTML 和 PDF 中保留这些对齐设置的 Lumen 渲染器修复；其 Markdown 副本也保留了原始对齐方式。你可以在[包列表](../reference/packages.md)中查看该表格的效果。

## 验证输出结果 {#verify-the-result}

编写文档期间请运行 `lumen check`，随后构建并检查实际输出结果。解析器接受了某个小部件，并不代表其注册的组件已成功加载；请在生产预览环境中实际运行并测试它。同时检查键盘焦点切换、窄视口布局以及浅色/深色两种配色主题。

## 编程式 AST 与 UI 入口 {#programmatic-ast-and-ui}

自定义构建工具、编辑器和交互式孤岛可以直接调用底层的 AST 编译器和 UI 基础组件，而无需通过命令行调用 CLI：

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);
```

| 入口点 | 核心导出 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## 另请参阅 {#see-also}

- [架构与验证边界](./architecture.md)
- [实时功能展示](./showcase.md)
- [使用场景](./use-cases.md)
- [本站的构建方式](./this-site.md)
