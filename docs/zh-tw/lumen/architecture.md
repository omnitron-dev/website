---
id: "zh-tw/lumen/architecture"
slug: "/zh-tw/docs/lumen/architecture"
title: "Lumen 架構"
description: "追蹤文件從剖析、存取投影、靜態算繪、本機搜尋到瀏覽器啟用的完整流程。"
locale: "zh-tw"
canonicalId: "lumen/architecture"
canonicalSha256: "07df836c21569793"
---

# Lumen 架構 {#lumen-architecture}

Lumen 將文件語意、發佈輸出與瀏覽器行為加以分離。編譯器會產生具備型別的語法樹；語料庫負責指派文件識別碼並解析參照；發佈器則為選定對象產生對應的產出物。隨後，受信任的 React 元件會讓指定區域具備互動性。這種分離設計讓同一份文件能同時供給網頁、Markdown 用戶端、搜尋索引或 PDF 使用，而不需將原始文件視為應用程式模組。

## 探索處理管線 {#explore-the-pipeline}

在此可運作的 Prism 範例中選擇一個階段。剖析、連結解析、驗證、投影與發佈面板會顯示從已安裝的 Lumen API 擷取的結果，示範對象為一個小型虛構語料庫。**啟用（Activate）** 階段包含真實的 React 狀態更新。切換階段本身不會重建網站或啟動任何服務。

<PrismExample example="lumen-pipeline" hydrate="visible" locale="zh-tw" />

**驗證（Verify）** 階段會比較可接受的連結與遺失目標之間的差異；**投影（Project）** 則說明為何在發佈前移除受限內容，與在瀏覽器中隱藏內容有所不同。**算繪（Render）** 可讓您檢視 HTML、Markdown、搜尋記錄與代理程式索引。原始碼面板則會顯示此處使用的範例元件。

## 追蹤文件流程 {#follow-a-document}

| 階段 | 輸入 | 輸出 | 執行環境 |
| --- | --- | --- | --- |
| 剖析（Parse） | Markdown/PDX 與 frontmatter | `LumenDocumentAst`、位置資訊與診斷訊息 | 建置程序；剖析 API 亦可獨立使用 |
| 組裝（Assemble） | 已剖析的文件與路由設定 | 包含 ID、路由、錨點與已宣告關聯的 `CorpusGraph` | 建置程序 |
| 驗證（Verify） | 圖譜、文件樹與選定的驗證閘門 | 包含錯誤或警告的具名結果 | CLI 或您自己的整合程式 |
| 投影（Project） | 語料庫加上對象角色 | 允許存取的文件與區段，以及衍生中繼資料 | 公開算繪、建立索引與匯出之前 |
| 發佈（Publish） | 投影後的文件、受信任的版面配置與互動島登錄表 | HTML、打包資產、Pagefind 檔案、Markdown 鏡像與代理程式匯出檔 | 建置程序 |
| 啟用（Activate） | 已發佈的 HTML、互動島描述元與用戶端登錄表 | 位於 `LumenShell` 下的互動式元件 | 讀者的瀏覽器 |

