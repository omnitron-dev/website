---
id: "zh/lumen/authoring"
slug: "/zh/docs/lumen/authoring"
title: "使用 Lumen 编写文档"
description: "编写包含链接、选项卡、可运行示例、数学公式和图表的 Lumen 页面。"
locale: "zh"
canonicalId: "lumen/authoring"
canonicalSha256: "335686912b764c63"
---

# 使用 Lumen 编写文档 {#authoring-with-lumen}

让文档作为静态 HTML 也依然实用。仅在交互有助于读者查看结果时添加交互岛（island）。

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

前导斜杠会将 `slug` 设为绝对站点路由。相对 slug 会从文档所在目录解析。`index.md` 使用其父级路由。`id` 用于在语料库和侧边栏中命名文档；它与公开路由相互独立。

当其他页面或外部读者需要引用某个链接时，请使用显式标题 ID。重复的自动标题会获得唯一的数字后缀。重复的显式 ID 将导致报错。

## 单一文档源，多端阅读 {#one-source-multiple-readers}

:::note{title="保持契约可见"}
请在示例旁说明状态归属、前置条件、失败行为和清理逻辑。搜索与智能体导出看到的都是同一棵公开文档树。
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

展开绘图下方的 **Diagram source**（图表源码）即可查看其 Mermaid 输入。这与浏览器渲染所用的输入完全一致。

Mermaid 图表使用真实的浏览器引擎，包括其 ELK 布局。静态
HTML 会保留可读的图表源码。客户端会注册 `MermaidDiagram` 并在
该岛进入视口可见时加载引擎；无效图表会显示错误
并保留其源码。共享辅助函数可从
`@omnitron-dev/lumen-ast/diagrams` 获取。渲染 SVG 需要浏览器 DOM；
PDF 和 Markdown 导出目前保留图表源码。包含标点符号的标签请放在引号中，例如 `A["Infrastructure (Docker / bare-metal)"]`。Mermaid 转义代码使用 `#quot;` 或 `#40;`，不带 HTML 的 `&` 前缀。在窄屏设备上，可以水平滚动图表或展开其源码。

## 文件树 {#file-trees}

使用内置的文件树块来展示目录结构。文件名保持行内代码格式，描述使用普通 Markdown。自 Lumen 0.4.8 起，包含子项的文件夹使用原生支持键盘无障碍访问的折叠控件，且默认展开。

:::filetree{title="my-service/"}
- `src/` — 应用源码
  - `main.ts` — 入口文件
  - `modules/`
    - `users.module.ts` — 功能模块
- `package.json` — 依赖项与命令
:::

复制以下 Markdown 即可复现该树状结构：

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

该代码块会渲染为静态 HTML。嵌套列表、文件名和注释在
搜索、Markdown 和 PDF 导出中均保持可读；文件并非伪装的链接。
这是一个 Lumen 构建指令。Prism ResearchEditor 会将其保留为不透明
源码；独立的 ResearchDocument 阅读器会报告未知指令，
而不会将其渲染为文件树。

## 选择性 React 岛 {#selective-react-islands}

PDX 小部件声明字面量 props。站点的客户端入口向 `LumenShell` 注册其 React 组件；共享的门户运行时会在声明的触发时机激活它。

```jsx
<ApiExplorer hydrate="load" />
```

本站点的 [API 浏览器](../reference/api-index.mdx) 就是一个可工作的岛，由生成的公开导出清单驱动。文档的其余部分保持服务端渲染，无需 JavaScript 即可阅读。

支持的激活触发器包括 `load`、`idle`、`visible` 和 `interaction`。
Props 通过 `@omnitron-dev/lumen-ast/islands` 在 SSR 与浏览器之间共享的
严格 JSON 边界进行传递。不支持的值、循环引用和超大 props
会显式报错；它们不会被静默转换为其他值。任意文档表达式不是应用代码。请在受信任的客户端入口中导入并注册应用组件。

## 组件源码 {#component-source}

使用 `@omnitron-dev/lumen-ui/blocks` 中的 `ComponentExample`，可以将受信任的 React 预览与实现它的确切模块并排展示：

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="版本要求"}
`ComponentExample`、其原生的 Source 折叠面板和 Reset 控件从 Lumen 0.4.8 开始提供。预览错误隔离、渐进式语法高亮以及 `@omnitron-dev/lumen-ast/highlight` 入口需要 Lumen 0.4.9 或更高版本。
:::

Source 使用原生折叠控件，在水合之前依然可读。Reset 会重新挂载预览，同时保持源码处于展开状态；客户端渲染错误会停留在预览区内部，以便 Source 和 Reset 仍可正常使用。复制控件会保留原始文本、注释和换行符。[Prism 组件目录](../frontend/prism/components.md) 使用了相同的展示框。

`CodeBlock` 在源码进入可见区域时会添加亮色和暗色语法高亮。它使用浏览器安全的 `@omnitron-dev/lumen-ast/highlight` 入口，该入口导出 `highlightCode` 和字面量 token 类型，并按需加载所需的语言语法。TypeScript 编译器和 Twoslash 不会进入客户端打包产物。未知语言保持纯文本；语法文件下载失败时会在完整源码旁显示状态提示。

