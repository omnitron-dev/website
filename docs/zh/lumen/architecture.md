---
id: "zh/lumen/architecture"
slug: "/zh/docs/lumen/architecture"
title: "Lumen 架构"
description: "追踪文档经过解析、访问投影、静态渲染、本地搜索与浏览器激活的完整流程。"
locale: "zh"
canonicalId: "lumen/architecture"
canonicalSha256: "01b731f28150644a"
---

# Lumen 架构 {#lumen-architecture}

Lumen 将文档语义、发布产物与浏览器行为分离开来。编译器生成类型化的语法树；语料库分配文档标识并解析引用；发布器输出面向选定受众的构建产物。随后，受信任的 React 组件使指定区域具备交互能力。这种分离让同一份文档既能供给网页、Markdown 客户端、搜索索引，也能输出为 PDF，而无需将源文件当作应用模块来对待。

## 探索流水线 {#explore-the-pipeline}

在这个可运行的 Prism 示例中选择一个阶段。解析、链接解析、验证、投影和发布面板会展示通过已安装的 Lumen API 对一个小型虚构语料库捕获的结果。**激活（Activate）** 阶段包含真实的 React 状态更新。选择阶段本身不会重新构建站点或启动服务。

<PrismExample example="lumen-pipeline" hydrate="visible" locale="zh" />

**验证（Verify）** 阶段对比了有效链接与缺失目标；**投影（Project）** 展示了为什么在发布前移除受限内容与在浏览器中隐藏它截然不同。**渲染（Render）** 允许你查看 HTML、Markdown、搜索记录以及智能体索引。源码面板展示了此处使用的示例组件。

## 追踪文档的处理流程 {#follow-a-document}

| 阶段 | 输入 | 输出 | 运行环境 |
| --- | --- | --- | --- |
| 解析 | Markdown/PDX 与 frontmatter | `LumenDocumentAst`、位置信息与诊断信息 | 构建过程；解析 API 也可独立使用 |
| 组装 | 已解析文档与路由配置 | 包含 ID、路由、锚点与已声明关系的 `CorpusGraph` | 构建过程 |
| 验证 | 图谱、文档树与选定的校验门（gate） | 带有错误或警告的具名结果 | CLI 或自定义集成 |
| 投影 | 语料库与受众角色 | 允许访问的文档与章节，以及派生元数据 | 公开渲染、建立索引与导出之前 |
| 发布 | 投影后的文档、受信任布局与群岛注册表 | HTML、打包资源、Pagefind 文件、Markdown 镜像与智能体导出产物 | 构建过程 |
| 激活 | 已发布的 HTML、群岛描述符与客户端注册表 | `LumenShell` 下的交互式组件 | 读者浏览器 |

