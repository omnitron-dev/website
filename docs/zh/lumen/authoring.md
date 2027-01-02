---
id: "zh/lumen/authoring"
slug: "/zh/docs/lumen/authoring"
title: "使用 Lumen 编写文档"
description: "编写包含链接、选项卡、可运行示例、数学公式和图表的 Lumen 页面。"
locale: "zh"
canonicalId: "lumen/authoring"
canonicalSha256: "a65c2904cca05484"
---

# 使用 Lumen 编写文档 {#authoring-with-lumen}

保持文档作为静态 HTML 的可用性。在交互有助于读者检查结果的位置添加孤岛（island）。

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

前置斜杠会使 `slug` 成为绝对站点路由。相对 slug 会基于文档目录进行解析。`index.md` 使用其父级路由。`id` 用于在语料库和侧边栏中命名该文档；它与公共路由相互独立。

当其他页面或外部读者依赖于某个链接时，请使用显式标题 ID。重复的自动标题会获得唯一的数字后缀。重复的显式 ID 会导致错误。

### Frontmatter 模式与访问投影 {#frontmatter-and-access}

`LumenFrontmatterSchema`（位于 `@omnitron-dev/lumen-ast`，硬性上限为 `MAX_DOCUMENT_BYTES` = `10 MiB` 和 `MAX_FRONTMATTER_BYTES` = `64 KiB`）用于校验 `id`、`title`、`titleTemplate`（设为 `false` 可使页面退出站点的 `titleTemplate`）、`description`、`status`、`version`、`tags`、`relations`（`dependsOn`、`proves`、`seeAlso`、`relatesTo`）、`access`（`'public' | 'internal' | 'confidential'`）、`sidebar_position`、`sidebar_label`、`paper`、`authors`、`abstract`、`keywords`、`hide_table_of_contents`、`slug` 以及 `custom_edit_url`（带有 `.passthrough()`，诸如 `locale` 等附加键会通过它传递给语料库加载器）。仅当 frontmatter 中声明了非空的 `status` 时，`toHtmlSsr` 和 `toHtmlTree` 才会在 `<article class="lumen-doc">` 上输出 `data-status` / `properties.dataStatus`（否则省略该属性；声明 `status: draft` 并定位 `article[data-status="draft"]` 即可为草稿设置样式）。当页面省略 frontmatter 中的 `title` 时，Lumen 会从访问投影后的第一个**可见**标题推导其公共标题（如果不存在则回退到文档 ID，以确保受限标题永远不会泄漏）。

访问投影使用 `defaultDocRoleHierarchy`（`anonymous` `0` < `staff` `10` < `security_officer` `20` < `admin` `30`）和 `defaultRoleGrants`（`docs.read.public`、`docs.read.internal`、`docs.read.*`、`*`），遇到未识别的值时会以 `FRONTMATTER_INVALID_ACCESS` 失败并关闭访问。你也可以使用 `access` / `data-access` 属性来限制单个标题或块——限制某个标题会在生成 HTML、搜索或 Markdown 导出之前剥离其整个章节和嵌套子章节。

## 单一源码，多端阅读 {#one-source-multiple-readers}

Lumen 使用 `:::<kind>{title="..."}` 语法支持六种内置提示框类型（`ADMONITION_KINDS`：`note`、`tip`、`warning`、`danger`、`info`、`caution`）：

:::note{title="保持契约可见"}
将状态归属、前置条件、失败行为和清理逻辑放在示例旁边。搜索导出和智能体导出会看到相同的公共文档树。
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

打开绘图下方的 **图表源码**（Diagram source）即可查看其 Mermaid 输入。这与浏览器渲染的输入完全相同。

Mermaid 图表使用真实的浏览器引擎，包括其 ELK 布局。静态 HTML 会保留可读的图表源码。客户端会注册 `MermaidDiagram` 并在孤岛可见时加载引擎；无效图表会显示错误并保留其源码。该共享辅助工具可从 `@omnitron-dev/lumen-ast/diagrams` 获取。它需要浏览器 DOM 来进行 SVG 渲染；PDF 和 Markdown 导出目前会保留图表源码。请将带有标点符号的标签放在引号中，例如 `A["Infrastructure (Docker / bare-metal)"]`。Mermaid 转义码使用 `#quot;` 或 `#40;`，不带 HTML `&` 前缀。在窄屏幕上，请水平滚动图表或展开其源码。

