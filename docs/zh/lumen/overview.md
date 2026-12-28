---
id: "zh/lumen/overview"
slug: "/zh/docs/lumen/overview"
title: "Lumen 概览"
description: "使用 Lumen 构建静态文档站点，并为您的发布内容选择所需的软件包。"
locale: "zh"
canonicalId: "lumen/overview"
canonicalSha256: "d65402ba680f1221"
---

# Lumen {#lumen}

Lumen 是 Omnitron 的文档编译器与发布系统。它能够将 Markdown 和 PDX 文档语料库转换为静态 HTML、本地搜索索引、Markdown 镜像以及可供智能体读取的导出产物。类型化文档树和语料库图将这些输出关联至路由、标题、引用和访问元数据。

您可以将其用于产品文档站点、工程知识库，或同时需要可读页面与结构化复用的技术出版物。React 孤岛（islands）可在需要的位置提供交互式示例。本网站正是结合 Prism 组件采用该方案；在交互式控件加载完成之前，普通文档仍可正常阅读。

## 从您需要解答的问题入手 {#start-with-the-question-you-need-to-answer}

| 问题 | 推荐阅读 |
| --- | --- |
| 从源文件到浏览器之间发生了什么？ | [架构](./architecture.md) 追踪解析、检查、投影、渲染与激活的全流程 |
| 哪些部分已开箱即用，哪些需要应用层开发？ | [使用场景](./use-cases.md) 区分了静态发布与需要身份认证的服务 |
| 它与其他文档工具相比如何？ | [工程对比](./comparison.md) 剖析了渲染、编写、搜索与运维成本 |
| 我实际可以交互体验哪些内容？ | [功能展示](./showcase.md) 包含可运行的示例并说明了其执行边界 |
| 如何编写页面？ | [编写指南](./authoring.md) 涵盖了指令、类型化示例、数学公式与演练场 |

## 选择功能边界 {#choose-the-boundary}

| 软件包 | 职责 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX 解析、类型化节点、HTML/Markdown/Typst 转换、代码高亮、数学公式与图表支持 |
| `@omnitron-dev/lumen` | 语料库图、验证门控（verification gates）、静态站点生成与 CLI |
| `@omnitron-dev/lumen-ui` | 文档布局、本地搜索 UI 以及用于选择性激活孤岛的共享 React 上下文 |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan 应用中通过 Netron 暴露的文档服务、访问投影、支持修订版本感知的编辑功能以及 HTTP MCP 适配器 |
| `@omnitron-dev/lumen-migrate` | Docusaurus 内容迁移以及路由/锚点比对 |

Prism 提供 React 组件体系、设计令牌以及研究/文档控件；Lumen 提供文档与发布生命周期管理。两者角色互补。

静态构建无需 Titan 服务器。仅当应用需要受身份认证保护的文档服务时，才需引入 Titan-Lumen。公开的静态构建产物可被任何获取其文件的人读取；具有权限限制的构建则需要配备相应的托管边界。

## 构建文档站点 {#build-a-document-site}

从一个文档和一个配置文件开始。源目录决定了文档路由。在默认路由规则下，`docs/intro.md` 会生成 `/docs/intro`。

:::filetree{title="工程手册"}
- `docs/` — 公开文档源文件
  - `intro.md` — 首页文档
- `lumen.config.ts` — 构建配置文件
:::

显式设置输入和输出目录（`defineLumenConfig` 默认将 `outDir` 设为 `'dist'`、`url` 设为 `'http://localhost:3000'`、`baseUrl` 设为 `'/'`、`trailingSlash` 设为 `false`，并将 `theme.defaultMode` 设为 `'dark'`）：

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

`lumen.config.ts` 的关键配置项（`LumenUserConfigSchema`）：`title`、`tagline`、`url`、`baseUrl`、`trailingSlash`、`srcDir`、`outDir`、`pagesDir`、`publicDir`、`clientEntry`、`documentIndex`、`islands`、`examples`（含 `sources`、`language`、`labels`）、`stylesheets`、`sidebars`（`doc`/`link`/`category`，支持 `collapsed`/`href`）、`katexMacros`、`locales`、`defaultLocale`、`theme`（含 `defaultMode`、`layout`）、`gates`、`renderConcurrency`、`externalSsrStyles`、`singleClientStylesheet`、`compactCodeLines`、`cacheSsrThemes` 以及 `pdf: { paperSections }`。

