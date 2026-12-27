---
id: "zh-tw/lumen/overview"
slug: "/zh-tw/docs/lumen/overview"
title: "Lumen 概觀"
description: "使用 Lumen 建置靜態文件網站，並為您的出版專案挑選合適的套件。"
locale: "zh-tw"
canonicalId: "lumen/overview"
canonicalSha256: "2a668bedba040ff5"
---

# Lumen {#lumen}

Lumen 是 Omnitron 的文件編譯器與出版系統。它能將 Markdown 與 PDX 文件語料庫轉換為靜態 HTML、本機搜尋索引、Markdown 鏡像檔以及代理可讀取的匯出格式。具備型別的文件樹與語料庫圖譜會將這些輸出連結至路由、標題、參照以及存取中繼資料。

您可以將其用於產品文件網站、工程知識庫，或任何同時需要易讀頁面與結構化重用的技術出版物。React islands 會在適當之處加入互動式範例。本網站即搭配 Prism 元件採用此方案；一般文件在互動控制項載入之前依然保持完整可讀。

## 從您需要解答的問題開始 {#start-with-the-question-you-need-to-answer}

| 問題 | 接下來請閱讀 |
| --- | --- |
| 從來源檔案到瀏覽器之間發生了什麼事？ | [架構](./architecture.md) 深入解析剖析、檢查、投影、算繪與啟動流程 |
| 哪些部分已開箱即用，哪些需要應用程式開發？ | [使用案例](./use-cases.md) 區分靜態出版與需經身分驗證的服務 |
| 它與其他文件工具有何不同？ | [工程比較](./comparison.md) 檢視算繪、撰寫體驗、搜尋與營運成本 |
| 我實際上可以與哪些內容互動？ | [功能展示](./showcase.md) 包含可運作的範例並說明其執行邊界 |
| 我該如何撰寫頁面？ | [撰寫指南](./authoring.md) 涵蓋指令、具型別範例、數學公式與演練場 |

## 選擇架構邊界 {#choose-the-boundary}

| 套件 | 職責 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX 剖析、具型別節點、HTML/Markdown/Typst 轉換、語法突顯、數學公式與圖表支援 |
| `@omnitron-dev/lumen` | 語料庫圖譜、驗證閘門、靜態產生與 CLI |
| `@omnitron-dev/lumen-ui` | 文件版面配置、本機搜尋介面，以及用於選擇性啟動 islands 的共用 React context |
| `@omnitron-dev/titan-lumen` | Titan 應用程式中透過 Netron 公開的文件服務、存取投影、修訂版感知編輯與 HTTP MCP 配接器 |
| `@omnitron-dev/lumen-migrate` | Docusaurus 內容轉換與路由／錨點比對 |

Prism 提供 React 元件系統、設計權杖（design tokens）與研究／文件控制項；Lumen 則負責文件與出版生命週期。兩者角色相輔相成。

靜態建置不需要 Titan 伺服器。僅在應用程式需要經過身分驗證的文件服務時，才需加入 Titan-Lumen。公開的靜態成品對任何取得檔案的人皆可讀取；具備權限控管的建置則需要對應的託管邊界。

## 建置文件網站 {#build-a-document-site}

從一份文件與一個組態檔案開始。來源目錄決定了文件路由。依預設路由規則，`docs/intro.md` 會對應成為 `/docs/intro`。

:::filetree{title="工程手冊"}
- `docs/` — 公開文件來源
  - `intro.md` — 首頁文件
- `lumen.config.ts` — 建置組態檔
:::

明確指定輸入與輸出目錄：

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'build',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

`build` 會在發佈輸出前拒絕無效路由與損壞的內部連結。`serve` 用於預覽現有建置成果；它不會啟動後端或部署網站。`dev` 會重新建置受監控的內容並重新載入本機預覽。變更建置組態後請重新啟動它。

## 讀取與重用語料庫 {#read-and-reuse-the-corpus}

每份公開文件都有一份 Markdown 鏡像檔。[本頁的 Markdown 版本](/zh-tw/docs/lumen/overview.md)、[代理索引](https://omnitron.dev/llms.txt)與[完整公開語料庫](https://omnitron.dev/llms-full.txt)皆是從與網站相同的公開投影產生。

您可以在 HTML 頁面旁開啟 Markdown 鏡像檔並比對標題。代理索引連結至個別文件，而完整語料庫則將它們彙整在一起，供需要單次下載的用戶端使用。

預設的靜態受眾為匿名使用者。受限文件與章節會在產生 HTML、搜尋索引或代理匯出檔之前即被投影過濾排除。請勿將機密資訊放入公開內容或用戶端屬性（props）中。

## 本機 MCP 存取 {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

官方 MCP SDK 提供 `search_corpus`、`get_document` 與 `lumen_inspect_ast` 工具。資源路徑相對於語料庫，例如 `lumen://corpus/docs/intro.md`。本機端點僅公開匿名投影：受限文件與章節不會出現在搜尋結果、資源或 AST 輸出中。若啟動時發現語料庫遺失或無效，將會予以拒絕。

啟動該程序的處理程序擁有此本機信任邊界。呼叫端提供的角色不會授予存取權限。若需透過 Netron 進行經過身分驗證的即時呼叫，請使用 Titan-Lumen 的配接器。兩個配接器共用隔離且僅限 Node 環境的 `lumen-ast/mcp` 合約；AST 根進入點與瀏覽器進入點皆不會匯入伺服器 SDK。診斷訊息會輸出至 stderr，且即使換行符號尚未送達，傳輸層也會關閉超過其 1 MiB 緩衝區上限的輸入。

## 目前邊界 {#current-boundaries}

CLI 已具備可用的靜態產生、語料庫檢查、公開匯出、本機 MCP、PDF 匯出與自動產生的識別碼型別。更進階的服務則屬於獨立整合項目：Titan-Lumen 必須在應用程式內部進行組態設定，而編輯器元件本身並不會自動建立持續性儲存服務。

雖然已提供語系中繼資料與翻譯過期檢查，但 Lumen 並未提供完整的語系路由、翻譯管理或文件版本控制工作流程。目前的 Pagefind 建置器會以組態設定的預設語系標記其索引輸入，因此請務必明確驗證多語系檢索結果。同樣地，程式碼區塊並不等同於經過測試的程式：`codeExamplesGate` 僅檢查空白的頂層範例，而 Twoslash 只會分析明確標記的程式碼區塊。詳情請參閱[驗證邊界](./architecture.md#what-checks-prove)。

## 延伸閱讀 {#continue}

- [架構與驗證](./architecture.md)
- [部署選擇與使用案例](./use-cases.md)
- [工程比較](./comparison.md)
- [可運作功能展示](./showcase.md)
- [撰寫參考](./authoring.md)
- [本網站的建置方式](./this-site.md)
- [確切的公開套件匯出](../reference/api-index.mdx)
