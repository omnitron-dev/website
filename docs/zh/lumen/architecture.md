---
id: "zh/lumen/architecture"
slug: "/zh/docs/lumen/architecture"
title: "Lumen 架构"
description: "跟踪文档经过解析、访问投影、静态渲染、本地搜索和浏览器激活的全过程。"
locale: "zh"
canonicalId: "lumen/architecture"
canonicalSha256: "a946690f0ea2f68a"
---

# Lumen 架构 {#lumen-architecture}

Lumen 将文档语义、发布与浏览器行为分离开来。编译器生成带类型的树结构；语料库分配文档标识并解析引用；发布器为选定的受众输出产物。随后，受信任的 React 组件使选定区域具备交互能力。这种分离让同一份文档无需作为应用程序模块处理，即可同时供给网页、Markdown 客户端、搜索索引或 PDF。

## 探索流水线 {#explore-the-pipeline}

在这个可运行的 Prism 示例中选择一个阶段。解析、链接解析、验证、投影和发布面板会展示从已安装的 Lumen API 为一个小型虚构语料库捕获的结果。**激活（Activate）**阶段包含真实的 React 状态更新。选择阶段本身不会重建站点或启动服务。

<PrismExample example="lumen-pipeline" hydrate="visible" locale="zh" />

**验证（Verify）**阶段将已接受的链接与缺失的目标进行对比；**投影（Project）**展示了为什么在发布前移除受限内容与在浏览器中隐藏它截然不同。**渲染（Render）**可让你检查 HTML、Markdown、搜索记录和 Agent 索引。源码面板展示了此处使用的示例组件。

## 跟踪文档流程 {#follow-a-document}

| 阶段 | 输入 | 输出 | 运行环境 |
| --- | --- | --- | --- |
| 解析（Parse） | Markdown/PDX 与 frontmatter | `LumenDocumentAst`、位置信息及诊断信息 | 构建流程；解析 API 也可独立使用 |
| 组装（Assemble） | 已解析的文档与路由配置 | 包含 ID、路由、锚点及声明关系的 `CorpusGraph` | 构建流程 |
| 验证（Verify） | 图谱、文档树及选定门禁 | 带有错误或警告的命名结果 | CLI 或自定义集成 |
| 投影（Project） | 语料库及受众角色 | 允许访问的文档与章节，以及派生元数据 | 在公开渲染、索引和导出之前 |
| 发布（Publish） | 投影后的文档、受信任布局及孤岛注册表 | HTML、打包资源、Pagefind 文件、Markdown 镜像和 Agent 导出 | 构建流程 |
| 激活（Activate） | 已发布的 HTML、孤岛描述符及客户端注册表 | `LumenShell` 下的交互式组件 | 读者浏览器 |