自 0.4.12 起，语法高亮颜色与机器负载无关。分词（Tokenization）采用确定性输入预算：最多 2,500 行（对于更大的代码块则取前 400 行），每行最多 2,048 个字符，总计最多 131,072 个字符。处理会在超出预算的第一行之前停止，并将该行及所有后续源码保留为纯文本。复制操作始终保留完整的原始源码和行尾符。

## 检查推断类型 {#inspect-inferred-types}

`typescript twoslash` 代码块会向真实的 TypeScript 语言服务请求分析。脱字符号（^）指向前一行中的符号：

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上方的类型标注是在本站构建期间生成的，而非手写的类型标签。分析会在独立的虚拟文件中使用编译器自带的标准库；它不会执行代码，也不会导入本网站的工作区依赖。

## 数学文档 {#mathematical-documents}

行内数学公式（例如 $E = mc^2$）和块级公式使用 KaTeX 渲染：

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

本站的客户端入口导入了 `@omnitron-dev/prism/components/research/styles.css`，因此 Vite 会将该共享数学样式表及其字体随其他本地资源一同发布，无需依赖字体 CDN。

对于论文类文档，请将 `pdf.paperSections` 设置为您需要的文档 ID 或源文件路径，然后运行：

```bash
lumen pdf --outDir papers
```

该命令会使用离线 Typst 编译器为每个选中的公开文档生成一个 PDF 文件。必须指定输出目录；空的公开选区或未知的 `pdf.paperSections` 条目会在编译前报错。文档 ID 决定该目录内的 PDF 文件名；绝对路径和路径穿越会被拒绝。不支持的数学命令会显式报错。HTML 的 `katexMacros` 不会定义 PDF 宏；图表块在 PDF 输出中保留其源码。

使用 `lumen types --outDir generated` 可以导出公开文档 ID、路由和数学对象 ID 的 TypeScript 联合类型。刻意置空的语料库会生成 `never` 联合类型。两个导出命令都会拒绝解析错误，并通过 Lumen 的已验证发布器完整替换上一次的生成结果。编译失败时会保留上一次的输出。请为每次导出使用专用目录，并与静态站点输出目录及其上级或下级目录隔离开。

配置的源目录（默认为 `docs`）必须存在。它可以为空，包括仅在 `pagesDir` 中包含内容的站点；显式配置的 pages 目录也必须存在。目录缺失属于错误，而非空语料库。

## 运行隔离示例 {#run-an-isolated-example}

这段 JavaScript 代码片段运行在浏览器专用 Worker 中的无权限
QuickJS 运行时内。它无法访问网络、DOM、文件系统或宿主凭据。编辑该
代码片段仅会更改此本地示例；它不会调用任何 Omnitron 服务。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上方的编辑器以该 PDX 小部件的字面量 `code` 值作为初始内容：

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

运行初始表达式将生成 `[2, 4, 6]`。修改乘数并再次运行。重新加载页面即可重置表达式。超时或无效表达式会显示在结果区域中；随后的运行将启动一次全新的执行。

## 阅读宽幅内容 {#reading-wide-content}

代码、表格、图表和 API 符号列表各自保留独立的原生滚动。
内部滚动条保持纤细，并在悬停或键盘聚焦时显示，而不会
改变页面布局。触控和高对比度模式会保留原生可见性。
使用 Tab 键导航至代码块、表格或图表，然后使用方向键滚动；文件
树则使用其现有的折叠控件。静态 HTML 在没有客户端 JavaScript 的情况下
依然可用。

在 Markdown 表格中，短横线行用于标识列标题。在末尾添加冒号可使数值列右对齐，在两端添加冒号则可居中对齐。本手册包含了 Lumen 渲染器的修复，可在 HTML 和 PDF 中保留这些对齐选择。其 Markdown 镜像保留原始对齐方式。您可以在[软件包列表](../reference/packages.md)中查看该表格。

## 验证结果 {#verify-the-result}

编写过程中请运行 `lumen check`，然后构建并检查实际输出。解析器接受了某个小部件并不等于其注册的组件已成功加载；请在生产预览中实际测试它。请检查键盘焦点、窄视口以及亮暗两种颜色主题。

## 编程式 AST 与 UI 入口 {#programmatic-ast-and-ui}

自定义构建工具、编辑器和交互式岛可以直接使用底层的
AST 编译器和 UI 原语，无需通过命令行调用 CLI：

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
  projectTextRange,
  type LumenTextNode,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);

export function sliceRenderedRange(
  input: string,
  leaf: LumenTextNode,
  renderedText: string,
  from: number,
  to: number,
) {
  const projected = projectTextRange(input, leaf, renderedText, 'text', { from, to });
  return projected.kind === 'exact'
    ? input.slice(projected.source.from, projected.source.to)
    : undefined;
}
```

`projectTextRange(input, leaf, rendered, space, range)` 可在两个方向（`'text'` →
`'source'` 或 `'source'` → `'text'`）上映射基于零的半开 UTF-16 范围（`LumenTextRange`），仅允许 CRLF/CR → LF 换行符规范化；只要位置缺失、文本已被转换、边界无效或边界切分了 CRLF/代理对，就会返回 `{ kind: 'unavailable', reason }`。

| 入口点 | 核心导出 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## 另请参阅 {#see-also}

- [架构与验证边界](./architecture.md)
- [工作示例展示](./showcase.md)
- [使用场景](./use-cases.md)
- [本站构建方式](./this-site.md)
