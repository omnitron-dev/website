---
id: "zh-tw/lumen/this-site"
slug: "/zh-tw/docs/lumen/this-site"
title: "本手冊的建置方式"
description: "了解 omnitron.dev 如何建置、驗證並發佈其頁面、本機搜尋與 Markdown 匯出內容。"
locale: "zh-tw"
canonicalId: "lumen/this-site"
canonicalSha256: "2411a0b353e9e176"
---

# 本手冊的建置方式 {#how-this-manual-is-built}

本儲存庫使用 Lumen 的一般 CLI。其版面配置採用 Lumen 導覽元件，以及 Omnitron Console 所使用的共用 Prism 識別設計。

## 建置路徑 {#the-build-path}

1. 原生 Xec `build` 任務會執行 Lumen，接著驗證產出的路由。`lumen.config.ts` 宣告了文件與頁面目錄、用於維持一致瀏覽器分頁標題的 `titleTemplate: '{title} · {site}'`、為所有 16 種語系提供以 1 MiB 分段之各語言 `llms-full.txt` 目錄的 `llmsFull: { mode: 'split', maxBytes: 1_048_576 }`、SSR 版面配置、共用島嶼（island）註冊表以及用戶端進入點。
2. Lumen 解析文件語料庫、解析公開路由，並檢查內部連結與錨點。
3. 公開受眾投影提供 HTML、搜尋與 Markdown 匯出內容。
4. 已註冊的 React 範例（包含延遲載入模組）會在建置期間搭配頁面內容進行渲染。Vite 會打包宣告的用戶端進入點；`LumenShell` 會讓靜態預覽保持可見，直到其互動式替代元件完成提交。
5. 完成的世代（generation）會在完整清單寫入後取代先前的輸出。若內容檢查失敗，則會保留先前的世代。

閱讀或搜尋這份靜態手冊不需要任何應用程式 RPC。

建置、檢查、預覽、開發與語料庫匯出指令都會載入相同的可執行專案圖，包含 `import.meta.glob` 與原始碼匯入。程式化整合會使用 `withLumenProject(root, async ({ config, build }) => { ... })`，並在該回呼函式返回前完成所有工作。

Vite 會將受信任的設定、版面配置與渲染器一併編譯。本機元件與匯入的套件會共用專案的 React peer 依賴。Lumen 在建置與預覽啟動期間會將已編譯的伺服器模組保留在記憶體中（包含延遲匯入），這能為每個 JavaScript 區塊省下一次寫入作業。已發佈的檔案、清單與預覽快照仍需要磁碟空間。

瀏覽器資源會透過 `clientEntry`、`stylesheets` 或 `publicDir` 引入。伺服器版面配置或已註冊範例所匯入的 CSS（包含其相對路徑的字型與圖片）會進入相同的已驗證輸出世代。編譯器會保留延遲載入模組邊界，因此延後載入的瀏覽器元件不會在建置無關的靜態預覽時遭到求值。伺服器端 JavaScript 匯入資源 URL 時，必須使用內嵌資產或明確的公開 URL；若產出的檔案互相衝突，建置將會失敗。

### 預載瀏覽器將使用的字型 {#client-asset-url}

假設用戶端樣式表參照了 `./book.woff2`，且該檔案位於您的版面配置模組旁。用戶端建置可能會加上內容雜湊值來重新命名該檔案。在伺服器版面配置中，請向 `clientAssetUrl` 查詢產出的 URL，讓預載與樣式表請求同一個檔案。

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

此查詢不會產出任何新檔案。該 URL 已包含部署前綴。若二進位檔案已被內嵌、來源對應到多個輸出、檔案遺失或用戶端沒有建置中繼資料，請省略預載。在瀏覽器的網路面板中以 `woff2` 篩選，並確認初次造訪時預載與 CSS 共用同一個請求。

對於位於同一資產目錄中的相同伺服器與用戶端樣式表，Lumen 可以在兩個位置重複使用同一個 URL。保留這兩個連結可維持 CSS 層疊順序。不同目錄解析相對 URL 的方式可能不同，因此這些資源會保持獨立。

