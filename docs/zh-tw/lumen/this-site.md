---
id: "zh-tw/lumen/this-site"
slug: "/zh-tw/docs/lumen/this-site"
title: "本手冊的建置方式"
description: "瞭解 omnitron.dev 如何建置、驗證並發佈其頁面、本機搜尋與 Markdown 匯出內容。"
locale: "zh-tw"
canonicalId: "lumen/this-site"
canonicalSha256: "4d5ab4940a12fe19"
---

# 本手冊的建置方式 {#how-this-manual-is-built}

本儲存庫使用 Lumen 的一般 CLI。其版面配置採用 Lumen 導覽元件，以及 Omnitron Console 所使用的共用 Prism 識別系統。

## 建置路徑 {#the-build-path}

1. 原生 Xec `build` 工作會執行 Lumen，然後驗證產生的路由。`lumen.config.ts` 宣告了文件與頁面目錄、SSR 版面配置、共用 island 登錄檔以及用戶端進入點。
2. Lumen 會剖析語料庫、解析公開路由，並檢查內部連結與錨點。
3. 公開受眾投影會提供 HTML、搜尋與 Markdown 匯出。
4. 已登錄的 React 範例會在建置期間連同頁面情境一併算繪，包含延遲載入模組。Vite 會打包已宣告的用戶端進入點；`LumenShell` 會讓靜態預覽保持可見，直到其互動式替換完成認可為止。
5. 當完整清單寫入完成後，已完成的世代會取代先前的輸出。若內容檢查失敗，則會保留先前的世代。

閱讀或搜尋這份靜態手冊不需要任何應用程式 RPC。

build、check、preview、development 與 corpus-export 命令都會載入相同的可執行專案圖，包含 `import.meta.glob` 與原始碼匯入。程式化整合使用 `withLumenProject(root, async ({ config, build }) => { ... })`，並於該回呼函式回傳前完成工作。

Vite 會將受信任的組態、版面配置與算繪器一併編譯。本機元件與匯入的套件會共用專案的 React peer 依賴。Lumen 在建置與預覽啟動期間會將已編譯的伺服器模組保留在記憶體中，包含延遲載入的匯入。這可省下每個 JavaScript chunk 的寫入作業。不過已發佈的檔案、清單與預覽快照仍需要磁碟空間。

瀏覽器資源會透過 `clientEntry`、`stylesheets` 或 `publicDir` 進入建置流程。伺服器版面配置或已登錄範例所匯入的 CSS（包含其相對路徑的字型與圖片），都會進入同一個經過驗證的輸出世代。編譯器會保留延遲載入模組的邊界，因此延後載入的瀏覽器元件不會在建置無關的靜態預覽時被求值。在伺服器端 JavaScript 中匯入資源 URL 需要使用內嵌資產或明確的公開 URL；若產生的檔案發生衝突，建置將會失敗。

### 預先載入瀏覽器將使用的字型 {#client-asset-url}

假設用戶端樣式表參照了 `./book.woff2`，且該檔案就位在您的版面配置模組旁。用戶端建置可能會加上內容雜湊值來重新命名該檔案。在伺服器版面配置中，請向 `clientAssetUrl` 查詢產生的 URL，以確保預先載入與樣式表請求的是同一個檔案。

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

此查詢不會產生任何新檔案，且回傳的 URL 已包含部署前綴。若該二進位檔已內嵌、來源對應到多個輸出、檔案遺失或用戶端沒有建置中繼資料，則省略預先載入。在瀏覽器的網路面板中以 `woff2` 篩選，即可驗證初次造訪時預先載入與 CSS 是否共用同一個請求。

若相同資產目錄中有相同的伺服器端與用戶端樣式表，Lumen 可以在兩個位置重複使用同一個 URL。保留這兩個連結可維持樣式串接順序。不同目錄可能會以不同方式解析相對 URL，因此這些資源會保持分開。

