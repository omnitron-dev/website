---
id: "zh-tw/lumen/this-site"
slug: "/zh-tw/docs/lumen/this-site"
title: "本手冊的建置方式"
description: "了解 omnitron.dev 如何建置、驗證並發佈頁面、本機搜尋與 Markdown 匯出內容。"
locale: "zh-tw"
canonicalId: "lumen/this-site"
canonicalSha256: "b9932b08d224ddab"
---

# 本手冊的建置方式 {#how-this-manual-is-built}

本儲存庫使用 Lumen 的一般 CLI。其版面配置採用 Lumen 導覽元件，以及 Omnitron Console 所使用的共用 Prism 識別設計。

## 建置流程 {#the-build-path}

1. 原生的 Xec `build` 任務會執行 Lumen，接著驗證產出的路由。`lumen.config.ts` 宣告了文件與頁面目錄、SSR 版面配置、共用島嶼（island）登錄表與用戶端進入點。
2. Lumen 會解析語料庫、解析公開路由，並檢查內部連結與錨點。
3. 公開受眾投影（public audience projection）會提供 HTML、搜尋與 Markdown 匯出內容。
4. 已註冊的 React 範例（包含延遲載入模組）會在建置期間搭配頁面上下文進行算繪。Vite 會打包宣告的用戶端進入點；`LumenShell` 會在互動式替換元件完成提交前，持續顯示靜態預覽。
5. 完整清單寫入完成後，新產出的世代（generation）便會取代先前的輸出。若內容檢查失敗，則會保留先前的世代。

閱讀或搜尋這份靜態手冊不需要任何應用程式 RPC。

建置、檢查、預覽、開發與語料庫匯出命令都會載入相同的可執行專案圖（project graph），包含 `import.meta.glob` 與原始碼直接匯入。程式化整合會使用 `withLumenProject(root, async ({ config, build }) => { ... })`，並在該回呼函式傳回前完成其作業。

Vite 會一併編譯受信任的設定、版面配置與算繪器。本機元件與匯入的套件共用專案的 React 同級相依性（peer dependencies）。Lumen 在建置與預覽啟動期間會將編譯後的伺服器模組（包含延遲匯入）保留在記憶體中，這能省下每個 JavaScript 區塊的寫入次數。已發佈的檔案、清單與預覽快照仍需要磁碟空間。

瀏覽器資源會透過 `clientEntry`、`stylesheets` 或 `publicDir` 引入。伺服器版面配置或已註冊範例所匯入的 CSS（包含其相對路徑字型與圖片），都會進入同一個經過驗證的輸出世代。編譯器會保留延遲模組邊界，因此在建置無關的靜態預覽時，不會評估延遲載入的瀏覽器元件。伺服器端 JavaScript 匯入資源 URL 時，必須使用內嵌資產（inline assets）或明確的公開 URL；若產出的檔案發生衝突，建置將會失敗。

### 預先載入瀏覽器將使用的字型 {#client-asset-url}

假設用戶端樣式表參照了 `./book.woff2`，且該檔案位於版面配置模組旁。用戶端建置可能會加上內容雜湊值來重新命名該檔案。在伺服器版面配置中，請向 `clientAssetUrl` 查詢產出的 URL，讓預先載入與樣式表請求同一個檔案。

```tsx
import type { LumenPageLayoutProps } from '@omnitron-dev/lumen';

export function Layout({ children, clientAssetUrl }: LumenPageLayoutProps) {
  const source = new URL(import.meta.resolve('./book.woff2'));
  const href = clientAssetUrl?.(source);
  return <>
    {href && <link rel="preload" as="font" type="font/woff2"
      crossOrigin="anonymous" href={href} />}
    <main>{children}</main>
  </>;
}
```

此查詢不會產出任何新檔案，且回傳的 URL 已包含部署前綴。如果該二進位檔案已被內嵌、來源對應到多個輸出、檔案遺失，或用戶端沒有建置中繼資料，請省略預先載入。在瀏覽器的網路面板中，依 `woff2` 篩選並驗證在首次造訪（cold visit）時，預先載入與 CSS 是否共用同一個請求。

對於位於同一個資產目錄中、內容相同的伺服器與用戶端樣式表，Lumen 可以在兩個位置重複使用同一個 URL。保留這兩個連結可維持 CSS 層疊（cascade）順序。不同目錄可能會以不同方式解析相對 URL，因此這些資源會保持分開。

