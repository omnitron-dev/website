---
id: "zh-tw/lumen/overview"
slug: "/zh-tw/docs/lumen/overview"
title: "Lumen 總覽"
description: "使用 Lumen 建置靜態文件網站，並為您的出版物選擇所需的套件。"
locale: "zh-tw"
canonicalId: "lumen/overview"
canonicalSha256: "ce555813282079a8"
---

# Lumen {#lumen}

Lumen 是 Omnitron 的文件編譯器與發布系統。它能將 Markdown 與 PDX 文件語料庫轉換為靜態 HTML、本機搜尋索引、Markdown 鏡像與代理人（agent）可讀的匯出內容。具備型別的文件樹與語料庫圖（corpus graph）會將這些輸出連結至路由、標題、參照與存取中繼資料。

您可以將它用於產品文件網站、工程知識庫，或需要同時兼顧可讀頁面與結構化重複使用的技術出版物。React islands 會在合適的地方加入互動式範例。本網站正是搭配 Prism 元件採用這條路徑；在互動式控制項載入之前，一般文件仍可正常閱讀。

## 從您需要解答的問題開始 {#start-with-the-question-you-need-to-answer}

| 問題 | 接下來閱讀 |
| --- | --- |
| 在原始檔案與瀏覽器之間發生了什麼事？ | [架構](./architecture.md) 說明解析、檢查、投影、算繪與啟用流程 |
| 哪些部分已就緒，哪些需要應用程式開發？ | [使用案例](./use-cases.md) 區分靜態發布與需要驗證的服務 |
| 它與其他文件工具相比如何？ | [工程比較](./comparison.md) 檢視算繪、撰寫、搜尋與維運成本 |
| 我實際上可以與哪些內容互動？ | [展示](./showcase.md) 包含可運作的範例並說明其執行邊界 |
| 我該如何撰寫頁面？ | [撰寫指南](./authoring.md) 涵蓋指令、具型別範例、數學公式與互動遊樂場 |

## 選擇邊界 {#choose-the-boundary}

| 套件 | 職責 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX 解析、具型別節點、HTML/Markdown/Typst 轉換、語法突顯、數學公式與圖表支援 |
| `@omnitron-dev/lumen` | 語料庫圖、驗證閘門、靜態產生與 CLI |
| `@omnitron-dev/lumen-ui` | 文件版面配置、本機搜尋 UI 與用於選擇性啟用 islands 的共用 React context |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan 應用程式中透過 Netron 公開的文件服務、存取投影、具備修訂感知的編輯功能與 HTTP MCP 轉接器 |
| `@omnitron-dev/lumen-migrate` | Docusaurus 內容轉換與路由／錨點比對 |

Prism 提供 React 元件系統、設計權杖（design tokens）以及研究／文件控制項；Lumen 則提供文件與發布生命週期。兩者角色相輔相成。

靜態建置不需要 Titan 伺服器。僅在應用程式需要經過驗證的文件服務時才需加入 Titan-Lumen。公開的靜態產出物可由任何取得其檔案的人讀取；具備權限控管的建置則需要對應的託管邊界。

## 建置文件網站 {#build-a-document-site}

從一份文件與一個組態檔案開始。來源目錄決定了文件路由。依照預設的路由規則，`docs/intro.md` 會對應為 `/docs/intro`。

:::filetree{title="工程手冊"}
- `docs/` — 公開文件來源
  - `intro.md` — 第一頁
- `lumen.config.ts` — 建置組態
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

`build` 會在發布輸出前拒絕無效的路由與損壞的內部連結。`serve` 用於預覽現有的建置結果；它不會啟動後端或部署網站。`dev` 會重新建置受監看的內容並重新載入本機預覽。變更建置組態後請重新啟動它。

## 閱讀與重複使用語料庫 {#read-and-reuse-the-corpus}

