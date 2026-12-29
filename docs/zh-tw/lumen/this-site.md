---
id: "zh-tw/lumen/this-site"
slug: "/zh-tw/docs/lumen/this-site"
title: "本手冊的建置方式"
description: "了解 omnitron.dev 如何建置、驗證及發佈其頁面、本機搜尋與 Markdown 匯出內容。"
locale: "zh-tw"
canonicalId: "lumen/this-site"
canonicalSha256: "49b182d3f56d0d06"
---

# 本手冊的建置方式 {#how-this-manual-is-built}

本程式碼庫使用 Lumen 的一般 CLI。其版面配置採用 Lumen 導覽元件，以及 Omnitron Console 所共用的 Prism 識別系統。

## 建置流程 {#the-build-path}

1. 原生 Xec `build` 任務會執行 Lumen，接著驗證產出的路由。`lumen.config.ts` 宣告了文件與頁面目錄、SSR 版面配置、共用 Island 登錄檔及用戶端進入點。
2. Lumen 會剖析語料庫、解析公開路由，並檢查內部連結與錨點。
3. 公開受眾投影會提供 HTML、搜尋與 Markdown 匯出內容。
4. 已註冊的 React 範例會在建置期間搭配頁面上下文進行算繪，包含延遲載入的模組。Vite 會打包宣告的用戶端進入點；`LumenShell` 會保留靜態預覽畫面，直到其互動式替代元件完成提交為止。
5. 當完整清單寫入完成後，新完成的世代（generation）會取代先前的輸出。若內容檢查失敗，則會保留先前的世代。

閱讀或搜尋這份靜態手冊不需要任何應用程式 RPC。

建置、檢查、預覽、開發與語料庫匯出指令都會載入相同的可執行專案圖譜，包括 `import.meta.glob` 與原始碼匯入。以程式設計方式整合時，會使用 `withLumenProject(root, async ({ config, build }) => { ... })` 並在該回呼函式返回前完成工作。

Vite 會將受信任的設定、版面配置與算繪器一併編譯。本機元件與匯入的套件會共用專案的 React 同級相依套件。在建置與預覽啟動期間，Lumen 會將已編譯的伺服器模組（包含延遲載入匯入）保留在記憶體中，這能省下每個 JavaScript 區塊的寫入動作；不過已發佈的檔案、清單與預覽快照仍需要磁碟空間。

瀏覽器資源透過 `clientEntry`、`stylesheets` 或 `publicDir` 進入建置管線。伺服器版面配置或已註冊範例所匯入的 CSS（包括其相對路徑的字型與圖片），都會進入同一個經過驗證的輸出世代。編譯器會保留延遲模組邊界，因此在建置無關的靜態預覽時，不會對延後載入的瀏覽器元件進行求值。伺服器端 JavaScript 匯入資源 URL 時，必須使用內嵌資產或明確的公開 URL；若產出的檔案發生衝突，建置將會失敗。

### 預先載入瀏覽器將使用的字型 {#client-asset-url}

假設用戶端樣式表參照了 `./book.woff2`，且該檔案就位於您的版面配置模組旁。用戶端建置可能會使用內容雜湊值將其重新命名。在伺服器版面配置中，請向 `clientAssetUrl` 查詢產出的 URL，讓預先載入與樣式表請求的是同一個檔案。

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

這項查詢不會產出任何新檔案，且取得的 URL 已包含部署前綴。如果二進位檔已被內嵌、來源對應到多個輸出、檔案遺失或用戶端沒有建置中繼資料，則會略過預先載入。在瀏覽器的網路面板中，依 `woff2` 篩選即可驗證初次造訪時預先載入與 CSS 是否共用同一個請求。

對於位於相同資產目錄中完全相同的伺服器與用戶端樣式表，Lumen 可以在兩個位置重複使用同一個 URL。保留這兩個連結可維持樣式串聯順序。不同目錄對相對 URL 的解析方式可能不同，因此這類資源會維持分開處理。

