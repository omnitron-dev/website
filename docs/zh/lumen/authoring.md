---
id: "zh/lumen/authoring"
slug: "/zh/docs/lumen/authoring"
title: "使用 Lumen 编写文档"
description: "编写包含链接、选项卡、可运行示例、数学公式和图表的 Lumen 页面。"
locale: "zh"
canonicalId: "lumen/authoring"
canonicalSha256: "afbb65a7e399406a"
---

# 使用 Lumen 编写文档 {#authoring-with-lumen}

保持文档作为静态 HTML 的可用性。在交互能帮助读者检查结果的地方添加交互岛（island）。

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

前导斜杠会使 `slug` 成为绝对站点路由。相对 slug 会从文档所在目录进行解析。`index.md` 使用其父级路由。`id` 用于在语料库和侧边栏中命名文档；它与公开路由相互独立。

当其他页面或外部读者依赖某个链接时，请使用显式标题 ID。重复的自动标题会获得唯一的数字后缀。重复的显式 ID 会被视为错误。

### Frontmatter 模式与访问投影 {#frontmatter-and-access}

`LumenFrontmatterSchema`（`@omnitron-dev/lumen-ast`，硬性上限为
`MAX_DOCUMENT_BYTES` = `10 MiB` 和 `MAX_FRONTMATTER_BYTES` = `64 KiB`）
用于校验 `id`、`title`、`description`、`status`、`version`、`tags`、
`relations`（`dependsOn`、`proves`、`seeAlso`、`relatesTo`）、`access`
（`'public' | 'internal' | 'confidential'`）、`sidebar_position`、
`sidebar_label`、`paper`、`authors`、`abstract`、`keywords`、
`hide_table_of_contents`、`slug`、`custom_edit_url` 和 `locale`。

访问投影使用 `defaultDocRoleHierarchy`（`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`）和 `defaultRoleGrants`
（`docs.read.public`、`docs.read.internal`、`docs.read.*`、`*`），遇到无法识别的值时
采取失败关闭（fail-closed）策略并抛出 `FRONTMATTER_INVALID_ACCESS`。你也可以
使用 `access` / `data-access` 属性限制单个标题或区块——
限制标题会在导出 HTML、搜索索引或 Markdown 之前剥离其整个章节及嵌套子章节。

## 单一来源，多种阅读方式 {#one-source-multiple-readers}

Lumen 支持六种内置提示框类型（`ADMONITION_KINDS`：`note`、`tip`、
`warning`、`danger`、`info`、`caution`），使用 `:::<kind>{title="..."}` 语法：

:::note{title="保持契约可见"}
在示例旁边说明状态归属、前置条件、失败行为以及清理逻辑。搜索和智能体导出所看到的公开文档树是同一份。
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

打开绘图下方的 **Diagram source** 即可查看其 Mermaid 输入，这与浏览器实际渲染的输入完全一致。

Mermaid 图表使用真实的浏览器引擎，包括其 ELK 布局。静态
HTML 会保留可读的图表源码。客户端会注册 `MermaidDiagram`，并在交互岛
进入可见区域时加载引擎；无效图表会显示错误并保留其源码。
共享辅助函数可从 `@omnitron-dev/lumen-ast/diagrams` 获取。它需要浏览器 DOM 来渲染 SVG；
PDF 和 Markdown 导出目前会保留图表源码。请将包含标点符号的标签放在引号中，例如 `A["Infrastructure (Docker / bare-metal)"]`。Mermaid 转义代码使用 `#quot;` 或 `#40;`，不要加 HTML `&` 前缀。在窄屏幕上，可以水平滚动图表或展开其源码。

## 文件树 {#file-trees}

使用内置的文件树区块来展示目录结构。文件名请放在行内代码中，
说明文字使用普通 Markdown。从 Lumen 0.4.8 开始，包含子项的文件夹
会使用原生的键盘可访问展开/折叠控件，且默认处于展开状态。

:::filetree{title="my-service/"}
- `src/` — 应用源码
  - `main.ts` — 入口文件
  - `modules/`
    - `users.module.ts` — 功能模块
- `package.json` — 依赖项与命令
:::

复制以下 Markdown 即可复现该目录树：

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

该区块会渲染为静态 HTML。嵌套列表、文件名和注释在搜索、
Markdown 和 PDF 导出中依然保持可读；文件不会伪装成链接。
这是一个 Lumen 构建指令。Prism ResearchEditor 会将其作为不透明源码保留；
独立的 ResearchDocument 阅读器会报告未知指令，而不是将其渲染为文件树。

## 选择性 React 交互岛 {#selective-react-islands}

PDX 小部件会声明字面量 props。站点的客户端入口会向 `LumenShell` 注册其 React 组件；共享的 portal 运行时会在声明的触发时机激活它。

```jsx
<ApiExplorer hydrate="load" />
```

本站点的 [API 浏览器](../reference/api-index.mdx) 就是一个可工作的交互岛，其背后由生成的公开导出清单驱动。文档的其余部分仍保持服务端渲染，无需 JavaScript 即可阅读。

