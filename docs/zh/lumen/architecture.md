---
id: "zh/lumen/architecture"
slug: "/zh/docs/lumen/architecture"
title: "Lumen 架构"
description: "追踪文档从解析、访问投影、静态渲染、本地搜索到浏览器激活的完整流程。"
locale: "zh"
canonicalId: "lumen/architecture"
canonicalSha256: "d45d79852e3b8082"
---

# Lumen 架构 {#lumen-architecture}

Lumen 将文档语义、发布与浏览器行为分离开来。编译器生成类型化的语法树；语料库分配文档标识并解析引用关系；发布器输出面向选定受众的构建产物。随后，受信任的 React 组件使选定区域具备交互能力。这种分离设计让同一份文档无需作为应用模块处理，即可同时供给网页、Markdown 客户端、搜索索引或 PDF 使用。

## 探索处理管线 {#explore-the-pipeline}

在这个可运行的 Prism 示例中选择一个阶段。解析、链接解析、校验、投影和发布面板展示的是从已安装的 Lumen API 中捕获的一个小型虚构语料库的结果。**激活（Activate）**阶段包含真实的 React 状态更新。选择阶段本身不会重新构建站点或启动服务。

<PrismExample example="lumen-pipeline" hydrate="visible" locale="zh" />

**校验（Verify）**阶段将已接受的链接与缺失目标进行对比；**投影（Project）**展示了为什么在发布前移除受限内容不同于在浏览器中将其隐藏。**渲染（Render）**可让你查看 HTML、Markdown、搜索记录和智能体索引。源码面板展示了此处使用的示例组件。

## 追踪文档的流转过程 {#follow-a-document}

| 阶段 | 输入 | 输出 | 运行环境 |
| --- | --- | --- | --- |
| 解析（Parse） | Markdown/PDX 与 frontmatter | `LumenDocumentAst`、位置信息与诊断信息 | 构建过程；解析 API 也可独立使用 |
| 组装（Assemble） | 已解析的文档与路由配置 | 包含 ID、路由、锚点及声明关系的 `CorpusGraph` | 构建过程 |
| 校验（Verify） | 关系图、文档树与选定门控 | 带有错误或警告的命名结果 | CLI 或自定义集成 |
| 投影（Project） | 语料库及受众角色 | 允许访问的文档与章节，以及派生元数据 | 在公开渲染、建立索引与导出之前 |
| 发布（Publish） | 投影后的文档、受信任布局与孤岛注册表 | HTML、打包资源、Pagefind 文件、Markdown 镜像与智能体导出产物 | 构建过程 |
| 激活（Activate） | 已发布的 HTML、孤岛描述符与客户端注册表 | `LumenShell` 下的交互式组件 | 读者浏览器 |

