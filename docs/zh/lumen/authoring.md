---
id: "zh/lumen/authoring"
slug: "/zh/docs/lumen/authoring"
title: "使用 Lumen 编写文档"
description: "编写包含链接、选项卡、可运行示例、数学公式和图表的 Lumen 页面。"
locale: "zh"
canonicalId: "lumen/authoring"
canonicalSha256: "29e39ba6d4d8916a"
---

# 使用 Lumen 编写文档 {#authoring-with-lumen}

确保文档作为静态 HTML 同样实用。在交互有助于读者查看结果的位置添加孤岛组件。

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

前导斜杠会将 `slug` 设为站点的绝对路由。相对 slug 会基于文档所在目录进行解析。`index.md` 使用其父级路由。`id` 用于在语料库和侧边栏中命名该文档；它与公开路由相互独立。

当其他页面或外部读者需要依赖某个链接时，请使用显式标题 ID。重复的自动生成标题会获得唯一的数字后缀，而重复的显式 ID 则会报错。

### Frontmatter 模式与访问权限投影 {#frontmatter-and-access}

`LumenFrontmatterSchema`（位于 `@omnitron-dev/lumen-ast`，硬性上限为 `MAX_DOCUMENT_BYTES` = `10 MiB` 和 `MAX_FRONTMATTER_BYTES` = `64 KiB`）用于校验 `id`、`title`、`description`、`status`、`version`、`tags`、`relations`（`dependsOn`、`proves`、`seeAlso`、`relatesTo`）、`access`（`'public' | 'internal' | 'confidential'`）、`sidebar_position`、`sidebar_label`、`paper`、`authors`、`abstract`、`keywords`、`hide_table_of_contents`、`slug` 和 `custom_edit_url`（配合 `.passthrough()`，使 `locale` 等额外键能够透传给语料库加载器）。

访问权限投影使用 `defaultDocRoleHierarchy`（`anonymous` `0` < `staff` `10` < `security_officer` `20` < `admin` `30`）和 `defaultRoleGrants`（`docs.read.public`、`docs.read.internal`、`docs.read.*`、`*`），遇到无法识别的值时会以默认拒绝（fail-closed）策略抛出 `FRONTMATTER_INVALID_ACCESS`。你也可以通过 `access` / `data-access` 属性限制单个标题或块级内容——限制标题会在导出 HTML、搜索索引或 Markdown 之前移除其整个章节及嵌套子章节。

## 单一来源，多种阅读器 {#one-source-multiple-readers}

Lumen 支持六种内置提示框类型（`ADMONITION_KINDS`：`note`、`tip`、`warning`、`danger`、`info`、`caution`），使用 `:::<kind>{title="..."}` 语法：

:::note{title="保持契约可见"}
在示例旁边说明所有权、前置条件、失败行为和清理逻辑。搜索与智能体导出会看到相同的公开文档树。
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

展开绘图下方的 **图表源码（Diagram source）** 即可查看其 Mermaid 输入。它与浏览器实际渲染的输入完全相同。

Mermaid 图表使用真实的浏览器引擎进行渲染，包括其 ELK 布局。静态 HTML 中保留了可读的图表源码。客户端会注册 `MermaidDiagram`，并在孤岛组件进入可视区域时加载引擎；无效图表会显示错误信息并保留源码。共享辅助函数可从 `@omnitron-dev/lumen-ast/diagrams` 导入。SVG 渲染需要浏览器 DOM 环境；PDF 和 Markdown 导出目前会保留图表源码。包含标点符号的节点标签请放在引号中，例如 `A["Infrastructure (Docker / bare-metal)"]`。Mermaid 转义代码使用 `#quot;` 或 `#40;`，不要添加 HTML 的 `&` 前缀。在窄屏设备上，可以水平滚动查看图表或展开其源码。

## 文件树 {#file-trees}

使用内置的文件树块来展示目录结构。文件名请使用行内代码，描述文字则使用普通 Markdown。自 Lumen 0.4.8 起，包含子项的文件夹使用原生可键盘访问的展开/折叠控件，且默认处于展开状态。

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

该区块会渲染为静态 HTML。嵌套列表、文件名和注释在搜索、Markdown 和 PDF 导出中均保持可读；文件不会伪装成链接。这是一条 Lumen 构建指令。Prism ResearchEditor 会将其保留为不透明源码；独立的 ResearchDocument 阅读器会报告未知指令，而不会将其渲染为文件树。

## 选择性 React 孤岛 {#selective-react-islands}

PDX 小部件声明字面量 props。站点的客户端入口会向 `LumenShell` 注册其 React 组件；共享的门户运行时会在声明的触发时机激活该组件。

```jsx
<ApiExplorer hydrate="load" />
```

本站点的 [API 浏览器](../reference/api-index.mdx) 就是一个可实际运行的孤岛组件，由自动生成的公开导出清单提供数据支持。文档的其余部分仍由服务端渲染，无需 JavaScript 即可阅读。

