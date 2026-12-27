---
id: "zh/lumen/overview"
slug: "/zh/docs/lumen/overview"
title: "Lumen 概述"
description: "使用 Lumen 构建静态文档站点，并按需选择出版物所需的软件包。"
locale: "zh"
canonicalId: "lumen/overview"
canonicalSha256: "b495f1ddf145d77c"
---

# Lumen {#lumen}

Lumen 是 Omnitron 的文档编译器与发布系统。它将 Markdown 和 PDX 文档语料库转换为静态 HTML、本地搜索索引、Markdown 镜像以及智能体可读的导出文件。类型化文档树和语料库图将这些输出与路由、标题、引用及访问元数据关联起来。

你可以将其用于产品文档站点、工程知识库，或兼顾可读页面与结构化复用的技术出版物。React 孤岛（island）可在需要处添加交互式示例。本站正是结合 Prism 组件采用这一方案；在交互控件加载完成之前，普通文档依然保持完整可读。

## 从你需要解决的问题开始 {#start-with-the-question-you-need-to-answer}

| 问题 | 延伸阅读 |
| --- | --- |
| 源文件到浏览器之间发生了什么？ | [架构](./architecture.md)详解解析、校验、投影、渲染与激活全流程 |
| 哪些部分开箱即用，哪些需要应用层开发？ | [应用场景](./use-cases.md)区分静态发布与需要身份验证的服务 |
| 它与其他文档工具相比如何？ | [工程对比](./comparison.md)剖析渲染、编写、搜索与运维成本 |
| 实际可以交互的功能有哪些？ | [功能展示](./showcase.md)提供可运行示例并说明其执行边界 |
| 如何编写文档页面？ | [编写指南](./authoring.md)涵盖指令、类型化示例、数学公式与演练场 |

## 选择架构边界 {#choose-the-boundary}

| 软件包 | 职责 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX 解析、类型化节点、HTML/Markdown/Typst 转换、语法高亮、数学公式与图表支持 |
| `@omnitron-dev/lumen` | 语料库图、验证关卡、静态站点生成与 CLI |
| `@omnitron-dev/lumen-ui` | 文档布局、本地搜索 UI 以及用于选择性激活孤岛的共享 React 上下文 |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan 应用中通过 Netron 暴露的文档服务、访问投影、支持修订感知的编辑功能以及 HTTP MCP 适配器 |
| `@omnitron-dev/lumen-migrate` | Docusaurus 内容迁移以及路由/锚点比对 |

Prism 提供 React 组件体系、设计令牌以及研究/文档控件；Lumen 提供文档与发布生命周期管理。二者职责互补。

静态构建无需 Titan 服务器。仅当应用需要带身份验证的文档服务时，才需引入 Titan-Lumen。公开的静态构建产物对所有获取其文件的人都是可读的；受限权限的构建则需要配套的托管访问边界。

## 构建文档站点 {#build-a-document-site}

从一篇文档和一个配置文件开始。源目录结构决定了文档的路由。在默认路由规则下，`docs/intro.md` 会生成为 `/docs/intro`。

:::filetree{title="工程手册"}
- `docs/` — 公开文档源文件
  - `intro.md` — 首页文档
- `lumen.config.ts` — 构建配置
:::

显式指定输入和输出目录：

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'build',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

`build` 会在发布输出前拦截无效路由和损坏的内部链接。`serve` 用于预览已有构建产物，不会启动后端或部署站点。`dev` 会监听内容变更并重新构建、刷新本地预览；修改构建配置后需重启该命令。

## 读取与复用语料库 {#read-and-reuse-the-corpus}