这些阶段描述的是职责划分，并不意味着每条命令都会运行全部门控。[校验表](#what-checks-prove)解释了这一区别。浏览器激活既不会重新解析整个源语料库，也不会启动 Titan 服务。

## 文档即数据；组件即受信任代码 {#a-document-is-data-a-component-is-trusted-code}

公共入口 `@omnitron-dev/lumen-ast` 导出了 `parseDocument`、`parseDocumentSync`、类型化节点和转换函数。解析器接受 Markdown、受支持的指令以及字面量 PDX 微件，不会执行文档文本中的 MDX 导入、任意 JavaScript 表达式或事件处理表达式。

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

微件会指定站点受信任注册表中的某个组件名称，并传递可序列化数据。构建阶段需要该组件来生成有意义的初始预览；浏览器端需要对应的注册信息来附加交互行为。缺失注册属于集成错误，系统不会根据名称推断出新组件。

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` 是本网站对 Lumen UI 中 `ComponentExample`（`@omnitron-dev/lumen-ui/blocks`）的封装；它并非每个项目中都可用的 Lumen 内置标签。其源码和预览来自同一个示例模块。关于注册和源码展示的详细信息，请参阅[文档编写](./authoring.md)。

## 关系图连接文档 {#the-graph-connects-documents}

`CorpusGraph` 存储文档 ID、源路径、输出路由、标题锚点、数学对象以及各类关系。链接可以通过该关系图进行解析，而不必仅依赖文件名。显式依赖边会参与依赖排序；普通导航链接则允许形成环路。

`lumen types --outDir generated` 会发布公共文档 ID、路由和数学对象 ID 的联合类型。应用程序可以在需要编译期标识符检查的位置使用这些声明。但这不会自动为应用代码中的每个 Markdown 链接或任意字符串提供类型检查。

## 各项检查的验证范围 {#what-checks-prove}

| 检查项 | 已实现的验证依据 | 局限性 |
| --- | --- | --- |
| 解析与路由组装 | 语法诊断；拒绝重复的 ID/路由及无效路由 | 格式有效的文档仍可能包含错误的陈述 |
| `linksGate` 与 `anchorsGate` | 内部目标与片段在语料库中完成解析 | 外部 URL 及已部署环境的 HTTP 行为需要单独检查 |
| `codeDefaultsGate` | 将选定的文档化默认值与受支持的 TypeScript 声明进行比对，包括显式引用的源文件 | 无法推断每一个运行时默认值或配置分支 |
| `undocumentedExportsGate` | 将已声明的符号及选定的源码导出项与文档依据进行匹配 | 提及某个符号并不代表覆盖了其行为说明 |
| `codeExamplesGate` | 拒绝空的顶层代码块 | 不会编译或执行示例代码 |
| `mathKernelGate` | 数学依赖/引用完整性检查、环路检查及过期翻译诊断 | 它不是证明助手或定理验证器 |
| `typescript twoslash` 代码围栏 | 使用随附标准库对该代码围栏执行 TypeScript 语言服务分析 | 不会执行示例，也不会解析本网站的工作区依赖 |

`lumen check` 会运行内置门控集合以及已配置的自定义门控；`--gates` 用于选择子集。`lumen build` 会执行解析/路由检查、已配置的链接/锚点检查以及自定义门控，但不会隐式运行完整的 `check` 套件。当遇到断链或无效锚点必须终止发布时，请将其配置为 `throw`。

本仓库额外添加了源码、导入、路由和浏览器检查，以确保兑现自身的质量承诺。这些脚本属于网站集成部分，并非新建 Lumen 项目会自动继承的能力。任何失败都应明确指出其依据：解析错误、未解析的锚点、无效导入、不可访问的控件或不准确的表述。

## 一次公开投影，多种输出产物 {#one-public-projection-several-outputs}

默认受众为匿名用户。`projectDocumentAst`、`projectCorpusDocument` 和 `projectCorpus` 会在派生公开输出之前先应用访问规则。投影后的语法树为 HTML、搜索文本、Markdown 镜像以及智能体导出产物提供内容。公开导航和布局数据必须使用同一份投影后的语料库。

静态产物不存在请求时的身份校验。任何获取到受限构建产物的人都可以读取其中的文件，包括搜索分片和 Markdown 导出文件。请将公开产物与受限产物保持在独立的发布边界内，并检查所有输出格式。隐藏某个导航项并不构成访问控制策略。

Pagefind 会在构建期间创建本地索引。浏览器从站点主机获取其发布的模块和分片；常规查询不需要搜索 SaaS 或 Titan 端点。托管日志、自定义孤岛、分析工具以及其他搜索服务提供方仍属于各自独立的隐私决策范围。Pagefind 会按照每篇文档的规范语言环境为其建立索引（仅在省略时回退至配置的默认语言），输出按语言环境划分的标题索引（`lumen-titles.<tag>.<hash>.json`），并在日语 ICU 支持检测到无歧义边界时，输出经校验的日语分词表（`lumen-segments.ja.<hash>.json`），按需加载并执行摘要验证。Worker 与内联搜索客户端均使用 `pagefind-entry.json` 的 SHA-256 作为元数据缓存标签，每次文件传输允许 15 秒空闲时间及总计 90 秒超时，并在遇到瞬时网络错误或 408/429/5xx 错误时执行一次绕过缓存的重试；请将整个 `pagefind/` 目录一并部署，并显式验证生成的各语言索引。

对于托管在 `/manual/` 下的手册，请将自定义 `LumenSearchDialog` 指向 `/manual/pagefind/pagefind.js`。Lumen 0.4.13 会相对于索引存储路由，并交由 Pagefind 解析部署前缀。其公开的 `buildSearchIndex` 条目包含完整站点路径并遵循 `trailingSlash` 配置。`LumenSearchDialog` 还接受 `describeResult`（与 `resolveSearchSelection` 配合使用），以便对照清单验证已发布的章节锚点，并在缺少翻译时无需额外网络请求即可识别可用章节的 `contentLocale`。

## 静态 HTML 与选择性 React 激活 {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` 导出了 `LumenShell`、孤岛运行时原语、导航和搜索组件。各个孤岛共享外壳的 React Provider 上下文。它们的 `load`、`idle`、`visible`、`interaction` 或自定义 `on<event>` 触发器用于控制激活时机（props 会跨越严格的 JSON 边界，上限为 `MAX_ISLAND_PROPS_BYTES` = `256 KiB` 且嵌套深度不超过 `64` 层）。运行时会保留服务端预览，直到其替换内容提交为止；在延迟加载代码期间，源 HTML 仍保持可用。在预览交接期间，`replacePreview` 会检查替换焦点目标或其任意祖先节点是否处于禁用、隐藏、inert 或 `aria-hidden="true"` 状态，并在替换内容对辅助技术不可见时将焦点保留在预览控件上。

本手册为其页眉、搜索和示例提供了一个全站客户端。对于使用默认布局与客户端的项目，Lumen 会在包含文档标签页、图表或微件的页面上加载客户端。如果手册中唯一的控件是 `:::tabs` 组，它会获得键盘导航支持，而同一次构建中的纯 Markdown 页面则无需任何客户端脚本。所有面板在激活前都保持可读。在标签页注水（hydration）期间，已经包含键盘焦点的面板会优先于 URL 片段，并将其值传播到匹配的 `syncKey` 分组中；同时，`LumenShell` 会推迟折叠静态标签页面板，直到文档中任意位置处于活动状态的指针按压结束，从而避免标签页组下方的链接在点击过程中发生偏移。

孤岛不是安全沙箱。其受信任的组件代码拥有客户端应用的常规权限。隔离的 QuickJS 演练场则是具有不同边界的独立执行机制。切勿将孤岛的延迟加载当作访问限制手段。

Mermaid 同样是另一类浏览器负载：其实际引擎会在激活后将图表源码转换为 SVG。在没有 JavaScript 的情况下，读者仍可保留源码回退内容。语法高亮、显式请求的 Twoslash 分析以及 KaTeX HTML 排版都可以在构建期间完成。这些操作的开销各不相同，不应笼统宣称所有特性都是纯静态的。

### 渲染大型语料库 {#rendering-a-large-corpus}

自 Lumen 0.4.13 起，渲染器默认每次并行处理四篇文档。在 `lumen.config.ts` 中设置 `renderConcurrency` 可以指定其他正整数。每个页面的 30 秒超时计时自其开始渲染时起算。如果某个页面失败，Lumen 会取消正在进行的渲染并保留上一次已发布的版本。即使靠后的页面先完成渲染，路由和清单条目仍按语料库顺序排列。渲染器会在页面之间让出执行权，以便在并行构建期间让挂起的 React 预览完成加载。对于使用单一不可变 Prism 标识的静态构建，设置 `externalSsrStyles: true`、`cacheSsrThemes: true`（由 `@omnitron-dev/prism/core` 中的 `createPrismSsrThemeScope()` 提供支持）、`singleClientStylesheet: true` 和 `compactCodeLines: true` 可以跨页面去重公共 CSS 与行包装元素。当 `externalSsrStyles: true` 处于启用状态时，客户端构建会将 SSR 样式交接引导程序及其静态导入保留在初始分块（`$initial`）中，从而确保在共享客户端缓存初始化之前先采纳服务端渲染的样式，而懒加载的交互式示例仍继续按需拆分。编程式调用方可将语料库加载、检查和渲染包装在 `withLumenProject(root, async ({ config, build }) => { ... })` 中。
[静态渲染器](https://github.com/omnitron-dev/omni/blob/v0.4.49/packages/lumen/src/ssg/ssg-engine.ts)

## 格式与运行时入口点 {#formats-and-runtime-entry-points}

| 需求 | 公共入口点或命令 | 集成边界 |
| --- | --- | --- |
| 解析或转换文档 | `@omnitron-dev/lumen-ast` | 类型化语法树与输出转换 |
| 浏览器代码高亮或图表 | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | 加载特定的浏览器功能；避免引入宽泛的面向服务端模块 |
| 静态项目 | `@omnitron-dev/lumen`, `lumen check/build/serve` | 构建配置、语料库、布局与部署 |
| 共享 UI 与孤岛组件 | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | 显式注册组件与客户端行为 |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | 仅限 Node 的离线 Typst 工作线程；选定的纸张章节与字体 |
| 本地智能体访问 | `lumen mcp --stdio` | 匿名本地语料库投影；仅限 Node 的 MCP 契约 |
| 经认证的实时文档 | `@omnitron-dev/titan-lumen` | 宿主应用、已准入的 Netron 身份、持久化与策略 |

PDF 导出使用带有内置字体和内存源码的真实 Typst 编译器。它不进行包注册表或宿主机字体查找。不支持的数学公式或缺失字形会导致失败；图表在此输出中保留源码。这是一次文档导出，而非站点 React 布局的截图。

Titan-Lumen 暴露了 `LumenService`、其模块工厂、访问过滤、感知修订的实时编辑以及 `LumenMcpAdapter`（参见 [Titan-Lumen 模块指南](../titan/modules/lumen.mdx)）。角色来自已准入的 Netron 调用。HTTP MCP 适配器通过宿主现有的 Netron 处理器进行委托；它不会另行建立认证栈或监听器。本地文件搜索不同于静态 Pagefind 搜索。可选配置的知识库会增加一层额外的检索依赖。当前的服务端搜索接受 `locale` 选项，但并未将其应用于任一数据源；请勿将该选项用作强制性的语言过滤器。修正此问题需要一个在结果数量限制生效前应用的共享过滤契约，其中也包括知识库检索。

## 复现演练 {#reproduce-the-walkthrough}

在本网站仓库中，`.xec/tasks/lumen-example.js` 中的 Xec 任务使用公共包导出构建了一个包含两个文档的临时语料库。它会运行真实的解析器、图谱、链接/锚点门禁、受众投影、序列化器以及 Pagefind 构建器，然后将结果捕获到 `src/data/lumen-pipeline.json` 中。

在完成冻结依赖安装后，从网站仓库根目录执行：

```bash
pnpm exec xec run check-lumen-example
```

该检查会将捕获的结果与已安装的 SDK 进行对比，其中包括一个刻意设置的失效链接，以及从公开输出中省略示例的团队备注。常规的 `pnpm build` 已包含此项检查。使用 `pnpm exec xec run update-lumen-example` 可重新生成测试夹具以供审查。这是一个网站演示检查，并非额外的内置 Lumen 命令。完整的静态站点仍需要独立执行构建和浏览器验证。

## 审查实现 {#review-the-implementation}

主要的源码边界包括 `packages/lumen-ast/src/compiler`、`packages/lumen/src/corpus`、`packages/lumen/src/gates`、`packages/lumen/src/ssg`、`packages/lumen/src/search`、`packages/lumen-ui/src/hydration` 以及 `packages/titan-lumen/src`。包清单定义了哪些入口点是公开的。请阅读您所依赖行为的实现与测试；导出的类型名称和历史审计报告本身并不能确立该行为。

## 另请参阅 {#see-also}

- [用例与部署职责](./use-cases.md)
- [工程对比](./comparison.md)
- [运行示例展示](./showcase.md)
- [编写与导出命令](./authoring.md)
- [本网站的实现](./this-site.md)
