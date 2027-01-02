---
id: "zh/lumen/overview"
slug: "/zh/docs/lumen/overview"
title: "Lumen 概览"
description: "使用 Lumen 构建静态文档站点，并为你的发布物选择合适的软件包。"
locale: "zh"
canonicalId: "lumen/overview"
canonicalSha256: "6732b9450f372445"
---

# Lumen {#lumen}

Lumen 是 Omnitron 的文档编译器与发布系统。它将 Markdown 和 PDX 文档语料库转换为静态 HTML、本地搜索索引、Markdown 镜像以及面向智能体可读的导出产物。类型化文档树和语料库图将这些输出与路由、标题、引用及访问元数据关联起来。

你可以将其用于产品文档站点、工程知识库，或需要兼顾页面可读性与结构化复用的技术出版物。React 孤岛（island）可在需要时嵌入交互式示例。本站正是通过这种方式结合 Prism 组件构建的；在交互控件加载完成之前，普通文档依然保持完整可读。

## 从你需要解决的问题开始 {#start-with-the-question-you-need-to-answer}

| 问题 | 延伸阅读 |
| --- | --- |
| 从源文件到浏览器展示之间发生了什么？ | [架构](./architecture.md) 梳理了解析、检查、投影、渲染与激活的全过程 |
| 哪些能力开箱即用，哪些需要应用侧集成开发？ | [使用场景](./use-cases.md) 区分了静态发布与需要身份认证的服务 |
| 它与其他文档工具相比如何？ | [工程对比](./comparison.md) 从渲染、编写体验、搜索与运维成本等方面进行了分析 |
| 实际有哪些可交互的内容？ | [示例展示](./showcase.md) 提供了可运行的示例并说明其执行边界 |
| 如何编写文档页面？ | [编写指南](./authoring.md) 涵盖了指令语法、类型化示例、数学公式与演练场（Playground） |

## 选择边界 {#choose-the-boundary}

| 软件包 | 职责 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX 解析、类型化节点、HTML/Markdown/Typst 转换、代码高亮、数学公式与图表支持 |
| `@omnitron-dev/lumen` | 语料库图、校验门禁、静态生成与 CLI |
| `@omnitron-dev/lumen-ui` | 文档布局、本地搜索 UI 以及用于按需激活孤岛组件的共享 React 上下文 |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan 应用中通过 Netron 暴露的文档服务、访问控制投影、支持修订感知的编辑以及 HTTP MCP 适配器 |
| `@omnitron-dev/lumen-migrate` | Docusaurus 内容转换与路由/锚点比对 |

Prism 提供 React 组件体系、设计令牌以及研究/文档控件；Lumen 提供文档与发布生命周期管理。两者定位互补。

静态构建无需 Titan 服务器。仅当应用需要经过身份认证的文档服务时，才需要引入 Titan-Lumen。公开的静态构建产物对任何获取到其文件的人都是可读的；包含受限内容的构建则需要相应的托管隔离边界。

## 构建文档站点 {#build-a-document-site}

从一篇文档和一个配置文件开始。源目录结构决定了文档路由。在默认路由规则下，`docs/intro.md` 会生成为 `/docs/intro`。

:::filetree{title="工程手册"}
- `docs/` — 公开文档源文件
  - `intro.md` — 首页文档
- `lumen.config.ts` — 构建配置
:::

显式设置输入和输出目录（`defineLumenConfig` 默认将 `outDir` 设为 `'dist'`，`url` 设为 `'http://localhost:3000'`，`baseUrl` 设为 `'/'`，`trailingSlash` 设为 `false`，`theme.defaultMode` 设为 `'dark'`）：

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

