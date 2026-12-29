---
id: "zh-tw/lumen/overview"
slug: "/zh-tw/docs/lumen/overview"
title: "Lumen 總覽"
description: "使用 Lumen 建置靜態文件網站，並為您的出版物選擇所需的套件。"
locale: "zh-tw"
canonicalId: "lumen/overview"
canonicalSha256: "ed3d95d6f8827c51"
---

# Lumen {#lumen}

Lumen 是 Omnitron 的文件編譯器與發布系統。它能將 Markdown 與 PDX 文件語料庫轉換為靜態 HTML、本機搜尋索引、Markdown 鏡像檔，以及可供代理讀取的匯出格式。具備型別的文件樹與語料庫圖譜（corpus graph）會將這些輸出與路由、標題、參照及存取中繼資料連結起來。

您可以將它用於產品文件網站、工程知識庫，或任何同時需要易讀頁面與結構化重複使用的技術出版物。React islands 能在有需要的區塊加入互動式範例。本網站正是透過此方式搭配 Prism 元件；一般文件在互動控制項載入之前依然保持可讀性。

## 從您需要解答的問題開始 {#start-with-the-question-you-need-to-answer}

| 問題 | 延伸閱讀 |
| --- | --- |
| 從來源檔案到瀏覽器之間發生了什麼事？ | [架構](./architecture.md) 說明解析、檢查、投影、算繪與啟用的完整流程 |
| 哪些部分已準備就緒，哪些需要應用程式開發整合？ | [使用案例](./use-cases.md) 區分靜態發布與需要驗證的服務 |
| 它與其他文件工具相比如何？ | [工程比較](./comparison.md) 檢視算繪、撰寫體驗、搜尋與營運成本 |
| 我實際上可以互動操作哪些功能？ | [功能展示](./showcase.md) 包含可運作的範例並說明其執行邊界 |
| 我該如何撰寫頁面？ | [撰寫指南](./authoring.md) 涵蓋指令、具型別範例、數學公式與演練場 |

## 選擇邊界 {#choose-the-boundary}

| 套件 | 職責 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX 解析、具型別節點、HTML/Markdown/Typst 轉換、語法突顯、數學公式與圖表支援 |
| `@omnitron-dev/lumen` | 語料庫圖譜、驗證閘門、靜態生成與 CLI |
| `@omnitron-dev/lumen-ui` | 文件版面配置、本機搜尋 UI，以及用於選擇性啟用 islands 的共用 React Context |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | 在 Titan 應用程式中透過 Netron 公開的文件服務、存取權限投影、具修訂版本感知的編輯功能與 HTTP MCP 轉接器 |
| `@omnitron-dev/lumen-migrate` | Docusaurus 內容轉換與路由／錨點比對 |

Prism 提供 React 元件系統、設計權杖（design tokens）以及研究／文件控制項；Lumen 則負責文件與發布生命週期。兩者角色相輔相成。

靜態建置不需要 Titan 伺服器。僅當應用程式需要經過驗證的文件服務時，才需要加入 Titan-Lumen。公開的靜態成品對任何取得其檔案的人都是可讀的；具有存取權限限制的建置版本則需要相對應的託管邊界。

## 建置文件網站 {#build-a-document-site}

從一份文件與一個組態檔案開始。來源目錄會決定文件路由。依照預設的路由規則，`docs/intro.md` 會對應成為 `/docs/intro`。

:::filetree{title="工程手冊"}
- `docs/` — 公開文件來源
  - `intro.md` — 首頁文件
- `lumen.config.ts` — 建置組態
:::

明確設定輸入與輸出目錄（`defineLumenConfig` 的預設值為：`outDir` 為 `'dist'`、`url` 為 `'http://localhost:3000'`、`baseUrl` 為 `'/'`、`trailingSlash` 為 `false`，以及 `theme.defaultMode` 為 `'dark'`）：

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

關鍵的 `lumen.config.ts` 選項（`LumenUserConfigSchema`）包括：`title`、`tagline`、`url`、`baseUrl`、`trailingSlash`、`srcDir`、`outDir`、`pagesDir`、`publicDir`、`clientEntry`、`documentIndex`、`islands`、`examples`（`sources`、`language`、`labels`）、`stylesheets`、`sidebars`（含 `collapsed`/`href` 的 `doc`/`link`/`category`）、`katexMacros`、`locales`、`defaultLocale`、`theme`（`defaultMode`、`layout`）、`gates`、`renderConcurrency`、`externalSsrStyles`、`singleClientStylesheet`、`compactCodeLines`、`cacheSsrThemes` 以及 `pdf: { paperSections }`。

`build` 會在發布輸出前拒絕無效的路由與損壞的內部連結。`serve` 用於預覽現有的建置結果；它不會啟動後端或部署網站。`dev` 會重新建置受監看的內容並重新載入本機預覽；變更建置組態後請重新啟動它。

## 讀取與重複使用語料庫 {#read-and-reuse-the-corpus}

