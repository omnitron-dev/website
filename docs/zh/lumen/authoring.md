---
id: "zh/lumen/authoring"
slug: "/zh/docs/lumen/authoring"
title: "使用 Lumen 编写文档"
description: "编写包含链接、选项卡、可运行示例、数学公式和图表的 Lumen 页面。"
locale: "zh"
canonicalId: "lumen/authoring"
canonicalSha256: "3ebf0ab8eee3e923"
---

# 使用 Lumen 编写文档 {#authoring-with-lumen}

确保文档作为静态 HTML 时依然实用。仅在交互有助于读者查看结果时添加孤岛（island）。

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

前导斜杠会将 `slug` 设为站点的绝对路由。相对 slug 会基于文档所在目录进行解析。`index.md` 使用其父级路由。`id` 用于在语料库和侧边栏中命名文档，它与公开路由相互独立。

当其他页面或外部读者依赖某个链接时，请使用显式标题 ID。重复的自动标题会获得唯一的数字后缀。重复的显式 ID 将被视为错误。

### Frontmatter 模式与访问投影 {#frontmatter-and-access}

`LumenFrontmatterSchema`（来自 `@omnitron-dev/lumen-ast`，硬性上限为
`MAX_DOCUMENT_BYTES` = `10 MiB` 和 `MAX_FRONTMATTER_BYTES` = `64 KiB`）
用于校验 `id`、`title`、`description`、`status`、`version`、`tags`、
`relations`（`dependsOn`、`proves`、`seeAlso`、`relatesTo`）、`access`
（`'public' | 'internal' | 'confidential'`）、`sidebar_position`、
`sidebar_label`、`paper`、`authors`、`abstract`、`keywords`、
`hide_table_of_contents`、`slug` 以及 `custom_edit_url`（通过 `.passthrough()`
将 `locale` 等附加键传递给语料库加载器）。

访问投影使用 `defaultDocRoleHierarchy`（`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`）和 `defaultRoleGrants`
（`docs.read.public`、`docs.read.internal`、`docs.read.*`、`*`），遇到未识别的值时会以失效封闭（fail closed）方式报错 `FRONTMATTER_INVALID_ACCESS`。你也可以使用 `access` / `data-access` 属性限制单个标题或区块——限制标题会在导出 HTML、搜索索引或 Markdown 之前，将其整个章节及嵌套子章节剥离。

## 单一文档源，多端阅读 {#one-source-multiple-readers}

Lumen 支持六种内置提示框类型（`ADMONITION_KINDS`：`note`、`tip`、
`warning`、`danger`、`info`、`caution`），使用 `:::<kind>{title="..."}` 语法：

:::note{title="保持契约可见"}
在示例旁说明状态归属、前置条件、失败行为以及清理方式。搜索与智能体导出会看到相同的公开文档树。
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

打开图形下方的 **Diagram source** 可查看其 Mermaid 输入源码，这与浏览器渲染所用的输入完全一致。

Mermaid 图表使用真实的浏览器引擎，包括其 ELK 布局。静态
HTML 会保留可读的图表源码。客户端会注册 `MermaidDiagram`，并在该孤岛进入可见区域时加载引擎；无效的图表会显示错误信息并保留源码。共享辅助函数由
`@omnitron-dev/lumen-ast/diagrams` 提供。它需要浏览器 DOM 才能进行 SVG 渲染；
PDF 和 Markdown 导出目前会保留图表源码。包含标点符号的标签请用引号括起，例如 `A["Infrastructure (Docker / bare-metal)"]`。Mermaid 转义码使用 `#quot;` 或 `#40;`，不加 HTML 的 `&` 前缀。在窄屏设备上，可以水平滚动图表或展开其源码。

## 文件树 {#file-trees}

使用内置的文件树区块来展示目录结构。文件名使用行内代码，说明文字使用普通 Markdown。从 Lumen 0.4.8 起，包含子项的文件夹使用支持键盘访问的原生折叠展开控件，且默认处于展开状态。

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

该区块会被渲染为静态 HTML。嵌套列表、文件名和注释在搜索、Markdown 和 PDF 导出中依然保持可读；文件不会伪装成链接。这是一项 Lumen 构建指令。Prism ResearchEditor 会将其作为不透明源码保留；独立的 ResearchDocument 阅读器则会报告未知指令，而不会将其渲染为文件树。

## 选择性 React 孤岛 {#selective-react-islands}

PDX 微件声明字面量 props。站点的客户端入口会向 `LumenShell` 注册其 React 组件；共享的 portal 运行时会在声明的触发时机激活该组件。

```jsx
<ApiExplorer hydrate="load" />
```

本站的 [API 浏览器](../reference/api-index.mdx) 就是一个基于生成的公开导出清单运行的实际孤岛。文档的其余部分保持服务端渲染，无需 JavaScript 即可阅读。