`lumen.config.ts` 的核心配置项（`LumenUserConfigSchema`）包括：`title`、`titleTemplate`（浏览器标签页标题格式，包含一个 `{title}` 和至多一个 `{site}`，例如 `'{title} · {site}'`，不会改变页面中的 `<h1>`、`og:title` 或 Markdown 镜像）、`tagline`、`url`、`baseUrl`、`trailingSlash`、`srcDir`、`outDir`、`pagesDir`、`publicDir`、`onBrokenLinks`、`onBrokenAnchors`、`clientEntry`、`documentIndex`、`islands`、`examples`（`sources`、`language`、`labels`）、`stylesheets`、`sidebars`（`doc`/`link`/`category`，支持 `collapsed`/`href`）、`katexMacros`、`locales`、`defaultLocale`、`llmsFull`（默认为 `{ mode: 'single' }`，也可设为 `{ mode: 'split', maxBytes }`，以按语言生成 `llms-full.txt` 目录索引并拆分为大小受限的 `llms-full/<locale>/NNNN.txt` 分片）、`theme`（`defaultMode`、`layout`）、`gates`、`renderConcurrency`、`externalSsrStyles`、`singleClientStylesheet`、`compactCodeLines`、`cacheSsrThemes` 以及 `pdf: { paperSections }`。

`build` 会在发布输出产物之前拦截无效路由和损坏的内部链接。`serve` 用于预览已构建的产物，不会启动后端服务或部署站点。`dev` 会监听内容变更并自动重新构建，同时刷新本地预览；修改构建配置后需要重启该命令。

## 读取与复用语料库 {#read-and-reuse-the-corpus}

