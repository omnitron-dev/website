---
id: "zh/lumen/overview"
slug: "/zh/docs/lumen/overview"
title: "Lumen 概览"
description: "使用 Lumen 构建静态文档站点，并按发布需求选择所需的软件包。"
locale: "zh"
canonicalId: "lumen/overview"
canonicalSha256: "ed3d95d6f8827c51"
---

# Lumen {#lumen}

Lumen 是 Omnitron 的文档编译器和发布系统。它将 Markdown 与 PDX 文档语料库编译为静态 HTML、本地搜索索引、Markdown 镜像以及面向智能体的可读导出文件。强类型文档树和语料库图将这些输出与路由、标题、引用及访问元数据关联起来。

您可以将其用于产品文档站点、工程知识库，或需要兼顾页面可读性与结构化复用的技术出版物。在有需要的地方，React 孤岛（island）可添加交互式示例。本网站正是结合 Prism 组件采用这种方案；在交互式控件加载完成之前，普通文档依然保持完整可读。

## 从您需要解答的问题开始 {#start-with-the-question-you-need-to-answer}

| 问题 | 延伸阅读 |
| --- | --- |
| 从源文件到浏览器之间发生了什么？ | [架构](./architecture.md) 介绍了文件解析、校验检查、投影、渲染及激活流程 |
| 哪些功能已开箱即用，哪些需要应用层开发？ | [使用场景](./use-cases.md) 区分了静态发布与需认证的服务 |
| 它与其他文档工具相比如何？ | [工程对比](./comparison.md) 剖析了渲染、编写体验、搜索与运维成本 |
| 我可以实际交互体验哪些功能？ | [示例展示](./showcase.md) 包含可运行的示例并说明其执行边界 |
| 如何编写一篇文档页面？ | [编写指南](./authoring.md) 涵盖了指令、强类型示例、数学公式及交互演练场 |

## 选择职责边界 {#choose-the-boundary}

| 软件包 | 职责 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX 解析、强类型节点、HTML/Markdown/Typst 转换、代码高亮、数学公式与图表支持 |
| `@omnitron-dev/lumen` | 语料库图、验证关卡（gate）、静态生成与 CLI |
| `@omnitron-dev/lumen-ui` | 文档布局、本地搜索界面，以及用于按需激活孤岛的共享 React 上下文 |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan 应用中通过 Netron 暴露的文档服务、访问投影、感知修订版本的编辑功能及 HTTP MCP 适配器 |
| `@omnitron-dev/lumen-migrate` | Docusaurus 内容转换及路由/锚点比对 |

Prism 提供 React 组件系统、设计令牌以及研究/文档控件；Lumen 提供文档与发布生命周期管理。两者相辅相成。

静态构建无需 Titan 服务器。仅当应用需要经过身份验证的文档服务时，才需引入 Titan-Lumen。公开的静态产物可被任何获取其文件的人读取；包含受限内容的构建产物则需要相应的托管边界来保护。

## 构建文档站点 {#build-a-document-site}

从一篇文档和一个配置文件开始。源目录结构决定了文档路由。在默认路由规则下，`docs/intro.md` 会生成为 `/docs/intro`。

:::filetree{title="工程手册"}
- `docs/` — 公开文档源文件
  - `intro.md` — 首页文档
- `lumen.config.ts` — 构建配置
:::

