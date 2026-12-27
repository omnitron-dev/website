---
id: "zh-tw/lumen/use-cases"
slug: "/zh-tw/docs/lumen/use-cases"
title: "Lumen 使用案例"
description: "為操作手冊、互動式參考文件或經身分驗證的文件服務選擇發布工作流程。"
locale: "zh-tw"
canonicalId: "lumen/use-cases"
canonicalSha256: "2cd3fc525198ce39"
---

# Lumen 使用案例 {#lumen-use-cases}

請依內容所需的生命週期來選擇 Lumen 的使用方式。已發布的指南、互動式元件參考文件與經身分驗證的編輯服務雖然共用文件結構，但需要不同的部署與驗證工作。

## 選擇最小且實用的邊界 {#choose-the-smallest-useful-boundary}

| 情境 | 可用基礎設施 | 應用程式負責的工作 |
| --- | --- | --- |
| 公開的產品或 SDK 文件 | 靜態頁面、語料庫檢查、Pagefind、鏡像複本與代理程式匯出 | 導覽、範例、原始碼驗證、發布與重新導向 |
| 私有工程參考文件 | 受眾投影與獨立的靜態成品 | 託管邊界的身分驗證、快取原則與成品隔離 |
| 互動式元件文件 | 已註冊的 React island、Prism `ComponentExample`、原始碼顯示 | 相容於 SSR 的範例、用戶端註冊、鍵盤與瀏覽器檢查 |
| 數學或技術出版物 | KaTeX、編號數學物件、參照圖與離線 Typst PDF | 編審覆核、支援的符號、字型涵蓋範圍與匯出檢查 |
| Titan 應用程式內的即時文件 | `LumenModule`、`LumenService`、存取原則、即時編輯服務與 MCP 配接器 | 身分准入、儲存、修訂衝突處理與服務部署 |
| 多語系、多版本產品入口網站 | 語系中繼資料、翻譯過時證據與自訂版面配置 | 語系路由、版本快照、選擇器、已翻譯 UI 與檢索驗證 |

最後一列屬於整合專案。如果現成的語系與版本工作流程是主要需求，請直接將這些功能與 [Docusaurus、Starlight、Rspress 與其他系統](./comparison.md#locales-and-versions)進行比較。

## 使用可重複的檢查機制發布指南 {#publish-a-guide-with-repeatable-checks}

將文件原始檔與受信任的網站程式碼保存在版本控制中。在產生完整的發布內容之前，請先執行語料庫檢查。最小化設定請參閱[概觀](./overview.md#build-a-document-site)。

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

檢查代表性頁面所輸出的 HTML、搜尋結果、Markdown 鏡像複本與代理程式入口項目。若是 SDK 指南，請使用讀者將會安裝的套件版本來編譯匯入範例；`codeExamplesGate` 不會為您執行該編譯作業。若是遷移作業，請將輸出的路由與片段與先前的發布版本進行比較，包括從站外連入的錨點。

產生結果可以靜態檔案形式提供服務。發布系統仍需要主機、憑證、快取規則與回滾方法。Lumen 的本機輸出替換並非部署服務。

## 以可運作的元件說明 API {#explain-an-api-with-a-working-component}

將範例放在標準的 TypeScript React 模組中。使用 Prism 的控制項與佈景主題權杖（theme tokens），將該元件註冊至 Lumen，並直接顯示同一模組的原始碼。如此一來，讀者便能檢視確切的實作內容，而非另外維護的近似版本。

初始算繪需要提供實用的靜態預覽。控制項應僅在附加其處理常式後才變為可用。僅限瀏覽器使用的相依套件需要明確的載入路徑。[展示範例](./showcase.md)示範了導覽、編輯與隔離執行，並標明哪些操作僅會影響瀏覽器記憶體。

對於僅用來示範結果的程式碼，請使用程式碼區塊（code fence）。當編譯器產生的型別註記有助於說明時，請使用 Twoslash。對於小型的可編輯 JavaScript 運算，請使用隔離的演練場。這些屬於不同類型的證據；螢幕截圖、型別註記與成功執行彼此之間並不能互相替代。

## 發布研究或工程論文 {#publish-a-research-or-engineering-paper}

將敘述、方程式與宣告的數學關係保留在文件樹中。參照圖可以偵測未解析的參照或相依性循環；審稿人仍須評估論點及其佐證資料。

選擇 `pdf.paperSections` 並執行 `lumen pdf --outDir papers`。檢查產生的頁面、字型、方程式以及圖表的原始碼後備呈現。HTML 與 PDF 轉換分別服務於不同的閱讀情境，因此不保證視覺外觀完全一致。請參閱[數學文件撰寫](./authoring.md#mathematical-documents)。

Lumen 不提供 Jupyter/Knitr 執行管線。對於圍繞 Python/R/Julia 筆記本建構的研究，請先比較 Quarto 或 MyST 及其可重現性工作流程，再決定是否值得進行自訂整合。

## 在需要時加入經身分驗證的服務 {#add-authenticated-services-when-needed}

Titan-Lumen 是選用的伺服器整合方案。`LumenService` 會讀取並搜尋允許的文件、透過經准入的呼叫公開可編輯文件，並支援具備修訂版本／雜湊感知能力的編輯作業。`LumenMcpAdapter` 則會透過現有主機的 Netron 處理常式路由 MCP 讀取請求。本機 CLI MCP 伺服器則維持為匿名的檔案語料庫介面。

一個實用的編輯產品需要經身分驗證的主機、已設定的永續性儲存、權限控制、連線至服務的編輯器，以及衝突／重試的使用者體驗。Prism 的 `ResearchEditor` 提供編輯介面，但不會替您做出這些部署決策。已設定的知識庫是額外的搜尋路徑，而非靜態建置會自動啟動的項目。

請使用呼叫端的實際角色來驗證完整的請求路徑，包括遭拒絕的讀取、過時的編輯修訂版本以及受限的搜尋結果。切勿將記憶體內的瀏覽器編輯器視為具備永續性的協作編輯工具。

## 採用前應衡量的指標 {#what-to-measure-before-adopting}

請使用您自己的語料庫與代表性讀者進行測試。記錄發布時間、成品大小、每個重要路由的用戶端程式碼大小、搜尋傳輸大小與相關性、控制項達到可用的時間、鍵盤操作行為，以及重現建置所需的工作量。在適用情況下，請使用受存取限制的內容來測試所選的託管與匯出路徑。

這些衡量數據是決策依據，而非放諸四海皆準的排名。本機索引以產生成品與用戶端下載來換取免除對外部服務的相依性。自訂 island 提供了控制權，但也會產生需要維護的程式碼。共用編譯器能減少重複的轉換作業，但每種匯出格式仍然需要進行驗證。

## 延伸閱讀 {#see-also}

- [架構與驗證邊界](./architecture.md)
- [工程比較](./comparison.md)
- [運作展示](./showcase.md)
- [文件撰寫](./authoring.md)
- [Titan 應用程式框架](../titan/overview.md)