## 文件树 {#file-trees}

使用内置的文件树块来展示目录结构。将文件名放在行内代码中，描述放在普通 Markdown 中。从 Lumen 0.4.8 开始，包含子项的文件夹使用原生的键盘无障碍折叠控件，并默认处于展开状态。

:::filetree{title="my-service/"}
- `src/` — 应用源码
  - `main.ts` — 入口文件
  - `modules/`
    - `users.module.ts` — 功能模块
- `package.json` — 依赖与命令
:::

复制以下 Markdown 即可重现该文件树：

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

该块会渲染为静态 HTML。嵌套列表、文件名和注释在搜索、Markdown 和 PDF 导出中依然保持可读；文件并非伪装的链接。这是一个 Lumen 构建指令。Prism ResearchEditor 会将其保留为不透明源码；独立的 ResearchDocument 阅读器会报告未知指令，而不会渲染为文件树。

## 选择性 React 孤岛 {#selective-react-islands}

PDX 小组件声明字面量 props。站点的客户端入口向 `LumenShell` 注册其 React 组件；共享的 portal 运行时会在声明的触发时机激活它。

```jsx
<ApiExplorer hydrate="load" />
```

本站点的 [API 浏览器](../reference/api-index.mdx) 就是一个由生成的公共导出清单支持的实际运行中的孤岛。文档的其余部分保持服务端渲染，无需 JavaScript 即可阅读。

支持的激活触发器包括 `load`、`idle`、`visible`、`interaction` 以及自定义 DOM 事件触发器（`on<event>`，例如 `onopen-inspector`，由 `setupEventTrigger` 支持）。Props 通过 `@omnitron-dev/lumen-ast/islands` 跨越 SSR 和浏览器共享的严格 JSON 边界（`MAX_ISLAND_PROPS_BYTES` = `256 KiB`，最大嵌套层级为 `64`）。不支持的值、循环引用和超大 props 会显式失败；它们不会被静默转换为不同的值。任意文档表达式不是应用代码。请在受信任的客户端入口中导入并注册应用组件。

## 组件源码 {#component-source}

使用来自 `@omnitron-dev/lumen-ui/blocks` 的 `ComponentExample`，将受信任的 React 预览保留在实现它的确切模块旁边：

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="版本要求"}
`ComponentExample` 及其原生的源码折叠面板和重置控件自 Lumen 0.4.8 起可用。预览错误隔离、渐进式语法高亮以及 `@omnitron-dev/lumen-ast/highlight` 入口需要 Lumen 0.4.9 或更高版本。
:::

源码面板使用原生折叠控件，并在水合（hydration）之前就保持可读。重置操作会重新挂载预览，同时保持源码处于打开状态；客户端渲染错误会停留在预览区域内，从而使源码和重置控件依然可用。复制控件会保留原始文本、注释和换行符。[Prism 组件目录](../frontend/prism/components.md) 使用了相同的框架。

`CodeBlock` 在其源码变为可见时会添加浅色和深色语法着色。它使用浏览器安全的 `@omnitron-dev/lumen-ast/highlight` 入口，该入口导出 `highlightCode(code, language?, { signal? })` 以及字面量 token 类型，并按需加载所请求的语言语法。传入 `AbortSignal` 可在调用方之间共享语法下载，同时在导航或 prop 变更取代当前代码块时跳过分词（`CodeBlock` 会自动传入作用域与 effect 绑定的信号）。TypeScript 编译器和 Twoslash 不会进入客户端打包产物。未知语言将保持为纯文本；语法下载失败会在完整源码旁显示状态提示。

