---
id: "zh/lumen/architecture"
slug: "/zh/docs/lumen/architecture"
title: "Lumen 架构"
description: "追踪文档从解析、访问投影、静态渲染、本地搜索到浏览器激活的完整流程。"
locale: "zh"
canonicalId: "lumen/architecture"
canonicalSha256: "ae98326d8e231679"
---

# Lumen 架构 {#lumen-architecture}

Lumen 将文档语义、发布与浏览器行为分离开来。编译器生成带类型的语法树；语料库分配文档标识并解析引用；发布器为选定的受众输出产物。随后，受信任的 React 组件使选定区域具备交互能力。这种分离让同一份文档可以同时供给网页、Markdown 客户端、搜索索引或 PDF 使用，而无需将源文件当作应用模块处理。

## 探索流水线 {#explore-the-pipeline}

在这个可运行的 Prism 示例中选择一个阶段。解析、链接解析、验证、投影和发布面板展示了针对一个小型虚构语料库、从已安装的 Lumen API 捕获的结果。**激活（Activate）**阶段包含真实的 React 状态更新。选择阶段本身不会重新构建站点或启动服务。

<PrismExample example="lumen-pipeline" hydrate="visible" locale="zh" />

**验证（Verify）**阶段将有效链接与缺失目标进行对比；**投影（Project）**展示了为什么在发布前移除受限内容不同于在浏览器中隐藏它。**渲染（Render）**让你可以检查 HTML、Markdown、搜索记录和智能体索引。源码面板展示了此处使用的示例组件。

## 追踪文档流转 {#follow-a-document}

| 阶段 | 输入 | 输出 | 运行环境 |
| --- | --- | --- | --- |
| 解析（Parse） | Markdown/PDX 与 frontmatter | `LumenDocumentAst`、位置信息及诊断信息 | 构建过程；解析 API 也可独立使用 |
| 组装（Assemble） | 已解析文档与路由配置 | 包含 ID、路由、锚点及已声明关系的 `CorpusGraph` | 构建过程 |
| 验证（Verify） | 关系图、文档树与选定门控 | 带错误或警告的具名结果 | CLI 或你的自有集成 |
| 投影（Project） | 语料库及受众角色 | 允许访问的文档与章节，以及派生元数据 | 公开渲染、索引与导出之前 |
| 发布（Publish） | 投影后的文档、受信任布局与孤岛（island）注册表 | HTML、打包资源、Pagefind 文件、Markdown 镜像及智能体导出 | 构建过程 |
| 激活（Activate） | 已发布的 HTML、孤岛描述符与客户端注册表 | `LumenShell` 下的交互式组件 | 读者浏览器 |