Lumen 也會在算繪頁面時收集 Prism 的[佈景主題初始化程式](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)與[側邊欄定位](../frontend/prism/components.md#sidebar-position)。兩者都不需要額外的網站指令碼。

### 取代完整世代 {#replace-generation}

發佈程序會在移動先前輸出之前，先保存一份小型復原日誌。若過程中斷，下一次建置或提供服務時會先驗證擁有權與檔案雜湊值，再決定要保留完整的新世代，或還原完整的先前世代。`lumen serve` 在關閉前會持續保留已驗證的快照；若要預覽後續的建置，請重新啟動它。在重新建置期間，請勿將其他開發伺服器指向這個可變動的輸出目錄。這是在本機 macOS 或 Linux 檔案系統上進行的可復原目錄取代作業，期間會有短暫的重新命名空檔；不支援在 Windows 上發佈。

## 互動式功能 {#what-is-interactive}

- 頁首可開啟 Lumen 的本機搜尋對話框。
- 一般的 Prism 範例會在靜態 HTML 中包含其初始預覽與原始碼，並在處理常式就緒時啟用控制項。即時範例會讓非同步載入抵達 Lumen 的外層邊界，由該邊界保留完整的靜態預覽，而不會將其替換為載入中佔位符。需要僅限瀏覽器使用之程式庫的範例會明確提供 **Load example**，而不是在建置期間靜默失敗。
- [Lumen 架構探索器](./architecture.md#explore-the-pipeline)會使用相同的 Prism 範例登錄檔，呈現可重現的編譯器／語料庫輸出以及真實的本機 React 互動。
- API 索引可依套件、匯入路徑與種類篩選產生的公開符號。
- 撰寫指南會在受限的 QuickJS worker 中執行可編輯的 JavaScript，並使用實際的瀏覽器引擎算繪 Mermaid 圖表。
- 型別註記與數學排版會在建置期間產生，即使沒有 JavaScript 也能正常閱讀。
- 佈景主題選單提供 Light、Dark 與 System 選項，並會記住已選取的模式；System 會跟隨作業系統偏好設定的變更。共用的色彩 token 會在用戶端掛載前套用，並由 PrismProvider 負責即時的佈景主題更新。
- 頁首標誌會在滑鼠懸停或鍵盤聚焦時展開，並在之後收合；當使用者要求減少動態效果時則會保持靜止。
- 只有在頁面上存在 API 清單的 island 時，才會擷取該清單。
- 在桌面版與行動裝置上，作用中章節皆會隨文件捲動同步更新。麵包屑導覽會連結至已發佈的父頁面。在窄螢幕上，**On this page** 會開啟章節連結與 Markdown 匯出選項；沒有章節的頁面則會提供 **Page options**。
- 「上一頁」與「下一頁」會依閱讀順序跟隨左側選單。當連結跨越大類邊界時，方向列會標示目標類別名稱。
- 導覽列與頁面內容維持為一般連結與靜態 HTML。佈景主題與搜尋控制項會在用戶端處理常式就緒後啟用；即使沒有 JavaScript，文件與導覽仍可正常使用。

API 清單是從公開套件資訊清單與 TypeScript 重新匯出中產生的。它會檢查每個進入點是否都有對應指南，但並不保證每個行為都有完整的範例。

## 同時面向人類與工具的頁面 {#a-page-for-people-and-tools}

本節中的互動式閱讀格式分頁與直接 Markdown 鏡像連結需要 Lumen 0.4.8 或更新版本。

請為撰寫指南選擇一種格式。這三個連結皆屬於靜態文件的一部分。可使用方向鍵切換分頁，或按 Home 與 End 鍵跳至兩端。

:::tabs{label="公開閱讀格式"}
:::tab{label="HTML" value="html"}
使用[撰寫指南](./authoring.md)以試用圖表與互動演練場。
:::
:::tab{label="Markdown" value="markdown"}
以 [Markdown 格式閱讀撰寫指南](/zh-tw/docs/lumen/authoring.md)，以便重複使用其文字與程式碼。
:::
:::tab{label="代理程式索引" value="agents"}
在[代理程式索引](https://omnitron.dev/llms.txt)中尋找公開文件。
:::
:::

下方的 Markdown 程式碼會產生此分頁群組。當同一頁面上的多個群組需要跟隨讀者的相同選擇時，請為它們加上共用的 `syncKey`，並為對應的選項賦予相同的 `value`。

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

遷移程序會將先前建置網站的路由與錨點清單記錄在 `migration/url-contract.json` 中。驗證作業會將新的輸出與該合約進行比對，並檢查產生之 HTML 中的內部連結（包含片段目標）。內容變更必須保留對外部有用的錨點，或提供經過審查的明確重新導向。

### 版面配置、搜尋與遷移套件 {#layout-search-and-migration-packages}

本網站使用 `@omnitron-dev/lumen-ui` 組合其頁面外殼與本機搜尋功能，並透過 `@omnitron-dev/lumen-migrate` 維持與 Docusaurus 路由的一致性：

| 進入點 | 主要匯出項目 |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `formatParityReport` |

## 互動式指南的運作方式 {#interactive-guides}

[HTTP 逐步導覽](../getting-started/quickstart.md#inside-the-call)使用了從已發佈 SDK 擷取的兩次呼叫。兩者皆發送至相同的本機 Titan 服務，僅有用戶端請求的版本有所變更。該頁面無需連接即時 API 即可顯示請求、回應與相符的識別碼。

[堆疊命令建構器](../omnitron/cli.md#inspect-one-stack)會在瀏覽器中格式化名稱與唯讀選項。Lumen 會先在伺服器端算繪範例，再於您捲動至該處時啟用控制項。版面配置採用共用的 Prism 調色盤、標題導覽與複製控制項。常見的 SSR 樣式在每次建置時僅會產生一次指紋。一般程式碼清單會省略額外的行包裝元素，而加上註解的範例則會保留它們。

## 原始碼與發佈 {#source-and-distribution}

網站與框架位於各自獨立的儲存庫中。讀者無需帳號即可使用 HTML、Markdown 與代理程式索引。Pages 建置作業會從 [Omnitron 登錄檔](../getting-started/package-registry.md)匿名下載套件，依據鎖定檔驗證套件管理員壓縮檔，並透過 OSV 檢查已鎖定的套件版本。只有通過驗證的靜態輸出才會部署至 Pages。

CI 會從網站鎖定檔安裝已發佈的 Lumen 與 Prism 版本，接著根據 `src/data/api-index.json` 中記錄的確切 Omni commit 驗證文件。該 commit 可以包含較新的平台 API，但在推送網站之前必須已能在 GitHub 上取得。API 索引會使用相同的修訂版本來建立宣告連結。本機原始碼檢查成功並不代表 CI 就能夠取得該 commit。

請在開發簽出目錄中使用一般的 Omnitron SDK 工作流程，並在發佈時使用已發佈的套件版本。未發佈的 SDK 候選版本必須經過明確驗證；本機依賴連結不足以作為可重現登錄檔安裝的證明。即時範例必須能夠搭配已鎖定的算繪器正常運作。

關於專案工作流程請參閱[貢獻指南](../community/contributing.md)，關於支援版本則請參閱[相容性](../reference/compatibility.md)。

## 延伸閱讀 {#see-also}

- [Lumen 架構](./architecture.md)
- [運作展示](./showcase.md)
- [工程比較](./comparison.md)
- [撰寫指南](./authoring.md)