Lumen 在渲染頁面時，也會一併收集 Prism 的[佈景主題初始化程式](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)與[側邊欄定位](../frontend/prism/components.md#sidebar-position)。兩者都不需要額外的網站指令碼。

### 取代完整世代 {#replace-generation}

發佈作業會在移動先前輸出之前，先保存一份小型復原日誌。若發生中斷，下一次建置或伺服啟動會先驗證擁有權與檔案雜湊值，再決定保留完整的新世代或還原完整的先前世代。`lumen serve` 會在關閉前持續持有已驗證的快照；若要預覽後續的建置，請重新啟動它。重建期間請勿將其他開發伺服器指向可變動輸出目錄。這是在本機 macOS 或 Linux 檔案系統上進行的可復原目錄取代作業，期間會有極短暫的重新命名空窗期；不支援 Windows 平台發佈。

## 互動功能說明 {#what-is-interactive}

- 頁首可開啟 Lumen 的本機搜尋對話框。
- 一般的 Prism 範例會在靜態 HTML 中包含初始預覽與原始碼，並在處理常式就緒後啟用控制項。即時範例會讓非同步載入抵達保留完整靜態預覽的 Lumen 外層邊界，而不會以載入預留位置取代它。需要僅限瀏覽器執行之程式庫的範例，會明確提供 **載入範例** 按鈕，而不會在建置期間無聲失敗。
- [Lumen 架構探索器](./architecture.md#explore-the-pipeline)使用相同的 Prism 範例註冊表，展示可重現的編譯器／語料庫輸出以及真實的本機 React 互動體驗。
- API 索引會依據套件、匯入路徑與種類篩選產生的公開符號。
- 撰寫指南會在受限的 QuickJS worker 中執行可編輯的 JavaScript，並使用實際的瀏覽器引擎渲染 Mermaid 圖表。
- 型別註記與數學排版皆於建置期間產生，即使沒有 JavaScript 也能正常閱讀。
- 佈景主題選單提供「淺色（Light）」、「深色（Dark）」與「系統（System）」選項，並會記住所選模式；「系統」模式會隨作業系統偏好設定變更而切換。共用色彩權杖會在用戶端掛載前套用，並由 PrismProvider 負責即時佈景主題更新。
- 頁首標誌會在滑鼠懸停或鍵盤聚焦時展開，並在之後收合還原。當使用者要求減少動態效果時，標誌會保持靜止。
- 僅當頁面上存在對應的島嶼時，才會擷取 API 清單。
- 作用中章節會在桌面版與行動裝置上隨文件捲動同步追蹤。麵包屑導覽連結至已發佈的父層頁面。在窄螢幕上，**本頁目錄** 會開啟章節連結與 Markdown 匯出選項；沒有章節的頁面則會提供 **頁面選項**。
- 「上一頁」與「下一頁」會依照左側選單的閱讀順序排列。當連結跨越分類邊界時，方向列會標示目標分類的名稱。
- 導覽與頁面內容維持為一般連結與靜態 HTML。佈景主題與搜尋控制項會在用戶端處理常式就緒後啟用；即使沒有 JavaScript，文件與導覽依然可正常使用。

API 清單是從公開套件資訊清單與 TypeScript 重新匯出產生。它會檢查每個進入點是否都有對應指南，但並不保證每項行為都有完整範例。

## 兼顧人類與工具的頁面 {#a-page-for-people-and-tools}

本節中的互動式閱讀格式分頁與直接 Markdown 鏡像連結需要 Lumen 0.4.8 或更新版本。

為撰寫指南選擇一種閱讀格式。這三個連結皆屬於靜態文件的一部分。可使用方向鍵切換分頁，或按 Home 與 End 鍵跳至首尾兩端。

:::tabs{label="公開閱讀格式"}
:::tab{label="HTML" value="html"}
使用[撰寫指南](./authoring.md)來試用圖表與 Playground。
:::
:::tab{label="Markdown" value="markdown"}
以 [Markdown 格式閱讀撰寫指南](/zh-tw/docs/lumen/authoring.md)，以便重複利用其中的文字與程式碼。
:::
:::tab{label="代理索引" value="agents"}
在[代理索引](https://omnitron.dev/llms.txt)中尋找公開文件。
:::
:::

下方的 Markdown 會產生此分頁群組。當同一頁面上的多個群組需要跟隨讀者的相同選擇時，請為它們加上共用的 `syncKey`，並為對應的選項指定相同的 `value`。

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

遷移作業會將先前已建置網站的路由與錨點清單記錄在 `migration/url-contract.json`。驗證過程會將新輸出與該合約比對，並檢查產出 HTML 中的內部連結，包括片段目標。內容變更時必須保留具外部實用價值的錨點，或提供經審查的明確重新導向。

### 版面配置、搜尋與遷移套件 {#layout-search-and-migration-packages}

本網站使用 `@omnitron-dev/lumen-ui` 組合頁面外殼與本機搜尋，並透過 `@omnitron-dev/lumen-migrate` 維持與 Docusaurus 路由的一致性：

| 進入點 | 主要匯出項目 |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`（包含所有 8 個內建語系目錄中的 `translationMissing` 與 `sectionMissing`）, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

從命令列執行 `@omnitron-dev/lumen-migrate` 以轉換現有的 Docusaurus 語料庫，並驗證路由與錨點的精確一致性：

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**遷移合約與安全邊界（`@omnitron-dev/lumen-migrate`）：**

- **暫存與目標擁有權：** `docusaurus` 會先將檔案轉換至私有的 `.lumen-migrate-stage-*` 目錄並驗證路由／錨點一致性，接著才會以獨占方式取得**尚未存在**的 `targetDir`（`mkdir` 模式為 `0700`；既有的目錄（即使是空目錄）與符號連結皆會被拒絕，且父目錄必須已存在）。複製至 `targetDir` **並非**不可分割的目錄置換：複製失敗時，系統會同時保留暫存路徑與已建立的不完整目標目錄，供維運人員檢查。來源與目標必須為彼此獨立、互不重疊的實體路徑；來源端會維持唯讀狀態。
- **轉換範圍與限制：** 當 `<sourceDir>/docs` 存在時會優先選取該目錄（否則選取 `<sourceDir>`），將 `.md`/`.mdx`/`.pdx` 檔案轉換為 `.pdx`，並逐位元組複製其他資產。設定檔與側邊欄解析採嚴格靜態分析——動態 JS/TS 運算式會明確失敗，且不會轉換自訂 React 元件、外掛程式、佈景主題與 `package.json`。准入邊界（`DOCUMENTATION_LIMITS`）將輸入上限限制為 `10,000` 個項目、`64` 層目錄深度、單檔 `16 MiB` 及總計 `128 MiB`。若發現任何遺漏路由或錨點一致性不符，`verify` 會以結束代碼 `1` 終止。主要匯出型別包含 `MigrationOptions`、`MigrationResult`、`ParityReport`、`ConvertedLumenConfig`、`DocusaurusConfigInput`、`CrawledProjectUrls` 以及 `SidebarItem` 聯集型別（`SidebarDocItem`、`SidebarCategoryItem`、`SidebarLinkItem`、`SidebarAutogeneratedItem`）。

## 互動式指南的運作方式 {#interactive-guides}

[HTTP 逐步導覽](../getting-started/quickstart.md#inside-the-call)使用了來自已發佈 SDK 的兩筆擷取呼叫。兩者皆傳送至相同的本機 Titan 服務，僅用戶端請求的版本有所差異。無需即時 API，頁面即可顯示請求、回覆與對應的識別碼。

[堆疊指令建構器](../omnitron/cli.md#inspect-one-stack)會在瀏覽器中格式化名稱與唯讀選項。Lumen 會先在伺服器上渲染範例，並在您捲動至該處時啟用控制項。版面配置採用共用的 Prism 調色盤、標題導覽與複製控制項。常見的 SSR 樣式在每次建置時僅會產生一次指紋雜湊。一般程式碼清單會省略額外的行包裝元素，而帶有註解的範例則會予以保留。

## 原始碼與發佈 {#source-and-distribution}

網站與框架位於不同的儲存庫中。讀者無須帳號即可使用 HTML、
Markdown 與代理程式索引。Pages 建置會從 [Omnitron 登錄庫](../getting-started/package-registry.md)
匿名下載套件，依其鎖定檔驗證套件管理員壓縮檔，並透過 OSV 檢查
已鎖定的套件版本。只有通過驗證的靜態輸出才會部署至 Pages。

CI 會從網站鎖定檔安裝已發佈的 Lumen 與 Prism 版本，
接著根據 `src/data/api-index.json` 中記錄的確切 Omni 提交（commit）來驗證文件。
該提交可以包含較新的平台 API，但在推送網站之前，必須已經存在於 GitHub 上。
API 索引會使用相同的修訂版本來產生宣告連結。
本機原始碼檢查成功，並不代表 CI 能夠成功擷取該版本。

在開發檢出環境中請使用標準的 Omnitron SDK 工作流程，而發佈時
則應使用已發佈的套件版本。尚未發佈的 SDK 候選版本必須明確
通過資格驗證；本機相依性連結並不能證明可透過登錄庫重現安裝。
即時範例必須能搭配已鎖定的轉譯器正常運作。

如需了解專案工作流程，請參閱[貢獻指南](../community/contributing.md)；如需查看支援的版本，請參閱[相容性](../reference/compatibility.md)。


## 延伸閱讀 {#see-also}

- [Lumen 架構](./architecture.md)
- [運作展示](./showcase.md)
- [工程比較](./comparison.md)
- [文件編寫](./authoring.md)
