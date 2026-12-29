---
id: "zh/lumen/overview"
slug: "/zh/docs/lumen/overview"
title: "Lumen 概览"
description: "使用 Lumen 构建静态文档站点，并为你的出版物选择合适的软件包。"
locale: "zh"
canonicalId: "lumen/overview"
canonicalSha256: "7ab9cb53ee60c56d"
---

# Lumen {#lumen}

Lumen 是 Omnitron 的文档编译器和发布系统。它将由 Markdown 和 PDX 文档组成的语料库转换为静态 HTML、本地搜索索引、Markdown 镜像以及可供智能体读取的导出文件。强类型的文档树和语料库图（corpus graph）将这些输出关联到路由、标题、引用和访问控制元数据。

你可以将其用于产品文档站点、工程知识库，或任何既需要易读页面又需要结构化复用的技术出版物。在有需要的位置，React islands 可提供交互式示例。本站正是通过这种方式结合 Prism 组件实现的；即使在交互控件加载完成之前，普通文档内容依然可以正常阅读。

## 从你需要解答的问题开始 {#start-with-the-question-you-need-to-answer}

| 问题 | 推荐阅读 |
| --- | --- |
| 从源文件到浏览器之间发生了什么？ | [架构](./architecture.md) 梳理了解析、校验、投影、渲染和激活的完整流程 |
| 哪些能力已开箱即用，哪些需要应用层开发？ | [使用场景](./use-cases.md) 区分了静态发布与需要身份认证的服务 |
| 它与其他文档工具有何异同？ | [工程对比](./comparison.md) 对比了渲染方式、编写体验、搜索能力与运维成本 |
| 我实际可以与哪些内容进行交互？ | [功能展示](./showcase.md) 包含可运行的示例并说明了它们的执行边界 |
| 如何编写文档页面？ | [编写指南](./authoring.md) 涵盖了指令语法、强类型示例、数学公式以及演练场 |

## 选择架构边界 {#choose-the-boundary}

| 软件包 | 职责 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX 解析、强类型节点、HTML/Markdown/Typst 转换、代码高亮、数学公式与图表支持 |
| `@omnitron-dev/lumen` | 语料库图、验证门控（verification gates）、静态站点生成与 CLI |
| `@omnitron-dev/lumen-ui` | 文档布局、本地搜索界面以及用于按需激活 islands 的共享 React 上下文 |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | 在 Titan 应用中通过 Netron 暴露的文档服务、访问投影、感知修订版本的编辑能力以及 HTTP MCP 适配器 |
| `@omnitron-dev/lumen-migrate` | Docusaurus 内容转换及路由/锚点比对 |

Prism 提供 React 组件体系、设计令牌（design tokens）以及研究与文档控件；Lumen 提供文档处理与发布生命周期。两者相辅相成。

静态构建不需要 Titan 服务器。只有当应用需要经过身份认证的文档服务时，才需要引入 Titan-Lumen。任何接收到公开静态产物文件的人都可以直接读取其中的内容；受限构建（privileged builds）则需要相应的托管边界来提供保护。

## 构建文档站点 {#build-a-document-site}

从单个文档和一个配置文件开始。源目录决定了文档的路由路径。在默认路由规则下，`docs/intro.md` 会映射为 `/docs/intro`。

:::filetree{title="工程手册"}
- `docs/` — 公开文档源文件
  - `intro.md` — 首页
- `lumen.config.ts` — 构建配置
:::

显式设置输入和输出目录（`defineLumenConfig` 默认将 `outDir` 设为 `'dist'`，`url` 设为 `'http://localhost:3000'`，`baseUrl` 设为 `'/'`，`trailingSlash` 设为 `false`，以及将 `theme.defaultMode` 设为 `'dark'`）：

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

`lumen.config.ts` 的主要配置项（`LumenUserConfigSchema`）：`title`、`tagline`、`url`、`baseUrl`、`trailingSlash`、`srcDir`、`outDir`、`pagesDir`、`publicDir`、`onBrokenLinks`、`onBrokenAnchors`、`clientEntry`、`documentIndex`、`islands`、`examples`（`sources`、`language`、`labels`）、`stylesheets`、`sidebars`（包含 `collapsed`/`href` 的 `doc`/`link`/`category`）、`katexMacros`、`locales`、`defaultLocale`、`theme`（`defaultMode`、`layout`）、`gates`、`renderConcurrency`、`externalSsrStyles`、`singleClientStylesheet`、`compactCodeLines`、`cacheSsrThemes` 以及 `pdf: { paperSections }`。

`build` 会在发布输出之前拒绝无效路由和失效的内部链接。`serve` 用于预览已有的构建产物；它不会启动后端服务或部署站点。`dev` 会监听内容变更并重新构建，同时刷新本地预览。修改构建配置后需要重启 `dev`。

## 读取与复用语料库 {#read-and-reuse-the-corpus}

