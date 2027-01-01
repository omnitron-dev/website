---
id: "zh-tw/lumen/use-cases"
slug: "/zh-tw/docs/lumen/use-cases"
title: "Lumen 使用案例"
description: "為手冊、互動式參考文件或經驗證的文件服務選擇合適的發佈工作流程。"
locale: "zh-tw"
canonicalId: "lumen/use-cases"
canonicalSha256: "c6da58280ee138b5"
---

# Lumen 使用案例 {#lumen-use-cases}

依據內容所需的生命週期來選擇 Lumen。已發佈的指南、互動式元件參考與經驗證的編輯服務共用相同的文件結構，但需要不同的部署與驗證作業。

## 選擇最小且實用的邊界 {#choose-the-smallest-useful-boundary}

| 情境 | 可用基礎架構 | 應用程式負責的工作 |
| --- | --- | --- |
| 公開產品或 SDK 文件 | 靜態頁面、語料庫檢查、Pagefind、鏡像與代理匯出 | 導覽、範例、來源驗證、發佈與重新導向 |
| 私有工程參考文件 | 受眾投影與獨立靜態產物 | 主機邊界的身分驗證、快取原則與產物隔離 |
| 互動式元件文件 | 已註冊的 React islands、Lumen UI `ComponentExample`（`@omnitron-dev/lumen-ui/blocks`）、原始碼顯示 | 相容於 SSR 的範例、用戶端註冊、鍵盤與瀏覽器檢查 |
| 數學或技術出版物 | KaTeX、編號數學物件、參照圖與離線 Typst PDF | 編審覆核、支援的符號、字型涵蓋範圍與匯出檢查 |
| Titan 應用程式內的即時文件 | `LumenModule`、`LumenService`、存取原則、即時編輯服務與 MCP 轉接器 | 身分准入、儲存、修訂衝突處理與服務部署 |
| 多語系、多版本產品入口網站 | 語系中繼資料、翻譯過時證據與自訂版面配置 | 語系路由、版本快照、選擇器、已翻譯 UI 與檢索驗證 |

最後一列屬於整合型專案。如果現成的語系與版本工作流程是主要需求，請直接將這些功能與 [Docusaurus、Starlight、Rspress 及其他系統](./comparison.md#locales-and-versions) 進行比較。

## 透過可重複的檢查發佈指南 {#publish-a-guide-with-repeatable-checks}

將文件原始碼與受信任的網站程式碼納入版本控制。在產生完整發佈內容前先執行語料庫檢查。最小組態請參閱[概觀](./overview.md#build-a-document-site)。

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

檢查代表性頁面所輸出的 HTML、搜尋結果、Markdown 鏡像與代理入口。針對 SDK 指南，請使用讀者將安裝的套件版本來編譯匯入範例；`codeExamplesGate` 不會代為執行該編譯。針對遷移作業，請將輸出的路由與片段（包含從站外連入的錨點）與先前的發佈版本進行比對。

產生的結果可作為靜態檔案提供服務。發佈系統仍需具備主機、憑證、快取規則與回滾機制。Lumen 的本機輸出替換並非部署服務。

## 透過可運作的元件說明 API {#explain-an-api-with-a-working-component}

將範例放入一般的 TypeScript React 模組中。使用 Prism 的控制項與佈景主題權杖（theme tokens），將該元件註冊至 Lumen，並從同一個模組顯示原始碼。如此一來，讀者便能檢視確切的實作內容，而非另外維護的近似範例。

初始算繪需要提供實用的靜態預覽。控制項應僅在掛載處理常式後才可操作。僅限瀏覽器使用的相依套件則需要明確的載入路徑。[展示頁面](./showcase.md) 示範了導覽、編輯與隔離執行，並標明哪些操作僅會影響瀏覽器記憶體。

對於僅用來說明結果的程式碼，請使用程式碼區塊（code fence）。當編譯器產生的型別註記有助於說明時，請使用 Twoslash。對於小型的可編輯 JavaScript 運算，請使用隔離的遊樂場（playground）。這些代表不同種類的佐證；螢幕截圖、型別註記與成功執行之間並不能互相替代。

## 發佈研究或工程論文 {#publish-a-research-or-engineering-paper}

將敘述內容、方程式與宣告的數學關係保留在文件樹中。圖形可以偵測未解析的參照或相依性循環；審查者仍須評估論證本身及其證據。

設定 `pdf.paperSections` 並執行 `lumen pdf --outDir papers`。檢查產生的頁面、字型、方程式以及圖表的原始碼備援（fallback）。HTML 與 PDF 轉換服務於不同的閱讀情境，因此並不保證視覺上完全一致。請參閱[數學文件撰寫](./authoring.md#mathematical-documents)。

Lumen 不提供 Jupyter/Knitr 執行管線。對於以 Python/R/Julia 筆記本為核心的研究，請先比較 Quarto 或 MyST 及其可重現性工作流程，再決定是否值得進行自訂整合。

## 需要時加入經驗證的服務 {#add-authenticated-services-when-needed}

Titan-Lumen 是一個選用的伺服器整合項目。`LumenService` 負責讀取與搜尋允許的文件、透過准入呼叫公開可編輯的文件，並支援感知修訂版本／雜湊的編輯作業。`LumenMcpAdapter` 則會將 MCP 讀取路由至現有主機的 Netron 處理常式。本機 CLI MCP 伺服器仍維持為匿名檔案語料庫介面。

一個實用的編輯產品需要經驗證的主機、已組態的持續性儲存、權限控制、連接至該服務的編輯器，以及衝突／重試體驗。Prism 的 `ResearchEditor` 提供編輯介面，但不會替您做出上述部署決策。已組態的知識庫是額外的搜尋路徑，而非靜態建置會自動啟動的項目。

請使用呼叫者的實際角色來驗證完整的請求路徑，包含遭拒的讀取、過時的編輯修訂版本以及受限的搜尋結果。切勿將記憶體內的瀏覽器編輯器視為具備耐久性的協作編輯工具。

## 採用前應衡量的指標 {#what-to-measure-before-adopting}

請使用您自己的語料庫與具代表性的讀者進行評估。記錄發佈時間、產物大小、各重要路由的用戶端程式碼大小、搜尋傳輸量與相關性、控制項達可操作狀態的時間、鍵盤操作行為，以及重現建置所需的心力。若適用，請使用受存取限制的內容來測試所選的託管與匯出路徑。

這些衡量結果是決策依據，而非放諸四海皆準的排名。本機索引以產物產生與用戶端下載換取免除外部服務相依性。自訂 island 提供了控制權，但同時也增加了需要維護的程式碼。共用編譯器能減少重複轉換，但每一種匯出格式仍須經過驗證。

## 延伸閱讀 {#see-also}

- [架構與驗證邊界](./architecture.md)
- [工程比較](./comparison.md)
- [運作展示](./showcase.md)
- [撰寫指南](./authoring.md)
- [Titan 應用程式框架](../titan/overview.md)
