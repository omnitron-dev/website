---
id: "zh/lumen/authoring"
slug: "/zh/docs/lumen/authoring"
title: "使用 Lumen 编写文档"
description: "编写包含链接、标签页、可运行示例、数学公式和图表的 Lumen 页面。"
locale: "zh"
canonicalId: "lumen/authoring"
canonicalSha256: "9970072231ae2dae"
---

# 使用 Lumen 编写文档 {#authoring-with-lumen}

确保文档作为静态 HTML 依然实用。仅在交互有助于读者查看结果时再添加交互孤岛（island）。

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

前导斜杠会将 `slug` 设为绝对站点路由；相对 slug 则从文档所在目录解析。`index.md` 使用其父目录路由。`id` 用于在语料库和侧边栏中标识文档，与公开路由相互独立。

当其他页面或外部读者需要依赖某个链接时，请使用显式标题 ID。重复的自动标题会自动加上唯一的数字后缀，而重复的显式 ID 则会被视为错误。

### Frontmatter 模式与访问投影 {#frontmatter-and-access}

`LumenFrontmatterSchema`（位于 `@omnitron-dev/lumen-ast`，硬性上限为 `MAX_DOCUMENT_BYTES` = `10 MiB` 和 `MAX_FRONTMATTER_BYTES` = `64 KiB`）用于校验 `id`、`title`、`description`、`status`、`version`、`tags`、`relations`（`dependsOn`、`proves`、`seeAlso`、`relatesTo`）、`access`（`'public' | 'internal' | 'confidential'`）、`sidebar_position`、`sidebar_label`、`paper`、`authors`、`abstract`、`keywords`、`hide_table_of_contents`、`slug`、`custom_edit_url` 以及 `locale`。

访问投影使用 `defaultDocRoleHierarchy`（`anonymous` `0` < `staff` `10` < `security_officer` `20` < `admin` `30`）和 `defaultRoleGrants`（`docs.read.public`、`docs.read.internal`、`docs.read.*`、`*`），遇到未识别的值时会按故障关闭（fail-closed）原则抛出 `FRONTMATTER_INVALID_ACCESS`。你也可以使用 `access` / `data-access` 属性限制单个标题或块——限制标题时，系统会在导出 HTML、搜索索引或 Markdown 之前剥离其整个章节及嵌套子章节。

## 单一源码，多端阅读 {#one-source-multiple-readers}

Lumen 支持六种内置提示框类型（`ADMONITION_KINDS`：`note`、`tip`、`warning`、`danger`、`info`、`caution`），使用 `:::<kind>{title="..."}` 语法：

:::note{title="保持契约清晰可见"}
将状态所有权、前置条件、失败行为和清理逻辑放在示例旁边。搜索索引和智能体导出看到的都是同一棵公开文档树。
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

Mermaid 图表使用真实的浏览器引擎进行渲染，包括其 ELK 布局。静态 HTML 中会保留可读的图表源码。客户端会注册 `MermaidDiagram`，并在该孤岛进入视口时加载引擎；无效的图表会显示错误信息并保留源码。共享辅助函数可从 `@omnitron-dev/lumen-ast/diagrams` 导入。它需要浏览器 DOM 才能进行 SVG 渲染；PDF 和 Markdown 导出目前会保留图表源码。包含标点符号的标签请用引号括起来，例如 `A["Infrastructure (Docker / bare-metal)"]`。Mermaid 转义代码使用 `#quot;` 或 `#40;`，不要添加 HTML 的 `&` 前缀。在窄屏设备上，可水平滚动图表或展开查看源码。

## 文件树 {#file-trees}

目录结构请使用内置的文件树块。文件名保持使用行内代码，说明文字则使用普通 Markdown。自 Lumen 0.4.8 起，包含子项的文件夹采用原生的、支持键盘访问的折叠/展开控件，并默认处于展开状态。

:::filetree{title="my-service/"}
- `src/` — 应用源码
  - `main.ts` — 入口文件
  - `modules/`
    - `users.module.ts` — 功能模块
- `package.json` — 依赖与命令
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

该块会渲染为静态 HTML。嵌套列表、文件名和注释在搜索、Markdown 和 PDF 导出中依然保持可读；文件不会伪装成链接。这是一项 Lumen 构建指令。Prism ResearchEditor 会将其作为不透明源码保留；独立的 ResearchDocument 阅读器则会将其报告为未知指令，而不会渲染成文件树。

## 选择性 React 孤岛 {#selective-react-islands}

PDX 组件（widget）用于声明字面量 props。站点的客户端入口通过 `LumenShell` 注册对应的 React 组件，共享门户运行时则会在声明的触发时机激活该组件。

```jsx
<ApiExplorer hydrate="load" />
```

本站的 [API 浏览器](../reference/api-index.mdx) 就是一个基于自动生成的公开导出清单运行的实际孤岛示例。文档的其余部分均由服务端渲染，无需 JavaScript 即可正常阅读。