每份公開文件都備有 Markdown 鏡像檔。[本頁面的 Markdown 版本](/zh-tw/docs/lumen/overview.md)、[代理索引](https://omnitron.dev/llms.txt)與[完整公開語料庫](https://omnitron.dev/llms-full.txt)，皆是從與網站相同的公開投影（public projection）所產出。

您可以將 Markdown 鏡像檔與 HTML 頁面並列開啟並比對標題。代理索引會連結至個別文件，而完整語料庫則將它們合併為單一檔案，供需要一次下載的用戶端使用。

靜態輸出的預設受眾為匿名使用者。受限制的文件與章節會在產生 HTML、搜尋索引或代理匯出前被投影排除。請勿將機密資訊放入公開內容或用戶端屬性（props）中。

## 本機 MCP 存取 {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

官方 MCP SDK 提供 `search_corpus`、`get_document` 與 `lumen_inspect_ast` 工具。資源路徑是相對於語料庫的，例如 `lumen://corpus/docs/intro.md`。本機端點僅公開匿名投影：受限制的文件與章節不會出現在搜尋結果、資源或 AST 輸出中。若語料庫缺失或無效，它會在啟動時直接拒絕。

啟動行程（spawning process）擁有此本機信任邊界，呼叫端提供的角色並不會授予存取權限。若要透過 Netron 進行經過驗證的即時呼叫，請使用 Titan-Lumen 的轉接器。兩個轉接器共用獨立且僅限 Node 環境的 `@omnitron-dev/lumen-ast/mcp` 進入點（`createLumenMcpServer`、`registerLumenMcp`、`MCP_RESOURCE_URI_PREFIX`、`LumenMcpCorpus`、`LumenMcpSearchResult`）；AST 根進入點與瀏覽器進入點不會匯入伺服器 SDK。診斷訊息會輸出至 stderr，而傳輸層在輸入超過其 1 MiB 緩衝區上限時，甚至會在換行符號到達前便關閉連線。

`createLumenMcpServer(corpus, identity)` 會建構一個獨立的 `McpServer`，並套用全伺服器範圍的 `maxToolInputElements: 128` 上限。當應用程式本身已擁有 `McpServer`（包含自有的工具、資源與主機 `maxToolInputElements`）時，請在呼叫 `server.connect(transport)` **之前**先呼叫 `registerLumenMcp(server, corpus)`（在連線後呼叫會擲回錯誤）：

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

每個 Lumen 工具（`search_corpus`、`get_document`、`lumen_inspect_ast`）在進行嚴格的 Zod 驗證之前，都會各自強制執行遞迴 128 個元素的引數上限，同時保留完全一致的 `tools/list` JSON Schema（若主機設定了更低的 `maxToolInputElements` 仍會優先套用；傳輸位元組上限則需另外組態）。`registerLumenMcp` 會保留工具名稱 `search_corpus`、`get_document` 與 `lumen_inspect_ast`、資源範本 `'corpus'`，以及 `lumen://corpus/` URI 前綴。若發生任何名稱衝突（包含在同一伺服器上註冊第二個語料庫），它會復原該次呼叫期間新增的所有項目，並保持原有的伺服器功能與處理函式不變。主機應用程式仍須負責身分驗證、傳輸層設定、關閉程序，以及為每個伺服器提供單一已授權的語料庫投影。

## 程式化語料庫與建置 API {#programmatic-corpus-and-build-api}

直接內嵌 Lumen 的網站與工具可以透過程式化方式呼叫其語料庫圖譜、驗證閘門、靜態建置器與 CLI 執行器：

| 進入點 | 主要匯出項目 |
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

### 數學出版物與替代證明 {#mathematical-publications}

`CorpusGraph` 可以跨版本與語系追蹤已發布的數學命題（`CorpusMathClaim`、`CorpusMathProof`、`CorpusMathPublication`、`CorpusMathOccurrence`、`CorpusMathSupport`），並在來源文件被替換或移除時重新計算支援狀態：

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

在針對受限受眾檢查 `getMathSupport` 之前，請先查詢 `projectCorpus(graph, { roles })`，以確保被排除的來源無法提供證明支援；當多個版本共用相同錨點時，請使用 `resolveMathRef(anchor, docId)`。

## 目前邊界 {#current-boundaries}

CLI 已具備可用的靜態生成、語料庫檢查、公開匯出、本機 MCP、PDF 匯出與自動生成的識別碼型別。更豐富的服務屬於獨立整合項目：Titan-Lumen 必須在應用程式內部組態，而編輯器元件本身並不會建立持續性儲存服務。

語系中繼資料、翻譯過時檢查與各語系的 Pagefind 索引皆已內建（包含各語系標題索引，以及在具備 ICU 日文斷詞時經過驗證的日文斷詞表），而翻譯撰寫工作流程、語系切換介面與文件版本控管則仍屬於網站層級的整合。請務必明確驗證多語系檢索結果。同樣地，程式碼區塊（code fence）並非經過測試的程式：`codeExamplesGate` 只會檢查空白的頂層範例，而 Twoslash 僅會分析明確標記的程式碼區塊。請參閱[驗證邊界](./architecture.md#what-checks-prove)。

## 延伸閱讀 {#continue}

- [架構與驗證](./architecture.md)
- [部署選擇與使用案例](./use-cases.md)
- [工程比較](./comparison.md)
- [實際展示](./showcase.md)
- [撰寫參考](./authoring.md)
- [本網站的建置](./this-site.md)
- [確切的公開套件匯出](../reference/api-index.mdx)