支持的激活触发器包括 `load`、`idle`、`visible`、`interaction`，以及
自定义 DOM 事件触发器（`on<event>`，例如 `onopen-inspector`，由
`setupEventTrigger` 支持）。
Props 通过 `@omnitron-dev/lumen-ast/islands` 跨过 SSR 与浏览器共享的严格 JSON 边界
（`MAX_ISLAND_PROPS_BYTES` = `256 KiB`，最大嵌套深度 `64` 层）。
不支持的值、循环引用以及超大 props 会显式报错失败，而不会静默转换为其他值。
文档中的任意表达式并非应用代码。请在受信任的客户端入口中导入并注册应用组件。

## 组件源码 {#component-source}

使用来自 `@omnitron-dev/lumen-ui/blocks` 的 `ComponentExample`，可以将受信任的 React 预览与实现它的精确模块放在一起展示：

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="版本要求"}
`ComponentExample` 及其原生 Source 展开控件与 Reset 控件自 Lumen 0.4.8 起提供。预览错误隔离、渐进式语法高亮以及 `@omnitron-dev/lumen-ast/highlight` 入口需要 Lumen 0.4.9 或更高版本。
:::

Source 使用原生的展开/折叠控件，在水合（hydration）完成前即可阅读。Reset 会重新挂载预览，同时保持源码处于展开状态；客户端渲染错误会被限制在预览区域内，从而确保 Source 和 Reset 始终可用。复制控件会保留原始文本、注释和换行符。[Prism 组件目录](../frontend/prism/components.md) 也采用了相同的展示框。

`CodeBlock` 会在源码进入可见区域时添加浅色和深色语法高亮颜色。它使用浏览器安全的 `@omnitron-dev/lumen-ast/highlight` 入口，该入口导出 `highlightCode(code, language?, { signal? })` 和字面量 token 类型，并按需加载所请求的语言语法。传入 `AbortSignal` 可在多个调用方之间共享语法下载，同时在页面导航或 prop 变更取代当前代码块时跳过分词处理（`CodeBlock` 会自动传入 effect 作用域的信号）。TypeScript 编译器和 Twoslash 不会进入客户端打包产物。未知语言会保持为纯文本；语法下载失败时会在完整源码旁显示状态提示。

从 0.4.12 开始，语法高亮颜色不再受机器负载影响。分词过程采用确定性的输入预算：最多 2,500 行（更大的代码块取前 400 行）、每行最多 2,048 个字符、总计最多 131,072 个字符。它会在超出预算的第一行之前停止，并将该行及后续所有源码保留为单个纯文本节点，精确保留 UTF-16 码元以及 `\n`/`\r\n`/`\r` 换行符。复制操作始终保留完整的原始源码和换行符。`LumenShell` 的复制控件控制器（`DocumentCode`）在 `WeakMap` 中增量追踪宿主归属（无关的 DOM 移除不会重新扫描代码块），在 `contenteditable="true"` 区域内隐藏复制控件并在可编辑模式结束时恢复它们，同时在 `<pre>` 被替换或移入 `.lumen-doc` 时干净地更新复制目标。

代码块还支持魔法行注释（位于 `@omnitron-dev/lumen-ast` 中的 `parseCodeDirectives`）：
可在 `//`、`#` 或 `/* */` 注释中使用 `[!code highlight]`、`[!code ++]`（差异新增）、
`[!code --]`（差异移除）和 `[!code focus]`。

## 检查推断类型 {#inspect-inferred-types}

`typescript twoslash` 代码围栏会向真实的 TypeScript 语言服务请求分析。脱字符指向前一行中的符号：

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上方的注解是在本站点构建期间生成的，而非手写的类型标签。分析过程在独立的虚拟文件中使用编译器自带的标准库；它不会执行代码，也不会导入本网站的工作区依赖。

## 数学文档 {#mathematical-documents}

行内数学公式（例如 $E = mc^2$）和块级公式使用 KaTeX 渲染：

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

本站点的客户端入口导入了 `@omnitron-dev/prism/components/research/styles.css`，因此 Vite 会将共享的数学样式表及其字体与其他本地资源一同发布，无需依赖外部字体 CDN。

### 形式化数学环境与智能交叉引用 {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` 支持十种形式化数学环境类型
（`FORMAL_MATH_ENV_TYPES`：`axiom`、`definition`、`theorem`、`lemma`、
`proposition`、`corollary`、`proof`、`remark`、`example`、`hypothesis`），并支持
`id`、`title`、`status`（`MATH_STATUS_VALUES`：`verified`、`draft`、
`axiom`、`deprecated`）、`dependsOn`、`proves`、`number`、`unnumbered`、
`of`/`for` 和 `access` 属性。`MathNumberingEngine`、`resolveProofLink`、
`generateMathAnchor` 和 `QED_SYMBOL` 驱动跨文档的自动编号与证明链接。

行内**智能交叉引用**（`@<domain>:<target>`，例如
`@thm:spectral-decomp` 或 `@api:CorpusGraph#resolveAnchor`）由
`parseSmartRef` 和 `splitTextWithSmartRefs`（`SMART_REF_PATTERN`）解析，
并依据语料库图谱进行解析定位。