`build` 会在发布输出前拒绝无效路由与失效的内部链接。`serve` 用于预览已有构建产物，它不会启动后端或部署站点。`dev` 会重新构建受监听的内容并重载本地预览；修改构建配置后请重启该命令。

## 读取与复用语料库 {#read-and-reuse-the-corpus}

每篇公开文档均配有对应的 Markdown 镜像。[本页的 Markdown 版本](/zh/docs/lumen/overview.md)、[智能体索引](https://omnitron.dev/llms.txt)以及[完整公开语料库](https://omnitron.dev/llms-full.txt)均与站点出自同一份公开投影。

您可以将 Markdown 镜像与 HTML 页面并排打开，对比其中的标题结构。智能体索引链接至各个独立文档；而完整语料库则将它们合并在一起，方便需要一次性下载全部内容的客户端使用。

默认的静态受众为匿名用户。受限文档和章节会在生成 HTML、搜索索引或智能体导出产物之前被投影剔除。切勿将敏感密钥放入公开内容或客户端属性中。

## 本地 MCP 访问 {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

官方 MCP SDK 提供 `search_corpus`、`get_document` 和 `lumen_inspect_ast` 工具。资源路径相对于语料库根目录，例如 `lumen://corpus/docs/intro.md`。该本地端点仅暴露匿名投影视图：受限文档与章节不会出现在搜索结果、资源列表及 AST 输出中。它在启动时会拒绝缺失或无效的语料库。

启动该端点的父进程持有此本地信任边界，调用方传入的角色不会授予访问权限。如需通过 Netron 进行经过身份认证的实时调用，请使用 Titan-Lumen 的适配器。两个适配器共用隔离的、仅限 Node 环境的 `@omnitron-dev/lumen-ast/mcp` 入口点（`createLumenMcpServer`、`MCP_RESOURCE_URI_PREFIX`、`LumenMcpCorpus`、`LumenMcpSearchResult`）；AST 根入口与浏览器入口均不会导入服务端 SDK。诊断信息输出至 stderr，且当输入超出其 1 MiB 缓冲区上限时，即便尚未收到换行符，传输层也会立即关闭输入流。

## 编程式语料库与构建 API {#programmatic-corpus-and-build-api}

直接嵌入 Lumen 的站点和工具可以通过编程方式调用其语料库图、验证门控、静态构建器以及 CLI 运行器：

| 入口点 | 核心导出 |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `AssetManifestSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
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

### 数学出版物与多证明方案 {#mathematical-publications}

`CorpusGraph` 能够跨版本和语言区域追踪已发布的数学断言（`CorpusMathClaim`、`CorpusMathProof`、`CorpusMathPublication`、`CorpusMathOccurrence`、`CorpusMathSupport`），并在源文档被替换或移除时重新计算其证明支撑关系：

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

在为受限受众检查 `getMathSupport` 之前，请先查询 `projectCorpus(graph, { roles })`，以确保被排除的来源无法提供证明支撑；当多个版本共享同一锚点时，请使用 `resolveMathRef(anchor, docId)`。

## 当前边界 {#current-boundaries}

CLI 已具备可用的静态生成、语料库检查、公开导出、本地 MCP、PDF 导出以及标识符类型生成功能。更丰富的服务需作为独立集成引入：Titan-Lumen 必须在应用内部进行配置，且编辑器组件本身不会自动创建持久化服务。

语言区域元数据、译文过时检查以及按语言区域划分的 Pagefind 索引均为内置功能（包括按语言区域划分的标题索引，以及在存在 ICU 日语分词支持时经过验证的日语分词表）；而译文编写工作流、语言切换器界面框架以及文档版本管理则仍属于站点级集成。请显式验证多语言检索效果。同样，代码块围栏并不等同于经过测试的程序：`codeExamplesGate` 仅检查空置的顶层示例，而 Twoslash 仅分析显式标记的代码块。请参阅[验证边界](./architecture.md#what-checks-prove)。

## 延伸阅读 {#continue}

- [架构与验证](./architecture.md)
- [部署选择与使用场景](./use-cases.md)
- [工程对比](./comparison.md)
- [可运行示例展示](./showcase.md)
- [编写参考](./authoring.md)
- [本站点的构建配置](./this-site.md)
- [精确公开包导出列表](../reference/api-index.mdx)