支持的激活触发器包括 `load`、`idle`、`visible`、`interaction` 以及自定义 DOM 事件触发器（`on<event>`，例如 `onopen-inspector`，由 `setupEventTrigger` 提供支持）。
Props 通过 `@omnitron-dev/lumen-ast/islands` 在 SSR 与浏览器之间共享的严格 JSON 边界传递（`MAX_ISLAND_PROPS_BYTES` = `256 KiB`，最大嵌套深度 `64` 层）。不支持的值、循环引用和超出大小限制的 props 会显式报错，而不会被静默转换为其他值。文档中的任意表达式不属于应用代码。请在受信任的客户端入口中导入并注册应用组件。

## 组件源码 {#component-source}

使用 `@omnitron-dev/lumen-ui/blocks` 中的 `ComponentExample`，将受信任的 React 预览与其具体实现模块并排展示：

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="版本要求"}
`ComponentExample` 及其原生 Source 折叠控件和 Reset 控件自 Lumen 0.4.8 起可用。预览错误隔离、渐进式语法高亮以及 `@omnitron-dev/lumen-ast/highlight` 入口需要 Lumen 0.4.9 或更高版本。
:::

源码区使用原生折叠展开控件，在水合（hydration）完成前即可阅读。Reset 会重新挂载预览组件，同时保持源码处于展开状态；客户端渲染错误会被限制在预览区内，因此 Source 和 Reset 控件依然可用。复制控件会保留原始文本、注释与换行符。[Prism 组件目录](../frontend/prism/components.md) 使用的也是同一个外框。

`CodeBlock` 会在源码进入可见区域时添加浅色和深色主题的语法着色。它使用浏览器安全的 `@omnitron-dev/lumen-ast/highlight` 入口，该入口导出 `highlightCode(code, language?, { signal? })` 与字面量 token 类型，并按需加载所请求的语言语法。传入 `AbortSignal` 可在多个调用方之间共享语法下载，同时在路由导航或 prop 变更取代当前区块时跳过分词（`CodeBlock` 会自动传入作用域为 effect 的 signal）。TypeScript 编译器与 Twoslash 不会进入客户端打包产物。未知语言将保持纯文本；如果语法下载失败，会在完整源码旁显示状态提示。

从 0.4.12 起，语法着色不再受机器负载影响。分词采用确定性的输入预算：最多 2,500 行（更大的代码块仅处理前 400 行）、每行最多 2,048 个字符，总计最多 131,072 个字符。分词会在超出预算的第一行之前停止，并将该行及之后的所有源码作为一个纯文本节点保留，完整保持原有的 UTF-16 码元以及 `\n`/`\r\n`/`\r` 换行符。复制操作始终保留完整的原始源码和换行符。`LumenShell` 的复制控件控制器（`DocumentCode`）通过 `WeakMap` 增量追踪宿主归属关系（不相关的 DOM 移除不会重新扫描代码块），在 `contenteditable="true"` 区域内隐藏复制控件并在可编辑模式结束时恢复，同时在 `<pre>` 被替换或移入 `.lumen-doc` 时干净地更新复制目标。

代码块还支持魔法行注释（位于 `@omnitron-dev/lumen-ast` 中的 `parseCodeDirectives`）：可以在 `//`、`#` 或 `/* */` 注释中使用 `[!code highlight]`、`[!code ++]`（diff 新增）、`[!code --]`（diff 删除）以及 `[!code focus]`。

## 检查推断类型 {#inspect-inferred-types}

`typescript twoslash` 代码围栏会向真实的 TypeScript 语言服务请求分析。脱字符（`^`）指向前一行中的符号：

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上方的类型标注是在本站构建期间生成的，而非手写的类型标签。分析过程在独立的虚拟文件中使用编译器自带的标准库，不会执行代码，也不会导入本站点的 workspace 依赖。

## 数学文档 {#mathematical-documents}

行内数学公式（如 $E = mc^2$）和块级公式使用 KaTeX 渲染：

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

本站点的客户端入口导入了 `@omnitron-dev/prism/components/research/styles.css`，因此 Vite 会将共享数学样式表及其字体随其他本地资源一同发布，无需依赖字体 CDN。

### 形式化数学环境与智能交叉引用 {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` 支持十种形式化数学环境类型
（`FORMAL_MATH_ENV_TYPES`：`axiom`、`definition`、`theorem`、`lemma`、
`proposition`、`corollary`、`proof`、`remark`、`example`、`hypothesis`），支持
`id`、`title`、`status`（`MATH_STATUS_VALUES`：`verified`、`draft`、
`axiom`、`deprecated`）、`dependsOn`、`proves`、`number`、`unnumbered`、
`of`/`for` 和 `access` 等属性。`MathNumberingEngine`、`resolveProofLink`、
`generateMathAnchor` 和 `QED_SYMBOL` 负责驱动跨文档的自动编号与证明链接。

行内**智能交叉引用**（`@<domain>:<target>`，例如
`@thm:spectral-decomp` 或 `@api:CorpusGraph#resolveAnchor`）由
`parseSmartRef` 和 `splitTextWithSmartRefs`（`SMART_REF_PATTERN`）解析，并依据语料库图谱完成解析映射。

对于学术论文，请将 `pdf.paperSections` 设置为所需的文档 ID 或源路径，然后运行：

```bash
lumen pdf --outDir papers
```

