---
id: "zh-tw/lumen/architecture"
slug: "/zh-tw/docs/lumen/architecture"
title: "Lumen 架構"
description: "追蹤文件經過剖析、存取投影、靜態算繪、本機搜尋與瀏覽器啟用的完整流程。"
locale: "zh-tw"
canonicalId: "lumen/architecture"
canonicalSha256: "ae98326d8e231679"
---

# Lumen 架構 {#lumen-architecture}

Lumen 將文件語意、發佈與瀏覽器行為分離。編譯器會產生具型別的樹狀結構；語料庫負責指派文件識別碼並解析參照；發佈器則輸出選定受眾的產物。接著由受信任的 React 元件讓指定區域具備互動性。這種分離設計讓同一份文件能夠同時供應網頁、Markdown 用戶端、搜尋索引或 PDF，而無須將來源視為應用程式模組。

## 探索管線 {#explore-the-pipeline}

請在這個運作中的 Prism 範例裡選擇一個階段。剖析、連結解析、驗證、投影與發佈面板會顯示從已安裝的 Lumen API 針對小型虛構語料庫擷取的結果。**啟用（Activate）**階段包含真實的 React 狀態更新。選擇階段本身不會重建網站或啟動服務。

<PrismExample example="lumen-pipeline" hydrate="visible" locale="zh-tw" />

**驗證（Verify）**階段會比較已接受的連結與遺失的目標；**投影（Project）**階段則展示為何在發佈前移除受限內容不同於在瀏覽器中隱藏它。**算繪（Render）**階段可讓您檢視 HTML、Markdown、搜尋紀錄與代理程式索引。來源面板則會顯示此處使用的範例元件。

## 追蹤文件流程 {#follow-a-document}

| 階段 | 輸入 | 輸出 | 執行環境 |
| --- | --- | --- | --- |
| 剖析（Parse） | Markdown/PDX 與 frontmatter | `LumenDocumentAst`、位置與診斷資訊 | 建置程序；剖析 API 亦可獨立使用 |
| 組裝（Assemble） | 已剖析的文件與路由設定 | 包含 ID、路由、錨點與宣告關聯的 `CorpusGraph` | 建置程序 |
| 驗證（Verify） | 圖譜、文件樹與選定的閘道 | 具名結果（含錯誤或警告） | CLI 或您自己的整合程式 |
| 投影（Project） | 語料庫加上受眾角色 | 允許的文件與區段，以及推導出的中繼資料 | 公開算繪、建立索引與匯出之前 |
| 發佈（Publish） | 投影後的文件、受信任版面配置與島嶼登錄表 | HTML、打包資產、Pagefind 檔案、Markdown 鏡像與代理程式匯出 | 建置程序 |
| 啟用（Activate） | 已發佈的 HTML、島嶼描述子與用戶端登錄表 | `LumenShell` 底下的互動式元件 | 讀者的瀏覽器 |

