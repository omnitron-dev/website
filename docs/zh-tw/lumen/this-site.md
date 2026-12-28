---
id: "zh-tw/lumen/this-site"
slug: "/zh-tw/docs/lumen/this-site"
title: "本手冊的建置方式"
description: "了解 omnitron.dev 如何建置、驗證並發佈其頁面、本機搜尋與 Markdown 匯出。"
locale: "zh-tw"
canonicalId: "lumen/this-site"
canonicalSha256: "bd5c28a7a50e36d9"
---

# 本手冊的建置方式 {#how-this-manual-is-built}

本儲存庫使用 Lumen 的一般 CLI。其版面配置採用 Lumen 導覽元件，以及 Omnitron Console 所使用的共用 Prism 識別設計。

## 建置路徑 {#the-build-path}

1. 原生 Xec `build` 任務會執行 Lumen，接著驗證產生的路由。`lumen.config.ts` 宣告了文件與頁面目錄、SSR 版面配置、共用 island 登錄檔以及用戶端進入點。
2. Lumen 會解析語料庫、解析公開路由並檢查內部連結與錨點。
3. 公開受眾投影（public audience projection）會提供 HTML、搜尋與 Markdown 匯出。
4. 已註冊的 React 範例會在建置期間連同頁面內容一起算繪，包含延遲載入的模組。Vite 會打包宣告的用戶端進入點；`LumenShell` 會讓靜態預覽維持可見狀態，直到其互動式替換完成提交。
5. 完整清單寫入後，完成的世代（generation）會取代先前的輸出。若內容檢查失敗，則會保留先前的世代。

閱讀或搜尋此靜態手冊不需要任何應用程式 RPC。

建置、檢查、預覽、開發與語料庫匯出指令都會載入相同的可執行專案圖，包含 `import.meta.glob` 與原始碼匯入。程式化整合則使用 `withLumenProject(root, async ({ config, build }) => { ... })`，並在該回呼函式回傳前完成工作。

Vite 會將受信任的組態、版面配置與算繪器編譯在一起。本機元件與匯入的套件共用專案的 React peer 相依性。Lumen 會在建置與預覽啟動期間將編譯後的伺服器模組保留在記憶體中，包含延遲匯入（lazy imports）。這能為每個 JavaScript 區塊省下一次磁碟寫入。不過已發佈的檔案、清單與預覽快照仍需要磁碟空間。

瀏覽器資源透過 `clientEntry`、`stylesheets` 或 `publicDir` 引入。由伺服器版面配置或已註冊範例匯入的 CSS（包含其相對路徑的字型與圖片）會進入相同的已驗證輸出世代。編譯器會保留延遲載入模組的邊界，因此延遲載入的瀏覽器元件不會在建置無關的靜態預覽時被求值。在伺服器端以 JavaScript 匯入資源 URL 時，必須使用內嵌資產或明確的公開 URL；若產出的檔案發生衝突，建置將會失敗。

### 預載瀏覽器將使用的字型 {#client-asset-url}

假設用戶端樣式表參照了 `./book.woff2`，且該檔案就位於您的版面配置模組旁。用戶端建置可能會使用內容雜湊值將其重新命名。在伺服器版面配置中，向 `clientAssetUrl` 查詢產出的 URL，讓預載（preload）與樣式表請求同一個檔案。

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

此查詢不會產出任何新檔案。回傳的 URL 已包含部署前綴。若該二進位檔案已被內嵌、來源對應到多個輸出、檔案遺失或用戶端沒有建置中繼資料，則省略預載。在瀏覽器的網路面板中，依 `woff2` 篩選並驗證在冷造訪（cold visit）時預載與 CSS 共用同一個請求。

對於位於同一資產目錄中的相同伺服器與用戶端樣式表，Lumen 可以在兩個位置重複使用同一個 URL。同時保留兩個連結可維持 CSS 層疊（cascade）順序。不同的目錄可能會以不同方式解析相對 URL，因此這些資源會保持分開。