支持的激活触发器包括 `load`、`idle`、`visible`、`interaction`，以及自定义 DOM 事件触发器（`on<event>`，例如 `onopen-inspector`，由 `setupEventTrigger` 提供支持）。
Props 会通过 `@omnitron-dev/lumen-ast/islands` 跨越 SSR 与浏览器共享的严格 JSON 边界（`MAX_ISLAND_PROPS_BYTES` = `256 KiB`，最大嵌套深度 `64` 层）。不支持的值、循环引用以及超出大小限制的 props 会显式报错失败，而不会被静默转换为其他值。文档中的任意表达式不属于应用代码。请在受信任的客户端入口中导入并注册应用组件。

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
`ComponentExample` 及其原生源码展开（Source）与重置（Reset）控件自 Lumen 0.4.8 起可用。预览错误隔离、渐进式语法高亮以及 `@omnitron-dev/lumen-ast/highlight` 入口需要 Lumen 0.4.9 或更高版本。
:::

源码区（Source）使用原生展开控件，在水合（hydration）完成前即可阅读。重置（Reset）会在保持源码展开的同时重新挂载预览；客户端渲染错误会被限制在预览区内，因此源码区和重置控件依然可用。复制控件会完整保留原始文本、注释和换行符。[Prism 组件目录](../frontend/prism/components.md)也采用了相同的展示框架。

`CodeBlock` 会在源码进入可视区域时添加浅色与深色语法高亮配色。它使用浏览器安全的 `@omnitron-dev/lumen-ast/highlight` 入口，该入口导出 `highlightCode(code, language?, { signal? })` 与字面量词法单元类型，并按需加载所请求的语言语法。传入 `AbortSignal` 可在多个调用方之间共享语法下载，同时在页面导航或 prop 变更导致当前代码块过期时跳过词法分析（`CodeBlock` 会自动传入作用域绑定到 effect 的信号）。TypeScript 编译器和 Twoslash 不会打包进客户端构建产物。未知语言将保持纯文本显示；语法下载失败时，会在完整源码旁显示相应状态。

自 0.4.12 起，语法高亮颜色不再受机器负载影响。词法分析采用确定性输入预算：最多 2,500 行（对于更大的代码块则取前 400 行）、每行最多 2,048 个字符，总计最多 131,072 个字符。分析会在超出预算的第一行之前停止，并将该行及之后的所有源码保留为单个纯文本节点，精确维持原有的 UTF-16 代码单元以及 `\n`/`\r\n`/`\r` 换行符。复制操作始终保留完整的原始源码和换行符。`LumenShell` 的复制控件控制器（`DocumentCode`）通过 `WeakMap` 增量追踪宿主归属关系（无关的 DOM 移除不会触发代码块重新扫描），在 `contenteditable="true"` 区域内隐藏复制控件并在可编辑模式结束时恢复，并在 `<pre>` 被替换或移入 `.lumen-doc` 时干净地更新复制目标。

代码块还支持魔法行注释（位于 `@omnitron-dev/lumen-ast` 的 `parseCodeDirectives`）：可在 `//`、`#` 或 `/* */` 注释中使用 `[!code highlight]`、`[!code ++]`（差异新增）、`[!code --]`（差异移除）和 `[!code focus]`。

## 检查推断类型 {#inspect-inferred-types}

使用 `typescript twoslash` 代码围栏可向真实的 TypeScript 语言服务请求类型分析。脱字符指向前一行中的符号：

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上方的注解是在本站点构建期间自动生成的，而非手写的类型标签。分析过程在独立的虚拟文件中使用编译器内置的标准库；它不会执行代码，也不会导入本网站的工作区依赖。

## 数学文档 {#mathematical-documents}

行内数学公式（例如 $E = mc^2$）和独立成行的展示公式均使用 KaTeX 渲染：

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

本站点的客户端入口导入了 `@omnitron-dev/prism/components/research/styles.css`，因此 Vite 会将共享的数学样式表及其字体与其他本地资源一同发布，无需依赖字体 CDN。

### 形式化数学环境与智能交叉引用 {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` 支持十种形式化数学环境类型（`FORMAL_MATH_ENV_TYPES`：`axiom`、`definition`、`theorem`、`lemma`、`proposition`、`corollary`、`proof`、`remark`、`example`、`hypothesis`），支持属性 `id`、`title`、`status`（`MATH_STATUS_VALUES`：`verified`、`draft`、`axiom`、`deprecated`）、`dependsOn`、`proves`、`number`、`unnumbered`、`of`/`for` 和 `access`。`MathNumberingEngine`、`resolveProofLink`、`generateMathAnchor` 和 `QED_SYMBOL` 负责驱动跨文档的自动编号与证明链接。

行内**智能交叉引用**（`@<domain>:<target>`，例如 `@thm:spectral-decomp` 或 `@api:CorpusGraph#resolveAnchor`）由 `parseSmartRef` 和 `splitTextWithSmartRefs`（`SMART_REF_PATTERN`）解析，并基于语料库图谱进行定位解析。

若要生成论文，请将 `pdf.paperSections` 设置为所需的文档 ID 或源路径，然后运行：

```bash
lumen pdf --outDir papers
```

