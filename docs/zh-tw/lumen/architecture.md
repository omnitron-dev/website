---
id: "zh-tw/lumen/architecture"
slug: "/zh-tw/docs/lumen/architecture"
title: "Lumen 架構"
description: "追蹤文件從解析、存取投影、靜態算繪、本機搜尋到瀏覽器啟用的完整流程。"
locale: "zh-tw"
canonicalId: "lumen/architecture"
canonicalSha256: "a946690f0ea2f68a"
---

# Lumen 架構 {#lumen-architecture}

Lumen 將文件語意、發布與瀏覽器行為加以分離。編譯器會產生具型別的樹狀結構；文件庫會指派文件識別碼並解析參照；發布器則會為選定的受眾輸出產物。接著，受信任的 React 元件會讓選定的區域具備互動能力。這種分離設計讓同一份文件可以提供給網頁、Markdown 用戶端、搜尋索引或 PDF 使用，而不必將原始碼視為應用程式模組。

## 探索管線 {#explore-the-pipeline}

在這個可運作的 Prism 範例中選擇一個階段。解析、連結解析、驗證、投影與發布面板會顯示從已安裝的 Lumen API 為一個小型虛構文件庫擷取的結果。**啟用（Activate）**階段包含真實的 React 狀態更新。選擇階段本身並不會重建網站或啟動服務。

<PrismExample example="lumen-pipeline" hydrate="visible" locale="zh-tw" />

**驗證（Verify）**階段會比較可接受的連結與遺失的目標；**投影（Project）**則說明為何在發布前移除受限內容，與在瀏覽器中隱藏它有所不同。**算繪（Render）**可讓您檢視 HTML、Markdown、搜尋記錄與代理索引。原始碼面板會公開此處使用的範例元件。

## 追蹤文件流程 {#follow-a-document}

| 階段 | 輸入 | 輸出 | 執行環境 |
| --- | --- | --- | --- |
| 解析（Parse） | Markdown/PDX 與 frontmatter | `LumenDocumentAst`、位置資訊與診斷訊息 | 建置程序；解析 API 亦可獨立使用 |
| 組裝（Assemble） | 已解析的文件與路由設定 | 包含識別碼、路由、錨點與已宣告關聯的 `CorpusGraph` | 建置程序 |
| 驗證（Verify） | 圖譜、文件樹與選定的檢查閘門 | 附帶錯誤或警告的具名結果 | CLI 或您自己的整合程式 |
| 投影（Project） | 文件庫加上受眾角色 | 允許存取的文件與章節，以及衍生中繼資料 | 公開算繪、建立索引與匯出之前 |
| 發布（Publish） | 投影後的文件、受信任的版面配置與島嶼（island）登錄檔 | HTML、打包資產、Pagefind 檔案、Markdown 鏡像與代理匯出 | 建置程序 |
| 啟用（Activate） | 已發布的 HTML、島嶼描述子與用戶端登錄檔 | `LumenShell` 底下的互動式元件 | 讀者的瀏覽器 |