每篇公开文档都有对应的 Markdown 镜像。[本页的 Markdown 版本](/zh/docs/lumen/overview.md)、[智能体索引](https://omnitron.dev/llms.txt)以及[完整公开语料库](https://omnitron.dev/llms-full.txt)均由与站点相同的公开投影生成。

你可以将 Markdown 镜像与 HTML 页面并排打开并比对各级标题。智能体索引会链接到各篇独立文档，而完整语料库则将其合并，方便只需单次下载的客户端使用。

默认的静态受众为匿名访客。受限文档和章节会在生成 HTML、搜索索引或智能体导出文件之前被投影剔除。切勿将敏感凭据放入公开内容或客户端属性（props）中。

## 本地 MCP 访问 {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

官方 MCP SDK 提供 `search_corpus`、`get_document` 和 `lumen_inspect_ast` 工具。资源路径相对于语料库根目录，例如 `lumen://corpus/docs/intro.md`。本地端点仅暴露匿名投影：受限文档与章节不会出现在搜索结果、资源及 AST 输出中。若启动时缺少语料库或语料库无效，端点将拒绝启动。

拉起该进程的父进程拥有此本地信任边界，调用方传入的角色不会授予额外访问权限。如需通过 Netron 进行经过身份验证的实时调用，请使用 Titan-Lumen 的适配器。两个适配器共用隔离的仅限 Node 环境的 `@omnitron-dev/lumen-ast/mcp` 入口（`createLumenMcpServer`、`MCP_RESOURCE_URI_PREFIX`、`LumenMcpCorpus`、`LumenMcpSearchResult`）；AST 根入口与浏览器入口均不会导入服务端 SDK。诊断信息将输出至 stderr，且当输入超出其 1 MiB 缓冲区上限时，即便尚未收到换行符，传输层也会立即关闭该输入。

## 编程式语料库与构建 API {#programmatic-corpus-and-build-api}

直接嵌入 Lumen 的站点和工具可以通过编程方式调用其语料库图、验证关卡、静态构建器及 CLI 运行器：

| 入口点 | 核心导出 |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
| `@omnitron-dev/lumen/cli` | `runLumenCli`, `loadCorpusFromDirectory` |
| `@omnitron-dev/lumen-ast/mcp` | `createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult` |

```typescript
import {
  CorpusGraph,
  defineCorpusGate,
  runCorpusGates,
  linksGate,
  anchorsGate,
  projectCorpus,
  type LumenConfig,
} from '@omnitron-dev/lumen';

const customGate = defineCorpusGate({
  name: 'require-description',
  run: (ctx) => ({
    name: 'require-description',
    passed: true,
    diagnostics: ctx.documents
      .filter((doc) => !doc.frontmatter?.['description'])
      .map((doc) => ({
        code: 'MISSING_DESCRIPTION',
        severity: 'warning' as const,
        message: 'Add a frontmatter description',
        file: doc.path,
      })),
  }),
});

export async function verifyPublicCorpus(graph: CorpusGraph, config: LumenConfig) {
  const publicGraph = projectCorpus(graph, { roles: ['anonymous'] });
  return runCorpusGates(
    {
      documents: publicGraph.getAllDocuments(),
      graph: publicGraph,
      config,
      reportDiagnostic: () => {},
    },
    [linksGate, anchorsGate, customGate],
  );
}
```

## 当前边界 {#current-boundaries}

CLI 已具备可用的静态生成、语料库校验、公开导出、本地 MCP、PDF 导出以及自动生成标识符类型的能力。更丰富的服务属于独立集成项：Titan-Lumen 必须在应用内部进行配置，而编辑器组件本身并不会自动创建持久化服务。

语言区域元数据、翻译陈旧度校验以及按语言区域划分的 Pagefind 索引均为内置功能（包括按语言区域划分的标题索引，以及在存在 ICU 日语分词时启用的已验证日语分词表）；而翻译编写工作流、语言切换器界面框架以及文档版本控制仍属于站点级集成。请显式验证多语言检索效果。同理，代码块（code fence）并不等同于经过测试的程序：`codeExamplesGate` 仅检查空的顶层示例，而 Twoslash 仅分析显式标记的代码块。请参阅[验证边界](./architecture.md#what-checks-prove)。

## 延伸阅读 {#continue}

- [架构与验证](./architecture.md)
- [部署选型与应用场景](./use-cases.md)
- [工程对比](./comparison.md)
- [可交互功能展示](./showcase.md)
- [编写参考](./authoring.md)
- [本站构建说明](./this-site.md)
- [精确公开包导出列表](../reference/api-index.mdx)