该命令会使用离线 Typst 编译器（来自 `@omnitron-dev/lumen-ast/typst` 的 `compileTypst(ast, options)`）为每个选定的公开文档生成一个 PDF 文件。`PdfOptions` / `TypstOptions` 可配置 `paperSize`（默认为 `'a4'`）、`title`、`author`、`date`、`lang`、`fonts`、`abstract`、自定义 `fontData`（最多 `16` 个文件 / `32 MiB`）、`timeoutMs`（默认 `30_000`，上限 `120_000`）和 `signal`。内置的离线字体包括 `NewCM10-*`、`NewCMMath-Regular.otf` 和 `DejaVuSansMono.ttf`；硬性限制将 Typst 源码上限设为 `2 MiB`、输出 PDF 上限设为 `64 MiB`、单个公式上限设为 `32 KiB`、并发上限设为 `4` 个工作线程。输出目录为必填项；若公开文档选择为空或 `pdf.paperSections` 中包含未知条目，则在编译前即报错失败。该目录中的 PDF 文件名由文档 ID 决定；绝对路径与路径穿越均会被拒绝。不支持的数学命令会显式报错。HTML 的 `katexMacros` 不会定义 PDF 宏；图表块在 PDF 输出中保留其源码。

使用 `lumen types --outDir generated` 可导出包含公开文档 ID、路由和数学对象 ID 的 TypeScript 联合类型。刻意置空的语料库会生成 `never` 联合类型。这两个导出命令都会拒绝解析错误，并通过 Lumen 的已验证发布器完整替换上一次生成的结果。若编译失败，则会保留上一次的输出。请为每次导出使用专用目录，并与静态站点输出目录及其祖先或子目录保持隔离。

配置的源目录（默认为 `docs`）必须存在。它可以为空，包括仅在 `pagesDir` 中包含内容的站点；显式配置的页面目录也必须存在。缺失目录会被视为错误，而非空语料库。

## 运行隔离示例 {#run-an-isolated-example}

此 JavaScript 代码片段运行在专用的浏览器 Worker 中，采用无权限（capability-free）的 QuickJS 运行时。它无法访问网络、DOM、文件系统或宿主凭据。编辑该代码片段仅会修改此本地示例，不会调用任何 Omnitron 服务。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上方编辑器初始加载的正是来自以下 PDX 小部件的 `code` 字面量值：

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

运行初始表达式将生成 `[2, 4, 6]`。更改乘数后可再次运行。刷新页面即可重置表达式。超时或无效表达式会显示在结果区域中；随后的运行将启动一次全新的执行。

需要嵌入自有交互式演练场（playground）的应用可以使用 `@omnitron-dev/lumen-ui` 中的 `NetronPlayground` 和 `executeSandboxedCode`（支持 `mode: 'local' | 'server'`、`execute`、`timeoutMs`、`readOnly`、`snapshot`、`onExecute`）。

## 阅读宽幅内容 {#reading-wide-content}

代码块、表格、图表和 API 符号列表均保留各自的原生滚动行为。内部滚动条保持纤细，并在悬停或获得键盘焦点时显示，不会改变页面布局。触控模式和高对比度模式下会保留原生可见性。使用 Tab 键导航至代码块、表格或图表，再使用方向键进行滚动；文件树则使用其现有的展开与折叠控件。即使没有客户端 JavaScript，静态 HTML 依然可以正常使用。

在 Markdown 表格中，短横线分隔行用于标识列标题。在末尾添加冒号可将数值列右对齐，在两端添加冒号则可将其居中对齐。本手册已包含 Lumen 渲染器修复，可在 HTML 和 PDF 中保留这些对齐设置，其 Markdown 镜像也会保留原始对齐方式。你可以在[包列表](../reference/packages.md)中查看该表格示例。

## 验证结果 {#verify-the-result}

编写文档时请运行 `lumen check`，然后构建并检查实际输出结果。解析器接受了某个微件，并不代表其注册的组件已成功加载；请在生产预览环境中实际测试它。同时检查键盘焦点、窄视口以及深浅两种色彩主题下的表现。

## 编程式 AST 与 UI 入口点 {#programmatic-ast-and-ui}

自定义构建工具、编辑器和交互式孤岛（island）可以直接调用底层的 AST 编译器和 UI 原语，而无需通过子进程调用 CLI：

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

`projectTextRange(input, leaf, rendered, space, range)` 用于在两个方向（`'text'` → `'source'` 或 `'source'` → `'text'`）之间映射从零开始的半开 UTF-16 文本范围（`LumenTextRange`），仅允许 CRLF/CR → LF 换行符规范化；当位置信息缺失、文本经过转换、边界无效，或者边界拆分了 CRLF 或代理对（surrogate pair）时，将返回 `{ kind: 'unavailable', reason }`。

| 入口点 | 主要导出 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`，以及 AST 类型守卫（`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`） |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer`, `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## 另请参阅 {#see-also}

- [架构与验证边界](./architecture.md)
- [功能展示](./showcase.md)
- [使用场景](./use-cases.md)
- [本站构建方式](./this-site.md)