Lumen 在算繪頁面時，也會一併收集 Prism 的[佈景主題初始化程式](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)與[側邊欄定位](../frontend/prism/components.md#sidebar-position)。兩者皆不需要額外的網站指令碼。

### 取代完整的世代 {#replace-generation}

發佈流程會在移動先前的輸出之前，先保存一份小型的復原日誌（recovery journal）。若發生中斷，下一次建置或啟動服務時會先驗證擁有權與檔案雜湊值，再決定保留完整的新世代或還原完整的先前世代。`lumen serve` 在關閉前會持續持有一個經過驗證的快照；若要預覽後續的建置，請重新啟動它。重建期間請勿將其他開發伺服器指向可變動的輸出目錄。這是在本機 macOS 或 Linux 檔案系統上進行的可復原目錄取代作業，過程中會有極短暫的重新命名空窗期；不支援 Windows 平台的發佈作業。

## 互動功能說明 {#what-is-interactive}

- 頁首可開啟 Lumen 的本機搜尋對話方塊。
- 一般的 Prism 範例會在靜態 HTML 中包含初始預覽與原始碼，並在處理函式（handlers）就緒後啟用其控制項。即時範例（immediate examples）會讓非同步載入傳遞至 Lumen 的外層邊界，該邊界會保留完整的靜態預覽，而不會以載入中預留位置取代它。需要僅限瀏覽器程式庫的範例會明確提供 **載入範例** 按鈕，而不會在建置期間無聲失敗。
- [Lumen 架構瀏覽器](./architecture.md#explore-the-pipeline) 使用相同的 Prism 範例登錄表，顯示可重現的編譯器／語料庫輸出以及真實的本機 React 互動。
- API 索引會依套件、匯入路徑與種類篩選產出的公開符號。
- 撰寫指南會在受限的 QuickJS 背景工作執行緒（worker）中執行可編輯的 JavaScript，並使用實際的瀏覽器引擎算繪 Mermaid 圖表。
- 型別註釋與數學排版會在建置期間產生，即使沒有 JavaScript 也能正常閱讀。
- 佈景主題選單提供淺色（Light）、深色（Dark）與系統（System）選項。它會記住所選模式；「系統」會跟隨作業系統偏好的變更。共用色彩權杖（color tokens）會在用戶端掛載前套用，並由 PrismProvider 負責即時佈景主題更新。
- 頁首標誌會在滑鼠懸停或鍵盤聚焦時展開，並在移開後恢復原狀。當系統要求減少動態效果時，標誌會保持靜止。
- 只有在頁面上存在對應的島嶼元件時，才會擷取 API 清單。
- 在桌面版與行動版上，目前作用的章節都會跟隨文件捲動更新。導覽路徑（Breadcrumbs）會連結至已發佈的父層頁面。在窄螢幕上，**本頁內容**（On this page）會開啟章節連結與 Markdown 匯出選項。沒有章節的頁面則會提供 **頁面選項**（Page options）。
- 「上一頁」與「下一頁」會依閱讀順序跟隨左側選單。當連結跨越多個分類邊界時，方向列會標示目標分類的名稱。
- 導覽與頁面內容維持為一般連結與靜態 HTML。佈景主題與搜尋控制項會在用戶端處理函式就緒後啟用；即使沒有 JavaScript，文件與導覽仍可正常使用。

API 清單是從公開套件資訊清單（manifests）與 TypeScript 重新匯出產生的。它會檢查每個進入點是否都有對應指南，但不會驗證每項行為都具備完整範例。

## 兼顧人員與工具的頁面設計 {#a-page-for-people-and-tools}

本節中的互動式閱讀格式分頁與直接 Markdown 鏡像連結需要 Lumen 0.4.8 或更新版本。

請為撰寫指南選擇一種格式。這三個連結都是靜態文件的一部分。可使用方向鍵切換分頁，或按 Home 與 End 鍵跳至開頭或結尾。

:::tabs{label="公開閱讀格式"}
:::tab{label="HTML" value="html"}
使用[撰寫指南](./authoring.md)試用圖表與互動測試區（playground）。
:::
:::tab{label="Markdown" value="markdown"}
以 [Markdown 格式閱讀撰寫指南](/zh-tw/docs/lumen/authoring.md)以重複使用其文字與程式碼。
:::
:::tab{label="代理程式索引" value="agents"}
在[代理程式索引](https://omnitron.dev/llms.txt)中尋找公開文件。
:::
:::

下方的 Markdown 會產生這個分頁群組。當同一頁面上的多個群組需要同步追蹤讀者的選擇時，請為它們加上共用的 `syncKey`，並為對應選項指定相同的 `value`。

```markdown
:::tabs{label="Public reading formats"}
:::tab{label="HTML" value="html"}
Use the [authoring guide](./authoring.md) to try the diagram and playground.
:::
:::tab{label="Markdown" value="markdown"}
Read the [authoring guide as Markdown](/docs/lumen/authoring.md) to reuse its text and code.
:::
:::tab{label="Agent index" value="agents"}
Find public documents in the [agent index](https://omnitron.dev/llms.txt).
:::
:::
```

## 保留公開連結 {#preserving-public-links}

移轉程序會將先前建置網站的路由與錨點清單記錄在 `migration/url-contract.json` 中。驗證階段會將新輸出與該合約進行比對，並檢查產出的 HTML 中的內部連結，包含片段（fragment）目標。內容變更時必須保留對外部有用的錨點，或提供經審查的明確重新導向。

### 版面配置、搜尋與移轉套件 {#layout-search-and-migration-packages}

本網站使用 `@omnitron-dev/lumen-ui` 組合其頁面外殼（shell）與本機搜尋功能，並透過 `@omnitron-dev/lumen-migrate` 維持與 Docusaurus 的路由一致性：

| 進入點 | 主要匯出 |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages` (包含全部 8 個內建目錄中的 `translationMissing` 與 `sectionMissing`), `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` 與 `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

從命令列執行 `@omnitron-dev/lumen-migrate`，即可轉換既有的 Docusaurus 語料庫並驗證精確的路由與錨點一致性：

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**移轉合約與安全邊界（`@omnitron-dev/lumen-migrate`）：**

- **暫存與目標擁有權：** `docusaurus` 會先將檔案轉換至私有的 `.lumen-migrate-stage-*` 目錄，並驗證路由／錨點一致性，接著才以獨佔方式取得**不存在的** `targetDir`（`mkdir` 模式 `0700`；既有的目錄——即使是空目錄——以及符號連結都會被拒絕，且父目錄必須已存在）。複製到 `targetDir` **並非**不可分割（atomic）的目錄交換：若複製失敗，將會保留暫存路徑與任何已宣告但未完成的目標目錄，以供操作人員檢查。來源與目標必須為彼此獨立、不重疊的實體路徑；來源目錄會維持唯讀狀態。
- **轉換範圍與限制：** 當 `<sourceDir>/docs` 存在時會選取該目錄（否則選取 `<sourceDir>`），將 `.md`／`.mdx`／`.pdx` 檔案轉換為 `.pdx`，並逐位元組複製其他資產。設定檔與側邊欄的剖析採嚴格靜態方式——動態 JS／TS 運算式會明確失敗，且不會轉換自訂 React 元件、外掛程式、佈景主題與 `package.json`。准入上限（`DOCUMENTATION_LIMITS`）將輸入限制為最多 `10,000` 個項目、`64` 層目錄深度、單一檔案 `16 MiB` 與總計 `128 MiB`。只要發現任何遺失的路由或錨點一致性不符，`verify` 就會以結束代碼 `1` 終止。主要匯出型別包含 `MigrationOptions`、`MigrationResult`、`ParityReport`、`ConvertedLumenConfig`、`DocusaurusConfigInput`、`CrawledProjectUrls` 以及 `SidebarItem` 聯集型別（`SidebarDocItem`、`SidebarCategoryItem`、`SidebarLinkItem`、`SidebarAutogeneratedItem`）。

## 互動式指南的運作方式 {#interactive-guides}

[HTTP 逐步導覽](../getting-started/quickstart.md#inside-the-call) 使用了兩筆從已發佈 SDK 擷取的呼叫紀錄。兩者皆傳送至同一個本機 Titan 服務，僅有用戶端請求的版本不同。該頁面不需要即時 API，即可顯示請求、回覆與相符的識別碼。

[堆疊命令建構器](../omnitron/cli.md#inspect-one-stack) 會在瀏覽器中格式化名稱與唯讀選項。Lumen 會先在伺服器端算繪範例，並在您捲動至該處時啟用控制項。其版面配置採用共用的 Prism 調色盤、標題導覽與複製控制項。共用的 SSR 樣式在每次建置時僅會產生一次指紋雜湊。一般的程式碼清單會省略額外的行包裝元素，而帶有註解的範例則會保留它們。

## 原始碼與發佈 {#source-and-distribution}

網站與框架屬於各自獨立的儲存庫。讀者無需帳號即可使用 HTML、Markdown 與代理程式索引。Pages 建置程序會從 [Omnitron 套件登錄庫](../getting-started/package-registry.md)匿名下載套件，並依據鎖定檔案驗證套件管理員壓縮檔，同時透過 OSV 檢查已鎖定的套件版本。只有通過驗證的靜態輸出才會發佈至 Pages。

CI 會從網站的鎖定檔案安裝已釋出的 Lumen 與 Prism 版本，接著依據 `src/data/api-index.json` 中記錄的確切 Omni 提交（commit）驗證文件。該提交可以包含較新的平台 API，但在推送網站之前，必須已經能在 GitHub 上取得。API 索引會使用相同的修訂版本來產生宣告連結。本機原始碼檢查通過並不代表 CI 能夠成功擷取該版本。

在開發檢出環境中請使用標準的 Omnitron SDK 工作流程，而進行分發時則應使用已釋出的套件版本。尚未發佈的 SDK 候選版本必須明確通過品質驗證；本機的相依性連結不能作為套件登錄庫可重現安裝的依據。即時範例必須能夠搭配已鎖定的轉譯器正常運作。

請參閱[貢獻指南](../community/contributing.md)以了解專案工作流程，並參閱[相容性](../reference/compatibility.md)以查看支援的版本。


## 另請參閱 {#see-also}

- [Lumen 架構](./architecture.md)
- [實作展示](./showcase.md)
- [工程比較](./comparison.md)
- [文件撰寫](./authoring.md)
