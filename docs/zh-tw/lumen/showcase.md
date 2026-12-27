---
id: "zh-tw/lumen/showcase"
slug: "/zh-tw/docs/lumen/showcase"
title: "Lumen 展示"
description: "試用可實際運作的 Lumen 範例，了解哪些部分在建置期間渲染，以及哪些部分在瀏覽器中執行。"
locale: "zh-tw"
canonicalId: "lumen/showcase"
canonicalSha256: "0f2d055460d110e3"
---

# Lumen 展示 {#lumen-showcase}

這些範例會在此 Lumen 發佈產物中執行。每個範例都有明確的邊界：文件導覽、瀏覽器狀態，或是隔離的 Worker。它們旨在示範元件與整合方式，而非控制已部署的 Omnitron 執行個體。

## 追蹤發佈管線 {#follow-the-publishing-pipeline}

開啟[互動式架構導覽](./architecture.md#explore-the-pipeline)。其中的六個階段會呈現兩份文件實際擷取到的 API 結果：解析後的節點、解析完成的錨點、成功與失敗的閘門執行、匿名投影，以及發佈產物。最後一個階段則加入了一個即時的 React 控制項，並提供明確的靜態／互動切換開關。

這是一個採用可重現測試資料的說明模型，並非真的要在瀏覽器中編譯整個網站。使用 **Missing target** 可檢視真實的診斷訊息，並比較 **HTML**、**Markdown**、**搜尋**與 **Agent 索引**，藉此看清各輸出之間的邊界。

## 導覽小型文件 {#navigate-a-small-document}

選擇 **Prepare** 或 **Verify**，或使用按鈕在兩者之間切換。所選取的區段是 Prism 的 `DocLayout` 與 `DocSidebar` 內部的 React 狀態。這是一個可實際運作的元件預覽，不會變更網站的路由；周圍的側邊欄與頁面連結才是實際網站的導覽結構。

<PrismExample example="doc-layout" hydrate="visible" locale="zh-tw" />

範例的原始碼面板會顯示用於渲染該預覽的同一個 TSX 模組。重設（Reset）會重新掛載該元件。這種將實作與顯示程式碼連結起來的機制，是使用 Prism 的 `ComponentExample` 製作的網站範例包裝器的一部分。

## 編輯本機文件 {#edit-a-local-document}

修改編輯器中的文字，然後選擇 **Save snapshot**。展開 **Saved Markdown** 即可檢視擷取到的原始內容。此操作僅會更新瀏覽器記憶體：重新載入頁面將會捨棄編輯內容，且不會呼叫任何文件服務。

<PrismExample example="research-editor" hydrate="visible" locale="zh-tw" />

Prism 的 `ResearchEditor` 會輸出原始內容快照。正式環境的編輯應用程式可以將該值連接至 Titan-Lumen 具備修訂版本感知能力的服務，但必須自行提供驗證、儲存與衝突處理機制。預覽畫面中的計時語句僅為範例文字，並非實際的效能測量結果。

## 執行受限運算 {#execute-a-bounded-computation}

變更乘數或陣列內容，然後執行運算式。結果是由瀏覽器 Worker 中全新啟動的 QuickJS 執行個體即時產生的，而非預先錄製的輸出。此範例無法存取任何 DOM、網路、檔案系統或主機憑證。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

語法錯誤會顯示在結果區域中。後續再次執行時會啟動一次全新的執行程序。這個測試區（playground）旨在示範 JavaScript 運算；它不會匯入 Omnitron SDK，也不會叫用遠端服務。

## 以多種格式閱讀同一份文件 {#read-one-document-in-several-formats}

以下分頁是使用 Lumen 文件指令建立的。其內容會直接存在於靜態 HTML 中；瀏覽器行為則加入了分頁選取與鍵盤導覽功能。請使用方向鍵切換分頁，或使用 Home 與 End 鍵移動至第一個或最後一個分頁。

:::tabs{label="檢視同一份 Lumen 文件"}
:::tab{label="HTML" value="html"}
閱讀包含標題、表格與導覽結構的[架構文件](./architecture.md)。
:::
:::tab{label="Markdown" value="markdown"}
開啟[架構文件 Markdown 鏡像](/zh-tw/docs/lumen/architecture.md)，檢視相同的公開文字內容。
:::
:::tab{label="Agent 索引" value="agents"}
使用 [Agent 索引](https://omnitron.dev/llms.txt)探索文件，無須爬取導覽列。
:::
:::

## 搜尋此發佈內容 {#search-this-publication}

開啟頁首的搜尋控制項並搜尋 **Lumen architecture**，接著點擊任一結果前往實際文件。用戶端會從本網站的發佈輸出載入 Pagefind 資源；過程中不會涉及任何 Titan 搜尋服務。[API 索引](../reference/api-index.mdx)則是針對產生的符號清單所提供的獨立互動式檢視畫面，並附有套件與匯入路徑篩選器。

搜尋與篩選回答的是不同的問題。全文搜尋用於尋找說明文字；API 索引則用於識別公開匯出項目。兩者皆不代表所描述的執行時期行為已經過測試。

## 檢視渲染邊界 {#inspect-rendering-boundaries}

[撰寫指南](./authoring.md)包含了一個真正由瀏覽器渲染的 Mermaid 圖表、建置時期的 KaTeX 輸出，以及一個 Twoslash 型別查詢。請比較它們的初始 HTML 與啟用後狀態。圖表的原始碼備援內容、數學式的排版 HTML，以及編譯器產生的註記，各自反映了管線中的不同階段。

如需實作細節，請參閱[本網站的建置方式](./this-site.md)。如需支援的語法與註冊方式，請參閱[撰寫指南](./authoring.md)。這些示範均使用網站現有的 Prism 主題與 Lumen island 執行時期，並未額外引入獨立的應用程式框架。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md)
- [撰寫範例](./authoring.md)
- [使用案例](./use-cases.md)
- [工程比較](./comparison.md)
- [本網站的實作](./this-site.md)
