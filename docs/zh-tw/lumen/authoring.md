---
id: "zh-tw/lumen/authoring"
slug: "/zh-tw/docs/lumen/authoring"
title: "使用 Lumen 撰寫文件"
description: "撰寫包含連結、分頁、可執行範例、數學公式與圖表的 Lumen 頁面。"
locale: "zh-tw"
canonicalId: "lumen/authoring"
canonicalSha256: "9970072231ae2dae"
---

# 使用 Lumen 撰寫文件 {#authoring-with-lumen}

讓文件作為靜態 HTML 依然保持實用。在需要透過互動協助讀者檢視結果的地方加入互動島。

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

開頭的斜線會使 `slug` 成為網站的絕對路由。相對 `slug` 則會依據文件所在目錄進行解析。`index.md` 會使用其上層路由。`id` 用於在語料庫與側邊欄中命名該文件，它與公開路由彼此獨立。

當其他頁面或外部讀者依賴某個連結時，請使用明確的標題 ID。重複的自動標題會收到不重複的數字後綴。重複的明確 ID 則會視為錯誤。

### Frontmatter 結構定義與存取投影 {#frontmatter-and-access}

`LumenFrontmatterSchema`（位於 `@omnitron-dev/lumen-ast`，硬性上限為 `MAX_DOCUMENT_BYTES` = `10 MiB` 與 `MAX_FRONTMATTER_BYTES` = `64 KiB`）會驗證 `id`、`title`、`description`、`status`、`version`、`tags`、`relations`（`dependsOn`、`proves`、`seeAlso`、`relatesTo`）、`access`（`'public' | 'internal' | 'confidential'`）、`sidebar_position`、`sidebar_label`、`paper`、`authors`、`abstract`、`keywords`、`hide_table_of_contents`、`slug`、`custom_edit_url` 與 `locale`。

存取投影使用 `defaultDocRoleHierarchy`（`anonymous` `0` < `staff` `10` < `security_officer` `20` < `admin` `30`）與 `defaultRoleGrants`（`docs.read.public`、`docs.read.internal`、`docs.read.*`、`*`），若遇到無法辨識的值則會以 `FRONTMATTER_INVALID_ACCESS` 採失效關閉（fail-closed）處理。你也可以使用 `access` / `data-access` 屬性來限制個別標題或區塊——限制標題會在匯出 HTML、搜尋索引或 Markdown 之前，將其整個章節與巢狀子章節一併移除。

## 單一來源，多元讀者 {#one-source-multiple-readers}

Lumen 支援六種內建的提示區塊類型（`ADMONITION_KINDS`：`note`、`tip`、`warning`、`danger`、`info`、`caution`），語法為 `:::<kind>{title="..."}`：

:::note{title="保持合約可見"}
將狀態擁有權、先決條件、失敗行為與清理作業放在範例旁邊。搜尋與代理匯出功能看到的會是同一份公開文件樹。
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

展開圖表下方的 **Diagram source**（圖表原始碼）即可查看其 Mermaid 輸入內容，這與瀏覽器實際算繪的輸入完全相同。

Mermaid 圖表使用真實的瀏覽器引擎，包含其 ELK 佈局。靜態 HTML 會保留可閱讀的圖表原始碼。用戶端會註冊 `MermaidDiagram`，並在互動島進入可視範圍時載入引擎；無效的圖表會顯示錯誤並保留其原始碼。共用輔助程式可從 `@omnitron-dev/lumen-ast/diagrams` 取得。它需要瀏覽器 DOM 來算繪 SVG；PDF 與 Markdown 匯出目前會保留圖表原始碼。包含標點符號的標籤請加上引號，例如 `A["Infrastructure (Docker / bare-metal)"]`。Mermaid 跳脫碼使用 `#quot;` 或 `#40;`，不加 HTML 的 `&` 前綴。在窄螢幕上，可水平捲動圖表或展開其原始碼。