这些阶段描述的是职责划分，并不意味着每条命令都会运行所有门禁。[验证表](#what-checks-prove)解释了这一区别。浏览器激活既不会重新解析整个源语料库，也不会启动 Titan 服务。

## 文档是数据，组件是受信任代码 {#a-document-is-data-a-component-is-trusted-code}

公共入口 `@omnitron-dev/lumen-ast` 导出了 `parseDocument`、`parseDocumentSync`、类型化节点和转换器。解析器接受 Markdown、受支持的指令和字面量 PDX 微件（widget）。它不会从文档文本中执行 MDX 导入、任意 JavaScript 表达式或事件处理程序表达式。

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

微件会指定站点受信任注册表中的一个组件并传递可序列化数据。构建阶段需要该组件来生成有效的初始预览；浏览器则需要相应的注册信息来附加交互行为。缺失注册属于集成错误，系统不会仅根据名称推断出新组件。

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` 是本网站对 Prism 中 `ComponentExample` 的封装，并非所有项目都可用的内置 Lumen 标签。其源码与预览来自同一个示例模块。有关注册和源码展示的详细信息，请参阅[编写指南](./authoring.md)。

## 图谱连接文档 {#the-graph-connects-documents}

`CorpusGraph` 存储文档 ID、源路径、输出路由、标题锚点、数学对象及各类关系。链接可以通过图谱解析，而无需仅依赖文件名。显式依赖边会参与依赖排序；普通的导航链接则可以形成循环。

`lumen types --outDir generated` 会发布公开文档 ID、路由及数学对象 ID 的联合类型。应用程序可以在需要编译时标识符检查的地方使用这些声明。这并不会自动为应用代码中的每个 Markdown 链接或任意字符串添加类型检查。

## 检查能证明什么 {#what-checks-prove}

| 检查 | 已实现的验证依据 | 局限性 |
| --- | --- | --- |
| 解析与路由组装 | 语法诊断；拒绝重复的 ID/路由及无效路由 | 语法合法的文档仍可能包含错误论断 |
| `linksGate` 与 `anchorsGate` | 内部目标和片段均在语料库内完成解析 | 外部 URL 及部署后的 HTTP 行为需要单独检查 |
| `codeDefaultsGate` | 将选定的文档默认值与受支持的 TypeScript 声明（包括显式引用的源文件）进行比对 | 无法推断所有运行时默认值或配置分支 |
| `undocumentedExportsGate` | 将声明的符号和选定的源码导出与文档依据进行匹配 | 提及符号并不代表已覆盖其行为说明 |
| `codeExamplesGate` | 拒绝顶层空代码块 | 不会编译或执行示例 |
| `mathKernelGate` | 数学依赖/引用完整性、循环检查及过时翻译诊断 | 它不是证明助手或定理验证器 |
| `typescript twoslash` 代码围栏 | 使用随附标准库对该代码围栏进行 TypeScript 语言服务分析 | 不会执行示例，也不会解析本网站的工作区依赖 |

`lumen check` 运行内置门禁集和已配置的自定义门禁；`--gates` 用于选择子集。`lumen build` 执行解析/路由检查、已配置的链接/锚点检查以及自定义门禁，但不会隐式运行整个 `check` 套件。当发布必须因断链和无效锚点而中止时，请将其配置为 `throw`。

本仓库还额外添加了源码、导入、路由和浏览器检查，以验证其自身的承诺。这些脚本属于本网站的集成测试，而非新建 Lumen 项目自动继承的能力。任何失败都应明确指出其依据：解析错误、未解析的锚点、无效导入、无障碍控制不可用或不准确的文本描述。

## 一次公开投影，多种输出 {#one-public-projection-several-outputs}

默认受众为匿名用户。`projectDocumentAst`、`projectCorpusDocument` 和 `projectCorpus` 会在派生公开输出之前应用访问规则。投影后的树为 HTML、搜索文本、Markdown 镜像和 Agent 导出提供内容。公开导航和布局数据必须使用同一份投影后的语料库。

静态产物不包含请求时的身份验证。任何拿到特权构建产物的人都可以读取其中的文件，包括搜索分片和 Markdown 导出。请将公开产物与特权产物保存在独立的发布边界中，并检查所有输出格式。隐藏导航项并不是访问控制策略。

Pagefind 会在构建期间创建本地索引。浏览器从站点宿主获取已发布的模块和分片；常规查询不需要搜索 SaaS 或 Titan 端点。你的托管日志、自定义孤岛、分析工具以及其他搜索提供方仍属于独立的隐私决策。自 Lumen 0.4.13 起，Pagefind 会按每篇文档的规范语言环境建立索引，仅对未指定语言环境的文档使用配置的默认值。发布多语言站点时，请验证生成的语言索引。

对于托管在 `/manual/` 下的手册，请将自定义 `LumenSearchDialog` 指向 `/manual/pagefind/pagefind.js`。Lumen 0.4.13 存储相对于索引的路由，并交由 Pagefind 解析部署前缀。其公开的 `buildSearchIndex` 条目包含完整站点路径并遵循 `trailingSlash` 配置。

## 静态 HTML 与选择性 React 激活 {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` 导出了 `LumenShell`、孤岛运行时原语、导航及搜索组件。孤岛共享壳层的 React Provider 上下文，其 `load`、`idle`、`visible` 或 `interaction` 触发器用于控制激活时机。在替换完成提交之前，运行时会保留服务端预览；延迟加载的代码在加载期间，源 HTML 仍保持可用。

本手册为页眉、搜索和示例提供了全站级客户端。对于使用默认布局和客户端的项目，Lumen 0.4.13 仅在包含文档标签页、图表或微件的页面上加载客户端。如果手册中唯一的控件是 `:::tabs` 分组，页面将获得键盘导航支持，同一构建中的纯 Markdown 页面则无需客户端脚本。在激活之前，所有面板都保持可读状态。

孤岛不是安全沙箱。其受信任的组件代码拥有客户端应用程序的常规能力。隔离的 QuickJS 演练场则是另一种具有不同边界的独立执行机制。切勿将孤岛的延迟加载当作访问限制手段。

Mermaid 同样是独立的浏览器工作负载：其实际引擎会在激活后将图表源码转换为 SVG。在没有 JavaScript 的情况下，读者仍保留源码回退内容。语法高亮、显式请求的 Twoslash 分析以及 KaTeX HTML 排版可以在构建期间完成。这些操作的开销各不相同，不应笼统宣称所有特性都是纯静态的。

### 渲染大型语料库 {#rendering-a-large-corpus}

自 Lumen 0.4.13 起，渲染器默认每次同时处理四篇文档。可在 `lumen.config.ts` 中设置 `renderConcurrency` 来指定不同的正整数。页面的 30 秒超时从其开始渲染时计算。如果某个页面失败，Lumen 会取消正在进行的渲染并保留上一次已发布的版本。即使后面的页面先完成，路由和清单条目仍会遵循语料库顺序。在 0.4.15 中，渲染器会在页面之间让出控制权，以便挂起的 React 预览能够在并行构建期间完成加载。
[静态渲染器](https://github.com/omnitron-dev/omni/blob/v0.4.15/packages/lumen/src/ssg/ssg-engine.ts)

## 格式与运行时入口 {#formats-and-runtime-entry-points}

| 需求 | 公共入口或命令 | 集成边界 |
| --- | --- | --- |
| 解析或转换文档 | `@omnitron-dev/lumen-ast` | 类型化树与输出转换 |
| 浏览器高亮或图表 | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | 按需加载特定浏览器功能；避免宽泛的面向服务端的导入 |
| 静态项目 | `@omnitron-dev/lumen`, `lumen check/build/serve` | 构建配置、语料库、布局与部署 |
| 共享 UI 与孤岛 | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | 显式注册组件与客户端行为 |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | 仅限 Node 的离线 Typst 工作器；选定的纸张规格与字体 |
| 本地 Agent 访问 | `lumen mcp --stdio` | 匿名本地语料库投影；仅限 Node 的 MCP 契约 |
| 认证实时文档 | `@omnitron-dev/titan-lumen` | 宿主应用、已准入的 Netron 身份、持久化与策略 |

PDF 导出使用带有随附字体和内存源的真实 Typst 编译器，不依赖包注册表或宿主机字体查找。遇到不支持的数学公式或缺失字形时会失败；图表在此输出中保留源码。它是一种文档导出，而不是站点 React 布局的截图。

Titan-Lumen 暴露了 `LumenService`、其模块工厂、访问过滤、感知修订版本的实时编辑以及 `LumenMcpAdapter`。角色来源于已准入的 Netron 调用。HTTP MCP 适配器通过宿主现有的 Netron 处理器进行委派，不会另建一套认证栈或监听器。本地文件搜索与静态 Pagefind 搜索相互独立。可选配置的知识库会引入额外的检索依赖。当前的服务端搜索接受 `locale` 选项，但未将其应用于任一数据源；请勿将该选项用作强制语言过滤条件。修复此问题需要一个在应用结果数量限制之前生效的共享过滤契约，包括知识库检索在内。

## 复现演示流程 {#reproduce-the-walkthrough}

在本网站仓库中，`.xec/tasks/lumen-example.js` 中的 Xec 任务会使用公开包导出构建一个包含两篇文档的临时语料库。它会运行真实的解析器、图谱、链接/锚点检查门控、受众投影、序列化器以及 Pagefind 构建器，并将结果捕获到 `src/data/lumen-pipeline.json` 中。

在完成锁定依赖安装后，从网站仓库根目录运行：

```bash
pnpm exec xec run check-lumen-example
```

该检查会将捕获的结果与已安装的 SDK 进行比对，其中包括一个故意设置的失效链接，以及公开输出中省略的示例团队备注。常规的 `pnpm build` 已包含此检查。使用 `pnpm exec xec run update-lumen-example` 可重新生成该测试夹具以供审查。这是针对本网站演示的检查，并非 Lumen 新增的内置命令。完整的静态站点仍需单独进行构建与浏览器验证。

## 审查实现 {#review-the-implementation}

主要源码边界包括 `packages/lumen-ast/src/compiler`、`packages/lumen/src/corpus`、`packages/lumen/src/gates`、`packages/lumen/src/ssg`、`packages/lumen/src/search`、`packages/lumen-ui/src/hydration` 以及 `packages/titan-lumen/src`。包清单定义了哪些入口点属于公开接口。对于你所依赖的行为，请直接阅读具体实现和测试；导出的类型名称和历史审计报告本身并不足以确立这些行为。

## 另请参阅 {#see-also}

- [用例与部署职责](./use-cases.md)
- [工程对比](./comparison.md)
- [可运行示例](./showcase.md)
- [编写与导出命令](./authoring.md)
- [本站点的实现](./this-site.md)
