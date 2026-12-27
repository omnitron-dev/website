---
id: "zh-tw/lumen/authoring"
slug: "/zh-tw/docs/lumen/authoring"
title: "使用 Lumen 撰寫文件"
description: "撰寫包含連結、分頁、可執行範例、數學公式與圖表的 Lumen 頁面。"
locale: "zh-tw"
canonicalId: "lumen/authoring"
canonicalSha256: "3fafe58efdbc5dbe"
---

# 使用 Lumen 撰寫文件 {#authoring-with-lumen}

請確保文件作為靜態 HTML 時仍具備實用性；在互動能協助讀者檢視結果的地方，再加入互動區塊（island）。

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

開頭加上斜線會使 `slug` 成為絕對網站路由；相對的 slug 則會從文件目錄解析。`index.md` 會使用其上層路由。`id` 用於在語料庫與側邊欄中命名該文件，與公開路由相互獨立。

當其他頁面或外部讀者會依賴特定連結時，請使用明確的標題 ID。重複的自動生成標題會加上唯一的數字後綴，而重複的明確 ID 則會視為錯誤。

## 單一來源，多種閱讀方式 {#one-source-multiple-readers}

:::note{title="保持契約清晰可見"}
在範例旁說明狀態所有權、前置條件、失敗行為與清理作業。搜尋功能與代理程式匯出（agent exports）所看到的會是同一份公開文件樹。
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

展開繪圖下方的**Diagram source**（圖表原始碼）即可檢視其 Mermaid 輸入內容，這與瀏覽器實際算繪的輸入完全相同。

Mermaid 圖表使用真實的瀏覽器引擎，包含其 ELK 排版。靜態 HTML 會保留可讀的圖表原始碼。用戶端會註冊 `MermaidDiagram`，並在該互動區塊進入可視範圍時載入引擎；無效的圖表會顯示錯誤並保留其原始碼。共用輔助函式可從 `@omnitron-dev/lumen-ast/diagrams` 取得。SVG 算繪需要瀏覽器 DOM；目前 PDF 與 Markdown 匯出會保留圖表原始碼。請將包含標點符號的標籤以引號包覆，例如 `A["Infrastructure (Docker / bare-metal)"]`。Mermaid 跳脫字元代碼使用 `#quot;` 或 `#40;`，不含 HTML 的 `&` 前綴。在窄螢幕上，可以水平捲動圖表或展開其原始碼。

## 檔案樹 {#file-trees}

請使用內建的檔案樹區塊來呈現目錄結構。檔名請以行內程式碼表示，說明文字則使用一般 Markdown。自 Lumen 0.4.8 起，包含子項目的資料夾會使用原生的鍵盤無障礙展開控制項，且預設為展開狀態。

:::filetree{title="my-service/"}
- `src/` — 應用程式原始碼
  - `main.ts` — 進入點
  - `modules/`
    - `users.module.ts` — 功能模組
- `package.json` — 相依套件與指令
:::

複製此 Markdown 即可重現該檔案樹：

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

此區塊會算繪為靜態 HTML。巢狀清單、檔名與註解在搜尋、Markdown 及 PDF 匯出中皆可維持可讀性；檔案不會成為偽連結。這是 Lumen 的建置指令（build directive）。Prism ResearchEditor 會將其保留為不透明原始碼；獨立的 ResearchDocument 閱讀器則會回報未知指令，而不會算繪檔案樹。

## 選擇性 React 互動區塊 {#selective-react-islands}

PDX 小工具（widget）會宣告字面屬性（literal props）。網站的用戶端進入點會透過 `LumenShell` 註冊其 React 元件；共用的入口網站執行時期（portal runtime）則會在宣告的觸發條件下啟用它。

```jsx
<ApiExplorer hydrate="load" />
```

本網站的[API 探索器](../reference/api-index.mdx)即是一個可運作的互動區塊，由自動產生的公開匯出清單提供資料支援。文件的其餘部分仍維持伺服器端算繪，無需 JavaScript 即可閱讀。

支援的啟用觸發條件包括 `load`、`idle`、`visible` 與 `interaction`。屬性（props）透過 `@omnitron-dev/lumen-ast/islands` 跨越 SSR 與瀏覽器共用的嚴格 JSON 邊界。不支援的值、循環參考與過大的屬性會明確失敗，不會靜默轉換為其他值。任意的文件運算式並非應用程式碼；請在受信任的用戶端進入點中匯入並註冊應用程式元件。

## 元件原始碼 {#component-source}

使用 `@omnitron-dev/lumen-ui/blocks` 的 `ComponentExample`，將受信任的 React 預覽畫面保留在實作該元件的確切模組旁：

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="版本需求"}
`ComponentExample`、其原生的 Source（原始碼）展開控制項與 Reset（重設）控制項自 Lumen 0.4.8 起提供。預覽錯誤隔離、漸進式語法突顯與 `@omnitron-dev/lumen-ast/highlight` 進入點則需要 Lumen 0.4.9 或更新版本。
:::

Source 使用原生展開控制項，在完成水合（hydration）前仍可閱讀。Reset 會在維持原始碼開啟的同時重新掛載預覽；用戶端算繪錯誤會被隔離在預覽區域內，使 Source 與 Reset 依然可用。複製控制項會保留原始文字、註解與換行符號。[Prism 元件目錄](../frontend/prism/components.md)也使用相同的框架。

