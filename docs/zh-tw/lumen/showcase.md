---
id: "zh-tw/lumen/showcase"
slug: "/zh-tw/docs/lumen/showcase"
title: "Lumen 展示"
description: "試用可運作的 Lumen 範例，了解哪些部分在建置期間渲染，以及哪些部分在瀏覽器中執行。"
locale: "zh-tw"
canonicalId: "lumen/showcase"
canonicalSha256: "e2c20773cc58775f"
---

# Lumen 展示 {#lumen-showcase}

這些範例在此 Lumen 發佈內容中執行。每個範例都有明確的邊界：文件導覽、瀏覽器狀態，或是隔離的 Worker。它們旨在展示元件與整合方式，而非控制已部署的 Omnitron 執行個體。

## 追蹤發佈管線 {#follow-the-publishing-pipeline}

開啟[互動式架構導覽](./architecture.md#explore-the-pipeline)。其中的六個階段針對兩份文件公開實際擷取的 API 結果：解析後的節點、解析後的錨點、成功與失敗的閘門執行、匿名投影，以及發佈產物。最後一個階段加入了即時 React 控制項，並提供明確的靜態／互動式切換開關。

這是一個搭配可重現測試資料（fixture）的說明模型，並非要在瀏覽器中模擬編譯網站。使用 **Missing target** 來檢視真實的診斷資訊，並比較 **HTML**、**Markdown**、**Search** 與 **Agent index** 以了解輸出邊界。

## 導覽小型文件 {#navigate-a-small-document}

選擇 **Prepare** 或 **Verify**，或使用按鈕在兩者之間切換。選取的區段是 Prism 的 `DocLayout` 與 `DocSidebar` 內部的 React 狀態。這是一個可運作的元件預覽，不會變更網站的路由。周圍的側邊欄與頁面連結才是實際網站的導覽列。

<PrismExample example="doc-layout" hydrate="visible" locale="zh-tw" />

範例的原始碼面板顯示的正是渲染該預覽的同一個 TSX 模組。重設（Reset）會重新掛載該元件。這種實作與顯示程式碼之間的連結，是網站範例包裝器的一部分，使用了 Lumen UI 的 `ComponentExample`（`@omnitron-dev/lumen-ui/blocks`）。

## 編輯本機文件 {#edit-a-local-document}

變更編輯器中的文字並選擇 **Save snapshot**。展開 **Saved Markdown** 以檢視擷取到的原始碼。此操作只會更新瀏覽器記憶體：重新載入頁面會捨棄編輯內容，且不會呼叫任何文件服務。

<PrismExample example="research-editor" hydrate="visible" locale="zh-tw" />

Prism 的 `ResearchEditor` 會發出原始碼快照。正式環境的編寫應用程式可以將該值連接到 Titan-Lumen 的修訂版感知（revision-aware）服務，但必須自行提供驗證、儲存與衝突處理機制。預覽中的計時語句僅為範例文字，並非效能實測數據。

## 執行有界限的運算 {#execute-a-bounded-computation}

變更乘數或陣列，然後執行運算式。結果是由瀏覽器 Worker 中全新的 QuickJS 執行作業所產生，並非預先錄製的輸出。此範例無法存取任何 DOM、網路、檔案系統或主機憑證。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

語法錯誤會顯示在結果區域中。後續的執行會啟動全新的執行作業。此演練場示範的是 JavaScript 運算；它不會匯入 Omnitron SDK，也不會叫用遠端服務。

## 以多種格式閱讀同一份文件 {#read-one-document-in-several-formats}

以下分頁（tab）皆為 Lumen 文件指令。其內容已存在於靜態 HTML 中；瀏覽器行為僅加上選取與鍵盤導覽功能。請使用方向鍵切換分頁，或使用 Home 與 End 鍵跳至首尾分頁。

:::tabs{label="檢視單一 Lumen 文件"}
:::tab{label="HTML" value="html"}
閱讀包含標題、表格與導覽的[架構文件](./architecture.md)。
:::
:::tab{label="Markdown" value="markdown"}
開啟[架構 Markdown 鏡像](/zh-tw/docs/lumen/architecture.md)並檢視相同的公開文字。
:::
:::tab{label="代理索引" value="agents"}
使用[代理索引](https://omnitron.dev/llms.txt)來探索文件，無需爬取導覽列。
:::
:::

## 搜尋此發佈內容 {#search-this-publication}

開啟頁首的搜尋控制項並搜尋 **Lumen architecture**，接著點擊任一結果前往實際文件。用戶端會從此網站的發佈輸出載入 Pagefind 資源；過程中不涉及任何 Titan 搜尋服務。[API 索引](../reference/api-index.mdx) 則是針對已產生符號清單的獨立互動式檢視畫面，提供套件與匯入路徑篩選器。

搜尋與篩選回答的是不同的問題。全文搜尋用於尋找說明文字；API 索引則用於識別公開匯出項目。兩者皆不代表文件中描述的執行時期行為已經過測試。

## 檢視渲染邊界 {#inspect-rendering-boundaries}

[撰寫指南](./authoring.md)包含真實的瀏覽器渲染 Mermaid 圖表、建置時期 KaTeX 輸出以及 Twoslash 型別查詢。請比較它們的初始 HTML 與啟用後的狀態。圖表的原始碼備援內容、方程式的排版 HTML，以及編譯器產生的註記，各自反映了管線中的不同階段。

如需實作細節，請參閱[此網站的建置說明](./this-site.md)。如需支援的語法與註冊方式，請參閱[撰寫指南](./authoring.md)。這些展示皆使用網站既有的 Prism 佈景主題與 Lumen 島嶼（island）執行時期；並未額外引入獨立的應用程式框架。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md)
- [撰寫範例](./authoring.md)
- [使用案例](./use-cases.md)
- [工程比較](./comparison.md)
- [此網站的實作](./this-site.md)
