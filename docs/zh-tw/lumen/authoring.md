---
id: "zh-tw/lumen/authoring"
slug: "/zh-tw/docs/lumen/authoring"
title: "使用 Lumen 撰寫文件"
description: "撰寫包含連結、分頁、可執行範例、數學公式與圖表的 Lumen 頁面。"
locale: "zh-tw"
canonicalId: "lumen/authoring"
canonicalSha256: "335686912b764c63"
---

# 使用 Lumen 撰寫文件 {#authoring-with-lumen}

讓文件作為靜態 HTML 依然具備實用性。僅在互動有助於讀者檢視結果時再加入 Island。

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

開頭的斜線會使 `slug` 成為網站的絕對路由。相對 slug 則會從文件所在目錄解析。`index.md` 會使用其父層路由。`id` 用於在語料庫與側邊欄中命名該文件，它與公開路由相互獨立。

當其他頁面或外部讀者需要依賴特定連結時，請使用明確的標題 ID。重複的自動標題會收到不重複的數字後綴；重複的明確 ID 則會產生錯誤。

## 單一來源，多種讀者 {#one-source-multiple-readers}

:::note{title="讓契約保持可見"}
請在範例旁說明狀態擁有權、前置條件、失敗行為與清理方式。搜尋與代理匯出功能看到的都是同一份公開文件樹。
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

展開圖表下方的 **Diagram source**，即可查看其 Mermaid 輸入內容，這與瀏覽器實際算繪的輸入完全相同。

Mermaid 圖表使用真實的瀏覽器引擎（包含其 ELK 佈局）。靜態 HTML 會保留可讀的圖表原始碼。用戶端會註冊 `MermaidDiagram`，並在 Island 進入可視範圍時載入引擎；無效的圖表會顯示錯誤訊息並保留原始碼。共用輔助程式可從 `@omnitron-dev/lumen-ast/diagrams` 取得。它需要瀏覽器 DOM 來進行 SVG 算繪；PDF 與 Markdown 匯出目前會保留圖表原始碼。含有標點符號的標籤請加上引號，例如 `A["Infrastructure (Docker / bare-metal)"]`。Mermaid 跳脫代碼使用 `#quot;` 或 `#40;`，不加 HTML 的 `&` 前綴。在窄螢幕上，請水平捲動圖表或展開其原始碼。

## 檔案樹 {#file-trees}

使用內建的檔案樹區塊來呈現目錄結構。請將檔案名稱放在行內程式碼中，並使用一般 Markdown 撰寫說明。從 Lumen 0.4.8 開始，包含子項目的資料夾會使用原生的鍵盤無障礙展開控制項，並預設為展開狀態。

:::filetree{title="my-service/"}
- `src/` — 應用程式原始碼
  - `main.ts` — 進入點
  - `modules/`
    - `users.module.ts` — 功能模組
- `package.json` — 相依套件與指令
:::

複製這段 Markdown 即可重現此檔案樹：

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

此區塊會算繪為靜態 HTML。巢狀清單、檔案名稱與註解在搜尋、Markdown 及 PDF 匯出中皆保持可讀；檔案並非偽裝成的連結。這是 Lumen 的建置指令。Prism ResearchEditor 會將其保留為不透明原始碼；獨立的 ResearchDocument 閱讀器則會回報未知指令，而不會將其算繪為檔案樹。

## 選擇性 React Island {#selective-react-islands}

PDX 小工具會宣告字面屬性（literal props）。網站的用戶端進入點會向 `LumenShell` 註冊其 React 元件；共用的入口執行時期則會在宣告的觸發時機將其啟用。

```jsx
<ApiExplorer hydrate="load" />
```

本網站的 [API 探索器](../reference/api-index.mdx) 就是一個運作中的 Island，由產生的公開匯出清冊提供支援。文件的其餘部分則維持伺服器端算繪，即使沒有 JavaScript 也能閱讀。