這些階段描述的是各自職責，並不保證每個指令都會執行所有閘道。[驗證表](#what-checks-prove)說明了這項差異。瀏覽器啟用既不會重新剖析整個來源語料庫，也不會啟動 Titan 服務。

## 文件即資料；元件為受信任的程式碼 {#a-document-is-data-a-component-is-trusted-code}

公開進入點 `@omnitron-dev/lumen-ast` 匯出了 `parseDocument`、`parseDocumentSync`、具型別節點與轉換函式。剖析器接受 Markdown、支援的指令以及字面 PDX 小工具（widget）。它不會執行來自文件文字的 MDX 匯入、任意 JavaScript 運算式或事件處理常式運算式。

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

小工具會指定網站受信任登錄表中的元件名稱，並傳遞可序列化的資料。建置階段需要該元件才能產生實用的初始預覽；瀏覽器則需要對應的註冊項目才能附加行為。缺少註冊項目屬於整合錯誤，系統不會根據名稱推斷出新元件。

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` 是本網站對 Lumen UI 中 `ComponentExample`（`@omnitron-dev/lumen-ui/blocks`）所做的包裝元件；它並非每個專案都能使用的內建 Lumen 標籤。其原始碼與預覽皆來自同一個範例模組。有關註冊與原始碼顯示的詳細資訊，請參閱[撰寫文件](./authoring.md)。

## 圖譜串連文件 {#the-graph-connects-documents}

`CorpusGraph` 儲存文件 ID、來源路徑、輸出路由、標題錨點、數學物件與關聯性。連結可透過圖譜進行解析，而不必單靠檔案名稱。明確的相依邊會參與相依排序；一般導覽連結則可能形成循環。

`lumen types --outDir generated` 會發佈公開文件 ID、路由與數學物件 ID 的聯集型別。應用程式可在需要編譯時期識別碼檢查的位置使用這些宣告。這不會自動為應用程式碼中的每個 Markdown 連結或任意字串加上型別。

## 檢查所能證明的項目 {#what-checks-prove}

| 檢查項目 | 實作驗證依據 | 限制 |
| --- | --- | --- |
| 剖析與路由組裝 | 語法診斷；會拒絕重複的 ID/路由與無效路由 | 語法有效的文件仍可能包含不正確的陳述 |
| `linksGate` 與 `anchorsGate` | 內部目標與片段皆可在語料庫中解析 | 外部 URL 與實際部署後的 HTTP 行為需另行檢查 |
| `codeDefaultsGate` | 將選定的文件預設值與支援的 TypeScript 宣告（包含明確參照的原始檔案）進行比對 | 無法推斷所有的執行時期預設值或組態分支 |
| `undocumentedExportsGate` | 將宣告的符號與選定的原始碼匯出項目與文件證據進行比對 | 僅提及符號並不代表已涵蓋行為說明 |
| `codeExamplesGate` | 會拒絕空白的頂層程式碼區塊 | 不會編譯或執行範例 |
| `mathKernelGate` | 數學相依性／參照完整性、循環檢查與過期翻譯診斷 | 並非證明輔助工具或定理驗證器 |
| `typescript twoslash` 程式碼圍欄 | 使用隨附標準函式庫對該程式碼圍欄執行 TypeScript 語言服務分析 | 不會執行範例，也不會解析本網站的工作區相依套件 |

`lumen check` 會執行內建閘道集與已設定的自訂閘道；`--gates` 可選取其中一個子集。`lumen build` 會執行剖析／路由檢查、已設定的連結／錨點檢查以及自訂閘道，但不會隱含執行完整的 `check` 套件。當發生毀損的連結或錨點錯誤而必須中止發佈時，請將它們設定為 `throw`。

此儲存庫額外加入了原始碼、匯入、路由與瀏覽器檢查，以涵蓋其自身的保證。這些腳本屬於網站整合層級，並非新建 Lumen 專案會自動繼承的能力。每項失敗都應該明確指出其依據：剖析錯誤、無法解析的錨點、無效的匯入、無法存取的控制項或不準確的文字敘述。

## 單一公開投影，多種輸出格式 {#one-public-projection-several-outputs}

預設的受眾為匿名使用者。`projectDocumentAst`、`projectCorpusDocument` 與 `projectCorpus` 會在推導公開輸出之前先套用存取規則，從可見標題重建 `headers`，並從第一個可見標題（或文件 ID）重新推導標題，確保受限區段絕不會外洩到 `<title>`、`og:title`、`llms.txt` 或 `llms-full.txt`。投影後的樹狀結構會為 HTML、搜尋文字、Markdown 鏡像與代理程式匯出提供內容（包含在設定 `llmsFull: { mode: 'split', maxBytes }` 時，依語言拆分的 `llms-full/<locale>/NNNN.txt` 區段檔案）。公開導覽與版面配置資料必須使用同一份投影後的語料庫。

靜態產物不具備請求時期的身分檢查。任何取得特權建置結果的人都能讀取其中的檔案，包括搜尋分片與 Markdown 匯出內容。請將公開產物與特權產物保存在各自獨立的發佈邊界中，並檢查所有輸出格式。僅隱藏導覽項目並非存取政策。

Pagefind 會在建置期間建立本機索引。瀏覽器會直接從網站主機擷取已發佈的模組與分片；一般查詢不需要搜尋 SaaS 或 Titan 端點。您的代管日誌、自訂島嶼、分析工具與其他搜尋供應商則仍屬於獨立的隱私決策。Pagefind 會依據每份文件的標準語系建立索引（僅在未指定時才退回使用已設定的預設值），輸出依語系區分的標題索引（`lumen-titles.<tag>.<hash>.json`），並且在日文 ICU 支援偵測到明確邊界時，輸出經過驗證的日文斷詞表（`lumen-segments.ja.<hash>.json`），該斷詞表會按需載入並進行摘要驗證。Worker 與內嵌搜尋用戶端皆使用 `pagefind-entry.json` 的 SHA-256 作為其中繼資料快取標籤，允許每個檔案傳輸有 15 秒閒置／90 秒總計逾時，並在發生暫時性網路／408／429／5xx 錯誤時執行一次略過快取的重試；請將整個 `pagefind/` 目錄一併部署，並明確驗證輸出的語言索引。

針對代管於 `/manual/` 的手冊，請將自訂的 `LumenSearchDialog` 指向 `/manual/pagefind/pagefind.js`。Lumen 0.4.13 會儲存相對於索引的路由，並交由 Pagefind 解析部署前綴。其公開的 `buildSearchIndex` 項目會包含完整的網站路徑並遵守 `trailingSlash` 設定。`LumenSearchDialog` 亦接受 `describeResult`（搭配 `resolveSearchSelection`），以便根據資訊清單驗證已發佈的章節錨點，並在缺少翻譯時識別可用章節的 `contentLocale`，而無須額外的網路擷取。

## 靜態 HTML 與選擇性 React 啟用 {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` 匯出 `LumenShell`、島嶼（island）執行時期基礎元件、導覽與搜尋元件。島嶼共用外殼（shell）的 React provider 上下文。其 `load`、`idle`、`visible`、`interaction` 或自訂 `on<event>` 觸發條件控制啟用時機（props 跨越嚴格的 JSON 邊界，上限為 `MAX_ISLAND_PROPS_BYTES` = `256 KiB` 與 `64` 層巢狀深度）。執行時期會保留伺服器預覽，直到替代內容完成提交；在延遲程式碼載入期間，原始 HTML 仍可存取。在預覽交接期間，`replacePreview` 會檢查替代焦點目標或其任何祖先元素是否為停用、隱藏、惰性（inert）或設有 `aria-hidden="true"`，並在替代內容對輔助技術隱藏時將焦點保留在預覽控制項上。

本手冊為其頁首、搜尋與範例提供了全站式用戶端。對於使用預設版面配置與用戶端的專案，Lumen 會在包含文件分頁、圖表或小工具的頁面上載入該用戶端。若手冊中唯一的控制項為 `:::tabs` 群組，則會取得鍵盤導覽功能，且同一建置中的純 Markdown 頁面不需要任何用戶端腳本。所有面板在啟用前皆保持可讀狀態。在分頁水合（hydration）期間，已包含鍵盤焦點的面板優先於 URL 片段，並將其值傳播至相符的 `syncKey` 群組；同時，`LumenShell` 會延遲摺疊靜態分頁面板，直到文件中任何位置的進行中指標按壓結束，以免點擊時分頁群組下方的連結發生位移。

島嶼並非安全性沙箱。其受信任的元件程式碼具備您用戶端應用程式的一般能力。隔離的 QuickJS 演練場則是具有不同邊界的獨立執行機制。請勿將島嶼的延遲載入作為存取限制手段。

Mermaid 同樣屬於獨立的瀏覽器工作負載：其實際引擎會在啟用後將圖表原始碼轉換為 SVG。若沒有 JavaScript，讀者仍會保留原始碼備援。語法突顯、明確請求的 Twoslash 分析以及 KaTeX HTML 排版皆可在建置期間執行。這些操作具有不同的運算成本，不應將其混為一談並宣稱所有功能皆為靜態。

### 渲染大型語料庫 {#rendering-a-large-corpus}

自 Lumen 0.4.13 起，渲染器預設每次處理四份文件。在 `lumen.config.ts` 中設定 `renderConcurrency` 可選擇不同的正整數。頁面的 30 秒期限於其開始渲染時起算。若某頁面失敗，Lumen 會取消進行中的渲染並保留前一個已發佈的世代（generation）。即使較後的頁面先完成，路由與清單項目仍會遵循語料庫順序。渲染器會在頁面之間讓出執行權，使暫停的 React 預覽能在平行建置期間完成載入。對於使用單一不可變 Prism 識別的靜態建置，`externalSsrStyles: true`、`cacheSsrThemes: true`（由 `@omnitron-dev/prism/core` 中的 `createPrismSsrThemeScope()` 支援）、`singleClientStylesheet: true` 與 `compactCodeLines: true` 會在各頁面之間去除重複的通用 CSS 與程式碼行包裝器。當啟用 `externalSsrStyles: true` 時，用戶端建置會將 SSR 樣式交接啟動程式及其靜態匯入保留在初始區塊（`$initial`）中，以便在共用用戶端快取初始化之前採用伺服器渲染的樣式，同時延遲載入的互動範例仍會依需求進行程式碼分割。`.lumen-generation.json` 中已發佈的世代證明會以確定性方式排序清冊路徑，無論並行渲染的完成順序為何。程式化使用者則將語料庫載入、檢查與渲染包裝在 `withLumenProject(root, async ({ config, build }) => { ... })` 中。
[靜態渲染器](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/lumen/src/ssg/ssg-engine.ts)

## 格式與執行時期進入點 {#formats-and-runtime-entry-points}

| 需求 | 公開進入點或指令 | 整合邊界 |
| --- | --- | --- |
| 解析或轉換文件 | `@omnitron-dev/lumen-ast` | 具型別的樹狀結構與輸出轉換 |
| 瀏覽器突顯或圖表 | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | 載入特定的瀏覽器功能；避免廣泛匯入伺服器導向的模組 |
| 靜態專案 | `@omnitron-dev/lumen`, `lumen check/build/serve` | 建置設定、語料庫、版面配置與部署 |
| 共用 UI 與島嶼 | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | 明確註冊元件與用戶端行為 |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | 僅限 Node 的離線 Typst 工作者；選定的紙張區段與字型 |
| 本機代理程式存取 | `lumen mcp --stdio` | 匿名本機語料庫投影；僅限 Node 的 MCP 合約 |
| 經驗證的即時文件 | `@omnitron-dev/titan-lumen` | 宿主應用程式、經核准的 Netron 身分、永續性與原則 |

PDF 匯出使用真正的 Typst 編譯器搭配內建字型與記憶體內來源。它不會查詢套件登錄檔或主機字型。不支援的數學式或缺少的字形將會失敗；圖表在此輸出中會保留原始碼。這是一項文件匯出功能，而非網站 React 版面配置的螢幕擷取畫面。

Titan-Lumen 公開了 `LumenService`、其模組工廠、存取過濾、具備修訂版本感知能力的即時編輯以及 `LumenMcpAdapter`（請參閱 [Titan-Lumen 模組指南](../titan/modules/lumen.mdx)）。角色來自經核准的 Netron 叫用。HTTP MCP 配接器會透過宿主現有的 Netron 處理常式進行委派；它不會建立另一套驗證堆疊或接聽程式。本機檔案搜尋與靜態 Pagefind 搜尋不同。選用設定的知識庫會增加額外的檢索相依性。目前的伺服器搜尋雖接受 `locale` 選項，但並未將其套用至任一來源；請勿將該選項作為強制性的語言篩選器。修正此問題需要一個共用的篩選合約，並在套用結果數量上限之前執行（包含知識庫檢索）。

## 重現逐步演練 {#reproduce-the-walkthrough}

在此網站儲存庫中，`.xec/tasks/lumen-example.js` 內的 Xec 工作會使用公開套件匯出建置一個包含兩份文件的暫存語料庫。它會執行實際的剖析器、圖形、連結／錨點閘道、目標對象投影、序列化器與 Pagefind 建置器，然後將其結果擷取至 `src/data/lumen-pipeline.json`。

在完成鎖定相依性安裝後，從網站儲存庫根目錄執行：

```bash
pnpm exec xec run check-lumen-example
```

該檢查會將擷取的結果與已安裝的 SDK 進行比對，其中包含一個刻意損毀的連結，以及從公開輸出中省略範例團隊註記的驗證。一般的 `pnpm build` 已包含此檢查。使用 `pnpm exec xec run update-lumen-example` 可重新產生測試資料以供檢閱。這是一項網站示範檢查，而非額外的內建 Lumen 指令。完整的靜態網站仍需要進行自身的建置與瀏覽器驗證。

## 檢閱實作 {#review-the-implementation}

主要的原始碼邊界為 `packages/lumen-ast/src/compiler`、`packages/lumen/src/corpus`、`packages/lumen/src/gates`、`packages/lumen/src/ssg`、`packages/lumen/src/search`、`packages/lumen-ui/src/hydration` 與 `packages/titan-lumen/src`。套件資訊清單定義了哪些進入點為公開進入點。請閱讀您所依賴行為的實作與測試；匯出的型別名稱與歷史稽核報告本身並不足以保證該行為。

## 延伸閱讀 {#see-also}

- [使用案例與部署責任](./use-cases.md)
- [工程比較](./comparison.md)
- [運作範例展示](./showcase.md)
- [撰寫與匯出指令](./authoring.md)
- [本網站的實作](./this-site.md)
