---
id: "zh-tw/lumen/overview"
slug: "/zh-tw/docs/lumen/overview"
title: "Lumen 概覽"
description: "使用 Lumen 建置靜態文件網站，並為你的出版品選擇所需的套件。"
locale: "zh-tw"
canonicalId: "lumen/overview"
canonicalSha256: "6732b9450f372445"
---

# Lumen {#lumen}

Lumen 是 Omnitron 的文件編譯器與發布系統。它將 Markdown 與 PDX 文件語料庫轉換為靜態 HTML、本機搜尋索引、Markdown 鏡像檔，以及可供 Agent 讀取的匯出檔。具型別的文件樹與語料庫圖譜會將這些輸出連結至路由、標題、參照與存取中繼資料。

你可以用它來建立產品文件網站、工程知識庫，或是同時需要可讀頁面與結構化重複使用的技術出版品。React 互動島（React islands）會在需要時加入互動範例。本網站即搭配 Prism 元件採用該路徑；一般文件在互動控制項載入前仍可正常閱讀。

## 從你需要解答的問題開始 {#start-with-the-question-you-need-to-answer}

| 問題 | 接下來閱讀 |
| --- | --- |
| 從原始檔案到瀏覽器之間發生了什麼事？ | [架構](./architecture.md) 說明剖析、檢查、投影、算繪與啟用的完整流程 |
| 哪些部分已準備就緒，哪些部分需要應用程式開發？ | [使用案例](./use-cases.md) 區分靜態發布與需要驗證的服務 |
| 它與其他文件工具相比如何？ | [工程比較](./comparison.md) 檢視算繪、撰寫、搜尋與維運成本 |
| 我實際上可以與哪些內容互動？ | [範例展示](./showcase.md) 包含可運作的範例並說明其執行邊界 |
| 我該如何撰寫頁面？ | [撰寫指南](./authoring.md) 涵蓋指令、具型別範例、數學公式與演練場 |

## 選擇邊界 {#choose-the-boundary}

| 套件 | 職責 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX 剖析、具型別節點、HTML/Markdown/Typst 轉換、語法突顯、數學公式與圖表支援 |
| `@omnitron-dev/lumen` | 語料庫圖譜、驗證閘門、靜態生成與 CLI |
| `@omnitron-dev/lumen-ui` | 文件版面配置、本機搜尋 UI，以及用於選擇性啟用互動島的共用 React Context |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan 應用程式中透過 Netron 公開的文件服務、存取投影、修訂版本感知編輯與 HTTP MCP 配接器 |
| `@omnitron-dev/lumen-migrate` | Docusaurus 內容轉換與路由／錨點比對 |

Prism 提供 React 元件系統、設計權杖（design tokens）與研究／文件控制項；Lumen 則提供文件與出版品生命週期。兩者角色互補。

靜態建置不需要 Titan 伺服器。只有在應用程式需要經身分驗證的文件服務時，才需要加入 Titan-Lumen。公開的靜態成品任何取得檔案的人都能讀取；受權限保護的建置則需要對應的託管邊界。

## 建置文件網站 {#build-a-document-site}

從一份文件與一個設定檔開始。來源目錄會決定文件路由。採用預設路由規則時，`docs/intro.md` 會對應為 `/docs/intro`。

:::filetree{title="工程手冊"}
- `docs/` — 公開文件來源
  - `intro.md` — 第一頁
- `lumen.config.ts` — 建置設定
:::

明確設定輸入與輸出目錄（`defineLumenConfig` 預設將 `outDir` 設為 `'dist'`、`url` 設為 `'http://localhost:3000'`、`baseUrl` 設為 `'/'`、`trailingSlash` 設為 `false`，並將 `theme.defaultMode` 設為 `'dark'`）：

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

主要的 `lumen.config.ts` 選項（`LumenUserConfigSchema`）：`title`、`titleTemplate`（瀏覽器分頁格式，包含一個 `{title}` 與至多一個 `{site}`，例如 `'{title} · {site}'`，不會變更 `<h1>`、`og:title` 或 Markdown 鏡像檔）、`tagline`、`url`、`baseUrl`、`trailingSlash`、`srcDir`、`outDir`、`pagesDir`、`publicDir`、`onBrokenLinks`、`onBrokenAnchors`、`clientEntry`、`documentIndex`、`islands`、`examples`（`sources`、`language`、`labels`）、`stylesheets`、`sidebars`（含 `collapsed`/`href` 的 `doc`/`link`/`category`）、`katexMacros`、`locales`、`defaultLocale`、`llmsFull`（預設為 `{ mode: 'single' }`，或設為 `{ mode: 'split', maxBytes }` 以為每個語言產出包含大小受限 `llms-full/<locale>/NNNN.txt` 區段的 `llms-full.txt` 目錄）、`theme`（`defaultMode`、`layout`）、`gates`、`renderConcurrency`、`externalSsrStyles`、`singleClientStylesheet`、`compactCodeLines`、`cacheSsrThemes`，以及 `pdf: { paperSections }`。

`build` 會在發布輸出前拒絕無效的路由與損壞的內部連結。`serve` 會預覽現有的建置結果；它不會啟動後端或部署網站。`dev` 會重新建置監看中的內容並重新載入本機預覽。變更建置設定後請重新啟動它。

## 讀取與重複使用語料庫 {#read-and-reuse-the-corpus}