支援的啟用觸發時機包括 `load`、`idle`、`visible` 與 `interaction`。屬性會透過 `@omnitron-dev/lumen-ast/islands` 跨過 SSR 與瀏覽器共用的嚴格 JSON 邊界。不支援的值、循環參照以及過大的屬性都會明確失敗；系統不會將其靜默轉換為其他值。任意的文件運算式並非應用程式程式碼。請在受信任的用戶端進入點匯入並註冊應用程式元件。

## 元件原始碼 {#component-source}

使用 `@omnitron-dev/lumen-ui/blocks` 的 `ComponentExample`，將受信任的 React 預覽與其實作模組的完整程式碼並排顯示：

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="版本需求"}
`ComponentExample`、其原生的原始碼展開區塊（Source disclosure）與重設（Reset）控制項自 Lumen 0.4.8 起提供。預覽錯誤隔離、漸進式語法突顯以及 `@omnitron-dev/lumen-ast/highlight` 進入點則需要 Lumen 0.4.9 或更新版本。
:::

Source 使用原生展開控制項，在 Hydration 前即可閱讀。Reset 會重新掛載預覽元件並保持原始碼開啟；用戶端算繪錯誤會被限制在預覽區域內，因此 Source 與 Reset 控制項仍可正常使用。複製控制項會保留原始文字、註解與換行符號。[Prism 目錄](../frontend/prism/components.md)也使用這個相同的框架。

`CodeBlock` 會在原始碼進入可視範圍時加入淺色與深色語法配色。它使用瀏覽器安全的 `@omnitron-dev/lumen-ast/highlight` 進入點，該進入點會匯出 `highlightCode` 與字面語彙基元（token）型別，並依需求載入指定的語言文法。TypeScript 編譯器與 Twoslash 不會被打包進用戶端套件中。未知的語言會保持純文字；若文法下載失敗，會在完整原始碼旁顯示狀態訊息。

自 0.4.12 起，語法配色不再受機器負載影響。語彙基元化（Tokenization）採用確定性的輸入預算：最多 2,500 行（若為較大的區塊則取前 400 行）、每行最多 2,048 個字元，以及總計最多 131,072 個字元。它會在超出預算的第一行之前停止處理，並將該行及後續所有原始碼保留為純文字。複製功能一律會保留完整的原始碼與行尾符號。

## 檢視推斷型別 {#inspect-inferred-types}

`typescript twoslash` 程式碼圍欄會向真實的 TypeScript 語言服務請求分析。插入符號（`^`）會指向前一行中的符號：

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上方的註記是在本網站建置期間產生的，而非手寫的型別標籤。分析過程會在獨立的虛擬檔案中使用編譯器內建的標準函式庫；它不會執行程式碼，也不會匯入本網站的工作區相依套件。

## 數學文件 {#mathematical-documents}

行內數學式（例如 $E = mc^2$）與區塊方程式會使用 KaTeX 算繪：

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

本網站的用戶端進入點會匯入 `@omnitron-dev/prism/components/research/styles.css`，因此 Vite 會將共用的數學樣式表及其字型與其他本機資產一同發佈，無須依賴外部字型 CDN。

若要產生論文格式，請將 `pdf.paperSections` 設為所需的文件 ID 或來源路徑，然後執行：

```bash
lumen pdf --outDir papers
```

該指令會使用離線的 Typst 編譯器，為每個選取的公開文件寫入一份 PDF。必須指定輸出目錄；若公開選取清單為空，或 `pdf.paperSections` 包含未知項目，則會在編譯前失敗。文件 ID 會決定該目錄內的 PDF 檔案名稱；絕對路徑與路徑遍歷（traversal）將會被拒絕。不支援的數學指令會明確失敗。HTML 的 `katexMacros` 並不會定義 PDF 巨集；圖表區塊在 PDF 輸出中會保留其原始碼。

