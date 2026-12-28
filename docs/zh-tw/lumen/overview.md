---
id: "zh-tw/lumen/overview"
slug: "/zh-tw/docs/lumen/overview"
title: "Lumen 總覽"
description: "使用 Lumen 建置靜態文件網站，並選擇適合您發佈需求的套件。"
locale: "zh-tw"
canonicalId: "lumen/overview"
canonicalSha256: "d65402ba680f1221"
---

# Lumen {#lumen}

Lumen 是 Omnitron 的文件編譯器與發佈系統。它能將 Markdown 與 PDX 文件語料庫轉換為靜態 HTML、本機搜尋索引、Markdown 鏡像檔，以及可供代理程式讀取的匯出檔案。強型別文件樹與語料庫圖（corpus graph）會將這些輸出與路由、標題、參照及存取中繼資料串聯起來。

您可以將它用於產品文件網站、工程知識庫，或需要同時兼顧易讀頁面與結構化重複利用的技術出版物。React islands 可在需要時加入互動式範例。本網站正是採用此方式搭配 Prism 元件；一般文件在互動控制項載入前仍可正常閱讀。

## 從您需要解答的問題開始 {#start-with-the-question-you-need-to-answer}

| 問題 | 延伸閱讀 |
| --- | --- |
| 從原始檔案到瀏覽器呈現之間發生了什麼事？ | [架構](./architecture.md) 說明解析、檢查、投影、算繪與啟用流程 |
| 哪些部分已開箱即用，哪些部分需要應用程式整合開發？ | [使用案例](./use-cases.md) 區分靜態發佈與需要驗證的服務 |
| 它與其他文件工具有何差異？ | [工程比較](./comparison.md) 深入檢視算繪、撰寫、搜尋與維運成本 |
| 我實際上可以與哪些內容互動？ | [展示](./showcase.md) 包含可運作的範例並說明其執行邊界 |
| 我該如何撰寫頁面？ | [撰寫指南](./authoring.md) 涵蓋指令、強型別範例、數學公式與遊樂場（playgrounds） |

## 選擇架構邊界 {#choose-the-boundary}

| 套件 | 職責 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX 解析、強型別節點、HTML/Markdown/Typst 轉換、語法突顯、數學公式與圖表支援 |
| `@omnitron-dev/lumen` | 語料庫圖、驗證閘門（verification gates）、靜態產生與 CLI |
| `@omnitron-dev/lumen-ui` | 文件版面配置、本機搜尋 UI，以及用於選擇性啟用 islands 的共用 React context |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan 應用程式中透過 Netron 公開的文件服務、存取投影（access projection）、支援修訂版本的編輯功能，以及 HTTP MCP 配接器 |
| `@omnitron-dev/lumen-migrate` | Docusaurus 內容轉換與路由／錨點比對 |

Prism 提供 React 元件系統、設計權杖（design tokens）與研究／文件控制項；Lumen 則提供文件與發佈生命週期管理。兩者的角色相輔相成。

靜態建置不需要 Titan 伺服器。僅在應用程式需要經過驗證的文件服務時，才需要加入 Titan-Lumen。公開的靜態成品只要取得檔案的人都能閱讀；具有權限控管的建置則需要相應的託管邊界。

## 建置文件網站 {#build-a-document-site}

從一份文件與一個設定檔開始。來源目錄會決定文件路由。依照預設的路由規則，`docs/intro.md` 會對應為 `/docs/intro`。

:::filetree{title="工程手冊"}
- `docs/` — 公開文件來源
  - `intro.md` — 第一頁
- `lumen.config.ts` — 建置設定檔
:::

明確設定輸入與輸出目錄（`defineLumenConfig` 會將 `outDir` 預設為 `'dist'`、`url` 預設為 `'http://localhost:3000'`、`baseUrl` 預設為 `'/'`、`trailingSlash` 預設為 `false`，以及 `theme.defaultMode` 預設為 `'dark'`）：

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

主要的 `lumen.config.ts` 選項（`LumenUserConfigSchema`）：`title`、`tagline`、`url`、`baseUrl`、`trailingSlash`、`srcDir`、`outDir`、`pagesDir`、`publicDir`、`clientEntry`、`documentIndex`、`islands`、`examples`（`sources`、`language`、`labels`）、`stylesheets`、`sidebars`（包含 `collapsed`／`href` 的 `doc`／`link`／`category`）、`katexMacros`、`locales`、`defaultLocale`、`theme`（`defaultMode`、`layout`）、`gates`、`renderConcurrency`、`externalSsrStyles`、`singleClientStylesheet`、`compactCodeLines`、`cacheSsrThemes`，以及 `pdf: { paperSections }`。

