---
id: "zh-tw/lumen/architecture"
slug: "/zh-tw/docs/lumen/architecture"
title: "Lumen 架構"
description: "追蹤文件經過解析、存取投影、靜態算繪、本機搜尋與瀏覽器啟用的完整流程。"
locale: "zh-tw"
canonicalId: "lumen/architecture"
canonicalSha256: "adeac2dc5c5c9a84"
---

# Lumen 架構 {#lumen-architecture}

Lumen 將文件語意、發佈與瀏覽器行為加以分離。編譯器會產生具型別的樹狀結構；語料庫負責指派文件識別碼並解析參照；發佈器則輸出選定受眾的產物。接著由受信任的 React 元件使選定區域具備互動性。這種分離設計讓同一份文件能同時提供給網頁、Markdown 用戶端、搜尋索引或 PDF，而無需將來源視為應用程式模組。

## 探索管線 {#explore-the-pipeline}

請在此可運作的 Prism 範例中選擇一個階段。解析、連結解析、驗證、投影與發佈面板會顯示從已安裝的 Lumen API 擷取的結果，對象為一個小型虛構語料庫。**Activate（啟用）**階段包含真實的 React 狀態更新。選擇階段本身不會重建網站或啟動服務。

<PrismExample example="lumen-pipeline" hydrate="visible" locale="zh-tw" />

**Verify（驗證）**階段比較了可接受的連結與缺失的目標；**Project（投影）**展示了在發佈前移除受限內容與在瀏覽器中隱藏它的差異。**Render（算繪）**則讓您檢視 HTML、Markdown、搜尋紀錄與代理索引。來源面板會公開此處使用的範例元件。

## 追蹤文件流程 {#follow-a-document}

| 階段 | 輸入 | 輸出 | 執行環境 |
| --- | --- | --- | --- |
| 解析（Parse） | Markdown/PDX 與 frontmatter | `LumenDocumentAst`、位置資訊與診斷訊息 | 建置程序；解析 API 亦可獨立使用 |
| 組裝（Assemble） | 已解析的文件與路由設定 | 包含 ID、路由、錨點與宣告關聯的 `CorpusGraph` | 建置程序 |
| 驗證（Verify） | 圖譜、文件樹與選定的閘道 | 具名稱的結果（含錯誤或警告） | CLI 或您自己的整合程式 |
| 投影（Project） | 語料庫加上受眾角色 | 允許的文件與區段，附帶衍生中繼資料 | 公開算繪、建立索引與匯出之前 |
| 發佈（Publish） | 投影後的文件、受信任版面配置與島嶼登錄表 | HTML、打包資產、Pagefind 檔案、Markdown 鏡像與代理匯出 | 建置程序 |
| 啟用（Activate） | 已發佈的 HTML、島嶼描述子與用戶端登錄表 | `LumenShell` 下的互動式元件 | 讀者的瀏覽器 |