该命令会使用离线 Typst 编译器（来自 `@omnitron-dev/lumen-ast/typst` 的 `compileTypst(ast, options)`），为每个选定的公开文档生成一个 PDF 文件。`PdfOptions` / `TypstOptions` 可配置 `paperSize`（默认为 `'a4'`）、`title`、`author`、`date`、`lang`、`fonts`、`abstract`、自定义 `fontData`（最多 `16` 个文件 / `32 MiB`）、`timeoutMs`（默认 `30_000`，最大 `120_000`）和 `signal`。内置离线字体包括 `NewCM10-*`、`NewCMMath-Regular.otf` 和 `DejaVuSansMono.ttf`；硬性限制将 Typst 源码上限设为 `2 MiB`、输出 PDF 上限设为 `64 MiB`、单个公式上限设为 `32 KiB`、并发上限设为 `4` 个 worker。输出目录为必填项；空的公开文档选集或未知的 `pdf.paperSections` 条目会在编译前失败。该目录中的 PDF 文件名由文档 ID 决定；绝对路径和路径穿越会被拒绝。不支持的数学命令会显式报错。HTML 的 `katexMacros` 不会定义 PDF 宏；图表区块在 PDF 输出中会保留其源码。

使用 `lumen types --outDir generated` 导出公开文档 ID、路由和数学对象 ID 的 TypeScript 联合类型。故意置空的语料库会生成 `never` 联合类型。这两个导出命令都会拒绝存在解析错误的输入，并通过 Lumen 的已校验发布器完整替换上一次的生成结果。编译失败时则会保留上一次的输出。请为每次导出使用专用目录，与静态站点的输出目录及其祖先或后代目录分开。

配置的源目录（默认为 `docs`）必须存在。它可以为空，包括仅在 `pagesDir` 中包含内容的站点；显式配置的 pages 目录也必须存在。缺失目录会被视为错误，而非空语料库。

## 运行隔离示例 {#run-an-isolated-example}

这段 JavaScript 代码片段运行在专用的浏览器 worker 中，底层采用无权限的
QuickJS 运行时。它无法访问网络、DOM、文件系统或宿主凭据。编辑该代码片段只会修改当前本地示例，不会调用任何 Omnitron 服务。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上方编辑器初始加载的是来自此 PDX 微件的字面量 `code` 值：

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

运行初始表达式将生成 `[2, 4, 6]`。修改乘数后再次运行。刷新页面即可重置该表达式。超时或无效表达式会显示在结果区域中；随后的运行将开启一次全新的执行。

需要嵌入自有交互式演练场（playground）的应用可以使用 `@omnitron-dev/lumen-ui` 提供的 `NetronPlayground`
和 `executeSandboxedCode`（支持 `mode: 'local' | 'server'`、
`execute`、`timeoutMs`、`readOnly`、`snapshot`、`onExecute`）。

## 阅读宽幅内容 {#reading-wide-content}

代码、表格、图表和 API 符号列表均保留各自的原生滚动行为。内部滚动条保持纤细，并在悬停或键盘聚焦时显现，同时不会改变页面布局。触控模式和高对比度模式下则会保留原生可见性。使用 Tab 键可将焦点移至代码块、表格或图表，随后使用方向键进行滚动；文件树则沿用现有的展开/折叠控件。即使没有客户端 JavaScript，静态 HTML 依然可以正常使用。

在 Markdown 表格中，短横线所在行用于分隔表头。在右侧添加冒号可将数值列右对齐，在两端同时添加冒号则可将列居中对齐。本手册已包含 Lumen 渲染器的修复，能够在 HTML 和 PDF 输出中保留这些对齐设置，其 Markdown 镜像版本也会保留原始对齐方式。你可以在[软件包列表](../reference/packages.md)中查看该表格。

## 验证结果 {#verify-the-result}

编写期间请运行 `lumen check`，随后构建并检查实际输出。解析器接受了某个微件，并不代表其注册的组件已成功加载；请务必在生产预览中进行实际操作验证。同时检查键盘焦点、窄视口以及深浅两种色彩主题下的表现。

## 编程式 AST 与 UI 入口点 {#programmatic-ast-and-ui}

自定义构建工具、编辑器以及交互式孤岛（island）可以直接使用底层的 AST 编译器和 UI 原语，无需通过外部进程调用 CLI：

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

`projectTextRange(input, leaf, rendered, space, range)` 可在两个方向（`'text'` → `'source'` 或 `'source'` → `'text'`）上映射从零开始的半开 UTF-16 范围（`LumenTextRange`）；它仅允许 CRLF/CR → LF 换行符规范化，每当位置信息缺失、文本发生转换、边界无效或边界拆分了 CRLF/代理对时，均会返回 `{ kind: 'unavailable', reason }`。

| 入口点 | 主要导出 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter` 以及 AST 类型守卫（`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`） |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS`（`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`） |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer`（在滚动过程中将键盘选中项和 `aria-activedescendant` 限制在可见行范围内）, `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## 另请参阅 {#see-also}

- [架构与验证边界](./architecture.md)
- [实用示例展示](./showcase.md)
- [使用场景](./use-cases.md)
- [本站点的构建方式](./this-site.md)