`build` 會在發佈輸出前拒絕無效的路由與損壞的內部連結。`serve` 用於預覽現有的建置成果；它不會啟動後端或部署網站。`dev` 會重新建置受監看的內容並重新載入本機預覽。變更建置設定後請重新啟動 `dev`。

## 讀取並重複利用語料庫 {#read-and-reuse-the-corpus}

每份公開文件都備有一份 Markdown 鏡像檔。[本頁的 Markdown 版本](/zh-tw/docs/lumen/overview.md)、[代理程式索引](https://omnitron.dev/llms.txt) 與[完整公開語料庫](https://omnitron.dev/llms-full.txt) 皆由與網站相同的公開投影產生。

您可以在 HTML 頁面旁開啟 Markdown 鏡像檔並比對標題。代理程式索引會連結至個別文件，而完整語料庫則將所有文件合併，方便只需單次下載的用戶端使用。

靜態輸出預設的目標對象為匿名訪客。在產生 HTML、搜尋索引或代理程式匯出檔之前，受限的文件與章節就會被投影排除。請勿將機密資訊放入公開內容或用戶端屬性（props）中。

## 本機 MCP 存取 {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

官方 MCP SDK 會提供 `search_corpus`、`get_document` 與 `lumen_inspect_ast`。資源路徑為相對於語料庫的路徑，例如 `lumen://corpus/docs/intro.md`。本機端點僅公開匿名投影：受限文件與章節不會出現在搜尋結果、資源或 AST 輸出中。啟動時若發現遺失或無效的語料庫，將會予以拒絕。

啟動此行程的父行程擁有此本機信任邊界。呼叫端提供的角色不會授予額外存取權限。若需透過 Netron 進行經過驗證的即時呼叫，請使用 Titan-Lumen 的配接器。兩個配接器皆共用獨立且僅限 Node 環境的 `@omnitron-dev/lumen-ast/mcp` 進入點（`createLumenMcpServer`、`MCP_RESOURCE_URI_PREFIX`、`LumenMcpCorpus`、`LumenMcpSearchResult`）；AST 根進入點與瀏覽器進入點不會匯入伺服器 SDK。診斷訊息會輸出至 stderr，且當輸入超過 1 MiB 緩衝區上限時，即使換行符號尚未抵達，傳輸層也會關閉該輸入。

## 程式化語料庫與建置 API {#programmatic-corpus-and-build-api}

直接內嵌 Lumen 的網站與工具可以透過程式化方式呼叫其語料庫圖、驗證閘門、靜態建置器與 CLI 執行器：

| 進入點 | 主要匯出項目 |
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

### 數學出版物與替代證明 {#mathematical-publications}

`CorpusGraph` 可跨版本與語系追蹤已發佈的數學命題（`CorpusMathClaim`、`CorpusMathProof`、`CorpusMathPublication`、`CorpusMathOccurrence`、`CorpusMathSupport`），並在原始文件遭到替換或移除時重新計算證明支撐（support）：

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

在針對受限對象檢查 `getMathSupport` 之前，請先查詢 `projectCorpus(graph, { roles })`，以確保被排除的來源無法提供證明支撐；當多個版本共用同一個錨點時，請使用 `resolveMathRef(anchor, docId)`。

## 目前邊界 {#current-boundaries}

CLI 已具備可運作的靜態產生、語料庫檢查、公開匯出、本機 MCP、PDF 匯出與自動產生的識別碼型別。更進階的服務則屬於獨立的整合項目：Titan-Lumen 必須在應用程式內部進行設定，而編輯器元件本身並不會建立持續性儲存服務。

語系中繼資料、翻譯過時檢查與依語系區分的 Pagefind 索引皆為內建功能（包含依語系區分的標題索引，以及當具備 ICU 日文斷詞時所驗證的日文斷詞表），而翻譯撰寫工作流程、語系切換介面與文件版本控管則仍屬於網站層級的整合項目。請務必明確驗證多語系檢索效果。同樣地，程式碼區塊（code fence）並不等同於經過測試的程式：`codeExamplesGate` 僅檢查空白的頂層範例，而 Twoslash 僅分析明確標記的程式碼區塊。請參閱[驗證邊界](./architecture.md#what-checks-prove)。

## 延伸閱讀 {#continue}

- [架構與驗證](./architecture.md)
- [部署選擇與使用案例](./use-cases.md)
- [工程比較](./comparison.md)
- [可運作範例展示](./showcase.md)
- [撰寫參考指南](./authoring.md)
- [本網站的建置方式](./this-site.md)
- [公開套件的完整匯出項目](../reference/api-index.mdx)
