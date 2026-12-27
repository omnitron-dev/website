---
id: "zh-tw/lumen/overview"
slug: "/zh-tw/docs/lumen/overview"
title: "Lumen 總覽"
description: "使用 Lumen 建置靜態文件網站，並為您的出版內容選擇所需的套件。"
locale: "zh-tw"
canonicalId: "lumen/overview"
canonicalSha256: "f783a66df9128c92"
---

# Lumen {#lumen}

Lumen 是 Omnitron 的文件編譯與發佈系統。它能將 Markdown 與 PDX 文件語料庫轉換為靜態 HTML、本機搜尋索引、Markdown 鏡像以及代理程式可讀的匯出檔案。強型別的文件樹狀結構與語料庫圖譜會將這些輸出與路由、標題、參照及存取中繼資料連結在一起。

您可以將它用於產品文件網站、工程知識庫，或同時需要易讀頁面與結構化重複使用的技術出版物。React islands 會在需要時加入互動式範例。本網站即搭配 Prism 元件採用此方案；一般文件在互動式控制項載入之前依然保持可讀性。

## 從您需要解答的問題開始 {#start-with-the-question-you-need-to-answer}

| 問題 | 延伸閱讀 |
| --- | --- |
| 從原始檔案到瀏覽器之間發生了什麼事？ | [架構](./architecture.md) 說明解析、檢查、投影、算繪與啟用流程 |
| 哪些部分已可直接使用，哪些需要應用程式開發？ | [使用案例](./use-cases.md) 區分靜態發佈與需驗證的服務 |
| 它與其他文件工具有何不同？ | [工程比較](./comparison.md) 探討算繪、撰寫體驗、搜尋與維運成本 |
| 實際上有哪些可以互動的項目？ | [展示](./showcase.md) 包含可運作的範例並說明其執行邊界 |
| 我該如何撰寫頁面？ | [撰寫指南](./authoring.md) 涵蓋指令語法、強型別範例、數學公式與演練場 |

## 選擇邊界 {#choose-the-boundary}

| 套件 | 職責 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX 解析、強型別節點、HTML/Markdown/Typst 轉換、語法突顯、數學公式與圖表支援 |
| `@omnitron-dev/lumen` | 語料庫圖譜、驗證閘道、靜態網站產生與 CLI |
| `@omnitron-dev/lumen-ui` | 文件版面配置、本機搜尋介面，以及用於選擇性啟用 islands 的共享 React context |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan 應用程式中透過 Netron 公開的文件服務、存取投影、具備修訂版本意識的編輯功能與 HTTP MCP 配接器 |
| `@omnitron-dev/lumen-migrate` | Docusaurus 內容轉換與路由／錨點比對 |

Prism 提供 React 元件系統、設計符記（design tokens）以及研究／文件控制項；Lumen 則提供文件與發佈生命週期。兩者角色相輔相成。

靜態建置不需要 Titan 伺服器。僅在應用程式需要經過驗證的文件服務時，才需要加入 Titan-Lumen。公開的靜態成品任何收到其檔案的人皆可讀取；受限存取的建置則需要對應的託管邊界。

## 建置文件網站 {#build-a-document-site}

從一份文件與一個設定檔開始。來源目錄會決定文件的路由。依照預設的路由規則，`docs/intro.md` 會對應成為 `/docs/intro`。

:::filetree{title="工程手冊"}
- `docs/` — 公開文件來源目錄
  - `intro.md` — 首頁文件
- `lumen.config.ts` — 建置設定檔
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

`build` 會在發佈輸出之前拒絕無效的路由與損壞的內部連結。`serve` 用於預覽現有的建置成果；它不會啟動後端或部署網站。`dev` 會重新建置受監看的內容並重新載入本機預覽。變更建置設定後請重新啟動它。

## 閱讀與重複使用語料庫 {#read-and-reuse-the-corpus}

每份公開文件都備有 Markdown 鏡像。[本頁的 Markdown 版本](/zh-tw/docs/lumen/overview.md)、[代理程式索引](https://omnitron.dev/llms.txt)與[完整公開語料庫](https://omnitron.dev/llms-full.txt)皆與網站源自相同的公開投影。

您可以在 HTML 頁面旁開啟 Markdown 鏡像並比對標題結構。代理程式索引會連結至個別文件，而完整語料庫則將它們合併，方便需要一次下載全部內容的用戶端使用。

預設的靜態目標受眾為匿名使用者。受限的文件與章節會在產生 HTML、搜尋索引或代理程式匯出檔案之前透過投影排除。請勿將機密資訊放入公開內容或用戶端 props 中。

## 本機 MCP 存取 {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

官方 MCP SDK 提供 `search_corpus`、`get_document` 與 `lumen_inspect_ast` 工具。資源路徑是相對於語料庫的，例如 `lumen://corpus/docs/intro.md`。本機端點僅公開匿名投影內容：受限的文件與章節不會出現在搜尋結果、資源或 AST 輸出中。若在啟動時找不到語料庫或語料庫無效，則會直接拒絕啟動。

衍生此程序的父程序擁有此本機信任邊界，呼叫端自行提供的角色並不會授予存取權限。若需透過 Netron 進行經過驗證的即時呼叫，請使用 Titan-Lumen 的配接器。兩個配接器共用隔離且僅限 Node 環境的 `lumen-ast/mcp` 合約；AST 根進入點與瀏覽器進入點皆不會匯入伺服器 SDK。診斷訊息會輸出至 stderr，且當輸入超出其 1 MiB 緩衝區上限時，即使尚未收到換行符號，傳輸層也會立即關閉連線。

## 目前的邊界 {#current-boundaries}

CLI 已內建可運作的靜態網站產生、語料庫檢查、公開匯出、本機 MCP、PDF 匯出以及產生的識別碼型別。更進階的服務則屬於獨立的整合項目：Titan-Lumen 必須在應用程式內部進行設定，且編輯器元件本身並不會自動建立持久性儲存服務。

語系中繼資料、翻譯過時檢查以及依語系區分的 Pagefind 索引皆已內建（包含各語系的標題索引，以及在具備 ICU 日文斷詞時經過驗證的日文斷詞表），而翻譯撰寫工作流程、語系切換器介面與文件版本管理則保留為網站層級的整合項目。請務必明確驗證多語系檢索結果。同樣地，程式碼區塊並非經過測試的程式：`codeExamplesGate` 僅檢查空的頂層範例，而 Twoslash 僅分析明確標記的程式碼區塊。請參閱[驗證邊界](./architecture.md#what-checks-prove)。

## 延伸閱讀 {#continue}

- [架構與驗證](./architecture.md)
- [部署選擇與使用案例](./use-cases.md)
- [工程比較](./comparison.md)
- [實際展示](./showcase.md)
- [撰寫參考](./authoring.md)
- [本網站的建置方式](./this-site.md)
- [完整的公開套件匯出](../reference/api-index.mdx)
