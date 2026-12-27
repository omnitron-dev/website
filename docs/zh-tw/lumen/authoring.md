---
id: "zh-tw/lumen/authoring"
slug: "/zh-tw/docs/lumen/authoring"
title: "使用 Lumen 撰寫文件"
description: "撰寫包含連結、分頁、可執行範例、數學公式與圖表的 Lumen 頁面。"
locale: "zh-tw"
canonicalId: "lumen/authoring"
canonicalSha256: "3287fa2847a3c2bd"
---

# 使用 Lumen 撰寫文件 {#authoring-with-lumen}

請確保文件本身作為靜態 HTML 即具備實用價值，僅在互動能協助讀者檢視結果時再加入島嶼（island）。

## 穩定的路由與標題 {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

開頭加上斜線會使 `slug` 成為絕對網站路由；相對的 slug 則會從文件所在目錄解析。`index.md` 會使用其上層目錄的路由。`id` 用於在語料庫與側邊欄中命名該文件，它與公開路由彼此獨立。

當其他頁面或外部讀者依賴某個標題連結時，請使用明確的標題 ID。重複的自動生成標題會加上唯一的數字後綴，而重複的明確 ID 則會被視為錯誤。

## 單一來源，多種閱讀方式 {#one-source-multiple-readers}

:::note{title="保持契約清楚可見"}
請在範例旁說明狀態所有權、前置條件、失敗行為與清理步驟。搜尋功能與代理程式（agent）匯出會看到同一份公開文件樹。
:::

```markdown
:::note{title="Keep the contract visible"}
State ownership, prerequisites, failure behavior and cleanup next to the example. Search and agent exports see the same public document tree.
:::
```

```mermaid
flowchart LR
  Source[Document source] --> AST[Typed AST]
  AST --> HTML[Static HTML]
  AST --> Search[Local search]
  AST --> Markdown[Markdown mirror]
```

開啟圖表下方的 **Diagram source** 即可檢視其 Mermaid 輸入內容，這與瀏覽器實際算繪的輸入完全相同。

Mermaid 圖表使用真實的瀏覽器引擎，包含其 ELK 版面配置；靜態 HTML 則會保留可讀的圖表原始碼。用戶端會註冊 `MermaidDiagram`，並在該島嶼進入可視範圍時載入引擎；無效的圖表會顯示錯誤訊息並保留其原始碼。共用的輔助函式可從 `@omnitron-dev/lumen-ast/diagrams` 取得。由於 SVG 算繪需要瀏覽器 DOM，目前 PDF 與 Markdown 匯出會保留圖表原始碼。若標籤包含標點符號，請將其放在引號中，例如 `A["Infrastructure (Docker / bare-metal)"]`。Mermaid 跳脫碼請使用 `#quot;` 或 `#40;`，不要加上 HTML 的 `&` 前綴。在窄螢幕裝置上，可以水平捲動圖表或展開檢視其原始碼。

## 檔案樹狀結構 {#file-trees}

請使用內建的檔案樹區塊來呈現目錄結構。檔名請使用行內程式碼格式，說明文字則維持一般 Markdown 格式。自 Lumen 0.4.8 起，含有子項目的資料夾會使用支援鍵盤操作的原生展開/收合控制項，且預設為展開狀態。

:::filetree{title="my-service/"}
- `src/` — 應用程式原始碼
  - `main.ts` — 進入點
  - `modules/`
    - `users.module.ts` — 功能模組
- `package.json` — 相依套件與指令
:::

複製以下 Markdown 即可重現這個樹狀結構：

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

此區塊會算繪為靜態 HTML。巢狀清單、檔名與註解在搜尋、Markdown 與 PDF 匯出中都會維持可讀性；檔案不會被偽裝成連結。這是一項 Lumen 建置指令（directive）。Prism ResearchEditor 會將其保留為不透明原始碼（opaque source）；獨立的 ResearchDocument 閱讀器則會回報未知指令，而不會將其算繪為檔案樹。

## 選擇性 React 島嶼 {#selective-react-islands}

PDX 小工具（widget）會宣告字面值 props。網站的用戶端進入點會向 `LumenShell` 註冊其 React 元件；共用的入口執行時期則會在宣告的觸發時機啟動該元件。

```jsx
<ApiExplorer hydrate="load" />
```

本網站的 [API 探索工具](../reference/api-index.mdx) 就是一個實際運作中的島嶼，背後由自動產生的公開匯出清單提供資料。文件的其餘部分仍維持伺服器算繪，即使沒有 JavaScript 也能正常閱讀。

支援的啟動觸發條件包括 `load`、`idle`、`visible` 與 `interaction`。Props 會透過 `@omnitron-dev/lumen-ast/islands` 跨越 SSR 與瀏覽器共用的嚴格 JSON 邊界。不支援的值、循環參考與過大的 props 都會明確失敗，不會被靜默轉換為其他值。任意的文件運算式並不屬於應用程式程式碼；請在受信任的用戶端進入點中匯入並註冊應用程式元件。

## 元件原始碼 {#component-source}

使用來自 `@omnitron-dev/lumen-ui/blocks` 的 `ComponentExample`，將受信任的 React 預覽畫面與實作它的確切模組並列顯示：

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="版本需求"}
`ComponentExample` 及其原生的原始碼展開/收合與重設（Reset）控制項自 Lumen 0.4.8 起提供。預覽錯誤隔離、漸進式語法突顯以及 `@omnitron-dev/lumen-ast/highlight` 進入點則需要 Lumen 0.4.9 或更新版本。
:::