每份公開文件都有一份 Markdown 鏡像檔。[本頁的 Markdown 版本](/zh-tw/docs/lumen/overview.md)、[Agent 索引](https://omnitron.dev/llms.txt) 與 [完整公開語料庫](https://omnitron.dev/llms-full.txt) 都是從與網站相同的公開投影所產出。

在 HTML 頁面旁開啟 Markdown 鏡像檔並比對標題。Agent 索引會連結至個別文件（啟用分割模式時亦會連結至 `llms-full.txt` 目錄）。預設情況下，`llms-full.txt` 會將所有可見文件合併為單一檔案；若設定 `llmsFull: { mode: 'split', maxBytes }`，`llms-full.txt` 會成為依語言劃分的 Markdown 目錄，連結至大小受限的 `llms-full/<locale>/0001.txt` 區段，同時保持每份文件的完整性。

預設的靜態受眾為匿名使用者。受限的文件與章節會在產出 HTML、搜尋或 Agent 匯出檔之前被投影排除。請勿將機密資訊放入公開內容或用戶端 props 中。

## 本機 MCP 存取 {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

官方 MCP SDK 提供 `search_corpus`、`get_document` 與 `lumen_inspect_ast`。資源路徑採用相對於語料庫的格式，例如 `lumen://corpus/docs/intro.md`。本機端點僅公開匿名投影：受限的文件與章節不會出現在搜尋結果、資源與 AST 輸出中。啟動時若語料庫遺失或無效，端點會予以拒絕。

啟動該處理程序的父行程擁有此本機信任邊界。呼叫端提供的角色不會授予存取權限。若需透過 Netron 進行經身分驗證的即時呼叫，請使用 Titan-Lumen 的配接器。兩個配接器共用僅限 Node 執行時期、彼此隔離的 `@omnitron-dev/lumen-ast/mcp` 進入點（`createLumenMcpServer`、`registerLumenMcp`、`MCP_RESOURCE_URI_PREFIX`、`LumenMcpCorpus`、`LumenMcpSearchResult`）；AST 根進入點與瀏覽器進入點不會匯入伺服器 SDK。診斷訊息會輸出至 stderr，且傳輸層會在收到換行符號前就關閉超過其 1 MiB 緩衝區上限的輸入。

`createLumenMcpServer(corpus, identity)` 會建構一個獨立的 `McpServer`，並套用全伺服器範圍的 `maxToolInputElements: 128` 上限。當應用程式已經擁有自己的 `McpServer`（包含自訂工具、資源與主機端 `maxToolInputElements`）時，請在呼叫 `server.connect(transport)` **之前**呼叫 `registerLumenMcp(server, corpus)`（在連線後呼叫會擲回錯誤）：

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

每個 Lumen 工具（`search_corpus`、`get_document`、`lumen_inspect_ast`）都會在嚴格的 Zod 驗證之前各自強制執行遞迴 128 個元素的引數上限，同時保留完全一致的 `tools/list` JSON Schema（若主機端的 `maxToolInputElements` 更低則仍會優先套用；傳輸層位元組上限則另行設定）。`registerLumenMcp` 會保留 `search_corpus`、`get_document` 與 `lumen_inspect_ast` 工具名稱、`'corpus'` 資源範本，以及 `lumen://corpus/` URI 前置詞。若發生任何名稱衝突（包含在同一個伺服器上註冊第二個語料庫），它會回滾該次呼叫期間加入的所有項目，並保持先前的伺服器能力與處理常式不受影響。主機應用程式仍需負責身分驗證、傳輸層設定、關閉流程，以及為每個伺服器提供單一經授權的語料庫投影。

## 程式化語料庫與建置 API {#programmatic-corpus-and-build-api}

直接內嵌 Lumen 的網站與工具可以透過程式化方式呼叫其語料庫圖譜、驗證閘門、靜態建置器與 CLI 執行器：

| 進入點 | 主要匯出 |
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

### 數學出版品與證明替代方案 {#mathematical-publications}

`CorpusGraph` 可以跨版本與語系追蹤已發布的數學命題（`CorpusMathClaim`、`CorpusMathProof`、`CorpusMathPublication`、`CorpusMathOccurrence`、`CorpusMathSupport`），並在來源文件被取代或移除時重新計算支援狀態：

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

針對受限受眾檢查 `getMathSupport` 前，請先查詢 `projectCorpus(graph, { roles })`，以確保被排除的來源無法提供證明支援；當多個版本共用同一個錨點時，請使用 `resolveMathRef(anchor, docId)`。

## 目前的邊界 {#current-boundaries}

CLI 已具備可運作的靜態生成、語料庫檢查、公開匯出、本機 MCP、PDF 匯出與產生的識別項型別。更進階的服務則屬於獨立的整合：Titan-Lumen 必須在應用程式內部設定，而編輯器元件本身並不會建立持久性服務。

語系中繼資料、翻譯過時檢查與依語系區分的 Pagefind 索引已內建完成（包含依語系區分的標題索引，以及當存在 ICU 日文斷詞時已驗證的日文斷詞表），而翻譯撰寫工作流程、語系切換器介面與文件版本控制仍屬於網站層級的整合。請明確驗證多語言檢索結果。同樣地，程式碼區塊並不等同於經過測試的程式：`codeExamplesGate` 會檢查空白的頂層範例，而 Twoslash 僅分析明確標記的程式碼區塊。請參閱[驗證邊界](./architecture.md#what-checks-prove)。

## 延伸閱讀 {#continue}

- [架構與驗證](./architecture.md)
- [部署選擇與使用案例](./use-cases.md)
- [工程比較](./comparison.md)
- [可運作的範例展示](./showcase.md)
- [撰寫參考](./authoring.md)
- [本網站的建置方式](./this-site.md)
- [確切的公開套件匯出](../reference/api-index.mdx)