各階段說明的是職責劃分，並不保證每個指令都會執行所有驗證閘門。[驗證表](#what-checks-prove)說明了這項區別。瀏覽器啟用階段既不會重新剖析整個原始語料庫，也不會啟動 Titan 服務。

## 文件是資料，元件則是受信任的程式碼 {#a-document-is-data-a-component-is-trusted-code}

公開的 `@omnitron-dev/lumen-ast` 進入點匯出了 `parseDocument`、`parseDocumentSync`、強型別節點與轉換函式。剖析器接受 Markdown、支援的指令以及字面 PDX 小工具（widget）。它不會執行文件文字中的 MDX 匯入、任意 JavaScript 運算式或事件處理常式運算式。

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

小工具會指定網站受信任登錄表中的某個元件，並傳遞可序列化的資料。建置階段需要該元件來產生實用的初始預覽；瀏覽器則需要對應的登錄項目來附加互動行為。若缺少登錄項目，這屬於整合錯誤，系統不會根據名稱自動推斷出新元件。

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` 是本網站對 Prism `ComponentExample` 的包裝元件；它並非每個專案都能使用的內建 Lumen 標籤。其原始碼與預覽皆來自同一個範例模組。有關登錄與原始碼顯示的詳細資訊，請參閱[撰寫文件](./authoring.md)。

## 圖譜串連各份文件 {#the-graph-connects-documents}

`CorpusGraph` 會儲存文件 ID、原始路徑、輸出路由、標題錨點、數學物件與關聯性。連結可以透過圖譜進行解析，而不必僅依賴檔案名稱。明確的相依性邊線（dependency edge）會參與相依排序；一般的導覽連結則允許形成循環。

`lumen types --outDir generated` 會發佈公開文件 ID、路由與數學物件 ID 的聯集型別。應用程式可以在需要編譯時期識別碼檢查的位置使用這些宣告。這不會自動為應用程式程式碼中的每個 Markdown 連結或任意字串加上型別。

## 檢查項目所驗證的內容 {#what-checks-prove}

| 檢查項目 | 已實作的驗證依據 | 限制 |
| --- | --- | --- |
| 剖析與路由組裝 | 語法診斷訊息；重複的 ID/路由與無效的路由會遭到拒絕 | 語法正確的文件仍可能包含不正確的陳述 |
| `linksGate` 與 `anchorsGate` | 內部目標與片段皆可在語料庫中解析 | 外部 URL 與已部署的 HTTP 行為需另行檢查 |
| `codeDefaultsGate` | 將選定的已記錄預設值與支援的 TypeScript 宣告進行比對，包含明確參照的原始檔 | 無法推斷所有的執行時期預設值或組態分支 |
| `undocumentedExportsGate` | 將已宣告的符號與選定的原始碼匯出項目和文件證據進行比對 | 僅提及符號名稱並不代表已涵蓋其行為說明 |
| `codeExamplesGate` | 拒絕空白的頂層程式碼區塊 | 不會編譯或執行範例程式碼 |
| `mathKernelGate` | 數學相依性/參照完整性、循環檢查與過時翻譯診斷 | 它並非證明輔助工具或定理驗證器 |
| `typescript twoslash` 程式碼區塊 | 使用隨附標準函式庫對該程式碼區塊進行 TypeScript 語言服務分析 | 不會執行範例或解析本網站的工作區相依套件 |

`lumen check` 會執行內建的驗證閘門集與已設定的自訂閘門；`--gates` 參數可用來選取子集。`lumen build` 會執行剖析/路由檢查、已設定的連結/錨點檢查與自訂閘門，但不會隱含執行整套 `check` 檢查。當遇到斷裂的連結與錨點必須中止發佈時，請將它們設定為 `throw`。

本儲存庫額外加入了原始碼、匯入、路由與瀏覽器檢查，以驗證其自身的承諾。這些指令碼屬於網站整合項目，並非新建 Lumen 專案會自動繼承的功能。任何檢查失敗都應明確指出其依據：剖析錯誤、無法解析的錨點、無效的匯入、無法存取的控制項或不精確的說明文字。

## 單一公開投影，多種輸出格式 {#one-public-projection-several-outputs}

預設對象為匿名使用者。`projectDocumentAst`、`projectCorpusDocument` 與 `projectCorpus` 會在衍生公開輸出之前先套用存取規則。投影後的樹狀結構會為 HTML、搜尋文字、Markdown 鏡像與代理程式匯出檔提供內容。公開導覽與版面配置資料必須使用同一份投影後的語料庫。

靜態產出物在請求時期沒有身分檢查。任何取得特權建置結果的人都能讀取其中的檔案，包含搜尋分片（search shard）與 Markdown 匯出檔。請將公開與特權產出物保存在各自獨立的發佈邊界中，並檢查所有的輸出格式。隱藏導覽項目並不是存取控制原則。

Pagefind 會在建置期間建立本機索引。瀏覽器會從網站主機擷取已發佈的模組與分片；一般查詢不需要外部搜尋 SaaS 服務或 Titan 端點。您的代管日誌、自訂互動島、分析工具與額外搜尋提供者仍屬於獨立的隱私決策。Pagefind 會依據每份文件的標準語系（canonical locale）建立索引（僅在省略時才退回使用設定的預設值），輸出各語系的標題索引（`lumen-titles.<tag>.<hash>.json`），且當日文 ICU 支援偵測到無歧義的詞界時，會輸出經過驗證的日文斷詞表（`lumen-segments.ja.<hash>.json`），並在使用摘要驗證的情況下按需載入。Worker 與行內搜尋用戶端皆使用 `pagefind-entry.json` 的 SHA-256 作為其中繼資料快取標籤，單一檔案傳輸允許 15 秒閒置時間與總計 90 秒的逾時限制，並在發生暫時性網路錯誤或 408/429/5xx 錯誤時執行一次繞過快取的重試；部署時請將整個 `pagefind/` 目錄一併部署，並明確驗證輸出的語言索引。

若手冊代管於 `/manual/` 路徑下，請將自訂的 `LumenSearchDialog` 指向 `/manual/pagefind/pagefind.js`。Lumen 0.4.13 會以相對於索引的路徑儲存路由，並交由 Pagefind 解析部署前綴。其公開的 `buildSearchIndex` 項目包含完整的網站路徑，並遵守 `trailingSlash` 設定。

## 靜態 HTML 與選擇性 React 啟用 {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` 匯出了 `LumenShell`、互動島執行時期原語、導覽與搜尋元件。各互動島共用外殼的 React Provider Context。它們的 `load`、`idle`、`visible`、`interaction` 或自訂的 `on<event>` 觸發條件控制了啟用時機（props 會跨越嚴格的 JSON 邊界，上限為 `MAX_ISLAND_PROPS_BYTES` = `256 KiB` 以及 `64` 層巢狀深度）。執行時期會在取代元件提交完成前保留伺服器預覽畫面；在延遲載入的程式碼載入期間，原始 HTML 仍可維持顯示與可用狀態。

本手冊為其頁首、搜尋與範例提供全站共用的用戶端程式。對於使用預設版面配置與用戶端的專案，Lumen 僅會在包含文件分頁標籤、圖表或小工具的頁面上載入用戶端程式。若某份手冊中唯一的控制項只有 `:::tabs` 群組，系統會為其提供鍵盤導覽支援，而同一建置中的純 Markdown 頁面則完全不需要用戶端指令碼。所有面板在啟用前皆保持可閱讀狀態。在分頁標籤注水（hydration）期間，已經擁有鍵盤焦點的面板會優先於 URL 片段（fragment），並將其值傳遞至相符的 `syncKey` 群組；同時，`LumenShell` 會延後收合靜態分頁面板，直到文件中任何位置正在進行的指標按壓（pointer press）動作結束為止，以確保分頁群組下方的連結不會在點擊當下發生位移。

互動島並非安全性沙箱。其受信任的元件程式碼具備您用戶端應用程式的一般權限。隔離的 QuickJS 測試環境（playground）則是採用不同邊界的獨立執行機制。切勿將互動島的延遲載入當作存取限制手段。

Mermaid 同樣屬於獨立的瀏覽器工作負載：其實際引擎會在啟用後將圖表原始碼轉換為 SVG。若沒有 JavaScript，讀者仍會保留原始碼備援內容。語法突顯、明確要求的 Twoslash 分析以及 KaTeX HTML 排版則可在建置期間完成。這些作業各自具備不同的執行成本，不應混為一談並宣稱所有功能皆為靜態產生。

### 算繪大型語料庫 {#rendering-a-large-corpus}

從 Lumen 0.4.13 開始，算繪器預設每次同時處理四份文件。在 `lumen.config.ts` 中設定 `renderConcurrency` 即可指定不同的正整數。每個頁面的 30 秒期限會從其開始算繪時起算。若某個頁面算繪失敗，Lumen 會取消所有進行中的算繪作業，並保留上一個已發佈的版本世代（generation）。即使較後面的頁面先完成算繪，路由與資訊清單（manifest）項目仍會依照語料庫順序排列。算繪器會在各頁面之間讓出執行權，讓暫止中的 React 預覽畫面能在平行建置期間完成載入。對於使用單一不可變 Prism 識別設定的靜態建置，`externalSsrStyles: true`、`cacheSsrThemes: true`（底層由 `@omnitron-dev/prism/core` 的 `createPrismSsrThemeScope()` 支援）、`singleClientStylesheet: true` 與 `compactCodeLines: true` 會跨頁面去除重複的共用 CSS 與程式碼行包裝元素。以程式化方式呼叫的使用端，可將語料庫載入、檢查與算繪流程包裝在 `withLumenProject(root, async ({ config, build }) => { ... })` 中。
[靜態算繪器](https://github.com/omnitron-dev/omni/blob/v0.4.42/packages/lumen/src/ssg/ssg-engine.ts)

## 格式與執行時期進入點 {#formats-and-runtime-entry-points}

| 需求 | 公開進入點或指令 | 整合邊界 |
| --- | --- | --- |
| 解析或轉換文件 | `@omnitron-dev/lumen-ast` | 具型別樹狀結構與輸出轉換 |
| 瀏覽器語法突顯或圖表 | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | 載入特定的瀏覽器功能；避免廣泛匯入伺服器導向的模組 |
| 靜態專案 | `@omnitron-dev/lumen`, `lumen check/build/serve` | 建置設定、語料庫、版面配置與部署 |
| 共用 UI 與互動島（islands） | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | 明確註冊元件與用戶端行為 |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | 僅限 Node 的離線 Typst worker；選定的紙張區段與字型 |
| 本機代理程式存取 | `lumen mcp --stdio` | 匿名本機語料庫投影；僅限 Node 的 MCP 合約 |
| 經身分驗證的即時文件 | `@omnitron-dev/titan-lumen` | 主機應用程式、已核准的 Netron 身分、持續性與原則 |

PDF 匯出使用真正的 Typst 編譯器，搭配隨附字型與記憶體內來源。它不會查詢套件登錄庫或主機字型。不支援的數學公式或缺少字形將會失敗；圖表在此輸出中會保留原始碼。這是文件匯出，而非網站 React 版面配置的螢幕擷取畫面。

Titan-Lumen 公開了 `LumenService`、其模組工廠、存取篩選、具備修訂版本感知的即時編輯功能以及 `LumenMcpAdapter`（請參閱 [Titan-Lumen 模組指南](../titan/modules/lumen.mdx)）。角色來自已核准的 Netron 叫用。HTTP MCP 配接器會透過主機現有的 Netron 處理常式進行委派；它不會建立另一套驗證堆疊或接聽程式。本機檔案搜尋不同於靜態 Pagefind 搜尋。設定為選用的知識庫會增加額外的擷取相依性。目前的伺服器搜尋接受 `locale` 選項，但未將其套用至任一來源；請勿將該選項作為強制執行的語言篩選條件使用。要修正此問題，需要一套在套用結果數量限制之前生效的共用篩選合約，其中也包含知識庫擷取。

## 重現逐步導覽 {#reproduce-the-walkthrough}

在此網站儲存庫中，`.xec/tasks/lumen-example.js` 中的 Xec 工作會使用公開套件匯出建置一個包含兩份文件的暫時語料庫。它會執行實際的剖析器、圖形、連結／錨點閘門、受眾投影、序列化器與 Pagefind 建置器，然後將結果擷取並儲存於 `src/data/lumen-pipeline.json`。

在完成鎖定相依套件安裝後，從網站儲存庫根目錄執行：

```bash
pnpm exec xec run check-lumen-example
```

此檢查會將擷取的結果與已安裝的 SDK 進行比較，其中包含一個刻意損壞的連結，以及公開輸出中對範例團隊備註的省略。一般的 `pnpm build` 已包含此檢查。使用 `pnpm exec xec run update-lumen-example` 可重新產生測試夾具以供檢閱。這是網站示範用的檢查，並非額外內建的 Lumen 指令。完整的靜態網站仍需要執行其自身的建置與瀏覽器驗證。

## 檢視實作 {#review-the-implementation}

主要的原始碼邊界位於 `packages/lumen-ast/src/compiler`、`packages/lumen/src/corpus`、`packages/lumen/src/gates`、`packages/lumen/src/ssg`、`packages/lumen/src/search`、`packages/lumen-ui/src/hydration` 與 `packages/titan-lumen/src`。套件資訊清單（package manifests）定義了哪些進入點是公開的。請針對您所依賴的行為閱讀實作與測試；僅憑匯出的型別名稱與歷史稽核報告本身並不足以確立該行為。

## 延伸閱讀 {#see-also}

- [使用案例與部署職責](./use-cases.md)
- [工程比較](./comparison.md)
- [運作展示](./showcase.md)
- [撰寫與匯出指令](./authoring.md)
- [本網站的實作](./this-site.md)
