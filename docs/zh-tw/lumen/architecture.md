---
id: "zh-tw/lumen/architecture"
slug: "/zh-tw/docs/lumen/architecture"
title: "Lumen 架構"
description: "追蹤文件經過解析、存取投影、靜態算繪、本機搜尋與瀏覽器啟動的完整流程。"
locale: "zh-tw"
canonicalId: "lumen/architecture"
canonicalSha256: "908e48c4c3f6220b"
---

# Lumen 架構 {#lumen-architecture}

Lumen 將文件語意、發布與瀏覽器行為分離。編譯器會產生帶有型別的樹狀結構；語料庫（corpus）負責指派文件識別碼並解析參照；發布器則會為選定的受眾輸出成品。接著，受信任的 React 元件會讓選定的區域具備互動性。這種分離設計讓同一份文件能同時供應網頁、Markdown 用戶端、搜尋索引或 PDF，而無需將來源視為應用程式模組。

## 探索管線 {#explore-the-pipeline}

請在這個可運作的 Prism 範例中選擇一個階段。解析、連結解析、驗證、投影與發布面板會顯示從已安裝的 Lumen API 擷取的結果，對象是一個小型的虛構語料庫。**Activate** 階段包含真實的 React 狀態更新。選擇階段本身不會重建網站或啟動服務。

<PrismExample example="lumen-pipeline" hydrate="visible" locale="zh-tw" />

**Verify** 階段會比較可接受的連結與遺失的目標；**Project** 則示範為何在發布前移除受限內容，與在瀏覽器中隱藏內容有所不同。**Render** 讓您檢視 HTML、Markdown、搜尋記錄與代理索引。原始碼面板會公開此處使用的範例元件。

## 追蹤文件流程 {#follow-a-document}

| 階段 | 輸入 | 輸出 | 執行環境 |
| --- | --- | --- | --- |
| Parse | Markdown/PDX 與 frontmatter | `LumenDocumentAst`、位置資訊與診斷訊息 | 建置程序；解析 API 亦可獨立使用 |
| Assemble | 已解析的文件與路由組態 | 包含 ID、路由、錨點與宣告關聯的 `CorpusGraph` | 建置程序 |
| Verify | 圖結構、文件樹與選定的閘道（gate） | 帶有錯誤或警告的具名結果 | CLI 或您自己的整合 |
| Project | 語料庫加上受眾角色 | 允許的文件與區段，連同衍生中繼資料 | 公開算繪、建立索引與匯出之前 |
| Publish | 投影後的文件、受信任的配置與孤島（island）登錄檔 | HTML、打包後的資產、Pagefind 檔案、Markdown 鏡像與代理匯出 | 建置程序 |
| Activate | 已發布的 HTML、孤島描述子與用戶端登錄檔 | `LumenShell` 下的互動式元件 | 讀者的瀏覽器 |