显式设置输入与输出目录（`defineLumenConfig` 默认将 `outDir` 设为 `'dist'`、`url` 设为 `'http://localhost:3000'`、`baseUrl` 设为 `'/'`、`trailingSlash` 设为 `false`，以及将 `theme.defaultMode` 设为 `'dark'`）：

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'dist',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check [--root <dir>] [--json | --format json] [--strict] [--gates <names>]
lumen build [--root <dir>] [--outDir <dir>]
lumen dev   [--root <dir>] [--outDir <dir>] [--host 127.0.0.1] [--port 4173]
lumen serve [--root <dir>] [--outDir <dir>] [--host 127.0.0.1] [--port 4173]
lumen pdf   --outDir <dir> [--root <dir>]
lumen types --outDir <dir> [--root <dir>]   # emits lumen-corpus.d.ts (LumenDocumentId, LumenRoutePath, LumenMathObjectId)
lumen mcp   --stdio [--root <dir>]
```

主要的 `lumen.config.ts` 选项（`LumenUserConfigSchema`）：`title`、`tagline`、`url`、`baseUrl`、`trailingSlash`、`srcDir`、`outDir`、`pagesDir`、`publicDir`、`clientEntry`、`documentIndex`、`islands`、`examples`（含 `sources`、`language`、`labels`）、`stylesheets`、`sidebars`（含带 `collapsed`/`href` 的 `doc`/`link`/`category`）、`katexMacros`、`locales`、`defaultLocale`、`theme`（含 `defaultMode`、`layout`）、`gates`、`renderConcurrency`、`externalSsrStyles`、`singleClientStylesheet`、`compactCodeLines`、`cacheSsrThemes` 以及 `pdf: { paperSections }`。

`build` 会在发布输出前拒绝无效路由和失效的内部链接。`serve` 用于预览现有构建产物；它不会启动后端或部署站点。`dev` 会重新构建所监听的内容并刷新本地预览。修改构建配置后请重启该命令。

## 读取与复用语料库 {#read-and-reuse-the-corpus}

每篇公开文档都有对应的 Markdown 镜像。[本页的 Markdown 版本](/zh/docs/lumen/overview.md)、[智能体索引](https://omnitron.dev/llms.txt) 以及[完整公开语料库](https://omnitron.dev/llms-full.txt) 均由与站点相同的公开投影生成。

您可以将 Markdown 镜像与 HTML 页面并排打开并比对标题。智能体索引链接至各篇独立文档，而完整语料库则将它们合并，以便客户端一次性下载。

默认的静态受众为匿名用户。在生成 HTML、搜索索引或智能体导出文件之前，受限文档与受限章节会被投影剔除。切勿将机密信息放入公开内容或客户端属性（props）中。

## 本地 MCP 访问 {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

官方 MCP SDK 提供 `search_corpus`、`get_document` 和 `lumen_inspect_ast` 工具。资源路径相对于语料库，例如 `lumen://corpus/docs/intro.md`。本地端点仅暴露匿名投影：受限文档与章节不会出现在搜索结果、资源或 AST 输出中。启动时若检测到语料库缺失或无效，将直接拒绝启动。

启动该服务的进程拥有此本地信任边界。调用方传入的角色不会授予访问权限。如需通过 Netron 进行经过身份验证的实时调用，请使用 Titan-Lumen 的适配器。两个适配器共用仅限 Node 环境的隔离入口 `@omnitron-dev/lumen-ast/mcp`（`createLumenMcpServer`、`registerLumenMcp`、`MCP_RESOURCE_URI_PREFIX`、`LumenMcpCorpus`、`LumenMcpSearchResult`）；AST 根入口与浏览器入口均不导入服务端 SDK。诊断信息输出至 stderr，且在输入超出 1 MiB 缓冲区上限时，传输层甚至会在收到换行符之前直接关闭该输入。

`createLumenMcpServer(corpus, identity)` 会构建一个独立的 `McpServer`，并带有全局的 `maxToolInputElements: 128` 限制。当应用已拥有一个 `McpServer`（包含自有工具、资源及宿主的 `maxToolInputElements`）时，请在调用 `server.connect(transport)` **之前** 调用 `registerLumenMcp(server, corpus)`（在连接之后调用会抛出异常）：

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