对于论文，将 `pdf.paperSections` 设置为你所需的文档 ID 或源路径，然后运行：

```bash
lumen pdf --outDir papers
```

该命令使用离线 Typst 编译器（来自 `@omnitron-dev/lumen-ast/typst` 的 `compileTypst(ast, options)`）为每个选定的公开文档生成一个 PDF。`PdfOptions` / `TypstOptions` 可配置 `paperSize`（默认 `'a4'`）、`title`、`author`、`date`、`lang`、`fonts`、`abstract`、自定义 `fontData`（最多 `16` 个文件 / `32 MiB`）、`timeoutMs`（默认 `30_000`，最大 `120_000`）和 `signal`。内置离线字体包括 `NewCM10-*`、`NewCMMath-Regular.otf` 和 `DejaVuSansMono.ttf`；硬性限制规定 Typst 源码上限为 `2 MiB`，生成的 PDF 上限为 `64 MiB`，单个公式上限为 `32 KiB`，并发上限为 `4` 个工作线程。输出目录为必填项；空的公开文档选择或未知的 `pdf.paperSections` 条目会在编译前失败。文档 ID 决定了该目录中的 PDF 文件名；绝对路径和路径遍历会被拒绝。不支持的数学命令会显式报错失败。HTML 的 `katexMacros` 不会定义 PDF 宏；图表区块在 PDF 输出中会保留其源码。

使用 `lumen types --outDir generated` 可导出公开文档 ID、路由和数学对象 ID 的 TypeScript 联合类型。刻意为空的语料库会生成 `never` 联合类型。两个导出命令都会拒绝存在解析错误的文档，并通过 Lumen 的已验证发布器完整替换此前生成的产物。编译失败时会保留上一次的输出。请为每次导出使用专用目录，与静态站点的输出目录及其祖先或后代目录保持分离。

所配置的源目录（默认为 `docs`）必须存在。它可以为空，包括仅在 `pagesDir` 中包含内容的站点；显式配置的 pages 目录也必须存在。缺失目录会被视为错误，而非空语料库。

## 运行隔离示例 {#run-an-isolated-example}

这段 JavaScript 代码片段运行在专用的浏览器工作线程中，采用无权限能力（capability-free）的
QuickJS 运行时。它无法访问网络、DOM、文件系统或宿主凭证。编辑该代码片段只会修改此本地示例，不会调用任何 Omnitron 服务。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上方的编辑器启动时加载了该 PDX 小部件的字面量 `code` 值：

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

运行初始表达式将生成 `[2, 4, 6]`。修改乘数后可再次运行。重新加载页面即可重置该表达式。超时或无效表达式会显示在结果区域；后续运行会启动一次全新的执行。

需要嵌入自有交互式演练场（playground）的应用可以使用来自 `@omnitron-dev/lumen-ui` 的 `NetronPlayground`
和 `executeSandboxedCode`（`mode: 'local' | 'server'`、
`execute`、`timeoutMs`、`readOnly`、`snapshot`、`onExecute`）。

## 阅读宽内容 {#reading-wide-content}

代码、表格、图表以及 API 符号列表各自保留原生滚动。内部滚动条保持纤细，并在悬停或键盘聚焦时显现，同时不会改变布局。触控模式与高对比度模式会保留滚动条的原生可见性。使用 Tab 键导航至代码块、表格或图表，然后通过方向键进行滚动；文件树则继续使用其现有的展开/折叠控件。即使没有客户端 JavaScript，静态 HTML 依然可以正常使用。

在 Markdown 表格中，短横线分隔行用于标识列标题。在末尾添加冒号可将数值列右对齐，在两端同时添加冒号则可使其居中对齐。本手册已包含 Lumen 渲染器的修复，可在 HTML 和 PDF 中保留这些对齐方式，其 Markdown 镜像也同样保留了原始对齐设置。你可以在[包列表](../reference/packages.md)中查看该表格。

## 验证输出结果 {#verify-the-result}

在编写过程中运行 `lumen check`，随后构建并检查实际输出结果。解析器接受了某个微件，并不代表其已注册的组件能够正常加载；请在生产预览中实际运行并测试它。同时检查键盘焦点、窄视口以及深浅两种色彩主题下的表现。

## 编程式 AST 与 UI 入口点 {#programmatic-ast-and-ui}

自定义构建工具、编辑器以及交互式孤岛可以直接调用底层的 AST 编译器和 UI 原语，而无需通过子进程调用 CLI：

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

`projectTextRange(input, leaf, rendered, space, range)` 用于在两个方向（`'text'` → `'source'` 或 `'source'` → `'text'`）之间映射基于零的半开 UTF-16 范围（`LumenTextRange`）；它仅允许 CRLF/CR → LF 的行尾换行符规范化，并在缺少位置信息、文本经过转换、边界无效或边界切分了 CRLF/代理对时返回 `{ kind: 'unavailable', reason }`。

| 入口点 | 核心导出 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## 另请参阅 {#see-also}

- [架构与验证边界](./architecture.md)
- [实际效果展示](./showcase.md)
- [使用场景](./use-cases.md)
- [本站点的构建方式](./this-site.md)
