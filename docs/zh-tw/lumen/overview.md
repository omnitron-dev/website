---
id: "zh-tw/lumen/overview"
slug: "/zh-tw/docs/lumen/overview"
title: "Lumen 總覽"
description: "使用 Lumen 建置靜態文件網站，並為您的出版品選擇所需的套件。"
locale: "zh-tw"
canonicalId: "lumen/overview"
canonicalSha256: "b495f1ddf145d77c"
---

# Lumen {#lumen}

Lumen 是 Omnitron 的文件編譯器與出版系統。它會將由 Markdown 與 PDX 文件組成的語料庫轉換為靜態 HTML、本機搜尋索引、Markdown 鏡像以及代理程式可讀的匯出內容。具型別的文件樹狀結構與語料庫圖譜會將這些輸出與路由、標題、參照及存取中繼資料連結起來。

您可以將它用於產品文件網站、工程知識庫，或任何同時需要易讀頁面與結構化重複使用的技術出版品。React 互動島（React islands）會在需要的地方加入互動範例。本網站正是透過 Prism 元件採用此途徑；一般文件在互動式控制項載入之前仍可正常閱讀。

## 從您需要解答的問題開始 {#start-with-the-question-you-need-to-answer}

| 問題 | 延伸閱讀 |
| --- | --- |
| 從原始檔案到瀏覽器之間發生了什麼事？ | [架構](./architecture.md) 說明剖析、檢查、投影、算繪與啟用流程 |
| 哪些部分已開箱即用，哪些部分需要應用程式開發？ | [使用案例](./use-cases.md) 區分靜態出版與需要驗證的服務 |
| 它與其他文件工具相比如何？ | [工程比較](./comparison.md) 檢視算繪、撰寫、搜尋與維運成本 |
| 我實際上可以與哪些內容互動？ | [展示](./showcase.md) 包含可運作的範例並說明其執行邊界 |
| 我該如何撰寫頁面？ | [撰寫指南](./authoring.md) 涵蓋指令、具型別範例、數學公式與互動演練場 |

## 選擇邊界 {#choose-the-boundary}

| 套件 | 職責 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX 剖析、具型別節點、HTML/Markdown/Typst 轉換、語法突顯、數學公式與圖表支援 |
| `@omnitron-dev/lumen` | 語料庫圖譜、驗證閘門、靜態產生與 CLI |
| `@omnitron-dev/lumen-ui` | 文件版面配置、本機搜尋介面，以及用於選擇性啟用互動島的共用 React Context |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan 應用程式中透過 Netron 公開的文件服務、存取投影、具備修訂版本感知的編輯功能與 HTTP MCP 配接器 |
| `@omnitron-dev/lumen-migrate` | Docusaurus 內容轉換與路由／錨點比對 |

Prism 提供 React 元件系統、設計權杖與研究／文件控制項；Lumen 則提供文件與出版生命週期。兩者的角色相輔相成。

靜態建置不需要 Titan 伺服器。僅在應用程式需要經過驗證的文件服務時才加入 Titan-Lumen。公開的靜態建置產物可被任何取得其檔案的人讀取；具權限限制的建置則需要對應的託管邊界。

## 建置文件網站 {#build-a-document-site}

從一份文件與一個設定檔開始。來源目錄會決定文件路由。在預設路由規則下，`docs/intro.md` 會對應為 `/docs/intro`。

:::filetree{title="工程手冊"}
- `docs/` — 公開文件來源
  - `intro.md` — 第一頁
- `lumen.config.ts` — 建置設定
:::

明確設定輸入與輸出目錄：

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

`build` 會在發佈輸出前拒絕無效的路由與損壞的內部連結。`serve` 用於預覽現有的建置結果；它不會啟動後端或部署網站。`dev` 會重新建置受監看的內容並重新載入本機預覽。變更建置設定後請重新啟動它。

## 讀取與重複使用語料庫 {#read-and-reuse-the-corpus}

每份公開文件都附有 Markdown 鏡像。[此頁面的 Markdown 版本](/zh-tw/docs/lumen/overview.md)、[代理程式索引](https://omnitron.dev/llms.txt) 與 [完整公開語料庫](https://omnitron.dev/llms-full.txt) 皆由與網站相同的公開投影產生。

您可以將 Markdown 鏡像與 HTML 頁面並排開啟並比對標題。代理程式索引會連結至各別文件；完整語料庫則將它們合併，方便需要一次下載全部內容的用戶端使用。

預設的靜態受眾為匿名使用者。受限的文件與章節會在產生 HTML、搜尋索引或代理程式匯出內容之前被投影排除。請勿將機密資訊放入公開內容或用戶端 props 中。

## 本機 MCP 存取 {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

官方 MCP SDK 會提供 `search_corpus`、`get_document` 與 `lumen_inspect_ast`。資源路徑相對於語料庫，例如 `lumen://corpus/docs/intro.md`。本機端點僅公開匿名投影：受限的文件與章節不會出現在搜尋、資源及 AST 輸出中。它在啟動時會拒絕遺失或無效的語料庫。

產生此程序的父行程擁有這層本機信任邊界。呼叫端提供的角色不會授予存取權限。若需透過 Netron 進行經過驗證的即時呼叫，請使用 Titan-Lumen 的配接器。兩個配接器共用僅限 Node 執行時期的獨立 `@omnitron-dev/lumen-ast/mcp` 進入點（`createLumenMcpServer`、`MCP_RESOURCE_URI_PREFIX`、`LumenMcpCorpus`、`LumenMcpSearchResult`）；AST 根進入點與瀏覽器進入點不會匯入伺服器 SDK。診斷訊息會輸出至 stderr，且當輸入超過 1 MiB 緩衝區限制時，傳輸層甚至會在換行符號到達前就關閉輸入。

## 程式化語料庫與建置 API {#programmatic-corpus-and-build-api}

直接內嵌 Lumen 的網站與工具可以透過程式化的方式呼叫其語料庫圖譜、驗證閘門、靜態建置器與 CLI 執行器：

| 進入點 | 主要匯出項目 |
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

## 目前邊界 {#current-boundaries}

CLI 已具備可運作的靜態產生、語料庫檢查、公開匯出、本機 MCP、PDF 匯出以及產生的識別碼型別等功能。更進階的服務則屬於獨立的整合項目：Titan-Lumen 必須在應用程式內進行設定，且編輯器元件本身並不會建立持續性儲存服務。

語系中繼資料、翻譯過時檢查以及依語系區分的 Pagefind 索引已內建其中（包含依語系區分的標題索引，以及在具備 ICU 日文斷詞時啟用的已驗證日文斷詞表），而翻譯撰寫工作流程、語系切換介面框架與文件版本控制則仍屬於網站層級的整合。請明確驗證多語系檢索結果。同樣地，程式碼區塊（code fence）並非經過測試的程式：`codeExamplesGate` 僅會檢查空白的頂層範例，而 Twoslash 也只會分析明確標記的程式碼區塊。請參閱 [驗證邊界](./architecture.md#what-checks-prove)。

## 延伸閱讀 {#continue}

- [架構與驗證](./architecture.md)
- [部署選擇與使用案例](./use-cases.md)
- [工程比較](./comparison.md)
- [可運作展示](./showcase.md)
- [撰寫參考](./authoring.md)
- [本網站的建置](./this-site.md)
- [完整公開套件匯出](../reference/api-index.mdx)