每篇公开文档都有对应的 Markdown 镜像。[本页的 Markdown 版本](/zh/docs/lumen/overview.md)、[智能体索引](https://omnitron.dev/llms.txt)以及[完整公开语料库](https://omnitron.dev/llms-full.txt)均由与站点相同的公开投影生成。

你可以将 Markdown 镜像与 HTML 页面并排打开，对比其中的标题结构。智能体索引会链接到各篇独立文档（启用拆分模式时还会链接到 `llms-full.txt` 目录索引）。默认情况下，`llms-full.txt` 会将所有可见文档合并为单个文件；配置 `llmsFull: { mode: 'split', maxBytes }` 后，`llms-full.txt` 会转为按语言组织的 Markdown 目录索引，链接到大小受限的 `llms-full/<locale>/0001.txt` 分片文件，同时保证每篇文档自身的完整性不被打断。

静态构建的默认受众为匿名访客。受限文档与受限章节会在生成 HTML、搜索索引或智能体导出产物之前被投影剔除。切勿将敏感密钥放入公开内容或客户端 props 中。

## 本地 MCP 访问 {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

官方 MCP SDK 提供 `search_corpus`、`get_document` 和 `lumen_inspect_ast` 工具。资源路径相对于语料库根目录，例如 `lumen://corpus/docs/intro.md`。本地端点仅暴露匿名投影：受限文档与受限章节不会出现在搜索结果、资源列表及 AST 输出中。如果语料库缺失或无效，端点会在启动时直接报错拒绝。

派生该进程的父进程拥有此本地信任边界，调用方自行传入的角色不会授予任何访问权限。若需通过 Netron 发起经过身份认证的实时调用，请使用 Titan-Lumen 提供的适配器。两种适配器共用隔离的仅限 Node 环境的 `@omnitron-dev/lumen-ast/mcp` 入口（`createLumenMcpServer`、`registerLumenMcp`、`MCP_RESOURCE_URI_PREFIX`、`LumenMcpCorpus`、`LumenMcpSearchResult`）；AST 根入口与浏览器入口均不会引入服务端 SDK。诊断信息会输出到 stderr；一旦输入超过 1 MiB 缓冲区限制，传输层甚至无需等待换行符到达便会直接关闭该输入流。

`createLumenMcpServer(corpus, identity)` 会构建一个独立的 `McpServer`，并设置全局 `maxToolInputElements: 128` 限制。当应用本身已经拥有一个 `McpServer`（包含自有工具、资源和宿主级 `maxToolInputElements` 配置）时，应在调用 `server.connect(transport)` **之前**调用 `registerLumenMcp(server, corpus)`（在连接建立后调用会抛出异常）：

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

每个 Lumen 工具（`search_corpus`、`get_document`、`lumen_inspect_ast`）在执行严格 Zod 校验前，都会强制执行自身的递归 128 元素参数上限，同时完整保留 `tools/list` 的 JSON Schema（若宿主配置了更低的 `maxToolInputElements`，仍会优先受其限制；传输层字节限制则需单独配置）。`registerLumenMcp` 会保留工具名称 `search_corpus`、`get_document` 与 `lumen_inspect_ast`、资源模板 `'corpus'` 以及 `lumen://corpus/` URI 前缀。一旦发生任何名称冲突（包括在同一个服务器上重复注册第二个语料库），它会回滚本次调用期间添加的所有条目，保持服务器原有的能力声明与处理器完好无损。宿主应用仍需负责身份认证、传输配置、关闭清理以及为每个服务器提供单一已授权的语料库投影。

## 编程式语料库与构建 API {#programmatic-corpus-and-build-api}

直接集成 Lumen 的站点和工具链可以通过编程方式调用其语料库图、校验门禁、静态构建器和 CLI 执行器：

| 入口点 | 核心导出 |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `resolveConfigFile`, `expandEnvVariables`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `escapeHtml`, `extractAstPlainText`, `extractFirstParagraphSummary`, `isAccessAllowedForRoles`, `isDocumentAllowed`, `AssetManifestSchema`, `AssetManifestEntrySchema`, `LumenThemeConfigSchema`, `LumenPdfConfigSchema`, `LumenLocalesConfigSchema`, `LumenLlmsFullConfigSchema`, `LumenLlmsFullConfig`, `LumenSidebarItemSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateLlmsFullFiles`, `LlmsFullFiles`, `generateRouteMirrors`, `buildSearchIndex`, `generateSearchIndex`, `tokenizeMultilingual`, `generateAssetManifest`, `runLumenMcpServer` |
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

### 数学出版物与多证明方案 {#mathematical-publications}

`CorpusGraph` 可以跨版本与跨语言跟踪已发布的数学断言（`CorpusMathClaim`、`CorpusMathProof`、`CorpusMathPublication`、`CorpusMathOccurrence`、`CorpusMathSupport`），并在源文档被替换或移除时重新计算其证明支撑状态：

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

在面向受限受众检查 `getMathSupport` 之前，请先调用 `projectCorpus(graph, { roles })`，以确保被排除的源文档无法提供证明支撑；当多个版本共用同一锚点时，请使用 `resolveMathRef(anchor, docId)`。

## 当前能力边界 {#current-boundaries}

CLI 已内置可用的静态生成、语料库检查、公开产物导出、本地 MCP、PDF 导出以及自动生成的标识符类型。更丰富的动态服务属于独立集成部分：Titan-Lumen 需要在应用内部进行配置，而编辑器组件本身并不会自动创建持久化服务。

多语言区域元数据、译文过期检查以及按语言隔离的 Pagefind 索引均为内置能力（包括按语言划分的标题索引，以及在存在 ICU 日语分词支持时经过验证的日语分词表），而翻译编排工作流、语言切换界面控件和文档版本管理仍属于站点级集成。请显式验证多语言检索效果。同理，代码块并不等同于经过测试的可运行程序：`codeExamplesGate` 仅检查空置的顶层示例，而 Twoslash 也只分析显式标记的代码块。详见[校验边界](./architecture.md#what-checks-prove)。

## 延伸阅读 {#continue}

- [架构与校验](./architecture.md)
- [部署选择与使用场景](./use-cases.md)
- [工程对比](./comparison.md)
- [功能示例展示](./showcase.md)
- [编写参考](./authoring.md)
- [本站构建配置](./this-site.md)
- [公开软件包完整导出索引](../reference/api-index.mdx)