## 檔案樹狀結構 {#file-trees}

使用內建的檔案樹區塊來呈現目錄佈局。檔案名稱請以行內程式碼標示，說明文字則使用一般 Markdown。從 Lumen 0.4.8 起，含有子項目的資料夾會使用原生且支援鍵盤無障礙操作的摺疊展開控制項，並預設為展開狀態。

:::filetree{title="my-service/"}
- `src/` — 應用程式原始碼
  - `main.ts` — 進入點
  - `modules/`
    - `users.module.ts` — 功能模組
- `package.json` — 相依套件與指令
:::

複製此 Markdown 即可重現該樹狀結構：

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

此區塊會算繪為靜態 HTML。巢狀清單、檔案名稱與註解在搜尋、Markdown 及 PDF 匯出中皆保持可讀；檔案並非偽裝成的連結。這是 Lumen 的建置指令。Prism ResearchEditor 會將其保留為不透明原始碼；獨立的 ResearchDocument 閱讀器則會回報未知指令，而不會算繪檔案樹狀結構。

## 選擇性 React 互動島 {#selective-react-islands}

PDX 小工具會宣告字面值（literal）props。網站的用戶端進入點會向 `LumenShell` 註冊其 React 元件；共用的入口執行時期則會在宣告的觸發時機將其啟用。

```jsx
<ApiExplorer hydrate="load" />
```

本網站的 [API 探索器](../reference/api-index.mdx) 就是一個實際運作中的互動島，其背後由自動產生的公開匯出清冊支援。文件的其餘部分仍維持伺服器算繪，且無需 JavaScript 即可閱讀。

支援的啟用觸發時機包括 `load`、`idle`、`visible`、`interaction`，以及自訂 DOM 事件觸發（`on<event>`，例如 `onopen-inspector`，由 `setupEventTrigger` 支援）。
Props 會透過 `@omnitron-dev/lumen-ast/islands` 跨越 SSR 與瀏覽器共用的嚴格 JSON 邊界（`MAX_ISLAND_PROPS_BYTES` = `256 KiB`，最多 `64` 層巢狀）。不支援的值、循環參考與過大的 props 會明確失敗，而不會被靜默轉換為其他值。任意的文件運算式並不是應用程式程式碼。請在受信任的用戶端進入點中匯入並註冊應用程式元件。

## 元件原始碼 {#component-source}

使用 `@omnitron-dev/lumen-ui/blocks` 的 `ComponentExample`，將受信任的 React 預覽畫面與其實作模組的精確原始碼並排呈現：

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="版本需求"}
`ComponentExample` 及其原生的 Source 展開控制項與 Reset 控制項自 Lumen 0.4.8 起提供。預覽錯誤隔離、漸進式語法突顯與 `@omnitron-dev/lumen-ast/highlight` 進入點則需要 Lumen 0.4.9 或更新版本。
:::

Source 使用原生的展開摺疊控制項，在注水（hydration）完成前即可閱讀。Reset 會重新掛載預覽畫面，同時保持原始碼展開；用戶端算繪錯誤會被限制在預覽區域內，使 Source 與 Reset 依然可用。複製控制項會完整保留原始文字、註解與換行符號。[Prism 目錄](../frontend/prism/components.md) 也採用相同的框架。

`CodeBlock` 會在原始碼進入可視範圍時加入淺色與深色語法著色。它使用瀏覽器安全的 `@omnitron-dev/lumen-ast/highlight` 進入點，該進入點匯出 `highlightCode` 與字面 Token 型別，並按需載入所請求的語言文法。TypeScript 編譯器與 Twoslash 不會進入用戶端套件中。未知的語言會保持純文字；文法下載失敗時，會在完整原始碼旁顯示狀態。