使用 `lumen types --outDir generated` 可匯出公開文件 ID、路由與數學物件 ID 的 TypeScript 聯集型別（union）。刻意為空的語料庫會產生 `never` 聯集型別。這兩個匯出指令都會拒絕剖析錯誤，並透過 Lumen 已驗證的發佈器取代先前產生的完整內容。若編譯失敗，則會保留先前的輸出結果。請為每個匯出作業使用專用目錄，並與靜態網站的輸出目錄及其上層或下層目錄分開。

已設定的來源目錄（預設為 `docs`）必須存在。它可以是空的，包括僅在 `pagesDir` 中有內容的網站；明確設定的頁面目錄也必須存在。缺少目錄會被視為錯誤，而非空語料庫。

## 執行隔離範例 {#run-an-isolated-example}

這段 JavaScript 程式碼片段會在具備無權限（capability-free）QuickJS 執行時期的專用瀏覽器 Worker 中執行。它無法存取網路、DOM、檔案系統或主機憑證。編輯此程式碼片段只會變更這個本機範例，並不會呼叫任何 Omnitron 服務。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上方的編輯器會從這個 PDX 小工具的字面 `code` 值開始：

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

執行初始運算式會產生 `[2, 4, 6]`。試著更改乘數並再次執行。重新載入頁面即可重設運算式。逾時或無效的運算式會顯示在結果區域中；後續執行時會啟動全新的執行階段。

## 閱讀寬版內容 {#reading-wide-content}

程式碼、表格、圖表與 API 符號清單都會保留各自的原生捲動行為。內部捲軸維持細窄外觀，並在滑鼠懸停或鍵盤聚焦時顯示，不會改變頁面佈局。觸控與高對比模式則會保留原生的捲軸可見度。使用 Tab 鍵移至程式碼區塊、表格或圖表，再使用方向鍵即可捲動；檔案樹則使用其現有的展開控制項。即使沒有用戶端 JavaScript，靜態 HTML 依然可正常使用。

在 Markdown 表格中，連字號那一行標記了欄位標頭。在結尾加上冒號可讓數值欄位靠右對齊，或在兩端都加上冒號以置中對齊。本手冊包含 Lumen 算繪器的修正，能在 HTML 與 PDF 中保留這些對齊設定，其 Markdown 鏡像檔也會保留原始對齊方式。您可以在[套件清單](../reference/packages.md)中檢視該表格。

## 驗證結果 {#verify-the-result}

撰寫文件時請執行 `lumen check`，接著建置並檢視實際輸出結果。剖析器接受某個小工具並不代表其註冊的元件已成功載入；請在正式環境預覽中實際操作測試。並檢查鍵盤焦點、窄視窗以及深淺兩種色彩主題。

## 程式化 AST 與 UI 進入點 {#programmatic-ast-and-ui}

自訂建置工具、編輯器與互動式 Island 可以直接使用底層的 AST 編譯器與 UI 原語，而無須透過外部呼叫 CLI：

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
  projectTextRange,
  type LumenTextNode,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);

export function sliceRenderedRange(
  input: string,
  leaf: LumenTextNode,
  renderedText: string,
  from: number,
  to: number,
) {
  const projected = projectTextRange(input, leaf, renderedText, 'text', { from, to });
  return projected.kind === 'exact'
    ? input.slice(projected.source.from, projected.source.to)
    : undefined;
}
```

`projectTextRange(input, leaf, rendered, space, range)` 會在兩個方向（`'text'` → `'source'` 或 `'source'` → `'text'`）之間映射從零開始的半開 UTF-16 範圍（`LumenTextRange`），僅允許 CRLF/CR → LF 的行尾正規化，並在位置遺失、文字經過轉換、邊界無效或邊界切分了 CRLF/代理對（surrogate pair）時回傳 `{ kind: 'unavailable', reason }`。

| 進入點 | 主要匯出項目 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## 延伸閱讀 {#see-also}

- [架構與驗證邊界](./architecture.md)
- [實作展示](./showcase.md)
- [使用案例](./use-cases.md)
- [本站建置方式](./this-site.md)