从 0.4.12 开始，语法着色不再受机器负载影响。分词使用确定性的输入预算：最多 2,500 行（对于更大的代码块，仅处理前 400 行）、每行最多 2,048 个字符，总计最多 131,072 个字符。它会在超过预算的第一行之前停止，并将该行及之后的所有源码保留为单个纯文本节点，精确保留 UTF-16 代码单元以及 `\n`/`\r\n`/`\r` 行尾符。复制操作始终保留完整的原始源码和行尾符。`LumenShell` 的复制控件控制器（`DocumentCode`）在 `WeakMap` 中增量追踪宿主所有权（无关的 DOM 移除不会重新扫描代码块），在 `contenteditable="true"` 区域内隐藏复制控件并在可编辑模式结束时恢复，并在 `<pre>` 被替换或移入 `.lumen-doc` 时清晰地更新复制目标。

代码块还支持魔法行注释（位于 `@omnitron-dev/lumen-ast` 中的 `parseCodeDirectives`）：`//`、`#` 或 `/* */` 注释中的 `[!code highlight]`、`[!code ++]`（diff 新增）、`[!code --]`（diff 删除）和 `[!code focus]`。

## 检查推导类型 {#inspect-inferred-types}

`typescript twoslash` 代码围栏会向真实的 TypeScript 语言服务请求分析。脱字符指向前一行中的符号：

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上方的标注是在本站点构建期间生成的，并非手写的类型标签。分析在独立的虚拟文件中使用编译器打包的标准库；它不会执行代码，也不会导入本网站的工作区依赖。

## 数学文档 {#mathematical-documents}

诸如 $E = mc^2$ 的行内数学公式和独立展示公式使用 KaTeX：

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

本站点的客户端入口导入了 `@omnitron-dev/prism/components/research/styles.css`，因此 Vite 会将共享的数学样式表及其字体与其他本地资源一起发布，无需字体 CDN。

### 形式化数学环境与智能交叉引用 {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` 支持十种形式化数学环境类型（`FORMAL_MATH_ENV_TYPES`：`axiom`、`definition`、`theorem`、`lemma`、`proposition`、`corollary`、`proof`、`remark`、`example`、`hypothesis`），并支持属性 `id`、`title`、`status`（`MATH_STATUS_VALUES`：`verified`、`draft`、`axiom`、`deprecated`）、`dependsOn`、`proves`、`number`、`unnumbered`、`of`/`for` 和 `access`。`MathNumberingEngine`、`resolveProofLink`、`generateMathAnchor` 和 `QED_SYMBOL` 驱动跨文档的自动编号和证明链接。

行内**智能交叉引用**（`@<domain>:<target>`，例如 `@thm:spectral-decomp` 或 `@api:CorpusGraph#resolveAnchor`）由 `parseSmartRef` 和 `splitTextWithSmartRefs`（`SMART_REF_PATTERN`）解析，并对照语料库图进行解析。

对于论文，请将 `pdf.paperSections` 设置为你需要的文档 ID 或源路径，然后运行：

```bash
lumen pdf --outDir papers
```

该命令使用离线 Typst 编译器（来自 `@omnitron-dev/lumen-ast/typst` 的 `compileTypst(ast, options)`）为每个选定的公共文档生成一个 PDF。`PdfOptions` / `TypstOptions` 可配置 `paperSize`（默认 `'a4'`）、`title`、`author`、`date`、`lang`、`fonts`、`abstract`、自定义 `fontData`（最多 `16` 个文件 / `32 MiB`）、`timeoutMs`（默认 `30_000`，最大 `120_000`）和 `signal`。内置离线字体为 `NewCM10-*`、`NewCMMath-Regular.otf` 和 `DejaVuSansMono.ttf`；硬性限制将 Typst 源码上限设为 `2 MiB`、生成的 PDF 上限设为 `64 MiB`、单个公式上限设为 `32 KiB`，并发数上限设为 `4` 个工作线程。必须指定输出目录；空的公共选择集合或未知的 `pdf.paperSections` 条目会在编译前失败。文档 ID 决定该目录内的 PDF 文件名；绝对路径和路径遍历会被拒绝。不支持的数学命令会显式失败。HTML `katexMacros` 不会定义 PDF 宏；图表块在 PDF 输出中保留其源码。