自 0.4.12 起，語法著色不再受機器負載影響。Token 化採用確定性的輸入預算：最多 2,500 行（大型區塊僅處理前 400 行）、每行最多 2,048 個字元、總計最多 131,072 個字元。系統會在超過預算的第一行之前停止，並將該行及後續所有原始碼保留為純文字。複製功能始終會保留完整的原始碼與換行符號。

程式碼區塊也支援魔術行內註解（`@omnitron-dev/lumen-ast` 中的 `parseCodeDirectives`）：在 `//`、`#` 或 `/* */` 註解中使用 `[!code highlight]`、`[!code ++]`（差異新增）、`[!code --]`（差異移除）與 `[!code focus]`。

## 檢視推斷型別 {#inspect-inferred-types}

`typescript twoslash` 程式碼圍欄會向真實的 TypeScript 語言服務請求分析。插入符號（caret）指向前一行上的符號：

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上方的標註是在本網站建置期間產生的，並非手寫的型別標籤。分析會在獨立的虛擬檔案中使用編譯器隨附的標準函式庫；它不會執行程式碼，也不會匯入本網站的工作區相依套件。

## 數學文件 {#mathematical-documents}

行內數學公式（例如 $E = mc^2$）與獨立顯示方程式均使用 KaTeX：

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

本網站的用戶端進入點會匯入 `@omnitron-dev/prism/components/research/styles.css`，因此 Vite 會將共用的數學樣式表及其字型與其他本機資產一同發布，不需要字型 CDN。

### 形式化數學環境與智慧交叉引用 {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` 支援十種形式化數學環境類型（`FORMAL_MATH_ENV_TYPES`：`axiom`、`definition`、`theorem`、`lemma`、`proposition`、`corollary`、`proof`、`remark`、`example`、`hypothesis`），並具備屬性 `id`、`title`、`status`（`MATH_STATUS_VALUES`：`verified`、`draft`、`axiom`、`deprecated`）、`dependsOn`、`proves`、`number`、`unnumbered`、`of`/`for` 與 `access`。`MathNumberingEngine`、`resolveProofLink`、`generateMathAnchor` 與 `QED_SYMBOL` 驅動跨文件的自動編號與證明連結。

行內**智慧交叉引用**（`@<domain>:<target>`，例如 `@thm:spectral-decomp` 或 `@api:CorpusGraph#resolveAnchor`）會由 `parseSmartRef` 與 `splitTextWithSmartRefs`（`SMART_REF_PATTERN`）解析，並針對語料庫圖譜（corpus graph）進行解析對應。

針對論文集，請將 `pdf.paperSections` 設為所需的文件 ID 或原始碼路徑，然後執行：

```bash
lumen pdf --outDir papers
```

此指令會使用離線 Typst 編譯器（來自 `@omnitron-dev/lumen-ast/typst` 的 `compileTypst(ast, options)`），為每個選取的公開文件寫入一份 PDF。`PdfOptions` / `TypstOptions` 可設定 `paperSize`（預設 `'a4'`）、`title`、`author`、`date`、`lang`、`fonts`、`abstract`、自訂 `fontData`（最多 `16` 個檔案 / `32 MiB`）、`timeoutMs`（預設 `30_000`，最大 `120_000`）與 `signal`。內建離線字型為 `NewCM10-*`、`NewCMMath-Regular.otf` 與 `DejaVuSansMono.ttf`；硬性上限將 Typst 原始碼限制在 `2 MiB`、輸出的 PDF 限制在 `64 MiB`、單一方程式限制在 `32 KiB`，且並行數上限為 `4` 個工作程序。輸出目錄為必填；空的公開選取集合或未知的 `pdf.paperSections` 項目會在編譯前即失敗。文件 ID 會決定該目錄內的 PDF 檔案名稱；絕對路徑與路徑遍歷都會被拒絕。不支援的數學指令會明確失敗。HTML 的 `katexMacros` 不會定義 PDF 巨集；圖表區塊在 PDF 輸出中會保留其原始碼。