`CodeBlock` 會在原始碼進入可視範圍時加上淺色與深色語法配色。它使用瀏覽器安全的 `@omnitron-dev/lumen-ast/highlight` 進入點，該進入點匯出 `highlightCode` 與字面權杖類型（literal token types），並依需求載入指定的語言語法。TypeScript 編譯器與 Twoslash 不會被打包進用戶端套件中。未知語言會維持純文字；語法下載失敗時，會在完整原始碼旁顯示狀態訊息。

自 0.4.12 起，語法配色不再受機器負載影響。權杖化（tokenization）採用確定性的輸入預算：最多 2,500 行（較大區塊則取前 400 行）、每行最多 2,048 個字元、總計最多 131,072 個字元。系統會在超過預算的第一行之前停止處理，並將該行及後續所有原始碼保留為純文字。複製功能始終會保留完整的原始程式碼與行尾符號。

## 檢視推斷型別 {#inspect-inferred-types}

`typescript twoslash` 程式碼區塊會向實際的 TypeScript 語言服務請求分析。脫字號會指向前一行上的符號：

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上方的註解是在本網站建置期間產生的，而非手寫的型別標籤。分析會在獨立的虛擬檔案中使用編譯器內建的標準函式庫；它不會執行程式碼，也不會匯入本網站的工作區相依套件。

## 數學文件 {#mathematical-documents}

行內數學公式（例如 $E = mc^2$）與區塊方程式使用 KaTeX：

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

本網站的用戶端進入點匯入了 `@omnitron-dev/prism/components/research/styles.css`，因此 Vite 會將共用的數學樣式表及其字型與其他本機資產一同發佈，不需要外部字型 CDN。

若要製作論文，請將 `pdf.paperSections` 設定為您要的文件 ID 或來源路徑，然後執行：

```bash
lumen pdf --outDir papers
```

該指令會使用離線 Typst 編譯器為每個選定的公開文件產生一份 PDF。輸出目錄為必填項目；若公開選集為空或包含未知的 `pdf.paperSections` 項目，會在編譯前失敗。文件 ID 決定該目錄內的 PDF 檔名；絕對路徑與路徑遍歷（traversal）會被拒絕。不支援的數學指令會明確失敗。HTML 的 `katexMacros` 不會定義 PDF 巨集；圖表區塊在 PDF 輸出中會保留其原始碼。

使用 `lumen types --outDir generated` 可匯出公開文件 ID、路由與數學物件 ID 的 TypeScript 聯集型別（unions）。刻意留空的語料庫會產生 `never` 聯集。這兩個匯出指令都會拒絕剖析錯誤，並透過 Lumen 已驗證的發佈器完整取代先前的產生結果。編譯失敗時會保留先前的輸出。請為每次匯出使用專用目錄，與靜態網站的輸出目錄及其上層或下層目錄分開。

設定的來源目錄（預設為 `docs`）必須存在。該目錄可以為空，包括僅在 `pagesDir` 中含有內容的網站；明確設定的頁面目錄也必須存在。缺少目錄會視為錯誤，而非空語料庫。

## 執行隔離範例 {#run-an-isolated-example}

這段 JavaScript 程式碼片段會在具備無特權（capability-free）QuickJS 執行時期的專用瀏覽器背景工作執行緒（worker）中執行。它無法存取網路、DOM、檔案系統或主機憑證。編輯此程式碼片段只會變更這個本機範例，不會呼叫任何 Omnitron 服務。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上方的編輯器會以這個 PDX 小工具中的字面 `code` 值作為起始內容：

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

執行初始運算式會產生 `[2, 4, 6]`。變更乘數並再次執行。重新載入頁面即可重設運算式。逾時或無效的運算式會顯示在結果區域；後續執行則會啟動全新的執行環境。

## 閱讀寬版內容 {#reading-wide-content}

程式碼、表格、圖表與 API 符號清單各自保有原生的捲動機制。內部捲軸維持細窄樣式，並在滑鼠懸停或鍵盤聚焦時顯示，而不改變版面配置。觸控與高對比模式會保留原生可見性。使用 Tab 鍵移至程式碼區塊、表格或圖表，再使用方向鍵捲動；檔案樹則使用既有的展開控制項。在沒有用戶端 JavaScript 的情況下，靜態 HTML 仍可正常使用。

在 Markdown 表格中，破折號列用於標記欄標題。在尾端加上冒號可將數值欄靠右對齊，兩端皆加上冒號則可置中對齊。本手冊套用了 Lumen 算繪器修正，可在 HTML 與 PDF 中保留這些對齊設定，其 Markdown 鏡像檔亦保留原始對齊方式。您可以在[套件清單](../reference/packages.md)中檢視該表格。

## 驗證結果 {#verify-the-result}

撰寫期間請執行 `lumen check`，接著進行建置並檢視實際輸出。剖析器能接受某個小工具，並不代表其註冊的元件已成功載入；請在正式環境預覽中實際測試。同時檢查鍵盤焦點、窄視窗以及兩種色彩主題。

## 程式化 AST 與 UI 進入點 {#programmatic-ast-and-ui}

自訂建置工具、編輯器與互動區塊可直接取用底層的 AST 編譯器與 UI 原語，而無需透過 CLI 呼叫外部行程：

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);
```

| 進入點 | 主要匯出 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## 延伸閱讀 {#see-also}

- [架構與驗證邊界](./architecture.md)
- [實際運作展示](./showcase.md)
- [使用案例](./use-cases.md)
- [本網站的建置方式](./this-site.md)