原始碼區域使用原生展開/收合控制項，在注水（hydration）完成前即可閱讀。重設會重新掛載預覽元件並維持原始碼開啟；用戶端算繪錯誤會被限制在預覽區域內，因此原始碼與重設按鈕依然可用。複製控制項會保留原始文字、註解與換行符號。[Prism 元件目錄](../frontend/prism/components.md) 也採用相同的框架。

`CodeBlock` 會在原始碼進入可視範圍時套用淺色與深色語法配色。它使用可安全執行於瀏覽器的 `@omnitron-dev/lumen-ast/highlight` 進入點，該進入點會匯出 `highlightCode` 與字面 Token 型別，並依需求載入指定的程式語言文法。TypeScript 編譯器與 Twoslash 不會被打包進用戶端套件中。未知語言會維持純文字顯示；若文法下載失敗，則會在完整原始碼旁顯示狀態提示。

自 0.4.12 起，語法配色不受機器負載影響。Token 化採用確定性的輸入預算：最多 2,500 行（較大的區塊僅處理前 400 行）、每行最多 2,048 個字元、總計最多 131,072 個字元。系統會在第一行超出預算之前停止處理，並將該行及後續所有原始碼保留為純文字。複製功能始終會保留完整的原始程式碼與換行格式。

## 檢視推論型別 {#inspect-inferred-types}

`typescript twoslash` 程式碼區塊會向實際的 TypeScript 語言服務請求分析。插入符號（caret）會指向前一行的符號：

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上方的型別註解是在本網站建置期間產生的，而非手寫的型別標籤。分析過程會在獨立的虛擬檔案中使用編譯器隨附的標準函式庫，不會執行程式碼，也不會匯入本網站的工作區相依套件。

## 數學文件 {#mathematical-documents}

行內數學公式（例如 $E = mc^2$）與區塊方程式均使用 KaTeX 算繪：

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

本網站的用戶端進入點匯入了 `@omnitron-dev/prism/components/research/styles.css`，因此 Vite 會將共用的數學樣式表與字型連同其他本地資源一併發佈，無需使用字型 CDN。

若要輸出論文，請將 `pdf.paperSections` 設定為所需的文件 ID 或原始碼路徑，然後執行：

```bash
lumen pdf --outDir papers
```

該指令會使用離線 Typst 編譯器，為每個選取的公開文件寫入一份 PDF。輸出目錄為必填項目；若公開選取清單為空，或 `pdf.paperSections` 中包含未知項目，便會在編譯前直接失敗。該目錄中的 PDF 檔名由文件 ID 決定；絕對路徑與路徑遍歷都會被拒絕。不支援的數學指令會明確失敗。HTML 的 `katexMacros` 不會定義 PDF 巨集；圖表區塊在 PDF 輸出中會保留其原始碼。

使用 `lumen types --outDir generated` 可匯出公開文件 ID、路由與數學物件 ID 的 TypeScript 聯集型別。若語料庫刻意為空，則會產生 `never` 聯集。這兩個匯出指令都會拒絕剖析錯誤，並透過 Lumen 已驗證的發佈機制完整取代前一次產生的結果。若編譯失敗，則會保留先前的輸出。請為每次匯出使用專屬目錄，與靜態網站的輸出目錄及其上層或下層目錄分開。

設定的來源目錄（預設為 `docs`）必須存在。該目錄可以是空的，例如僅在 `pagesDir` 中包含內容的網站；而明確設定的頁面目錄也必須存在。缺少目錄會被視為錯誤，而非空的語料庫。

## 執行隔離範例 {#run-an-isolated-example}

這段 JavaScript 程式碼片段會在具備無權限 QuickJS 執行時期的專屬瀏覽器 Worker 中執行。它沒有網路、DOM、檔案系統或主機憑證存取權。編輯此程式碼片段只會變更這個本地範例，不會呼叫任何 Omnitron 服務。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上方的編輯器初始內容來自這個 PDX 小工具的字面 `code` 值：

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

執行初始運算式會產生 `[2, 4, 6]`。您可以修改乘數並再次執行，或重新載入頁面來重設運算式。逾時或無效的運算式會顯示在結果區域中；下一次執行則會啟動全新的執行環境。

## 閱讀寬幅內容 {#reading-wide-content}

程式碼、表格、圖表與 API 符號清單都會保留各自的原生捲動功能。內部捲軸維持細窄樣式，並在滑鼠懸停或鍵盤聚焦時顯示，且不會改變版面配置。觸控與高對比模式則會維持原生的可見性。使用 Tab 鍵移至程式碼區塊、表格或圖表後，即可使用方向鍵進行捲動；檔案樹則使用既有的展開/收合控制項。即使沒有用戶端 JavaScript，靜態 HTML 依然可以正常使用。

在 Markdown 表格中，連字號那一行用來標記欄位標題。若要在數字欄使用靠右對齊，請在結尾加上冒號；若要置中對齊，請在兩端都加上冒號。本手冊已包含可在 HTML 與 PDF 中保留這些對齊設定的 Lumen 算繪器修正，其 Markdown 鏡像版本亦會保留原始對齊方式。您可以在[套件清單](../reference/packages.md)中檢視該表格。

## 驗證結果 {#verify-the-result}

撰寫文件時請執行 `lumen check`，接著進行建置並檢視實際輸出。剖析器接受某個小工具並不代表其註冊的元件已成功載入；請務必在正式環境預覽中實際測試，並檢查鍵盤焦點、窄螢幕檢視以及淺色與深色兩種色彩主題。

## 另請參閱 {#see-also}

- [架構與驗證邊界](./architecture.md)
- [運作展示](./showcase.md)
- [使用案例](./use-cases.md)
- [本網站的建置方式](./this-site.md)