這些階段描述的是職責劃分，並不保證每個指令都會執行所有閘道。[驗證對照表](#what-checks-prove)說明了這項區別。瀏覽器啟動既不會重新解析整個來源語料庫，也不會啟動 Titan 服務。

## 文件是資料；元件是受信任的程式碼 {#a-document-is-data-a-component-is-trusted-code}

公開的 `@omnitron-dev/lumen-ast` 進入點會匯出 `parseDocument`、`parseDocumentSync`、具型別節點與轉換函式。解析器接受 Markdown、支援的指令與字面 PDX 小工具（widget）。它不會執行文件文字中的 MDX 匯入、任意 JavaScript 運算式或事件處理常式運算式。

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

小工具會指定網站受信任登錄檔中的一個元件，並傳遞可序列化的資料。建置時需要該元件來產生實用的初始預覽；瀏覽器則需要對應的註冊來附加行為。缺少註冊是一項整合錯誤，而不會根據名稱推斷出新元件。

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` 是本網站對 Lumen UI 的 `ComponentExample`（`@omnitron-dev/lumen-ui/blocks`）所做的包裝元件；它並非每個專案都能使用的內建 Lumen 標籤。其原始碼與預覽皆來自同一個範例模組。有關註冊與原始碼顯示的詳細資訊，請參閱[編寫指南](./authoring.md)。

## 以圖結構串聯文件 {#the-graph-connects-documents}

`CorpusGraph` 會儲存文件 ID、來源路徑、輸出路由、標題錨點、數學物件與關聯。連結可以透過圖結構進行解析，而不必僅依賴檔案名稱。明確的相依邊會參與相依性排序；一般的導覽連結則可能形成循環。

`lumen types --outDir generated` 會發布公開文件 ID、路由與數學物件 ID 的聯集（union）。應用程式可在需要編譯時期識別碼檢查的位置取用這些宣告。這並不會自動為應用程式碼中的每個 Markdown 連結或每個任意字串加上型別。

## 檢查所能證明的範圍 {#what-checks-prove}

| 檢查項目 | 已實作的證據 | 限制 |
| --- | --- | --- |
| 解析與路由組裝 | 語法診斷；拒絕重複的 ID/路由與無效路由 | 語法有效的文件仍可能包含不正確的論述 |
| `linksGate` 與 `anchorsGate` | 內部目標與片段皆會在語料庫中解析 | 外部 URL 與部署後的 HTTP 行為需要另外檢查 |
| `codeDefaultsGate` | 將選定的文件預設值與支援的 TypeScript 宣告進行比對，包括明確參照的原始碼檔案 | 無法推斷每一個執行時期預設值或組態分支 |
| `undocumentedExportsGate` | 將已宣告的符號與選定的原始碼匯出對照文件證據進行比對 | 僅提及符號並不足以證明行為覆蓋完整 |
| `codeExamplesGate` | 拒絕空白的頂層程式碼區塊 | 不會編譯或執行範例 |
| `mathKernelGate` | 數學相依性/參照完整性、循環檢查與過時翻譯診斷 | 它不是證明輔助工具或定理驗證器 |
| `typescript twoslash` 程式碼區塊 | 使用封裝的標準函式庫對該程式碼區塊進行 TypeScript 語言服務分析 | 不會執行該範例，也不會解析本網站的工作區相依套件 |

`lumen check` 會執行內建閘道集與組態中設定的自訂閘道；`--gates` 可選取子集。`lumen build` 則會執行解析/路由檢查、組態中的連結/錨點檢查以及自訂閘道，而不會隱含執行整套 `check` 套件。當發布必須在發生失效連結與錨點錯誤時中止，請將其組態設為 `throw`。

本儲存庫額外加入了來源、匯入、路由與瀏覽器檢查，以驗證自身所做的承諾。這些指令碼屬於網站整合的一部分，並非新建立的 Lumen 專案會自動繼承的功能。每項失敗都應該指出其證據：解析錯誤、無法解析的錨點、無效匯入、無法存取的控制項或不準確的說明文字。

## 單一公開投影，多種輸出格式 {#one-public-projection-several-outputs}

預設受眾為匿名使用者。`projectDocumentAst`、`projectCorpusDocument` 與 `projectCorpus` 會在衍生公開輸出前套用存取規則。投影後的樹狀結構會為 HTML、搜尋文字、Markdown 鏡像與代理匯出提供內容。公開導覽與配置資料必須使用同一份投影後的語料庫。

靜態成品不具備請求時期的身份檢查。任何取得具特權建置結果的人都能讀取其中的檔案，包括搜尋分片（shard）與 Markdown 匯出。請將公開成品與具特權成品維持在各自獨立的發布邊界中，並檢查所有輸出格式。僅隱藏導覽項目並非存取原則。

Pagefind 會在建置期間建立本機索引。瀏覽器會從網站主機擷取其已發布的模組與分片；一般查詢不需要搜尋 SaaS 或 Titan 端點。您的主機記錄、自訂孤島、分析工具與其他搜尋供應商仍屬於各自獨立的隱私決策。Pagefind 會依據每份文件的標準語系建立索引（僅在省略時才會退回至組態預設值），為每個語系輸出標題索引（`lumen-titles.<tag>.<hash>.json`），並且在日文 ICU 支援偵測到明確邊界時，輸出經過驗證的日文斷詞表（`lumen-segments.ja.<hash>.json`），於需要時透過摘要驗證按需載入。Worker 與內嵌搜尋用戶端皆使用 `pagefind-entry.json` 的 SHA-256 作為中繼資料快取標籤，每次檔案傳輸允許 15 秒閒置時間／90 秒總計時間，並在發生暫時性網路錯誤或 408/429/5xx 錯誤時執行一次略過快取的重試；請將整個 `pagefind/` 目錄一併部署，並明確驗證輸出的語言索引。

若手冊託管於 `/manual/`，請將自訂的 `LumenSearchDialog` 指向 `/manual/pagefind/pagefind.js`。Lumen 0.4.13 會相對於索引儲存路由，並交由 Pagefind 解析部署前綴。其公開的 `buildSearchIndex` 項目包含完整的網站路徑並遵循 `trailingSlash` 設定。`LumenSearchDialog` 也接受 `describeResult`（搭配 `resolveSearchSelection`），以針對資訊清單驗證已發布的章節錨點，並在缺少翻譯時識別可用章節的 `contentLocale`，而無需額外的網路擷取。

## 靜態 HTML 與選擇性 React 啟動 {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` 匯出 `LumenShell`、孤島執行時期原語、導覽與搜尋元件。孤島會共用外殼的 React Provider 上下文。其 `load`、`idle`、`visible`、`interaction` 或自訂 `on<event>` 觸發條件控制啟動時機（props 會跨過嚴格的 JSON 邊界，上限為 `MAX_ISLAND_PROPS_BYTES` = `256 KiB` 與 `64` 層巢狀結構）。執行時期會保留伺服器預覽，直到其替換項目提交（commit）為止；在延遲程式碼載入期間，來源 HTML 仍保持可用。在預覽交接期間，`replacePreview` 會檢查替換焦點目標或其任何祖先元素是否處於停用、隱藏、inert 或 `aria-hidden="true"` 狀態，當替換項目對輔助技術隱藏時，將焦點保留在預覽控制項上。

本手冊為其頁首、搜尋與範例提供全站通用的用戶端。對於使用預設配置與用戶端的專案，Lumen 會在包含文件分頁、圖表或小工具的頁面上載入用戶端。僅包含 `:::tabs` 群組作為控制項的手冊可獲得鍵盤導覽支援，而同一建置中的純 Markdown 頁面則不需要用戶端指令碼。所有面板在啟動前皆保持可讀。在分頁水合（hydration）期間，已包含鍵盤焦點的面板會優先於 URL 片段，並將其值傳播至相符的 `syncKey` 群組；同時 `LumenShell` 會延後收合靜態分頁面板，直到文件中任何位置進行中的指標按壓結束，避免分頁群組下方的連結在點擊當下發生位移。

孤島並非安全沙箱。其受信任的元件程式碼擁有與您用戶端應用程式相同的常規權限。隔離的 QuickJS 演練場（playground）是具有不同邊界的獨立執行機制。請勿將孤島的延遲載入作為存取限制手段。

Mermaid 同樣是獨立的瀏覽器工作負載：其實際引擎會在啟動後將圖表原始碼轉換為 SVG。若沒有 JavaScript，讀者仍會保留原始碼後備內容。語法醒目提示、明確要求的 Twoslash 分析與 KaTeX HTML 排版都可以在建置期間完成。這些操作具有不同的成本，不應混為一談地宣稱所有功能皆為靜態。

### 算繪大型語料庫 {#rendering-a-large-corpus}

從 Lumen 0.4.13 開始，算繪器預設會同時處理四份文件。在 `lumen.config.ts` 中設定 `renderConcurrency` 可選擇不同的正整數。頁面的 30 秒期限會在開始算繪時起算。若頁面失敗，Lumen 會取消進行中的算繪並保留先前的已發布世代。即使較晚的頁面先完成，路由與資訊清單項目仍會遵循語料庫順序。算繪器會在頁面之間讓出執行權（yield），讓暫停的 React 預覽能在平行建置期間完成載入。對於使用單一不可變 Prism 識別的靜態建置，`externalSsrStyles: true`、`cacheSsrThemes: true`（由 `@omnitron-dev/prism/core` 的 `createPrismSsrThemeScope()` 支援）、`singleClientStylesheet: true` 與 `compactCodeLines: true` 會在各頁面之間去除重複的通用 CSS 與程式碼行包裝元素。當啟用 `externalSsrStyles: true` 時，用戶端建置會將 SSR 樣式交接引導程式（bootstrap）及其靜態匯入保留在初始區塊（`$initial`）中，以便在共用用戶端快取初始化之前先採用伺服器端算繪的樣式，同時延遲互動式範例仍會繼續按需分割（split）。程式化取用端可將語料庫載入、檢查與算繪包裝在 `withLumenProject(root, async ({ config, build }) => { ... })` 中。
[靜態算繪器](https://github.com/omnitron-dev/omni/blob/v0.4.47/packages/lumen/src/ssg/ssg-engine.ts)

## 格式與執行時期進入點 {#formats-and-runtime-entry-points}

| 需求 | 公開進入點或命令 | 整合邊界 |
| --- | --- | --- |
| 解析或轉換文件 | `@omnitron-dev/lumen-ast` | 型別化語法樹與輸出轉換 |
| 瀏覽器語法突顯或圖表 | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | 載入特定的瀏覽器功能；避免進行寬泛的伺服器導向匯入 |
| 靜態專案 | `@omnitron-dev/lumen`, `lumen check/build/serve` | 建置組態、語料庫、版面配置與部署 |
| 共用 UI 與互動島（islands） | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | 明確註冊元件與用戶端行為 |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | 僅限 Node 的離線 Typst worker；選定的紙張區段與字型 |
| 本機代理程式存取 | `lumen mcp --stdio` | 匿名本機語料庫投影；僅限 Node 的 MCP 合約 |
| 經過驗證的即時文件 | `@omnitron-dev/titan-lumen` | 主應用程式、已核准的 Netron 身分、持久化與原則 |

PDF 匯出使用真實的 Typst 編譯器，搭配隨附字型與記憶體內的原始碼。它不進行套件登錄檔或主機字型查詢。不支援的數學運算式或缺少的字形會導致失敗；圖表在此輸出中會保留原始碼。這是一項文件匯出功能，而非網站 React 版面配置的螢幕擷取畫面。

Titan-Lumen 公開了 `LumenService`、其模組工廠、存取篩選、具備修訂版本感知的即時編輯功能以及 `LumenMcpAdapter`（請參閱 [Titan-Lumen 模組指南](../titan/modules/lumen.mdx)）。角色來自已核准的 Netron 呼叫。HTTP MCP 配接器會透過主應用程式現有的 Netron 處理常式進行委派；它不會建立另一套驗證堆疊或接聽程式。本機檔案搜尋與靜態 Pagefind 搜尋不同。可選用的已組態知識庫會增加額外的檢索相依性。目前的伺服器搜尋接受 `locale` 選項，但並未將其套用至任一來源；請勿將該選項作為強制執行的語言篩選器使用。若要修正此問題，需要一個在套用結果數量限制之前生效的共用篩選合約，其中也必須包含知識庫檢索。

## 重現逐步導覽 {#reproduce-the-walkthrough}

在此網站儲存庫中，`.xec/tasks/lumen-example.js` 中的 Xec 工作會使用公開套件匯出來建置一個包含兩份文件的暫時語料庫。它會執行真實的剖析器、圖形、連結／錨點閘門、受眾投影、序列化程式與 Pagefind 建置器，然後將其結果擷取至 `src/data/lumen-pipeline.json`。

在完成凍結相依性安裝後，從網站儲存庫根目錄執行：

```bash
pnpm exec xec run check-lumen-example
```

此檢查會將擷取的結果與已安裝的 SDK 進行比較，其中包括一個刻意損毀的連結，以及從公開輸出中省略範例團隊備註的狀況。正常的 `pnpm build` 會包含此檢查。使用 `pnpm exec xec run update-lumen-example` 可重新產生測試夾具以供檢閱。這是網站示範用的檢查，並非額外內建的 Lumen 命令。完整的靜態網站仍需要各自獨立的建置與瀏覽器驗證。

## 檢閱實作 {#review-the-implementation}

主要的原始碼邊界為 `packages/lumen-ast/src/compiler`、`packages/lumen/src/corpus`、`packages/lumen/src/gates`、`packages/lumen/src/ssg`、`packages/lumen/src/search`、`packages/lumen-ui/src/hydration` 與 `packages/titan-lumen/src`。套件資訊清單定義了哪些進入點是公開的。針對您所依賴的行為，請閱讀實作程式碼與測試；匯出的型別名稱與歷史稽核報告本身並不能確立該行為。

## 另請參閱 {#see-also}

- [使用案例與部署職責](./use-cases.md)
- [工程比較](./comparison.md)
- [實際運作展示](./showcase.md)
- [撰寫與匯出命令](./authoring.md)
- [此網站的實作](./this-site.md)
