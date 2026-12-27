---
id: "zh-tw/lumen/this-site"
slug: "/zh-tw/docs/lumen/this-site"
title: "本手冊的建置方式"
description: "了解 omnitron.dev 如何建置、驗證並發佈其頁面、本機搜尋與 Markdown 匯出內容。"
locale: "zh-tw"
canonicalId: "lumen/this-site"
canonicalSha256: "b7bdf30933c84ff5"
---

# 本手冊的建置方式 {#how-this-manual-is-built}

本儲存庫使用 Lumen 的一般 CLI。其版面配置採用 Lumen 導覽元件，以及 Omnitron Console 所使用的共用 Prism 識別設計。

## 建置路徑 {#the-build-path}

1. 原生 Xec `build` 任務會執行 Lumen，接著驗證輸出的路由。`lumen.config.ts` 會宣告文件與頁面目錄、SSR 版面配置、共用 island 登錄表以及用戶端進入點。
2. Lumen 會解析語料庫、解析公開路由，並檢查內部連結與錨點。
3. 公開受眾投影（public audience projection）會提供 HTML、搜尋與 Markdown 匯出內容。
4. 已註冊的 React 範例會在建置期間連同頁面上下文一起算繪，包括延遲載入的模組。Vite 會打包宣告的用戶端進入點；`LumenShell` 會保持靜態預覽可見，直到其互動式取代元件完成提交為止。
5. 完整清冊寫入後，完成的新世代版本就會取代先前的輸出。若內容檢查失敗，則會保留先前的版本。

閱讀或搜尋這份靜態手冊不需要任何應用程式 RPC。

建置、檢查、預覽、開發與語料庫匯出指令都會載入相同的可執行專案圖（project graph），包括 `import.meta.glob` 與原始碼匯入（raw source imports）。程式化整合會使用 `withLumenProject(root, async ({ config, build }) => { ... })`，並在該回呼函式返回前完成工作。

Vite 會將受信任的設定、版面配置與算繪器一併編譯。本機元件與匯入的套件會共用專案的 React peer 相依套件。Lumen 在建置與預覽啟動期間會將已編譯的伺服器模組保留在記憶體中，包括延遲載入的匯入（lazy imports），這樣可以省下每個 JavaScript chunk 的一次寫入。已發佈的檔案、清冊以及預覽快照仍然需要磁碟空間。

瀏覽器資源透過 `clientEntry`、`stylesheets` 或 `publicDir` 進入建置流程。由伺服器版面配置或已註冊範例匯入的 CSS（包含其相對路徑的字型與圖片）會進入同一個經過驗證的輸出版本。編譯器會保留延遲載入模組邊界，因此在建置無關的靜態預覽時，不會評估延後載入的瀏覽器元件。伺服器端 JavaScript 匯入資源 URL 時，必須使用內嵌資產或明確的公開 URL；若輸出檔案發生衝突，建置就會失敗。

### 預先載入瀏覽器將使用的字型 {#client-asset-url}

假設用戶端樣式表參照了 `./book.woff2`，而該檔案就位於版面配置模組旁邊。用戶端建置可能會加上內容雜湊值來重新命名該檔案。在伺服器版面配置中，請向 `clientAssetUrl` 查詢輸出的 URL，讓預先載入（preload）與樣式表請求的是同一個檔案。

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

這項查詢不會輸出任何新檔案。該 URL 已經包含部署前綴。如果二進位檔案已被內嵌、來源對應至多個輸出、檔案遺失，或用戶端沒有建置中繼資料，則會省略預先載入。在瀏覽器的網路面板中，使用 `woff2` 篩選，即可驗證初次造訪時預先載入與 CSS 是否共用同一個請求。

對於位於相同資產目錄中的相同伺服器與用戶端樣式表，Lumen 可以在兩個位置重複使用同一個 URL。保留兩個連結可以維持 CSS 層疊（cascade）順序。不同目錄可能會以不同方式解析相對 URL，因此這些資源會保持分開。