这些阶段描述的是职责划分，并不意味着每条命令都会运行所有门控。[验证对照表](#what-checks-prove)解释了这一区别。浏览器激活既不会重新解析整个源语料库，也不会启动 Titan 服务。

## 文档即数据；组件即受信任代码 {#a-document-is-data-a-component-is-trusted-code}

公共入口 `@omnitron-dev/lumen-ast` 导出了 `parseDocument`、`parseDocumentSync`、带类型的节点以及转换工具。解析器接受 Markdown、受支持的指令和字面量 PDX 小部件。它不会执行文档文本中的 MDX 导入、任意 JavaScript 表达式或事件处理表达式。

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

小部件会指定站点受信任注册表中的某个组件名称，并传入可序列化的数据。构建过程需要该组件来生成有效的初始预览；浏览器则需要对应的注册项来附加交互行为。缺失注册属于集成错误，而不会根据名称推断出新组件。

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` 是本网站对 Lumen UI 的 `ComponentExample`（`@omnitron-dev/lumen-ui/blocks`）的封装；它并不是每个项目中都可用的 Lumen 内置标签。其源码和预览来自同一个示例模块。有关注册和源码展示的详细信息，请参阅[内容编写](./authoring.md)。

## 关系图连接文档 {#the-graph-connects-documents}

`CorpusGraph` 存储文档 ID、源路径、输出路由、标题锚点、数学对象及各类关系。链接可以通过该关系图进行解析，而不必仅依赖文件名。显式依赖边会参与依赖排序；普通导航链接则允许形成环。

`lumen types --outDir generated` 会发布公开文档 ID、路由及数学对象 ID 的联合类型。应用程序可以在需要编译期标识符检查的地方使用这些声明。这并不会自动为应用代码中的每条 Markdown 链接或每个任意字符串赋予类型。

## 检查能证明什么 {#what-checks-prove}

| 检查项 | 已实现的验证依据 | 局限性 |
| --- | --- | --- |
| 解析与路由组装 | 语法诊断；拒绝重复的 ID/路由及无效路由 | 语法有效的文档仍可能包含错误的表述 |
| `linksGate` 与 `anchorsGate` | 语料库内的内部目标和锚点片段能够正确解析 | 外部 URL 和部署后的 HTTP 行为需要单独检查 |
| `codeDefaultsGate` | 将选定的文档默认值与受支持的 TypeScript 声明（包括显式引用的源文件）进行比对 | 无法推断每一个运行时默认值或配置分支 |
| `undocumentedExportsGate` | 将已声明的符号及选定的源码导出与文档依据进行匹配 | 仅提及符号并不代表完成了行为覆盖 |
| `codeExamplesGate` | 拒绝空的顶层代码块 | 不会编译或执行示例 |
| `mathKernelGate` | 数学依赖/引用完整性、环路检查及过期译文诊断 | 它不是证明辅助工具，也不是定理验证器 |
| `typescript twoslash` 代码围栏 | 结合打包的标准库对该围栏执行 TypeScript 语言服务分析 | 不会执行示例，也不会解析本网站的工作区依赖 |

`lumen check` 会运行内置门控集以及已配置的自定义门控；`--gates` 用于选择子集。`lumen build` 会执行解析/路由检查、已配置的链接/锚点检查以及自定义门控。它不会隐式运行完整的 `check` 套件。当遇到此类错误必须中止发布时，请将失效链接和锚点配置为 `throw`。

本仓库添加了源码、导入、路由和浏览器检查，以覆盖其自身的承诺。这些脚本属于网站集成部分，并非新建 Lumen 项目会自动继承的能力。失败时应当指明其依据：解析错误、未解析的锚点、无效导入、不可访问的控件或不准确的文本表述。

## 一次公开投影，多种输出 {#one-public-projection-several-outputs}

默认受众为匿名用户。`projectDocumentAst`、`projectCorpusDocument` 和 `projectCorpus` 会在派生公开输出之前应用访问规则，根据可见标题重建 `headers`，并从第一个可见标题（或文档 ID）重新推导推断标题，从而确保受限章节永远不会泄露到 `<title>`、`og:title`、`llms.txt` 或 `llms-full.txt` 中。投影后的文档树为 HTML、搜索文本、Markdown 镜像以及智能体导出（包括配置了 `llmsFull: { mode: 'split', maxBytes }` 时按语言拆分的 `llms-full/<locale>/NNNN.txt` 分片）提供内容。公开导航和布局数据必须使用同一份投影后的语料库。

静态产物在请求时没有身份校验。任何拿到特权构建产物的人都可以读取其中的文件，包括搜索分片和 Markdown 导出。请将公开产物与特权产物置于各自独立的发布边界中，并检查所有输出格式。隐藏导航项并不是访问策略。

Pagefind 会在构建期间创建本地索引。浏览器从站点主机获取其已发布的模块和分片；常规查询不需要搜索 SaaS 或 Titan 端点。你的托管日志、自定义孤岛、统计分析以及其他搜索提供商仍属于独立的隐私决策。Pagefind 会按每篇文档的规范语言环境（仅在未指定时回退到配置的默认值）建立索引，输出按语言环境划分的标题索引（`lumen-titles.<tag>.<hash>.json`），并且——当日语 ICU 支持检测到明确边界时——输出经过验证的日语分词表（`lumen-segments.ja.<hash>.json`），按需加载并执行摘要校验。Worker 和内联搜索客户端均使用 `pagefind-entry.json` 的 SHA-256 作为元数据缓存标签，单次文件传输允许 15 秒空闲超时 / 90 秒总超时，并在遇到瞬态网络/408/429/5xx 错误时执行一次绕过缓存的重试；请将整个 `pagefind/` 目录一并部署，并显式验证输出的语言索引。

对于托管在 `/manual/` 下的手册，请将自定义的 `LumenSearchDialog` 指向 `/manual/pagefind/pagefind.js`。Lumen 0.4.13 会相对于索引存储路由，并交由 Pagefind 解析部署前缀。其公开的 `buildSearchIndex` 条目包含完整的站点路径并遵循 `trailingSlash` 设置。`LumenSearchDialog` 还接受 `describeResult`（与 `resolveSearchSelection` 配对使用），以便在不发起额外网络请求的情况下根据清单验证已发布章节的锚点，并在缺少译文时识别可用章节的 `contentLocale`。

## 静态 HTML 与选择性 React 激活 {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` 导出了 `LumenShell`、孤岛（island）运行时原语、导航和搜索组件。各个孤岛共享外壳（shell）的 React provider 上下文。它们的 `load`、`idle`、`visible`、`interaction` 或自定义 `on<event>` 触发器用于控制激活时机（props 会跨越严格的 JSON 边界，上限为 `MAX_ISLAND_PROPS_BYTES` = `256 KiB` 以及 `64` 层嵌套）。运行时会保留服务端预览，直到其替换内容完成提交；在延迟代码加载期间，源 HTML 仍保持可用。在预览交接期间，`replacePreview` 会检查替换后的焦点目标或其任意祖先元素是否处于禁用、隐藏、惰性（inert）或 `aria-hidden="true"` 状态，当替换内容对辅助技术隐藏时，会将焦点保留在预览控件上。

本手册为其页眉、搜索和示例提供了一个全站范围的客户端。对于使用默认布局和客户端的项目，Lumen 会在包含文档标签页、图表或小组件的页面上加载该客户端。如果手册中唯一的控件是 `:::tabs` 组，它会获得键盘导航支持，而同一构建中的纯 Markdown 页面则无需任何客户端脚本。所有面板在激活前都保持可读状态。在标签页水合（hydration）期间，已包含键盘焦点的面板会优先于 URL 片段并向匹配的 `syncKey` 组传播其值，同时 `LumenShell` 会推迟折叠静态标签页面板，直到文档中任意位置处于活动状态的指针按压操作结束，从而防止标签页组下方的链接在点击过程中发生位置偏移。

孤岛并非安全沙箱。其受信任的组件代码拥有与客户端应用相同的常规能力。隔离的 QuickJS 演练场是另一种具有不同边界的执行机制。切勿将孤岛的延迟加载用作访问限制。

Mermaid 也是一项独立的浏览器工作负载：其实际引擎会在激活后将图表源码转换为 SVG。在没有 JavaScript 的情况下，读者仍会保留源码回退内容。语法高亮、显式请求的 Twoslash 分析以及 KaTeX HTML 排版可以在构建期间完成。这些操作的开销各不相同，不应笼统地声称所有特性都是静态的。

### 渲染大型文档语料库 {#rendering-a-large-corpus}

从 Lumen 0.4.13 起，渲染器默认每次并行处理 4 篇文档。在 `lumen.config.ts` 中设置 `renderConcurrency` 可以指定其他正整数。每个页面的 30 秒超时期限从其开始渲染时算起。如果某个页面失败，Lumen 会取消当前活动的渲染任务并保留上一个已发布的代次（generation）。即使后续页面先完成渲染，路由和清单条目依然遵循语料库顺序。渲染器会在页面之间让出执行权，以便挂起的 React 预览能够在并行构建期间完成加载。对于使用单一不可变 Prism 标识的静态构建，`externalSsrStyles: true`、`cacheSsrThemes: true`（由 `@omnitron-dev/prism/core` 中的 `createPrismSsrThemeScope()` 提供支持）、`singleClientStylesheet: true` 和 `compactCodeLines: true` 会在跨页面间对公共 CSS 和代码行包装器进行去重。当 `externalSsrStyles: true` 启用时，客户端构建会将 SSR 样式交接引导代码及其静态导入保留在初始块（`$initial`）中，从而确保在共享客户端缓存初始化之前先采用服务端渲染的样式，同时懒加载交互式示例继续按需拆分。无论并发渲染的完成顺序如何，`.lumen-generation.json` 中已发布的代次证明都会对清单路径进行确定性排序。编程式调用方会将语料库加载、校验和渲染包裹在 `withLumenProject(root, async ({ config, build }) => { ... })` 中。
[静态渲染器](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/lumen/src/ssg/ssg-engine.ts)

## 格式与运行时入口 {#formats-and-runtime-entry-points}

| 需求 | 公共入口或命令 | 集成边界 |
| --- | --- | --- |
| 解析或转换文档 | `@omnitron-dev/lumen-ast` | 类型化语法树与输出转换 |
| 浏览器高亮或图表 | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | 按需加载特定浏览器功能；避免宽泛的面向服务端的导入 |
| 静态项目 | `@omnitron-dev/lumen`, `lumen check/build/serve` | 构建配置、语料库、布局与部署 |
| 共享 UI 与孤岛 | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | 显式注册组件与客户端行为 |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | 仅限 Node 的离线 Typst 工作线程；所选文档章节与字体 |
| 本地智能体访问 | `lumen mcp --stdio` | 匿名本地语料库投影；仅限 Node 的 MCP 契约 |
| 经身份认证的实时文档 | `@omnitron-dev/titan-lumen` | 宿主应用、已准入的 Netron 身份、持久化与策略 |

PDF 导出使用内置字体和内存源码的真实 Typst 编译器。它不执行包注册表查询或宿主机字体查找。遇到不支持的数学公式或缺失字形时会失败；图表在该输出中会保留源码。它是一种文档导出，而非站点 React 布局的截图。

Titan-Lumen 暴露了 `LumenService`、其模块工厂、访问过滤、具备修订感知能力的实时编辑以及 `LumenMcpAdapter`（参见 [Titan-Lumen 模块指南](../titan/modules/lumen.mdx)）。角色来源于已准入的 Netron 调用。HTTP MCP 适配器通过宿主现有的 Netron 处理器进行委托；它不会另行建立认证栈或监听器。本地文件搜索与静态 Pagefind 搜索相互独立。可选配置的知识库会增加一层额外的检索依赖。当前的服务端搜索接受 `locale` 选项，但不会将其应用于任一数据源；请勿将该选项用作强制性的语言过滤器。要修复这一问题，需要引入一个在结果数量限制生效之前应用的共享过滤契约，包括对知识库检索的处理。

## 复现演练 {#reproduce-the-walkthrough}

在本网站仓库中，`.xec/tasks/lumen-example.js` 中的 Xec 任务会使用公共包导出构建一个临时的双文档语料库。它会运行真实的解析器、图谱、链接/锚点门控、受众投影、序列化器以及 Pagefind 构建器，随后将结果捕获至 `src/data/lumen-pipeline.json`。

在网站仓库根目录完成冻结依赖安装后：

```bash
pnpm exec xec run check-lumen-example
```

该检查会将捕获的结果与已安装的 SDK 进行比对，其中包括一个故意设置的失效链接以及从公开输出中省略的示例团队备注。常规的 `pnpm build` 已包含此检查。使用 `pnpm exec xec run update-lumen-example` 可重新生成测试固件以供审阅。这只是网站的演示检查，并非额外的 Lumen 内置命令。完整的静态站点仍需进行自身的构建与浏览器验证。

## 审阅实现 {#review-the-implementation}

主要源码边界包括 `packages/lumen-ast/src/compiler`、`packages/lumen/src/corpus`、`packages/lumen/src/gates`、`packages/lumen/src/ssg`、`packages/lumen/src/search`、`packages/lumen-ui/src/hydration` 和 `packages/titan-lumen/src`。包清单定义了哪些入口属于公共入口。对于所依赖的行为，请阅读其实现与测试；导出的类型名称和历史审计报告本身并不能保证该行为的存在。

## 另请参阅 {#see-also}

- [使用场景与部署职责](./use-cases.md)
- [工程对比](./comparison.md)
- [实用示例展示](./showcase.md)
- [编写与导出命令](./authoring.md)
- [本网站的实现](./this-site.md)