這些階段描述的是職責劃分，並不保證每個指令都會執行所有閘道。[驗證表](#what-checks-prove)說明了這項差異。瀏覽器啟用既不會重新解析整個來源語料庫，也不會啟動 Titan 服務。

## 文件是資料；元件是受信任的程式碼 {#a-document-is-data-a-component-is-trusted-code}

公開的 `@omnitron-dev/lumen-ast` 進入點匯出了 `parseDocument`、`parseDocumentSync`、具型別的節點與轉換函式。解析器接受 Markdown、支援的指令以及字面上的 PDX 小工具。它不會執行文件文字中的 MDX 匯入、任意 JavaScript 運算式或事件處理常式運算式。

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

小工具會指定網站受信任登錄表中的某個元件，並傳遞可序列化的資料。建置階段需要該元件來產生有用的初始預覽；瀏覽器則需要對應的註冊項目來附加行為。缺少註冊項目屬於整合錯誤，系統不會根據名稱推斷出新元件。

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` 是本網站對 Prism 的 `ComponentExample` 所做的包裝；它並不是每個專案皆可用的內建 Lumen 標籤。其原始碼與預覽皆來自同一個範例模組。有關註冊與原始碼顯示的詳細資訊，請參閱[撰寫指南](./authoring.md)。

## 圖譜串聯文件 {#the-graph-connects-documents}

`CorpusGraph` 儲存文件 ID、來源路徑、輸出路由、標題錨點、數學物件與關聯。連結可以透過圖譜來解析，而不僅依賴檔案名稱。明確的相依邊會參與相依排序；一般導覽連結則可能形成循環。

`lumen types --outDir generated` 會發佈公開文件 ID、路由與數學物件 ID 的聯集型別。應用程式可以在需要編譯時期識別碼檢查的位置取用這些宣告。這不會自動為應用程式碼中的每個 Markdown 連結或任意字串加上型別。

## 檢查能證明什麼 {#what-checks-prove}

| 檢查項目 | 已實作的證據 | 限制 |
| --- | --- | --- |
| 解析與路由組裝 | 語法診斷；重複的 ID/路由與無效路由會遭到拒絕 | 有效的文件仍可能包含錯誤的論述 |
| `linksGate` 與 `anchorsGate` | 內部目標與片段皆可在語料庫中解析 | 外部 URL 與已部署的 HTTP 行為需要另外檢查 |
| `codeDefaultsGate` | 將選定的文件預設值與支援的 TypeScript 宣告（包含明確參照的原始碼檔案）進行比對 | 無法推斷所有的執行時期預設值或設定分支 |
| `undocumentedExportsGate` | 將已宣告的符號與選定的原始碼匯出項目與文件證據進行比對 | 僅提及符號並不能證明行為涵蓋率 |
| `codeExamplesGate` | 拒絕空白的頂層程式碼區塊 | 不會編譯或執行範例 |
| `mathKernelGate` | 數學相依性/參照完整性、循環檢查與過期翻譯診斷 | 不是證明輔助工具或定理驗證器 |
| `typescript twoslash` 程式碼區塊 | 使用打包的標準函式庫對該區塊進行 TypeScript 語言服務分析 | 不會執行範例，也不會解析本網站的工作區相依套件 |

`lumen check` 會執行內建的閘道集與已設定的自訂閘道；`--gates` 則可選擇子集。`lumen build` 會執行解析/路由檢查、已設定的連結/錨點檢查與自訂閘道，而不會隱含執行整個 `check` 套件。當發佈作業必須在遇到毀損連結或錨點時停止，請將其設定為 `throw`。

本存放庫新增了原始碼、匯入、路由與瀏覽器檢查，以涵蓋其自身的保證。這些腳本屬於網站整合層級，並非新 Lumen 專案會自動繼承的能力。失敗時應指明其證據：解析錯誤、未解析的錨點、無效的匯入、無法存取的控制項或不準確的說明文字。

## 單一公開投影，多種輸出 {#one-public-projection-several-outputs}

預設受眾為匿名使用者。`projectDocumentAst`、`projectCorpusDocument` 與 `projectCorpus` 會在衍生公開輸出之前套用存取規則。投影後的樹狀結構會為 HTML、搜尋文字、Markdown 鏡像與代理匯出提供內容。公開導覽與版面配置資料必須使用同一份投影後的語料庫。

靜態產物不具備請求時期的身分檢查。任何取得特權建置結果的人都能讀取其中的檔案，包括搜尋分片與 Markdown 匯出。請將公開產物與特權產物保存在分開的發佈邊界中，並檢視所有輸出格式。隱藏導覽項目並非存取原則。

Pagefind 會在建置期間建立本機索引。瀏覽器會從網站主機擷取其發佈的模組與分片；一般查詢不需要搜尋 SaaS 或 Titan 端點。您的託管記錄、自訂島嶼、分析工具與額外搜尋提供者仍屬於獨立的隱私決策。Pagefind 會依據每份文件的標準語系建立索引（僅在省略時才退回至設定的預設值），輸出各語系的標題索引（`lumen-titles.<tag>.<hash>.json`），並且在日文 ICU 支援偵測到明確邊界時，輸出經過驗證的日文斷詞表（`lumen-segments.ja.<hash>.json`），於需要時透過摘要驗證載入。Worker 與行內搜尋用戶端皆使用 `pagefind-entry.json` 的 SHA-256 作為其中繼資料快取標籤，允許每個檔案傳輸最多 15 秒閒置時間 / 90 秒總時間，並在發生暫時性網路/408/429/5xx 錯誤時執行一次略過快取的重試；請將整個 `pagefind/` 目錄一併部署，並明確驗證輸出的語言索引。

若手冊託管於 `/manual/`，請將自訂的 `LumenSearchDialog` 指向 `/manual/pagefind/pagefind.js`。Lumen 0.4.13 會相對於索引儲存路由，並交由 Pagefind 解析部署前綴。其公開的 `buildSearchIndex` 項目包含完整的網站路徑並遵循 `trailingSlash`。

## 靜態 HTML 與選擇性 React 啟用 {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` 匯出了 `LumenShell`、島嶼執行時期基本元件、導覽元件與搜尋元件。島嶼會共享殼層的 React provider context，並透過 `load`、`idle`、`visible` 或 `interaction` 觸發器控制啟用時機。執行時期會保留伺服器預覽，直到替代元件完成提交；在延遲程式碼載入期間，來源 HTML 仍保持可用。

本手冊為其頁首、搜尋與範例提供了全站用戶端。對於使用預設版面配置與用戶端的專案，Lumen 會在包含文件分頁、圖表或小工具的頁面上載入用戶端。僅包含 `:::tabs` 群組作為控制項的手冊會取得鍵盤導覽功能，而同一建置中的純 Markdown 頁面則不需要用戶端腳本。所有面板在啟用前皆維持可讀狀態。在分頁水合期間，已包含鍵盤焦點的面板會優先於 URL 片段，並將其值傳播至相符的 `syncKey` 群組；同時，`LumenShell` 會延遲摺疊靜態分頁面板，直到文件中任何位置正在進行的指標按壓結束為止，以避免分頁群組下方的連結在點擊時發生位移。

島嶼並非安全性沙箱。其受信任的元件程式碼具備您用戶端應用程式的一般能力。隔離的 QuickJS 演練場則是具有不同邊界的獨立執行機制。切勿將島嶼的延遲載入當作存取限制。

Mermaid 同樣是獨立的瀏覽器工作負載：其實際引擎會在啟用後將圖表原始碼轉換為 SVG。若沒有 JavaScript，讀者仍會保留原始碼備案。語法突顯、明確要求的 Twoslash 分析與 KaTeX HTML 排版則可在建置期間完成。這些操作具有不同的成本，不應一概宣稱所有功能皆為靜態。

### 算繪大型語料庫 {#rendering-a-large-corpus}

自 Lumen 0.4.13 起，算繪器預設每次同時處理四份文件。在 `lumen.config.ts` 中設定 `renderConcurrency` 即可選擇不同的正整數。每個頁面的 30 秒期限會在其開始算繪時啟動。若某個頁面失敗，Lumen 會取消進行中的算繪並保留先前的已發佈世代。即使較後的頁面先完成，路由與清單項目仍會遵循語料庫順序。算繪器會在頁面之間讓出執行權，讓暫止的 React 預覽能在平行建置期間完成載入。對於使用單一不可變 Prism 識別身分的靜態建置，`externalSsrStyles: true`、`cacheSsrThemes: true`（底層由 `@omnitron-dev/prism/core` 的 `createPrismSsrThemeScope()` 支援）、`singleClientStylesheet: true` 與 `compactCodeLines: true` 會跨頁面去除重複的通用 CSS 與行包裝器。以程式設計方式使用的取用者可將語料庫載入、檢查與算繪包裝在 `withLumenProject(root, async ({ config, build }) => { ... })` 中。
[靜態算繪器](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/lumen/src/ssg/ssg-engine.ts)

## 格式與執行時期進入點 {#formats-and-runtime-entry-points}

| 需求 | 公開進入點或指令 | 整合邊界 |
| --- | --- | --- |
| 解析或轉換文件 | `@omnitron-dev/lumen-ast` | 型別化語法樹與輸出轉換 |
| 瀏覽器語法突顯或圖表 | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | 載入特定的瀏覽器功能；避免進行廣泛的伺服器導向匯入 |
| 靜態專案 | `@omnitron-dev/lumen`, `lumen check/build/serve` | 建置組態、語料庫、版面配置與部署 |
| 共用 UI 與互動區塊（Islands） | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | 明確註冊元件與用戶端行為 |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | 僅限 Node 的離線 Typst 工作執行緒；選定的紙張區段與字型 |
| 本機代理存取 | `lumen mcp --stdio` | 匿名本機語料庫投影；僅限 Node 的 MCP 合約 |
| 經身分驗證的即時文件 | `@omnitron-dev/titan-lumen` | 主機應用程式、已核准的 Netron 身分、永續性與原則 |

PDF 匯出會使用真正的 Typst 編譯器，搭配內建字型與記憶體內來源。它不會查詢套件登錄檔或主機字型。不支援的數學運算式或缺少的字形會導致失敗；圖表在此輸出中會保留原始碼。這是一項文件匯出功能，而非網站 React 版面配置的螢幕截圖。

Titan-Lumen 會公開 `LumenService`、其模組工廠、存取篩選、具備修訂版本感知的即時編輯，以及 `LumenMcpAdapter`（請參閱 [Titan-Lumen 模組指南](../titan/modules/lumen.mdx)）。角色來自已核准的 Netron 呼叫。HTTP MCP 配接器會透過主機現有的 Netron 處理常式進行委派；它不會建立另一套驗證堆疊或接聽程式。本機檔案搜尋與靜態 Pagefind 搜尋彼此獨立。選用組態的知識庫會增加額外的檢索相依性。目前的伺服器搜尋雖然接受 `locale` 選項，但並未將其套用至任一來源；請勿將該選項作為強制性的語言篩選器使用。若要修正此問題，必須建立一套在套用結果數量上限之前即生效的共用篩選合約，其中也包含知識庫檢索。

## 重現逐步演練 {#reproduce-the-walkthrough}

在此網站儲存庫中，位於 `.xec/tasks/lumen-example.js` 的 Xec 工作會使用公開套件匯出來建置包含兩份文件的暫存語料庫。它會執行真正的剖析器、圖表、連結／錨點閘門、目標受眾投影、序列化程式與 Pagefind 建置器，接著將結果擷取至 `src/data/lumen-pipeline.json`。

完成凍結的相依套件安裝後，請在網站儲存庫根目錄執行：

```bash
pnpm exec xec run check-lumen-example
```

此檢查會將擷取的結果與已安裝的 SDK 進行比對，其中包括一個刻意損壞的連結，以及從公開輸出中省略範例團隊備註的狀況。一般的 `pnpm build` 已包含此檢查。若要重新產生測試固定資料（fixture）以供檢閱，請使用 `pnpm exec xec run update-lumen-example`。這是網站的示範檢查，而非額外內建的 Lumen 指令。完整的靜態網站仍需要各自執行建置與瀏覽器驗證。

## 檢視實作 {#review-the-implementation}

主要的原始碼邊界為 `packages/lumen-ast/src/compiler`、`packages/lumen/src/corpus`、`packages/lumen/src/gates`、`packages/lumen/src/ssg`、`packages/lumen/src/search`、`packages/lumen-ui/src/hydration` 與 `packages/titan-lumen/src`。套件資訊清單會定義哪些進入點為公開。請閱讀您所依賴行為的實作與測試；匯出的型別名稱與歷史稽核報告本身並不足以保證該行為。

## 另請參閱 {#see-also}

- [使用案例與部署職責](./use-cases.md)
- [工程比較](./comparison.md)
- [運作展示](./showcase.md)
- [編寫與匯出指令](./authoring.md)
- [本網站的實作](./this-site.md)