每份公開文件都設有 Markdown 鏡像。[本頁的 Markdown 版本](/zh-tw/docs/lumen/overview.md)、[代理人索引](https://omnitron.dev/llms.txt)以及[完整公開語料庫](https://omnitron.dev/llms-full.txt)皆是從與網站相同的公開投影產生的。

在 HTML 頁面旁開啟 Markdown 鏡像並比對標題。代理人索引會連結至個別文件，而完整語料庫則將它們合併，方便需要單次下載的用戶端使用。

預設的靜態目標對象為匿名存取。受限的文件與區段會在產生 HTML、搜尋或代理人匯出內容之前被投影排除。請勿將機密資訊放入公開內容或用戶端屬性（props）中。

## 本機 MCP 存取 {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

官方 MCP SDK 提供 `search_corpus`、`get_document` 與 `lumen_inspect_ast`。資源路徑相對於語料庫，例如 `lumen://corpus/docs/intro.md`。此本機端點僅公開匿名投影：受限的文件與區段不會出現在搜尋結果、資源或 AST 輸出中。若啟動時語料庫缺失或無效，它會予以拒絕。

建立程序的行程擁有此本機信任邊界。呼叫端提供的角色不會授予額外存取權限。若要透過 Netron 進行經過驗證的即時呼叫，請使用 Titan-Lumen 的轉接器。這兩個轉接器共用隔離的僅限 Node 環境之 `@omnitron-dev/lumen-ast/mcp` 進入點（`createLumenMcpServer`、`MCP_RESOURCE_URI_PREFIX`、`LumenMcpCorpus`、`LumenMcpSearchResult`）；AST 根進入點與瀏覽器進入點不會匯入伺服器 SDK。診斷訊息會輸出至 stderr，且當輸入超過 1 MiB 緩衝區上限時，傳輸層甚至會在換行符號到達前便關閉該輸入。

## 程式化語料庫與建置 API {#programmatic-corpus-and-build-api}

直接嵌入 Lumen 的網站與工具可透過程式方式呼叫其語料庫圖、驗證閘門、靜態建置器與 CLI 執行器：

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

### 數學出版物與替代證明 {#mathematical-publications}

`CorpusGraph` 可跨版本與語系追蹤已發布的數學命題（`CorpusMathClaim`、`CorpusMathProof`、`CorpusMathPublication`、`CorpusMathOccurrence`、`CorpusMathSupport`），並在來源文件被取代或移除時重新計算支援狀態：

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

在為受限目標對象檢查 `getMathSupport` 之前，請先查詢 `projectCorpus(graph, { roles })`，以確保被排除的來源無法提供證明支援；當多個版本共用相同錨點時，請使用 `resolveMathRef(anchor, docId)`。

## 目前邊界 {#current-boundaries}

CLI 已具備可運作的靜態產生、語料庫檢查、公開匯出、本機 MCP、PDF 匯出與產生的識別碼型別等功能。更豐富的服務屬於獨立整合項目：Titan-Lumen 必須在應用程式內部進行組態設定，而編輯器元件本身並不會自動建立持久化服務。

語系中繼資料、翻譯過時檢查與依語系區分的 Pagefind 索引皆已內建（包含依語系區分的標題索引，以及在具備 ICU 日文斷詞時經驗證的日文斷詞表），而翻譯撰寫工作流程、語系切換介面與文件版本管理仍屬於網站層級的整合項目。請明確驗證多語系檢索結果。同樣地，程式碼區塊並不等於經過測試的程式：`codeExamplesGate` 僅檢查空的頂層範例，而 Twoslash 只會分析明確標記的程式碼區塊。請參閱[驗證邊界](./architecture.md#what-checks-prove)。

## 延伸閱讀 {#continue}

- [架構與驗證](./architecture.md)
- [部署選擇與使用案例](./use-cases.md)
- [工程比較](./comparison.md)
- [運作展示](./showcase.md)
- [撰寫參考](./authoring.md)
- [本網站的建置](./this-site.md)
- [確切的公開套件匯出](../reference/api-index.mdx)