各階段描述的是職責劃分，並不保證每個指令都會執行所有檢查閘門。[驗證總表](#what-checks-prove)說明了這項差異。瀏覽器啟用既不會重新解析整個來源文件庫，也不會啟動 Titan 服務。

## 文件是資料；元件是受信任的程式碼 {#a-document-is-data-a-component-is-trusted-code}

公開的 `@omnitron-dev/lumen-ast` 進入點匯出了 `parseDocument`、`parseDocumentSync`、具型別節點與轉換函式。解析器接受 Markdown、支援的指令以及字面 PDX 小工具（widget）。它不會執行文件文字中的 MDX 匯入、任意 JavaScript 運算式或事件處理常式運算式。

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

小工具會指定網站受信任登錄檔中的某個元件並傳遞可序列化的資料。建置階段需要該元件來產生有用的初始預覽；瀏覽器則需要對應的註冊項目來附加行為。缺少註冊項目屬於整合錯誤，系統不會根據名稱推斷出新元件。

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` 是本網站針對 Prism 的 `ComponentExample` 所建立的包裝元件；它並非每個專案都可用的內建 Lumen 標籤。其原始碼與預覽皆來自同一個範例模組。如需註冊與原始碼顯示的詳細資訊，請參閱[撰寫指南](./authoring.md)。

## 圖譜串聯各份文件 {#the-graph-connects-documents}

`CorpusGraph` 儲存文件識別碼、來源路徑、輸出路由、標題錨點、數學物件與各種關聯。連結可以透過圖譜進行解析，而不僅依賴檔案名稱。明確的相依邊線會參與相依排序；一般導覽連結則可能形成循環。

`lumen types --outDir generated` 會發布公開文件識別碼、路由與數學物件識別碼的聯集型別。應用程式可在需要編譯時期識別碼檢查的位置使用這些宣告。這不會自動為應用程式碼中的每個 Markdown 連結或每個任意字串加上型別。

## 檢查所能證明的項目 {#what-checks-prove}

| 檢查項目 | 已實作的驗證依據 | 限制 |
| --- | --- | --- |
| 解析與路由組裝 | 語法診斷；拒絕重複的識別碼／路由以及無效路由 | 語法有效的文件仍可能包含錯誤的論述 |
| `linksGate` 與 `anchorsGate` | 內部目標與片段皆可在文件庫中解析 | 外部 URL 與部署後的 HTTP 行為需要另外檢查 |
| `codeDefaultsGate` | 將文件中記載的選定預設值與支援的 TypeScript 宣告（包含明確參照的原始檔）進行比對 | 無法推斷出所有執行時期預設值或設定分支 |
| `undocumentedExportsGate` | 將已宣告的符號與選定的原始碼匯出項目與文件證據進行比對 | 僅提及某個符號並不代表已涵蓋其行為說明 |
| `codeExamplesGate` | 拒絕空白的頂層程式碼區塊 | 不會編譯或執行範例 |
| `mathKernelGate` | 數學相依性／參照完整性、循環檢查與過時翻譯診斷 | 它並非證明輔助工具或定理驗證器 |
| `typescript twoslash` 程式碼圍欄 | 使用隨附的標準函式庫對該程式碼圍欄執行 TypeScript 語言服務分析 | 不會執行範例，也不會解析本網站的工作區相依套件 |

`lumen check` 會執行內建檢查閘門集與已設定的自訂閘門；`--gates` 可選取其中一個子集。`lumen build` 會執行解析／路由檢查、已設定的連結／錨點檢查以及自訂閘門，但不會隱含執行整套 `check` 套件。若遇到損壞的連結與錨點時必須中止發布，請將其設定為 `throw`。

本儲存庫額外加入了原始碼、匯入、路由與瀏覽器檢查，以驗證其自身的承諾。這些指令碼屬於網站整合部分，並非新建立的 Lumen 專案會自動繼承的能力。失敗時應明確指出證據：解析錯誤、未解析的錨點、無效的匯入、無法存取的控制項或不準確的文字敘述。

## 單一公開投影，多種輸出格式 {#one-public-projection-several-outputs}

預設受眾為匿名使用者。`projectDocumentAst`、`projectCorpusDocument` 與 `projectCorpus` 會在衍生公開輸出之前先套用存取規則。投影後的樹狀結構會為 HTML、搜尋文字、Markdown 鏡像與代理匯出提供內容。公開的導覽與版面配置資料必須使用同一份投影後的文件庫。

靜態產物不具備請求時期的身分檢查。任何取得具特權建置結果的人都能讀取其中的檔案，包括搜尋分片（shard）與 Markdown 匯出內容。請將公開產物與具特權產物保存在不同的發布邊界中，並檢查所有輸出格式。僅僅隱藏導覽項目並非存取原則。

Pagefind 會在建置期間建立本機索引。瀏覽器會從網站主機擷取其已發布的模組與分片；一般查詢不需要搜尋 SaaS 或 Titan 端點。您的代管日誌、自訂島嶼、分析工具與其他搜尋提供者仍屬於各自獨立的隱私決策。從 Lumen 0.4.13 起，Pagefind 會依照每份文件的標準語系（canonical locale）建立索引，僅在文件未指定語系時才使用設定的預設值。發布多語系網站時，請務必驗證輸出的語言索引。

對於託管在 `/manual/` 下的手冊，請將自訂的 `LumenSearchDialog` 指向 `/manual/pagefind/pagefind.js`。Lumen 0.4.13 會將路由儲存為相對於索引的路徑，並交由 Pagefind 解析部署前綴。其公開的 `buildSearchIndex` 項目會包含完整的網站路徑並遵循 `trailingSlash` 設定。

## 靜態 HTML 與選擇性 React 啟用 {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` 匯出了 `LumenShell`、島嶼執行時期基本元件、導覽與搜尋元件。各個島嶼會共用外殼（shell）的 React provider context。其 `load`、`idle`、`visible` 或 `interaction` 觸發條件會控制啟用時機。執行時期會保留伺服器預覽，直到替代內容提交為止；在延遲載入的程式碼載入期間，來源 HTML 仍保持可用。

本手冊為其頁首、搜尋與範例提供了全站用戶端。對於使用預設版面配置與用戶端的專案，Lumen 0.4.13 會在包含文件分頁、圖表或小工具的頁面載入用戶端。若某份手冊唯一的控制項是 `:::tabs` 群組，它仍會取得鍵盤導覽功能，且同一建置中的純 Markdown 頁面不需要任何用戶端指令碼。所有面板在啟用前皆保持可讀。

島嶼並非安全性沙箱。其受信任的元件程式碼具備您用戶端應用程式的一般權限。隔離的 QuickJS 演練場（playground）則是具有不同邊界的獨立執行機制。請勿將島嶼的延遲載入當作存取限制手段。

Mermaid 同樣是獨立的瀏覽器工作負載：其實際引擎會在啟用後將圖表原始碼轉換為 SVG。若沒有 JavaScript，讀者仍會看到保留的原始碼後備內容。語法突顯、明確請求的 Twoslash 分析與 KaTeX HTML 排版則可在建置期間完成。這些操作的成本各異，不應一概宣稱所有功能皆為靜態。

### 算繪大型文件庫 {#rendering-a-large-corpus}

從 Lumen 0.4.13 起，算繪器預設每次同時處理四份文件。若要選擇其他正整數，請在 `lumen.config.ts` 中設定 `renderConcurrency`。每個頁面的 30 秒期限會在其開始算繪時起算。若某個頁面失敗，Lumen 會取消所有進行中的算繪，並保留先前已發布的版本世代。即使較後面的頁面先完成，路由與資訊清單項目仍會遵循文件庫順序。在 0.4.15 中，算繪器會在頁面之間讓出執行權，使暫停的 React 預覽能在平行建置期間完成載入。
[靜態算繪器](https://github.com/omnitron-dev/omni/blob/v0.4.15/packages/lumen/src/ssg/ssg-engine.ts)

## 格式與執行時期進入點 {#formats-and-runtime-entry-points}

| 需求 | 公開進入點或指令 | 整合邊界 |
| --- | --- | --- |
| 解析或轉換文件 | `@omnitron-dev/lumen-ast` | 具型別樹狀結構與輸出轉換 |
| 瀏覽器語法突顯或圖表 | `@omnitron-dev/lumen-ast/highlight`、`/diagrams` | 載入特定的瀏覽器功能；避免寬泛的伺服器導向匯入 |
| 靜態專案 | `@omnitron-dev/lumen`、`lumen check/build/serve` | 建置設定、文件庫、版面配置與部署 |
| 共用 UI 與島嶼 | `@omnitron-dev/lumen-ui`、`/runtime`、`/layout`、`/blocks`、`/search` | 明確註冊元件與用戶端行為 |
| PDF | `lumen pdf`、`@omnitron-dev/lumen-ast/typst` | 僅限 Node 的離線 Typst 背景工作程序；選定的紙張區段與字型 |
| 本機代理存取 | `lumen mcp --stdio` | 匿名本機文件庫投影；僅限 Node 的 MCP 合約 |
| 經身分驗證的即時文件 | `@omnitron-dev/titan-lumen` | 主機應用程式、已核准的 Netron 身分、持續性儲存與原則 |

PDF 匯出使用的是具備內建字型與記憶體內原始碼的真實 Typst 編譯器。它不會進行套件登錄檔查詢或主機字型查找。不支援的數學語法或缺少字形將會導致失敗；圖表在此輸出中會保留原始碼。這是一項文件匯出功能，而非網站 React 版面配置的螢幕擷取畫面。

Titan-Lumen 公開了 `LumenService`、其模組工廠、存取篩選、支援修訂版本的即時編輯以及 `LumenMcpAdapter`。角色來自已核准的 Netron 呼叫。HTTP MCP 配接器會透過主機現有的 Netron 處理常式進行委派；它不會建立另一套驗證堆疊或接聽程式。本機檔案搜尋不同於靜態 Pagefind 搜尋。選用的已設定知識庫則會增加額外的檢索相依性。目前的伺服器搜尋雖然接受 `locale` 選項，但不會將其套用於任一來源；請勿將該選項作為強制性的語言篩選條件使用。要修正此問題，需要一套在套用結果數量上限之前便生效的共用篩選合約，並將知識庫檢索一併納入。

## 重現逐步導覽 {#reproduce-the-walkthrough}

在此網站存放庫中，`.xec/tasks/lumen-example.js` 中的 Xec 任務會使用公開套件匯出，建置一個包含兩份文件的暫存語料庫。它會執行真實的解析器、圖譜、連結／錨點檢查關卡、受眾投影、序列化器與 Pagefind 建置器，然後將結果擷取至 `src/data/lumen-pipeline.json`。

在透過鎖定版本安裝相依套件後，從網站存放庫根目錄執行：

```bash
pnpm exec xec run check-lumen-example
```

此檢查會將擷取的結果與已安裝的 SDK 進行比對，其中包含一個刻意損壞的連結，以及從公開輸出中省略範例團隊備註的驗證。一般的 `pnpm build` 已包含此檢查。若要重新產生測試固定資料（fixture）以供檢視，請使用 `pnpm exec xec run update-lumen-example`。這是網站展示用的檢查，而非額外內建的 Lumen 命令。完整的靜態網站仍需進行自身的建置與瀏覽器驗證。

## 檢視實作 {#review-the-implementation}

主要的原始碼邊界位於 `packages/lumen-ast/src/compiler`、`packages/lumen/src/corpus`、`packages/lumen/src/gates`、`packages/lumen/src/ssg`、`packages/lumen/src/search`、`packages/lumen-ui/src/hydration` 與 `packages/titan-lumen/src`。套件資訊清單定義了哪些進入點屬於公開介面。針對您所依賴的行為，請閱讀實際實作與測試；匯出的型別名稱與歷史稽核報告本身並不能確立該行為。

## 延伸閱讀 {#see-also}

- [使用案例與部署職責](./use-cases.md)
- [工程比較](./comparison.md)
- [運作展示](./showcase.md)
- [編寫與匯出命令](./authoring.md)
- [本網站的實作](./this-site.md)