每个 Lumen 工具（`search_corpus`、`get_document`、`lumen_inspect_ast`）在执行严格的 Zod 校验之前，都会强制实施各自的递归 128 元素参数上限，同时保持精确的 `tools/list` JSON Schema（若宿主配置了更低的 `maxToolInputElements`，仍会优先适用；传输层字节限制则需单独配置）。`registerLumenMcp` 会保留工具名称 `search_corpus`、`get_document` 与 `lumen_inspect_ast`、资源模板 `'corpus'` 以及 `lumen://corpus/` URI 前缀。一旦发生任何名称冲突（包括在同一服务器上注册第二个语料库），它会回滚该次调用中添加的所有条目，并保持服务器原有的能力与处理程序不变。宿主应用仍负责身份验证、传输层配置、优雅关闭，以及为每个服务器提供一份已授权的语料库投影。

## 编程式语料库与构建 API {#programmatic-corpus-and-build-api}

直接嵌入 Lumen 的站点和工具可以通过编程方式调用其语料库图、验证关卡、静态构建器及 CLI 运行器：

| 入口点 | 核心导出 |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `AssetManifestSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
| `@omnitron-dev/lumen/cli` | `runLumenCli`, `loadCorpusFromDirectory` |
| `@omnitron-dev/lumen-ast/mcp` | `createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult` |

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

### 数学出版物与替代证明 {#mathematical-publications}

`CorpusGraph` 可以跨版本和语言区域追踪已发布的数学断言（`CorpusMathClaim`、`CorpusMathProof`、`CorpusMathPublication`、`CorpusMathOccurrence`、`CorpusMathSupport`），并在源文档被替换或移除时重新计算支撑关系：

```typescript
import { CorpusGraph, type CorpusMathClaim, type CorpusDocument } from '@omnitron-dev/lumen';

const graph = new CorpusGraph();
const bounded: CorpusMathClaim = { objectId: 'bounded', scope: 'real', fingerprint: 'closed-interval-v1' };
const continuous: CorpusMathClaim = { objectId: 'continuous', scope: 'real', fingerprint: 'on-interval-v1' };
const estimate: CorpusMathClaim = { objectId: 'estimate', scope: 'real', fingerprint: 'uniform-v1' };

export function indexChapter(source: CorpusDocument) {
  graph.addDocument({
    ...source,
    mathObjects: [{
      id: 'bound',
      type: 'theorem',
      number: '1',
      publication: {
        claim: bounded,
        edition: '2026',
        span: { from: 120, to: 260 },
        proofs: [
          { id: 'compactness', premises: [continuous] },
          { id: 'direct', premises: [estimate] },
        ],
      },
    }],
  });
  return {
    occurrences: graph.getMathOccurrences(bounded),
    dependents: graph.getMathDependents(continuous),
    support: graph.getMathSupport(bounded),
  };
}
```

在为受限受众检查 `getMathSupport` 之前，请先查询 `projectCorpus(graph, { roles })`，以确保被排除的源文档无法提供证明支撑；当多个版本共享同一锚点时，请使用 `resolveMathRef(anchor, docId)`。

## 当前能力边界 {#current-boundaries}

CLI 已完整支持静态生成、语料库检查、公开导出、本地 MCP、PDF 导出以及标识符类型生成。更丰富的服务需作为独立集成引入：Titan-Lumen 必须在应用内部进行配置，且编辑器组件本身不会自动创建持久化服务。

多语言元数据、翻译过期检查及按语言区域划分的 Pagefind 索引已内置支持（当存在 ICU 日语分词时，还包括按语言区域划分的标题索引和经过验证的日语分词表），而翻译编写工作流、语言切换器界面框架及文档版本管理仍属于站点级集成。请显式验证多语言检索效果。同样，代码围栏（code fence）并不等同于经过测试的程序：`codeExamplesGate` 仅检查空顶层示例，而 Twoslash 仅分析显式标记的代码围栏。请参阅[验证边界](./architecture.md#what-checks-prove)。

## 延伸阅读 {#continue}

- [架构与验证](./architecture.md)
- [部署选择与使用场景](./use-cases.md)
- [工程对比](./comparison.md)
- [可运行示例展示](./showcase.md)
- [编写参考](./authoring.md)
- [本站构建说明](./this-site.md)
- [完整公开软件包导出](../reference/api-index.mdx)