使用 `lumen types --outDir generated` 可匯出公開文件 ID、路由與數學物件 ID 的 TypeScript 聯集型別（union types）。刻意留空的語料庫會產生 `never` 聯集。兩個匯出指令都會拒絕剖析錯誤，並透過 Lumen 的已驗證發布機制完整取代先前的產生結果。編譯失敗時會保留先前的輸出。請為每次匯出使用專用目錄，並與靜態網站的輸出目錄及其上層或子層目錄分開。

設定的原始碼目錄（預設為 `docs`）必須存在。它可以是空的，包含僅在 `pagesDir` 中有內容的網站亦然；明確設定的頁面目錄也必須存在。缺少目錄會被視為錯誤，而非空的語料庫。

## 執行隔離範例 {#run-an-isolated-example}

這段 JavaScript 程式碼片段會在專用的瀏覽器 Worker 中執行，採用無任何權能（capability-free）的 QuickJS 執行時期。它沒有網路、DOM、檔案系統或主機憑證存取權。編輯此片段只會變更這個本機範例，不會呼叫任何 Omnitron 服務。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上方的編輯器會以這個 PDX 小工具的字面 `code` 值作為起始內容：

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

執行初始運算式會產生 `[2, 4, 6]`。變更乘數後再執行一次。重新整理頁面即可重設運算式。逾時或無效的運算式會顯示在結果區域；後續的執行會啟動全新的執行環境。

嵌入自有互動式遊樂場（playground）的應用程式可使用 `@omnitron-dev/lumen-ui` 中的 `NetronPlayground` 與 `executeSandboxedCode`（`mode: 'local' | 'server'`、`execute`、`timeoutMs`、`readOnly`、`snapshot`、`onExecute`）。

## 閱讀寬版內容 {#reading-wide-content}

程式碼、表格、圖表與 API 符號清單都會保留各自的原生捲動。內部捲軸維持細窄樣式，並在滑鼠懸停或鍵盤聚焦時顯示，而不改變頁面佈局。觸控與高對比模式會保留原生可見性。使用 Tab 鍵移至程式碼區塊、表格或圖表，再以方向鍵捲動；檔案樹狀結構則使用其現有的展開摺疊控制項。靜態 HTML 在沒有用戶端 JavaScript 的情況下仍可正常使用。

在 Markdown 表格中，破折號列標示了欄位標題。在右側加上冒號可讓數字欄靠右對齊，兩端都加冒號則為置中對齊。本手冊包含可在 HTML 與 PDF 中保留這些對齊設定的 Lumen 算繪器修正。其 Markdown 鏡像檔亦保留原始對齊方式。你可以在[套件清單](../reference/packages.md)中檢視該表格。

## 驗證結果 {#verify-the-result}

撰寫期間請執行 `lumen check`，然後建置並檢查實際輸出。剖析器接受某個小工具並不代表其註冊的元件已載入；請務必在正式環境預覽中實際操作測試。檢查鍵盤焦點、窄版視埠與兩種色彩主題。

## 程式化 AST 與 UI 進入點 {#programmatic-ast-and-ui}

自訂建置工具、編輯器及互動式島嶼（islands）可以直接使用底層的 AST 編譯器與 UI 原語，而無需透過命令列介面執行外部指令：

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

`projectTextRange(input, leaf, rendered, space, range)` 會在雙向之間（`'text'` → `'source'` 或 `'source'` → `'text'`）對應從零開始的半開區間 UTF-16 範圍（`LumenTextRange`），僅允許 CRLF/CR → LF 的換行符號正規化，並在位置遺失、文字經過轉換、邊界無效或邊界分割了 CRLF/代理對（surrogate pair）時回傳 `{ kind: 'unavailable', reason }`。

| 進入點 | 主要匯出 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## 參閱 {#see-also}

- [架構與驗證邊界](./architecture.md)
- [運作展示](./showcase.md)
- [使用案例](./use-cases.md)
- [本站建置](./this-site.md)