使用 `lumen types --outDir generated` 导出公共文档 ID、路由和数学对象 ID 的 TypeScript 联合类型。刻意置空的语料库会生成 `never` 联合类型。两个导出命令都会拒绝解析错误，并通过 Lumen 经过验证的发布器替换其完整的上一代输出。编译失败会保留先前的输出。请为每次导出使用专用目录，与静态站点的输出及其祖先或后代目录分开。

配置的源目录（默认为 `docs`）必须存在。它可以为空，包括仅在 `pagesDir` 中包含内容的站点；显式配置的页面目录也必须存在。缺失的目录是错误，而不是空语料库。

## 运行隔离示例 {#run-an-isolated-example}

此 JavaScript 代码片段运行在带有无权限 QuickJS 运行时的专用浏览器 Worker 中。它没有网络、DOM、文件系统或宿主凭据权限。编辑该片段仅会更改此本地示例，不会调用任何 Omnitron 服务。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上方的编辑器以来自此 PDX 组件的字面量 `code` 值作为初始内容：

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

运行初始表达式可生成 `[2, 4, 6]`。更改乘数并再次运行。重新加载页面即可重置表达式。超时或无效表达式会显示在结果区域中；后续运行将启动一次全新的执行。

需要嵌入自有交互式演练场的应用可使用 `@omnitron-dev/lumen-ui` 中的 `NetronPlayground` 和 `executeSandboxedCode`（支持 `mode: 'local' | 'server'`、`execute`、`timeoutMs`、`readOnly`、`snapshot`、`onExecute`）。

## 阅读宽幅内容 {#reading-wide-content}

代码、表格、图表和 API 符号列表均保留各自的原生滚动行为。内部滚动条保持纤细样式，并在鼠标悬停或键盘聚焦时显示，不会改变页面布局。触控模式和高对比度模式下会保留原生可见性。使用 Tab 键可将焦点移至代码块、表格或图表，随后使用方向键进行滚动；文件树则使用其现有的展开/折叠控件。即使没有客户端 JavaScript，静态 HTML 仍可正常使用。

在 Markdown 表格中，连字符行用于标记列标题。在末尾添加冒号可将数值列设为右对齐，在两端同时添加冒号则可设为居中对齐。本手册包含 Lumen 渲染器修复，能够在 HTML 和 PDF 中保留这些对齐设置，其 Markdown 镜像版本也保留了原始对齐方式。你可以在[软件包列表](../reference/packages.md)中查看该表格。

## 验证结果 {#verify-the-result}

在编写过程中运行 `lumen check`，然后构建并检查实际输出。解析器能够接受某个组件并不意味着其已注册的组件已成功加载；请在生产预览环境中实际测试它。同时检查键盘焦点、窄视口以及深浅两种色彩主题下的表现。

## 编程式 AST 与 UI 入口点 {#programmatic-ast-and-ui}

自定义构建工具、编辑器和交互式孤岛（island）可以直接使用底层的 AST 编译器和 UI 原语，而无需通过子进程调用 CLI：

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

`projectTextRange(input, leaf, rendered, space, range)` 可在两个方向（`'text'` → `'source'` 或 `'source'` → `'text'`）上映射从零开始的半开 UTF-16 范围（`LumenTextRange`），仅允许 CRLF/CR → LF 换行符规范化；当位置信息缺失、文本已被转换、边界无效或边界拆分了 CRLF/代理对时，返回 `{ kind: 'unavailable', reason }`。

| 入口点 | 核心导出 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `htmlHeadTitles`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`, 以及 AST 类型守卫（`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`） |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer`（在滚动时将键盘选中项和 `aria-activedescendant` 限制在可见行范围内）, `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## 另请参阅 {#see-also}

- [架构与验证边界](./architecture.md)
- [功能示例展示](./showcase.md)
- [使用场景](./use-cases.md)
- [本站点的构建方式](./this-site.md)