Lumen 也會在算繪頁面時收集 Prism 的[佈景主題初始化程式](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)與[側邊欄定位](../frontend/prism/components.md#sidebar-position)。兩者都不需要第二個網站指令碼。

### 取代完整世代 {#replace-generation}

發佈程序會在移動先前輸出之前保存一份小型復原日誌。若發生中斷，下一次建置或啟動服務時會先驗證擁有權與檔案雜湊值，再決定保留完整的新世代或還原完整的舊世代。`lumen serve` 在關閉前會保留一份已驗證的快照；若要預覽後續的建置，請重新啟動它。重新建置期間，請勿將另一個開發伺服器指向可變的輸出目錄。這是在本機 macOS 或 Linux 檔案系統上可復原的目錄取代機制，其中會有短暫的重新命名空檔；不支援在 Windows 上發佈。

## 互動功能說明 {#what-is-interactive}

- 頁首會開啟 Lumen 的本機搜尋對話框。
- 一般的 Prism 範例會在靜態 HTML 中包含其初始預覽與原始碼。當處理函式就緒時，其控制項便會啟用。立即載入的範例（immediate examples）會讓非同步載入到達 Lumen 的外層邊界，並由該邊界保留完整的靜態預覽，而不會以載入佔位符取代它。需要純瀏覽器函式庫的範例會明確提供 **Load example**（載入範例）按鈕，而不是在建置期間靜默失敗。
- [Lumen 架構探索器](./architecture.md#explore-the-pipeline)使用相同的 Prism 範例登錄檔，呈現可重現的編譯器/語料庫輸出與真實的本機 React 互動。
- API 索引會依套件、匯入路徑與種類篩選產生的公開符號。
- 撰寫指南會在受限的 QuickJS worker 中執行可編輯的 JavaScript，並使用實際的瀏覽器引擎算繪 Mermaid 圖表。
- 型別註解與數學排版會在建置期間產生，即使沒有 JavaScript 也能正常閱讀。
- 佈景主題選單提供淺色（Light）、深色（Dark）與系統（System）選項。它會記住選取的模式；「系統」模式會跟隨作業系統偏好的變更。共用色彩 Token 會在用戶端掛載前套用，並由 PrismProvider 負責即時佈景主題更新。
- 頁首標誌會在滑鼠懸停或鍵盤聚焦時展開，並在之後收合回復。若系統要求減少動態效果（reduced motion），它會保持靜止。
- 僅當頁面上存在 API 清單的 island 時，才會擷取該清單。
- 目前作用中的章節會在桌面版與行動版上跟隨文件捲動。麵包屑導覽會連結至已發佈的父頁面。在窄螢幕上，**On this page**（本頁內容）會開啟章節連結與 Markdown 匯出選項。沒有章節的頁面則會提供 **Page options**（頁面選項）。
- 上一頁（Previous）與下一頁（Next）會依左側選單的閱讀順序排列。當連結跨越分類邊界時，方向列會標示目標分類名稱。
- 導覽與頁面內容維持為一般連結與靜態 HTML。佈景主題與搜尋控制項會在用戶端處理函式就緒後啟用；即使沒有 JavaScript，文件與導覽依然可以正常使用。

API 清單是從公開套件資訊清單（manifests）與 TypeScript 重新匯出產生的。它會檢查每個進入點是否都有指南，但並不保證每個行為都有完整的範例。

## 兼顧人類與工具的頁面 {#a-page-for-people-and-tools}

本節中的互動式閱讀格式分頁與直接 Markdown 鏡像連結需要 Lumen 0.4.8 或更新版本。

請為撰寫指南選擇一種格式。這三個連結都是靜態文件的一部分。使用方向鍵可切換分頁，或按 Home 與 End 鍵跳至頭尾兩端。

:::tabs{label="公開閱讀格式"}
:::tab{label="HTML" value="html"}
使用[撰寫指南](./authoring.md)來試用圖表與演練場（playground）。
:::
:::tab{label="Markdown" value="markdown"}
以 [Markdown 格式閱讀撰寫指南](/zh-tw/docs/lumen/authoring.md)，以便重複使用其中的文字與程式碼。
:::
:::tab{label="代理索引" value="agents"}
在[代理索引](https://omnitron.dev/llms.txt)中尋找公開文件。
:::
:::

下方的 Markdown 會產生這個分頁群組。當同一頁面上的多個群組需要讓相同的選擇同步跟隨讀者時，請為它們加上共用的 `syncKey`。並為相符的選項指定相同的 `value`。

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

遷移作業會將先前已建置網站的路由與錨點清單記錄在 `migration/url-contract.json` 中。驗證程序會將新輸出與該契約比對，並檢查產出 HTML 中的內部連結（包含片段目標 fragment targets）。內容變更時必須保留外部有用的錨點，或提供明確且經審查的重導向。

### 版面配置、搜尋與遷移套件 {#layout-search-and-migration-packages}

本網站使用 `@omnitron-dev/lumen-ui` 組合頁面外框與本機搜尋功能，並透過 `@omnitron-dev/lumen-migrate` 維持與 Docusaurus 路由的一致性：

| 進入點 | 主要匯出 |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `formatParityReport` |

從命令列執行 `@omnitron-dev/lumen-migrate`，即可透過不可分割暫存（atomic staging）轉換現有的 Docusaurus 語料庫，並驗證路由與錨點是否完全一致：

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

## 互動式指南的運作方式 {#interactive-guides}

[HTTP 逐步導覽](../getting-started/quickstart.md#inside-the-call)使用了兩個從已發佈 SDK 擷取的呼叫。兩者皆前往同一個本機 Titan 服務，只有用戶端請求的版本不同。頁面不需要即時 API 即可顯示請求、回覆與相符的識別碼。

[堆疊指令建置器](../omnitron/cli.md#inspect-one-stack)會在瀏覽器中格式化名稱與唯讀選項。Lumen 會在伺服器上算繪範例，並在您捲動到該處時啟用控制項。版面配置使用共用的 Prism 調色盤、標題導覽與複製控制項。共用 SSR 樣式在每次建置時僅會產生一次指紋雜湊。一般的程式碼清單會省略額外的行包裝元素，而加上註解的範例則會保留它們。

## 原始碼與發行 {#source-and-distribution}

網站與框架位於不同的儲存庫中。讀者不需帳號即可使用 HTML、Markdown 與代理索引。Pages 建置會從 [Omnitron 登錄檔](../getting-started/package-registry.md)匿名下載套件。它會根據鎖定檔（lockfiles）驗證套件管理員的封存檔，並使用 OSV 檢查已鎖定的套件版本。只有通過驗證的靜態輸出會發佈至 Pages。

CI 會從網站鎖定檔安裝已發佈的 Lumen 與 Prism 版本，接著針對 `src/data/api-index.json` 中記錄的確切 Omni commit 驗證文件。該 commit 可以包含較新的平台 API，但必須在推送網站之前就已存在於 GitHub 上。API 索引會使用相同的修訂版本來產生宣告連結。本機原始碼檢查成功並不代表 CI 一定能擷取到該修訂版本。

開發檢出請使用一般的 Omnitron SDK 工作流程，發行則請使用已發佈的套件版本。未發佈的 SDK 候選版本必須明確經過驗證；本機相依性連結不能作為可重現登錄檔安裝的證據。即時範例也必須能與已鎖定的算繪器搭配運作。

如需了解專案工作流程請參閱[貢獻指南](../community/contributing.md)，支援的版本則請參閱[相容性](../reference/compatibility.md)。


## 延伸閱讀 {#see-also}

- [Lumen 架構](./architecture.md)
- [實作展示](./showcase.md)
- [工程比較](./comparison.md)
- [撰寫指南](./authoring.md)