支持的激活触发器包括 `load`、`idle`、`visible`、`interaction`，以及自定义 DOM 事件触发器（`on<event>`，例如 `onopen-inspector`，由 `setupEventTrigger` 提供支持）。Props 通过 `@omnitron-dev/lumen-ast/islands`（`MAX_ISLAND_PROPS_BYTES` = `256 KiB`，最大嵌套深度 `64` 层）跨越 SSR 与浏览器共享的严格 JSON 边界。不支持的值、循环引用以及超出大小限制的 props 会显式报错，而不会被静默转换为其他值。文档中的任意表达式不属于应用代码；请在受信任的客户端入口中导入并注册应用组件。

## 组件源码 {#component-source}

使用 `@omnitron-dev/lumen-ui/blocks` 中的 `ComponentExample`，可以将受信任的 React 预览与其具体实现模块并排展示：

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="版本要求"}
`ComponentExample` 及其原生源码展开面板（Source）和重置（Reset）控件自 Lumen 0.4.8 起提供。预览错误隔离、渐进式语法高亮以及 `@omnitron-dev/lumen-ast/highlight` 入口需要 Lumen 0.4.9 或更高版本。
:::

源码区域使用原生折叠控件，在水合完成前即可阅读。点击重置（Reset）会重新挂载预览组件，同时保持源码面板处于展开状态；客户端渲染错误会被限制在预览区域内，确保源码（Source）和重置（Reset）控件依然可用。复制控件会保留原始文本、注释和换行符。[Prism 组件目录](../frontend/prism/components.md) 也采用了相同的展示框架。

`CodeBlock` 会在源码进入视口时添加浅色和深色语法高亮颜色。它使用的是浏览器安全的 `@omnitron-dev/lumen-ast/highlight` 入口，该入口导出 `highlightCode` 和字面量 token 类型，并按需加载请求的语言语法。TypeScript 编译器和 Twoslash 不会打包进客户端 bundle。未知语言将保持纯文本显示；语法下载失败时，会在完整源码旁显示相应状态。

自 0.4.12 起，语法高亮不再受机器负载影响。词法分析使用确定性的输入预算：最多 2,500 行（对于更大的代码块，则取前 400 行）、每行最多 2,048 个字符，以及总计最多 131,072 个字符。分析会在超出预算的第一行之前停止，并将该行及后续所有源码保留为纯文本。复制操作始终会保留完整的原始源码和行尾符。

代码块还支持魔法行注释（位于 `@omnitron-dev/lumen-ast` 中的 `parseCodeDirectives`）：可在 `//`、`#` 或 `/* */` 注释中使用 `[!code highlight]`、`[!code ++]`（diff 新增）、`[!code --]`（diff 删除）以及 `[!code focus]`。

## 检查推断类型 {#inspect-inferred-types}

`typescript twoslash` 代码围栏会向真实的 TypeScript 语言服务请求分析。脱字符（`^?`）指向前一行中的对应符号：

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上方的类型标注是在本站构建期间自动生成的，而非手写的类型标签。分析过程在独立的虚拟文件中使用编译器自带的标准库，既不会执行代码，也不会导入本站点的 workspace 依赖。

## 数学文档 {#mathematical-documents}

行内公式（例如 $E = mc^2$）与块级公式均使用 KaTeX 渲染：

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

本站的客户端入口导入了 `@omnitron-dev/prism/components/research/styles.css`，因此 Vite 会将共享的数学样式表及其字体与其他本地资源一同打包发布，无需依赖任何字体 CDN。

### 形式化数学环境与智能交叉引用 {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` 支持十种形式化数学环境类型（`FORMAL_MATH_ENV_TYPES`：`axiom`、`definition`、`theorem`、`lemma`、`proposition`、`corollary`、`proof`、`remark`、`example`、`hypothesis`），支持属性 `id`、`title`、`status`（`MATH_STATUS_VALUES`：`verified`、`draft`、`axiom`、`deprecated`）、`dependsOn`、`proves`、`number`、`unnumbered`、`of`/`for` 和 `access`。`MathNumberingEngine`、`resolveProofLink`、`generateMathAnchor` 以及 `QED_SYMBOL` 驱动跨文档的自动编号和证明链接。

行内**智能交叉引用**（`@<domain>:<target>`，例如 `@thm:spectral-decomp` 或 `@api:CorpusGraph#resolveAnchor`）由 `parseSmartRef` 和 `splitTextWithSmartRefs`（`SMART_REF_PATTERN`）进行解析，并对照语料库图谱完成解析绑定。

对于论文排版，将 `pdf.paperSections` 设置为所需的文档 ID 或源文件路径，然后运行：

```bash
lumen pdf --outDir papers
```