Lumen 也會在算繪頁面時收集 Prism 的[佈景主題初始化程式](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)與[側邊欄定位](../frontend/prism/components.md#sidebar-position)。兩者都不需要額外的網站指令碼。

### 取代完整的版本 {#replace-generation}

發佈作業會在移動先前輸出之前，先將一份小型復原日誌寫入持續性儲存空間。若發生中斷，下一次建置或供應服務會先驗證擁有權與檔案雜湊值，再決定保留完整的新版本或還原完整的先前版本。`lumen serve` 會持有一個已驗證的快照直到關閉為止；若要預覽後續的建置結果，請重新啟動它。重建期間請勿將另一個開發伺服器指向可變動的輸出目錄。這是在本機 macOS 或 Linux 檔案系統上進行的可復原目錄取代機制，過程中會有短暫的重新命名空窗期；不支援 Windows 發佈。

## 互動功能說明 {#what-is-interactive}

- 頁首會開啟 Lumen 的本機搜尋對話框。
- 一般的 Prism 範例會在靜態 HTML 中包含初始預覽與原始碼。當處理常式準備就緒時，控制項就會啟用。即時範例（immediate examples）會讓非同步載入到達 Lumen 的外層邊界，並由該邊界保留完整的靜態預覽，而不會將其替換為載入中佔位符。需要僅限瀏覽器使用之程式庫的範例，會明確提供**載入範例**按鈕，而不會在建置期間默默失敗。
- [Lumen 架構瀏覽器](./architecture.md#explore-the-pipeline)使用相同的 Prism 範例登錄表，顯示可重現的編譯器／語料庫輸出以及真實的本機 React 互動。
- API 索引會依套件、匯入路徑與種類篩選產生的公開符號。
- 撰寫指南會在受限的 QuickJS worker 中執行可編輯的 JavaScript，並使用實際的瀏覽器引擎算繪 Mermaid 圖表。
- 型別註記與數學排版會在建置期間產生，即使沒有 JavaScript 也能保持可讀性。
- 佈景主題選單提供「淺色」、「深色」與「系統」選項，並會記住選取的模式；「系統」模式會隨作業系統的偏好設定變更而自動切換。共用色彩權杖（color tokens）會在用戶端掛載前套用，並由 PrismProvider 負責即時更新佈景主題。
- 頁首標誌會在滑鼠懸停或鍵盤聚焦時展開，並在之後收合還原。當使用者要求減少動態效果（reduced motion）時，則會保持靜止。
- 只有在頁面上存在對應的 island 時，才會擷取 API 清冊。
- 在桌面與行動裝置上，作用中的章節指示都會跟隨文件捲動。麵包屑導覽會連結至已發佈的父頁面。在窄螢幕上，**本頁目錄**會開啟章節連結與 Markdown 匯出選項；沒有章節的頁面則會提供**頁面選項**。
- 「上一頁」與「下一頁」會依照左側選單的閱讀順序排列。當連結跨越分類邊界時，方向列會標示目標分類的名稱。
- 導覽與頁面內容維持為一般連結與靜態 HTML。佈景主題與搜尋控制項會在用戶端處理常式就緒後啟用；即使沒有 JavaScript，文件與導覽依然可以正常使用。

API 清冊是從公開套件資訊清單（manifests）與 TypeScript 重新匯出（re-exports）產生的。它會檢查每個進入點是否都有指南，但並不保證每項行為都附有完整的範例。

## 同時面向人類與工具的頁面 {#a-page-for-people-and-tools}

本節中的互動式閱讀格式分頁與直接 Markdown 鏡像連結需要 Lumen 0.4.8 或更新版本。

選擇撰寫指南的格式。三個連結皆屬於靜態文件的一部分。使用方向鍵可切換分頁，或按 Home 與 End 鍵跳至首尾分頁。

:::tabs{label="公開閱讀格式"}
:::tab{label="HTML" value="html"}
使用[撰寫指南](./authoring.md)來體驗圖表與互動演練場。
:::
:::tab{label="Markdown" value="markdown"}
閱讀[Markdown 格式的撰寫指南](/zh-tw/docs/lumen/authoring.md)，以便重複使用其中的文字與程式碼。
:::
:::tab{label="代理索引" value="agents"}
在[代理索引](https://omnitron.dev/llms.txt)中尋找公開文件。
:::
:::

下方的 Markdown 會產生這個分頁群組。當同一頁面上的多個分頁群組需要讓相同的選擇跟隨讀者同步切換時，請為它們加上共用的 `syncKey`，並為對應的選項設定相同的 `value`。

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

移轉作業會將先前建置網站的路由與錨點清冊記錄在 `migration/url-contract.json` 中。驗證程序會將新輸出與該合約比對，並檢查輸出 HTML 中的內部連結（包括片段目標）。內容變更時必須保留對外部有用的錨點，或提供明確且經審查的重新導向。

## 互動式指南的運作方式 {#interactive-guides}

[HTTP 操作導覽](../getting-started/quickstart.md#inside-the-call)使用來自已發佈 SDK 的兩筆擷取呼叫紀錄。兩者皆傳送至相同的本機 Titan 服務，只有用戶端請求的版本有所不同。此頁面無需連線至即時 API，即可顯示請求、回覆與對應的識別碼。

[堆疊指令建構器](../omnitron/cli.md#inspect-one-stack)會在瀏覽器中格式化名稱與唯讀選項。Lumen 會先在伺服器上算繪範例，並在您操作到控制項時將其啟用。版面配置採用共用的 Prism 調色盤、標題導覽與複製控制項。常見的 SSR 樣式在每次建置時僅會產生一次指紋。一般的程式碼清單會省略額外的行包裝元素，而帶有註解的範例則會保留這些元素。

## 來源與散佈 {#source-and-distribution}

網站與框架分別位於獨立的儲存庫中。讀者無需帳號即可使用 HTML、Markdown 與代理索引。Pages 建置作業會匿名從 [Omnitron 登錄檔](../getting-started/package-registry.md)下載套件，依據 lockfile 驗證套件管理員壓縮檔，並使用 OSV 檢查鎖定的套件版本。只有通過驗證的靜態輸出才會發佈至 Pages。

CI 會從網站的 lockfile 安裝已發佈的 Lumen 與 Prism 版本，然後依據記錄在 `src/data/api-index.json` 中的確切 Omni 提交紀錄（commit）驗證文件。該提交紀錄可以包含較新的平台 API，但必須在網站推送前就已經可在 GitHub 上取得。API 索引也會使用相同的修訂版本來產生宣告連結。本機原始碼檢查成功並不代表 CI 就能順利擷取該版本。

開發檢出（checkout）請使用標準的 Omnitron SDK 工作流程，散佈時則請使用已發佈的套件版本。尚未發佈的 SDK 候選版本必須經過明確驗證；本機相依連結無法證明可透過登錄檔進行可重現的安裝。即時範例必須能夠搭配鎖定的算繪器正常運作。

請參閱[參與貢獻](../community/contributing.md)了解專案工作流程，以及[相容性](../reference/compatibility.md)了解支援的版本。


## 延伸閱讀 {#see-also}

- [Lumen 架構](./architecture.md)
- [運作展示](./showcase.md)
- [工程比較](./comparison.md)
- [撰寫指南](./authoring.md)