这些阶段描述的是职责划分，并不意味着每条命令都会运行全部校验门。[验证对照表](#what-checks-prove)解释了这一区别。浏览器激活既不会重新解析整个源语料库，也不会启动 Titan 服务。

## 文档即数据；组件即受信任代码 {#a-document-is-data-a-component-is-trusted-code}

公开入口 `@omnitron-dev/lumen-ast` 导出了 `parseDocument`、`parseDocumentSync`、类型化节点以及转换工具。解析器接受 Markdown、受支持的指令（directive）以及字面量 PDX 微件（widget）。它不会从文档文本中执行 MDX 导入、任意 JavaScript 表达式或事件处理器表达式。

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

微件会指定站点受信任注册表中的一个组件名称，并传入可序列化的数据。构建过程需要该组件来生成有价值的初始预览；浏览器则需要相应的注册项来附加交互行为。缺失注册项属于集成错误，系统不会根据名称推断出新组件。

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` 是本网站对 Prism 中 `ComponentExample` 的封装；它并不是每个项目中都内置可用的 Lumen 标签。其源码和预览均来自同一个示例模块。有关注册与源码展示的详情，请参阅[编写文档](./authoring.md)。

## 图谱连接文档 {#the-graph-connects-documents}

`CorpusGraph` 存储文档 ID、源路径、输出路由、标题锚点、数学对象及其相互关系。链接可以通过图谱进行解析，而无需仅依赖文件名。显式依赖边会参与依赖排序；普通导航链接则可以形成环路。

`lumen types --outDir generated` 会发布公开文档 ID、路由以及数学对象 ID 的联合类型。应用程序可以在需要编译期标识符检查的位置使用这些声明。这并不会自动为应用代码中的每一个 Markdown 链接或任意字符串添加类型约束。

## 各类检查能证明什么 {#what-checks-prove}

| 检查项 | 已实现的验证依据 | 局限性 |
| --- | --- | --- |
| 解析与路由组装 | 语法诊断；拒绝重复的 ID/路由以及无效路由 | 语法有效的文档仍可能包含错误的陈述 |
| `linksGate` 与 `anchorsGate` | 内部目标与锚点片段可在语料库中解析 | 外部 URL 及已部署环境的 HTTP 行为需要单独检查 |
| `codeDefaultsGate` | 将文档中选定的默认值与受支持的 TypeScript 声明（包括显式引用的源文件）进行比对 | 无法推断每一个运行时默认值或配置分支 |
| `undocumentedExportsGate` | 将已声明的符号与选定的源码导出项与文档依据进行匹配 | 提及某个符号并不代表覆盖了其行为说明 |
| `codeExamplesGate` | 拒绝空的顶层代码块 | 不会编译或执行示例代码 |
| `mathKernelGate` | 数学依赖/引用完整性、环路检查以及陈旧译文诊断 | 它不是证明辅助工具或定理验证器 |
| `typescript twoslash` 代码围栏 | 使用打包的标准库对该代码块执行 TypeScript 语言服务分析 | 不会执行示例，也不会解析本网站的工作区依赖 |

`lumen check` 会运行内置校验门集合及已配置的自定义校验门；`--gates` 用于选择其中的子集。`lumen build` 会执行解析/路由检查、已配置的链接/锚点检查以及自定义校验门，它不会隐式运行完整的 `check` 套件。当出现无效链接和锚点必须中止发布时，请将其配置为 `throw`。

本仓库额外添加了源码、导入、路由和浏览器检查，以验证其自身的承诺。这些脚本属于网站集成逻辑，并非新建 Lumen 项目会自动继承的能力。任何失败都应明确指出其依据：解析错误、未解析的锚点、无效导入、无障碍访问受限的控件或不准确的表述。

## 单一公开投影，多种输出形式 {#one-public-projection-several-outputs}

默认受众为匿名用户。`projectDocumentAst`、`projectCorpusDocument` 与 `projectCorpus` 会在派生公开输出前应用访问控制规则。投影后的语法树为 HTML、搜索文本、Markdown 镜像以及智能体导出产物提供内容。公开导航与布局数据必须使用同一份投影后的语料库。

静态产物在请求时没有身份校验。任何获得受限构建产物的人都可以读取其中的文件，包括搜索分片和 Markdown 导出文件。请将公开产物与受限产物保持在各自独立的发布边界中，并检查所有输出格式。隐藏某个导航项并不构成访问控制策略。

Pagefind 会在构建期间创建本地索引。浏览器直接从站点宿主机获取已发布的模块和分片；常规查询不需要搜索 SaaS 服务或 Titan 端点。你的托管日志、自定义群岛、分析统计以及额外的搜索提供方仍属于独立的隐私决策范畴。Pagefind 会按照每篇文档的规范语言区域（仅当省略时回退至配置的默认值）建立索引，按语言区域生成标题索引（`lumen-titles.<tag>.<hash>.json`），并且——当日语 ICU 支持检测到无歧义边界时——生成一份经验证的日语分词表（`lumen-segments.ja.<hash>.json`），按需加载并进行摘要校验。Worker 搜索客户端与内联搜索客户端均使用 `pagefind-entry.json` 的 SHA-256 作为元数据缓存标记，每次文件传输允许 15 秒空闲 / 90 秒总时长，并在遇到瞬时网络错误或 408/429/5xx 错误时执行一次绕过缓存的重试；请将整个 `pagefind/` 目录一并部署，并显式验证生成的各语言索引。

对于托管在 `/manual/` 路径下的手册，请将自定义 `LumenSearchDialog` 指向 `/manual/pagefind/pagefind.js`。Lumen 0.4.13 以相对于索引的路径存储路由，并由 Pagefind 负责解析部署前缀。其公开的 `buildSearchIndex` 条目包含完整站点路径并遵循 `trailingSlash` 设置。

## 静态 HTML 与选择性 React 激活 {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` 导出了 `LumenShell`、群岛运行时原语以及导航和搜索组件。各群岛共享外壳（shell）的 React Provider 上下文。其 `load`、`idle`、`visible`、`interaction` 或自定义 `on<event>` 触发器控制着激活时机（属性跨越严格的 JSON 边界，上限为 `MAX_ISLAND_PROPS_BYTES` = `256 KiB` 且嵌套层级不超过 `64` 层）。运行时会保留服务端预览，直到其替换内容完成提交；在延迟代码加载期间，原始 HTML 始终保持可用。在预览交接期间，`replacePreview` 会检查替换后的焦点目标或其任意祖先节点是否处于禁用、隐藏、inert 状态或设置了 `aria-hidden="true"`，若替换目标对辅助技术隐藏，则将焦点保留在预览控件上。

本手册为其页眉、搜索和示例提供了一个全站客户端。对于使用默认布局与客户端的项目，Lumen 会在包含文档标签页、图表或微件的页面上加载该客户端。仅包含 `:::tabs` 分组控件的手册会获得键盘导航支持，而同一构建中的纯 Markdown 页面无需任何客户端脚本。所有面板在激活前都保持可读。在标签页水合期间，已经包含键盘焦点的面板会优先于 URL 片段标识符，并将其值传播到匹配的 `syncKey` 分组中；同时 `LumenShell` 会推迟折叠静态标签面板，直到文档中任意位置正在进行的指针按压操作结束，从而避免标签组下方的链接在点击过程中发生位置偏移。

群岛并非安全沙箱。其受信任的组件代码拥有客户端应用的常规能力。隔离的 QuickJS 演练场（playground）是具有不同边界的独立执行机制。切勿将群岛的延迟加载当作访问限制手段。

Mermaid 也是一项独立的浏览器端负载：其真实引擎会在激活后将图表源码转换为 SVG。在没有 JavaScript 的情况下，读者仍会看到源码回退内容。语法高亮、显式请求的 Twoslash 分析以及 KaTeX HTML 排版都可以在构建期间完成。这些操作具有不同的开销，不应一概笼统地归结为“所有特性都是静态的”。

### 渲染大型语料库 {#rendering-a-large-corpus}

自 Lumen 0.4.13 起，渲染器默认每次同时处理四篇文档。可在 `lumen.config.ts` 中设置 `renderConcurrency` 来指定其他正整数。每个页面的 30 秒超时计时从其开始渲染时起算。如果某个页面失败，Lumen 会取消当前正在进行的渲染，并保留上一次已发布的版本。即使靠后的页面先完成渲染，路由和清单条目仍按语料库顺序排列。渲染器会在页面之间让出控制权，以便在并行构建期间让处于挂起状态的 React 预览完成加载。对于使用单一不可变 Prism 标识的静态构建，`externalSsrStyles: true`、`cacheSsrThemes: true`（由 `@omnitron-dev/prism/core` 中的 `createPrismSsrThemeScope()` 提供支持）、`singleClientStylesheet: true` 与 `compactCodeLines: true` 能够跨页面对公共 CSS 和代码行包裹元素进行去重。当启用 `externalSsrStyles: true` 时，客户端构建会将 SSR 样式交接引导逻辑及其静态导入保留在初始块（`$initial`）中，从而确保在共享客户端缓存初始化之前先采纳服务端渲染的样式，同时懒加载的交互示例继续按需拆分。编程式调用方可将语料库加载、检查与渲染包裹在 `withLumenProject(root, async ({ config, build }) => { ... })` 中。
[静态渲染器](https://github.com/omnitron-dev/omni/blob/v0.4.43/packages/lumen/src/ssg/ssg-engine.ts)

## 格式与运行时入口点 {#formats-and-runtime-entry-points}

| 需求 | 公开入口点或命令 | 集成边界 |
| --- | --- | --- |
| 解析或转换文档 | `@omnitron-dev/lumen-ast` | 类型化语法树与输出转换 |
| 浏览器代码高亮或图表 | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | 按需加载特定浏览器功能；避免宽泛的面向服务端导入 |
| 静态项目 | `@omnitron-dev/lumen`, `lumen check/build/serve` | 构建配置、语料库、布局与部署 |
| 共享 UI 与孤岛组件 | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | 显式注册组件与客户端行为 |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | 仅限 Node 的离线 Typst 工作进程；选定的纸张分区与字体 |
| 本地智能体访问 | `lumen mcp --stdio` | 匿名本地语料库投影；仅限 Node 的 MCP 契约 |
| 经过身份验证的实时文档 | `@omnitron-dev/titan-lumen` | 宿主应用、已准入的 Netron 身份、持久化与策略 |

PDF 导出使用带有内置字体和内存源的真实 Typst 编译器，不依赖包仓库或宿主字体查找。不支持的数学公式或缺失字形会导致失败；图表在此输出中保留源码。它是文档导出，而不是站点 React 布局的屏幕截图。

Titan-Lumen 公开了 `LumenService`、其模块工厂、访问过滤、修订感知的实时编辑以及 `LumenMcpAdapter`（请参阅 [Titan-Lumen 模块指南](../titan/modules/lumen.mdx)）。角色来自已准入的 Netron 调用。HTTP MCP 适配器通过宿主现有的 Netron 处理器进行委托，不会另行建立认证栈或监听器。本地文件搜索与静态 Pagefind 搜索相互独立。可选配置的知识库会增加额外的检索依赖。当前服务端搜索虽然接受 `locale` 选项，但不会将其应用于任一数据源；请勿将该选项用作强制语言过滤器。要解决这一问题，需要一个在应用结果数量限制之前生效的共享过滤契约，其中也包括知识库检索。

## 复现演练流程 {#reproduce-the-walkthrough}

在本网站仓库中，`.xec/tasks/lumen-example.js` 中的 Xec 任务使用公开包导出构建了一个临时的双文档语料库。它会运行真实的解析器、依赖图、链接/锚点门禁、受众投影、序列化器以及 Pagefind 构建器，随后将结果捕获至 `src/data/lumen-pipeline.json`。

在完成锁定依赖安装后，从网站仓库根目录运行：

```bash
pnpm exec xec run check-lumen-example
```

该检查会将捕获的结果与已安装的 SDK 进行比对，其中包括一个刻意设置的失效链接，以及将示例中的团队备注从公开输出中省略的验证。常规的 `pnpm build` 已包含此检查。使用 `pnpm exec xec run update-lumen-example` 可重新生成测试夹具（fixture）以供审查。这是网站演示用的检查，并非额外的内置 Lumen 命令。完整的静态站点仍需要独立执行其自身的构建与浏览器验证。

## 审阅实现 {#review-the-implementation}

主要的源码边界位于 `packages/lumen-ast/src/compiler`、`packages/lumen/src/corpus`、`packages/lumen/src/gates`、`packages/lumen/src/ssg`、`packages/lumen/src/search`、`packages/lumen-ui/src/hydration` 和 `packages/titan-lumen/src`。包清单定义了哪些入口点是公开的。对于你所依赖的行为，请阅读具体实现与测试；仅凭导出的类型名称和历史审计报告本身并不足以确认该行为。

## 另请参阅 {#see-also}

- [使用场景与部署职责](./use-cases.md)
- [工程对比](./comparison.md)
- [运行示例展示](./showcase.md)
- [编写与导出命令](./authoring.md)
- [本网站的实现](./this-site.md)