Lumen 也會在算繪頁面時收集 Prism 的[佈景主題初始化程式](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)與[側邊欄定位](../frontend/prism/components.md#sidebar-position)，兩者皆不需要額外的網站指令碼。

### 替換完整世代 {#replace-generation}

發佈流程會在移動先前的輸出之前，先保存一份小型的復原日誌。若發生中斷，下次執行 build 或 serve 時會驗證擁有權與檔案雜湊值，再決定要保留完整的新世代或還原完整的舊世代。`lumen serve` 會在關閉前持續持有一個經過驗證的快照；若要預覽後續的建置結果，請重新啟動它。重建期間請勿將其他開發伺服器指向這個可變動的輸出目錄。這是在本機 macOS 或 Linux 檔案系統上進行的可復原目錄替換機制，過程中僅會有短暫的重新命名空窗期；目前不支援 Windows 發佈。

## 互動功能說明 {#what-is-interactive}

- 頁首可開啟 Lumen 的本機搜尋對話框。
- 一般的 Prism 範例會在靜態 HTML 中包含其初始預覽與原始碼。當處理常式就緒時，其控制項便會啟用。立即載入的範例會讓非同步載入延伸至 Lumen 的外層邊界，並由該邊界保留完整的靜態預覽，而不會以載入中佔位符取而代之。需要僅限瀏覽器程式庫的範例會明確提供**載入範例**按鈕，而非在建置期間悄然失敗。
- [Lumen 架構探索器](./architecture.md#explore-the-pipeline)使用相同的 Prism 範例登錄檔，展示可重現的編譯器／語料庫輸出以及實際的本機 React 互動。
- API 索引會依套件、匯入路徑與類型篩選產生的公開符號。
- 撰寫指南會在受限的 QuickJS Worker 中執行可編輯的 JavaScript，並使用實際的瀏覽器引擎算繪 Mermaid 圖表。
- 型別註記與數學排版會在建置期間產生，即使沒有 JavaScript 也能正常閱讀。
- 佈景主題選單提供淺色、深色與跟隨系統選項。它會記住選取的模式；「跟隨系統」會配合作業系統的偏好設定變更。共用的色彩權杖會在用戶端掛載前套用，並由 PrismProvider 負責即時的佈景主題更新。
- 頁首標誌會在滑鼠懸停或鍵盤聚焦時展開，並在之後恢復原狀；當系統要求減少動態效果時則保持靜止。
- 只有在頁面上存在 API 清單的 Island 時，才會擷取該清單。
- 目前作用中的章節在桌面與行動裝置上都會跟隨文件捲動更新。麵包屑導覽會連結至已發佈的父層頁面。在窄螢幕上，**本頁目錄**會開啟章節連結與 Markdown 匯出選項；沒有章節的頁面則會提供**頁面選項**。
- 「上一頁」與「下一頁」會依照左側選單的閱讀順序排列。當連結跨越分類邊界時，方向列會標明目標分類名稱。
- 導覽與頁面內容維持為一般連結與靜態 HTML。佈景主題與搜尋控制項會在用戶端處理常式就緒後啟用；即使沒有 JavaScript，文件與導覽依然可以正常使用。

API 清單是根據公開套件資訊清單與 TypeScript 重新匯出產生的。它會檢查每個進入點是否都有對應指南，但並不保證每項行為都附有完整範例。

## 兼顧人員與工具的頁面設計 {#a-page-for-people-and-tools}

本節中的互動式閱讀格式分頁與直接 Markdown 鏡像連結需要 Lumen 0.4.8 或更新版本。

為撰寫指南選擇一種格式。這三個連結皆屬於靜態文件的一部分。可使用方向鍵切換分頁，或按 Home 與 End 鍵跳至頭尾分頁。

:::tabs{label="公開閱讀格式"}
:::tab{label="HTML" value="html"}
使用[撰寫指南](./authoring.md)體驗圖表與互動演練場。
:::
:::tab{label="Markdown" value="markdown"}
以 [Markdown 格式閱讀撰寫指南](/zh-tw/docs/lumen/authoring.md)，以便重複使用其中的文字與程式碼。
:::
:::tab{label="代理程式索引" value="agents"}
在[代理程式索引](https://omnitron.dev/llms.txt)中尋找公開文件。
:::
:::

下方的 Markdown 會產生這組分頁。當同一頁面上的多個分頁群組需要隨著讀者的選擇同步切換時，請為它們加上共用的 `syncKey`，並為相對應的選項設定相同的 `value`。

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

移轉作業會將先前建置網站的路由與錨點清單記錄在 `migration/url-contract.json` 中。驗證程序會將新的輸出與該契約進行比對，並檢查產出 HTML 中的內部連結（包含片段目標）。內容變更時，必須保留對外有用的錨點，或提供經過審查的明確重新導向。

### 版面配置、搜尋與移轉套件 {#layout-search-and-migration-packages}

本網站透過 `@omnitron-dev/lumen-ui` 組合其頁面外殼與本機搜尋功能，並透過 `@omnitron-dev/lumen-migrate` 維持與 Docusaurus 路由的一致性：

| 進入點 | 主要匯出 |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

從命令列執行 `@omnitron-dev/lumen-migrate`，以轉換現有的 Docusaurus 語料庫並驗證精確的路由與錨點一致性：

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**移轉契約與安全邊界（`@omnitron-dev/lumen-migrate`）：**

- **暫存與目標擁有權：** `docusaurus` 會先將檔案轉換至私有的 `.lumen-migrate-stage-*` 目錄並驗證路由／錨點一致性，接著才獨佔式地宣告一個**尚不存在的** `targetDir`（`mkdir` 模式為 `0700`；既有目錄——即使是空目錄——與符號連結都會遭到拒絕，且父目錄必須已經存在）。複製到 `targetDir` 並**不是**不可分割的目錄置換：若複製失敗，將會同時保留暫存路徑與任何已宣告但未完成的目標目錄，以供操作人員檢查。來源與目標必須是彼此分離且不重疊的實體路徑；來源端會維持唯讀。
- **轉換範圍與限制：** 當存在 `<sourceDir>/docs` 時會優先選取該目錄（否則使用 `<sourceDir>`），將 `.md`／`.mdx`／`.pdx` 檔案轉換為 `.pdx`，並逐位元組複製其他資產。設定檔與側邊欄的剖析採用嚴格靜態方式——動態 JS/TS 運算式會明確失敗，且不會轉換自訂 React 元件、外掛程式、佈景主題與 `package.json`。准入上限（`DOCUMENTATION_LIMITS`）將輸入限制為 `10,000` 個項目、 `64` 層目錄深度、單一檔案 `16 MiB` 及總計 `128 MiB`。遇到任何遺失的路由或錨點一致性不符時，`verify` 會以結束代碼 `1` 結束。主要匯出型別包括 `MigrationOptions`、`MigrationResult`、`ParityReport`、`ConvertedLumenConfig`、`DocusaurusConfigInput`、`CrawledProjectUrls` 以及 `SidebarItem` 聯集型別（`SidebarDocItem`、`SidebarCategoryItem`、`SidebarLinkItem`、`SidebarAutogeneratedItem`）。

## 互動式指南的運作方式 {#interactive-guides}

[HTTP 逐步解說](../getting-started/quickstart.md#inside-the-call)使用了兩筆從已發佈 SDK 擷取的呼叫紀錄。兩者皆發送至同一個本機 Titan 服務，僅用戶端請求的版本有所差異。即使沒有執行中的 API，頁面也能展示請求、回覆及相符的識別碼。

[堆疊指令建構器](../omnitron/cli.md#inspect-one-stack)會在瀏覽器中格式化名稱與唯讀選項。Lumen 會先在伺服器上算繪一個範例，並在您捲動到該處時啟用控制項。版面配置使用共用的 Prism 調色盤、標題導覽與複製控制項。通用的 SSR 樣式在每次建置時僅會產生一次指紋雜湊。一般的程式碼清單會省略額外的行包裝元素，而帶有註解的範例則會予以保留。

## 原始碼與分發 {#source-and-distribution}

網站與框架位於不同的儲存庫。讀者無須帳號即可使用 HTML、Markdown 與代理索引。Pages 建置流程會從 [Omnitron 套件登錄庫](../getting-started/package-registry.md)匿名下載套件，依據鎖定檔案驗證套件管理器封存檔，並使用 OSV 檢查鎖定的套件版本。只有通過驗證的靜態輸出才會部署至 Pages。

CI 會從網站鎖定檔案安裝已發佈的 Lumen 與 Prism 版本，接著依據 `src/data/api-index.json` 中記錄的確切 Omni 提交進行文件驗證。該提交可以包含較新的平台 API，但在推送網站之前必須已存在於 GitHub 上。API 索引會使用相同的修訂版本來產生宣告連結。本機原始碼檢查成功並不代表 CI 一定能夠擷取該提交。

進行開發簽出時請使用正常的 Omnitron SDK 工作流程，進行分發時則應使用已發佈的套件版本。未發佈的 SDK 候選版本必須明確通過資格驗證；本機相依性連結不能作為可重現登錄庫安裝的證明。即時範例必須能夠搭配鎖定的算繪器運作。

請參閱[貢獻指南](../community/contributing.md)以了解專案工作流程，並參閱[相容性](../reference/compatibility.md)以查看支援的版本。


## 延伸閱讀 {#see-also}

- [Lumen 架構](./architecture.md)
- [運作展示](./showcase.md)
- [工程比較](./comparison.md)
- [撰寫指南](./authoring.md)