每篇公开文档都配有一个 Markdown 镜像。[本页的 Markdown 版本](/zh/docs/lumen/overview.md)、[智能体索引](https://omnitron.dev/llms.txt) 以及 [完整公开语料库](https://omnitron.dev/llms-full.txt) 均由与站点相同的公开投影生成。

将 Markdown 镜像与 HTML 页面并排打开，可以对比两者的标题结构。智能体索引会链接到各个独立文档，而完整语料库则将它们整合在一起，方便需要一次性下载全部内容的客户端使用。

静态构建的默认访问受众为匿名用户。在生成 HTML、搜索索引或智能体导出文件之前，受限文档和章节会被投影过滤掉。请勿在公开内容或客户端 props 中存放敏感信息。

## 本地 MCP 访问 {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

官方 MCP SDK 提供了 `search_corpus`、`get_document` 和 `lumen_inspect_ast` 工具。资源路径采用相对于语料库的形式，例如 `lumen://corpus/docs/intro.md`。本地端点仅暴露匿名投影：受限文档和章节不会出现在搜索结果、资源列表或 AST 输出中。如果语料库缺失或无效，服务会在启动时直接拒绝运行。

启动该进程的宿主拥有此本地信任边界。调用方传入的角色不会授予额外访问权限。如需通过 Netron 进行经过身份认证的实时调用，请使用 Titan-Lumen 的适配器。这两个适配器共享独立的仅限 Node 环境的 `@omnitron-dev/lumen-ast/mcp` 入口（`createLumenMcpServer`、`registerLumenMcp`、`MCP_RESOURCE_URI_PREFIX`、`LumenMcpCorpus`、`LumenMcpSearchResult`）；AST 根入口与浏览器入口均不会导入服务端 SDK。诊断信息输出至 stderr，并且在传输层收到超出其 1 MiB 缓冲区上限的输入时，即使换行符尚未到达也会立即关闭连接。

`createLumenMcpServer(corpus, identity)` 会构建一个独立的 `McpServer`，其全局参数限制为 `maxToolInputElements: 128`。当应用已经拥有一个 `McpServer`（包含自有工具、资源及宿主的 `maxToolInputElements` 配置）时，请在调用 `server.connect(transport)` **之前**调用 `registerLumenMcp(server, corpus)`（在连接建立之后调用会抛出异常）：

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

每个 Lumen 工具（`search_corpus`、`get_document`、`lumen_inspect_ast`）都会在执行严格的 Zod 校验之前，各自强制实施递归 128 个元素的参数上限，同时完整保留 `tools/list` 中的 JSON Schema（如果宿主的 `maxToolInputElements` 更低，则仍优先适用；传输层的字节数限制则需单独配置）。`registerLumenMcp` 会保留工具名称 `search_corpus`、`get_document` 和 `lumen_inspect_ast`、资源模板 `'corpus'` 以及 `lumen://corpus/` URI 前缀。一旦发生任何名称冲突（包括在同一服务器上注册第二个语料库），它会回滚本次调用期间添加的所有条目，保持此前服务器的能力和处理程序不受影响。宿主应用仍需负责身份认证、传输层配置、优雅关闭，以及为每个服务器提供一个已获授权的语料库投影。

## 编程式语料库与构建 API {#programmatic-corpus-and-build-api}

直接嵌入 Lumen 的站点和工具可以通过编程方式调用其语料库图、验证门控、静态构建器和 CLI 运行器：

| 入口 | 主要导出 |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `resolveConfigFile`, `expandEnvVariables`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `escapeHtml`, `extractAstPlainText`, `extractFirstParagraphSummary`, `isAccessAllowedForRoles`, `isDocumentAllowed`, `AssetManifestSchema`, `AssetManifestEntrySchema`, `LumenThemeConfigSchema`, `LumenPdfConfigSchema`, `LumenLocalesConfigSchema`, `LumenSidebarItemSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateSearchIndex`, `tokenizeMultilingual`, `generateAssetManifest`, `runLumenMcpServer` |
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

### 数学出版物与证明替代方案 {#mathematical-publications}

`CorpusGraph` 可以跨版本和跨语言区域追踪已发布的数学断言（`CorpusMathClaim`、`CorpusMathProof`、`CorpusMathPublication`、`CorpusMathOccurrence`、`CorpusMathSupport`），并在源文档被替换或移除时重新计算支撑关系：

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

在为受限受众检查 `getMathSupport` 之前，请先查询 `projectCorpus(graph, { roles })`，以确保被排除的源文档不会提供证明支撑；当多个版本共享同一锚点时，请使用 `resolveMathRef(anchor, docId)`。

## 当前边界 {#current-boundaries}

CLI 目前已具备可用的静态生成、语料库检查、公开导出、本地 MCP、PDF 导出以及生成的标识符类型。更丰富的服务需要通过单独集成来实现：Titan-Lumen 必须在应用内部进行配置，而编辑器组件本身并不会自动创建持久化服务。

语言区域元数据、翻译过时检查以及按语言区域划分的 Pagefind 索引均已内置（包括按语言区域划分的标题索引，以及当存在 ICU 日语分词时经过验证的日语分词表），而翻译编写工作流、语言切换器界面以及文档版本控制仍属于站点级集成能力。请显式验证多语言检索效果。同样地，代码块并不等同于经过测试的程序：`codeExamplesGate` 仅检查顶层空示例，而 Twoslash 仅分析显式标记的代码块。请参阅[验证边界](./architecture.md#what-checks-prove)。

## 另请参阅 {#continue}

- [架构与验证](./architecture.md)
- [部署选择与使用场景](./use-cases.md)
- [工程对比](./comparison.md)
- [可运行功能展示](./showcase.md)
- [编写参考](./authoring.md)
- [本站的构建配置](./this-site.md)
- [公开软件包精确导出列表](../reference/api-index.mdx)