该命令使用离线 Typst 编译器（来自 `@omnitron-dev/lumen-ast/typst` 的 `compileTypst(ast, options)`），为每个选中的公开文档生成一个 PDF。`PdfOptions` / `TypstOptions` 可配置 `paperSize`（默认 `'a4'`）、`title`、`author`、`date`、`lang`、`fonts`、`abstract`、自定义 `fontData`（最多 `16` 个文件 / `32 MiB`）、`timeoutMs`（默认 `30_000`，最大 `120_000`）以及 `signal`。内置离线字体包括 `NewCM10-*`、`NewCMMath-Regular.otf` 和 `DejaVuSansMono.ttf`；硬性限制将 Typst 源码上限设为 `2 MiB`，生成的 PDF 上限为 `64 MiB`，单个公式上限为 `32 KiB`，并发度上限为 `4` 个 worker。必须指定输出目录；若公开文档选择为空或存在未知的 `pdf.paperSections` 条目，将在编译前直接失败。文档 ID 决定了该输出目录内的 PDF 文件名，且系统会拒绝绝对路径和路径穿越。不支持的数学命令会显式报错。HTML 中的 `katexMacros` 不会定义 PDF 宏；图表块在 PDF 输出中会保留其源码。

使用 `lumen types --outDir generated` 可以导出公开文档 ID、路由和数学对象 ID 的 TypeScript 联合类型。刻意置空的语料库会生成 `never` 联合类型。这两个导出命令都会拒绝存在解析错误的文档，并通过 Lumen 的已验证发布器（verified publisher）完整替换先前生成的产物。若编译失败，则会保留先前的输出。请为每次导出使用专用目录，并与静态站点的输出目录及其祖先或子孙目录保持隔离。

配置的源目录（默认为 `docs`）必须存在。该目录可以为空，包括仅在 `pagesDir` 中包含内容的站点；显式配置的 pages 目录也必须存在。目录缺失会被视为错误，而非空语料库。

## 运行隔离示例 {#run-an-isolated-example}

这段 JavaScript 代码片段在专用的浏览器 Worker 中运行，使用的是无权限能力（capability-free）的 QuickJS 运行时。它无法访问网络、DOM、文件系统或宿主凭据。编辑该代码片段只会更改此本地示例，不会调用任何 Omnitron 服务。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上方的编辑器初始加载的是以下 PDX 组件中的字面量 `code` 值：

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

运行初始表达式会输出 `[2, 4, 6]`。修改乘数后可再次运行；重新加载页面即可重置表达式。超时或无效表达式会显示在结果区域中；后续运行将开启一次全新的执行。

需要嵌入自有交互式演练场（playground）的应用可以使用 `@omnitron-dev/lumen-ui` 提供的 `NetronPlayground` 和 `executeSandboxedCode`（支持 `mode: 'local' | 'server'`、`execute`、`timeoutMs`、`readOnly`、`snapshot`、`onExecute`）。

## 阅读超宽内容 {#reading-wide-content}

代码块、表格、图表和 API 符号列表各自保留原生滚动。内部滚动条保持纤细，仅在悬停或键盘聚焦时显示，且不会改变页面布局。触控和高对比度模式会保留原生滚动条可见性。按 Tab 键可将焦点移至代码块、表格或图表，随后使用方向键即可滚动；文件树则使用其现有的折叠/展开控件。即使没有客户端 JavaScript，静态 HTML 依然可以正常使用。

在 Markdown 表格中，短划线行用于标记列标题。在短划线末尾添加冒号可将数值列设为右对齐，在两端同时添加冒号则设为居中对齐。本手册包含 Lumen 渲染器的修复逻辑，可在 HTML 和 PDF 中保留这些对齐设置，其 Markdown 镜像也会保留原始对齐方式。你可以在[软件包列表](../reference/packages.md)中查看该表格的效果。

## 验证结果 {#verify-the-result}

在编写过程中请运行 `lumen check`，随后构建并检查实际输出。解析器能够接受某个组件并不代表其已注册的组件成功加载；请在生产预览环境中实际运行测试，并检查键盘焦点、窄屏视口以及浅色/深色两种主题的显示效果。

## 编程式 AST 与 UI 入口点 {#programmatic-ast-and-ui}

自定义构建工具、编辑器和交互式孤岛（interactive islands）可以直接使用底层的 AST 编译器和 UI 原语，无需通过子进程调用 CLI：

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

`projectTextRange(input, leaf, rendered, space, range)` 支持双向（`'text'` → `'source'` 或 `'source'` → `'text'`）映射从零开始的半开 UTF-16 范围（`LumenTextRange`），仅允许 CRLF/CR → LF 换行符规范化；当位置信息缺失、文本经过转换、边界无效或边界拆分了 CRLF/代理对（surrogate pair）时，返回 `{ kind: 'unavailable', reason }`。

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
- [可运行功能展示](./showcase.md)
- [使用场景](./use-cases.md)
- [本站构建方式](./this-site.md)
