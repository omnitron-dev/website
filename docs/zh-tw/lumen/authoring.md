---
id: "zh-tw/lumen/authoring"
slug: "/zh-tw/docs/lumen/authoring"
title: "使用 Lumen 撰寫文件"
description: "使用連結、分頁、可執行範例、數學公式與圖表來撰寫 Lumen 頁面。"
locale: "zh-tw"
canonicalId: "lumen/authoring"
canonicalSha256: "a65c2904cca05484"
---

# 使用 Lumen 撰寫文件 {#authoring-with-lumen}

讓文件以靜態 HTML 形式即具備實用價值，並在互動能幫助讀者檢視結果的位置加入島嶼元件。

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

開頭的斜線會使 `slug` 成為絕對網站路由。相對 slug 則會從文件目錄開始解析。`index.md` 會使用其父層路由。`id` 用於在語料庫與側邊欄中命名該文件，並與公開路由相互獨立。

當其他頁面或外部讀者依賴特定連結時，請使用明確的標題 ID。重複的自動生成標題會獲得唯一的數字後綴；重複的明確 ID 則會視為錯誤。

### Frontmatter 結構與存取投影 {#frontmatter-and-access}

`LumenFrontmatterSchema`（位於 `@omnitron-dev/lumen-ast`，硬性上限為
`MAX_DOCUMENT_BYTES` = `10 MiB` 與 `MAX_FRONTMATTER_BYTES` = `64 KiB`）
會驗證 `id`、`title`、`titleTemplate`（設為 `false` 可讓頁面選擇不套用網站的
`titleTemplate`）、`description`、`status`、`version`、`tags`、
`relations`（`dependsOn`、`proves`、`seeAlso`、`relatesTo`）、`access`
（`'public' | 'internal' | 'confidential'`）、`sidebar_position`、
`sidebar_label`、`paper`、`authors`、`abstract`、`keywords`、
`hide_table_of_contents`、`slug` 以及 `custom_edit_url`（搭配 `.passthrough()`，
讓諸如 `locale` 等額外鍵值能傳遞給語料庫載入器）。
`toHtmlSsr` 與 `toHtmlTree` **僅**在 frontmatter 中宣告了非空白的 `status` 時，
才會在 `<article class="lumen-doc">` 上輸出 `data-status` / `properties.dataStatus`
（否則會省略該屬性；可宣告 `status: draft` 並以 `article[data-status="draft"]`
作為選取器來設定草稿樣式）。當頁面省略 frontmatter 的 `title` 時，
Lumen 會從存取投影後的第一個**可見**標題推導其公開標題（若無則退回使用文件 ID，
確保受限制的標題絕不會外洩）。

存取投影使用 `defaultDocRoleHierarchy`（`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`）與 `defaultRoleGrants`
（`docs.read.public`、`docs.read.internal`、`docs.read.*`、`*`），若遇到無法識別的值，
則會採用 fail-closed 策略並回報 `FRONTMATTER_INVALID_ACCESS` 錯誤。您也可以使用
`access` / `data-access` 屬性來限制單一標題或區塊——限制標題會在匯出 HTML、
搜尋索引或 Markdown 之前，將其整個章節及巢狀子章節一併移除。

## 單一來源，多種讀者 {#one-source-multiple-readers}

Lumen 支援六種內建提示區塊類型（`ADMONITION_KINDS`：`note`、`tip`、
`warning`、`danger`、`info`、`caution`），使用 `:::<kind>{title="..."}` 語法：

:::note{title="保持契約可見"}
將狀態擁有權、前置條件、失敗行為與清理步驟放在範例旁邊。搜尋與代理匯出會看到相同的公開文件樹。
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

展開圖形下方的 **Diagram source** 即可查看其 Mermaid 輸入原始碼，這與瀏覽器實際算繪的輸入內容完全相同。

Mermaid 圖表使用真實的瀏覽器引擎，包含其 ELK 排版引擎。靜態 HTML 會保留可讀的圖表原始碼。
用戶端會註冊 `MermaidDiagram` 並在島嶼元件進入可視範圍時載入引擎；無效的圖表會顯示錯誤並保留其原始碼。
共用的輔助函式可從 `@omnitron-dev/lumen-ast/diagrams` 取得。SVG 算繪需要瀏覽器 DOM；
PDF 與 Markdown 匯出目前會保留圖表原始碼。若標籤包含標點符號，請將其置於引號內，
例如 `A["Infrastructure (Docker / bare-metal)"]`。Mermaid 跳脫碼使用 `#quot;` 或 `#40;`，
不加 HTML 的 `&` 前綴。在窄螢幕上，可水平捲動圖表或展開其原始碼。

## 檔案樹 {#file-trees}

使用內建的檔案樹區塊來呈現目錄結構。將檔案名稱放在行內程式碼中，
並使用一般 Markdown 撰寫說明。從 Lumen 0.4.8 起，包含子項目的資料夾會使用支援鍵盤操作的原生展開收合控制項，且預設為展開狀態。

:::filetree{title="my-service/"}
- `src/` — 應用程式原始碼
  - `main.ts` — 進入點
  - `modules/`
    - `users.module.ts` — 功能模組
- `package.json` — 相依套件與指令
:::

複製以下 Markdown 即可重現此目錄樹：

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

該區塊會算繪為靜態 HTML。巢狀清單、檔案名稱與註解在搜尋、Markdown 與 PDF 匯出中依然保持可讀；
檔案不會被偽裝成連結。這是一個 Lumen 建置指令。Prism ResearchEditor 會將其保留為不透明原始碼；
獨立的 ResearchDocument 閱讀器則會回報未知指令，而不會算繪成檔案樹。

## 選擇性 React 島嶼元件 {#selective-react-islands}

PDX 小工具會宣告字面值屬性。網站的用戶端進入點會向 `LumenShell` 註冊其 React 元件；共用的入口網站執行時期則會在宣告的觸發時機啟動該元件。

```jsx
<ApiExplorer hydrate="load" />
```

本網站的 [API 瀏覽器](../reference/api-index.mdx) 是一個由自動產生的公開匯出清單所支援的可運作島嶼元件。文件的其餘部分仍由伺服器端算繪，無須 JavaScript 即可閱讀。

支援的啟動觸發器包含 `load`、`idle`、`visible`、`interaction`，以及自訂 DOM
事件觸發器（`on<event>`，例如由 `setupEventTrigger` 支援的 `onopen-inspector`）。
屬性會透過 `@omnitron-dev/lumen-ast/islands` 跨越由 SSR 與瀏覽器共用的嚴格 JSON 邊界
（`MAX_ISLAND_PROPS_BYTES` = `256 KiB`，最多 `64` 層巢狀結構）。
不支援的值、循環參考與過大的屬性會明確失敗，而不會被靜默轉換為其他值。
任意的文件運算式並不是應用程式碼；請在受信任的用戶端進入點中匯入並註冊應用程式元件。

## 元件原始碼 {#component-source}

使用來自 `@omnitron-dev/lumen-ui/blocks` 的 `ComponentExample`，將受信任的 React 預覽與實作它的確切模組並列展示：

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="版本需求"}
`ComponentExample` 及其原生的 Source 展開控制項與 Reset 控制項自 Lumen 0.4.8 起提供。預覽錯誤隔離、漸進式語法突顯以及 `@omnitron-dev/lumen-ast/highlight` 進入點則需要 Lumen 0.4.9 或更新版本。
:::

Source 使用原生的展開收合控制項，在注水（hydration）前即可閱讀。Reset 會在維持原始碼開啟的狀態下重新掛載預覽；用戶端算繪錯誤會被限制在預覽區域內，因此 Source 與 Reset 依然可用。複製控制項會保留原始文字、註解與換行符號。[Prism 元件目錄](../frontend/prism/components.md) 也使用相同的外框設計。

當原始碼進入可視範圍時，`CodeBlock` 會加上淺色與深色語法配色。它使用瀏覽器安全的 `@omnitron-dev/lumen-ast/highlight` 進入點，該進入點會匯出 `highlightCode(code, language?, { signal? })` 與字面 Token 型別，並依需求載入所請求的語言文法。傳入 `AbortSignal` 可在多個呼叫端之間共用文法下載，同時在導覽或屬性變更取代該區塊時略過語法解析（`CodeBlock` 會自動傳入一個 effect 範圍的 signal）。TypeScript 編譯器與 Twoslash 不會被打包進用戶端套件中。未知語言會保持為純文字；若文法下載失敗，則會在完整原始碼旁顯示狀態訊息。

從 0.4.12 版起，語法配色不再受機器負載影響。語法解析採用確定性的輸入預算：最多 2,500 行（較大區塊僅處理前 400 行）、每行最多 2,048 個字元，總計最多 131,072 個字元。系統會在超出預算的第一行之前停止，並將該行及後續所有原始碼保留為單一純文字節點，精確保留 UTF-16 編碼單位與 `\n`/`\r\n`/`\r` 換行符號。複製功能始終會保留完整的原始碼與換行符號。`LumenShell` 的複製控制項控制器（`DocumentCode`）會在 `WeakMap` 中增量追蹤宿主擁有權（移除無關的 DOM 不會重新掃描程式碼區塊），在 `contenteditable="true"` 區域內隱藏複製控制項並在編輯模式結束時恢復顯示，且在 `<pre>` 被取代或移入 `.lumen-doc` 時妥善更新複製目標。

程式碼區塊也支援魔術行註解（位於 `@omnitron-dev/lumen-ast` 的
`parseCodeDirectives`）：可在 `//`、`#` 或 `/* */` 註解中使用
`[!code highlight]`、`[!code ++]`（diff 新增）、`[!code --]`（diff 移除）
與 `[!code focus]`。

## 檢視推導型別 {#inspect-inferred-types}

`typescript twoslash` 程式碼圍欄會向真實的 TypeScript 語言服務請求型別分析。脫字號（caret）指向前一行中的符號：

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上方的型別註釋是在本網站建置期間產生的，而非手寫的型別標籤。分析過程會在獨立的虛擬檔案中使用編譯器隨附的標準函式庫；它不會執行程式碼，也不會匯入本網站的工作區相依套件。

## 數學文件 {#mathematical-documents}

行內數學公式（例如 $E = mc^2$）與獨立顯示的方程式皆使用 KaTeX：

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

本網站的用戶端進入點匯入了 `@omnitron-dev/prism/components/research/styles.css`，因此 Vite 會將共用的數學樣式表及其字型與其他本機資源一同發佈，無須使用任何字型 CDN。

### 正式數學環境與智慧交互參照 {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` 支援十種正式數學環境類型
（`FORMAL_MATH_ENV_TYPES`：`axiom`、`definition`、`theorem`、`lemma`、
`proposition`、`corollary`、`proof`、`remark`、`example`、`hypothesis`），
並具備 `id`、`title`、`status`（`MATH_STATUS_VALUES`：`verified`、`draft`、
`axiom`、`deprecated`）、`dependsOn`、`proves`、`number`、`unnumbered`、
`of`/`for` 與 `access` 屬性。`MathNumberingEngine`、`resolveProofLink`、
`generateMathAnchor` 與 `QED_SYMBOL` 負責驅動跨文件的自動編號與證明連結。

行內的**智慧交互參照**（`@<domain>:<target>`，例如
`@thm:spectral-decomp` 或 `@api:CorpusGraph#resolveAnchor`）會由
`parseSmartRef` 與 `splitTextWithSmartRefs`（`SMART_REF_PATTERN`）解析，
並依據語料庫圖譜進行解析連結。

若要產生論文 PDF，請將 `pdf.paperSections` 設為所需的文件 ID 或來源路徑，然後執行：

```bash
lumen pdf --outDir papers
```

該指令會使用離線的 Typst 編譯器（來自 `@omnitron-dev/lumen-ast/typst` 的 `compileTypst(ast, options)`），為每個選取的公開文件寫入一份 PDF。`PdfOptions` / `TypstOptions` 可設定 `paperSize`（預設為 `'a4'`）、`title`、`author`、`date`、`lang`、`fonts`、`abstract`、自訂 `fontData`（最多 `16` 個檔案 / `32 MiB`）、`timeoutMs`（預設 `30_000`，上限 `120_000`）與 `signal`。內建的離線字型為 `NewCM10-*`、`NewCMMath-Regular.otf` 與 `DejaVuSansMono.ttf`；硬性限制將 Typst 原始碼上限設為 `2 MiB`、輸出的 PDF 上限設為 `64 MiB`、單一方程式上限設為 `32 KiB`，以及並行處理上限設為 `4` 個工作執行緒。必須指定輸出目錄；空的公開選取結果或未知的 `pdf.paperSections` 項目會在編譯前失敗。文件 ID 會決定該目錄內的 PDF 檔案名稱；絕對路徑與路徑遍歷都會被拒絕。不支援的數學指令會明確失敗。HTML 的 `katexMacros` 不會定義 PDF 巨集；圖表區塊在 PDF 輸出中會保留其原始碼。

使用 `lumen types --outDir generated` 可匯出公開文件 ID、路由與數學物件 ID 的 TypeScript 聯集型別。刻意留空的語料庫會產生 `never` 聯集型別。這兩個匯出指令都會拒絕解析錯誤，並透過 Lumen 已驗證的發佈器完整取代先前的產出結果。若編譯失敗，則會保留先前的輸出。請為每項匯出使用專用目錄，並與靜態網站的輸出目錄及其上層或子層目錄分開。

設定的來源目錄（預設為 `docs`）必須存在。該目錄可以為空，包含僅在 `pagesDir` 中有內容的網站亦同；而明確設定的頁面目錄也必須存在。遺失目錄會被視為錯誤，而非空的語料庫。

## 執行隔離範例 {#run-an-isolated-example}

這段 JavaScript 程式碼片段會在專用的瀏覽器 Worker 內運作，並採用無權限能力的 QuickJS 執行時期。它無法存取網路、DOM、檔案系統或主機憑證。編輯此程式碼片段只會變更這個本機範例，並不會呼叫任何 Omnitron 服務。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上方的編輯器會以這個 PDX 小工具中的字面 `code` 值作為初始內容：

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

執行初始運算式會產生 `[2, 4, 6]`。您可以更改乘數並再次執行，或重新載入頁面來重設運算式。若發生逾時或運算式無效，錯誤訊息會顯示在結果區域；後續執行時則會啟動全新的執行流程。

若應用程式需要嵌入自己的互動式 Playground，可使用 `@omnitron-dev/lumen-ui` 提供的 `NetronPlayground` 與 `executeSandboxedCode`（`mode: 'local' | 'server'`、`execute`、`timeoutMs`、`readOnly`、`snapshot`、`onExecute`）。

## 閱讀寬版內容 {#reading-wide-content}

程式碼、表格、圖表與 API 符號清單都會保留各自的原生捲動行為。內部捲軸維持細窄樣式，並在滑鼠懸停或鍵盤聚焦時顯示，且不會影響版面配置；觸控與高對比模式則會保留原生的捲軸顯示方式。使用 Tab 鍵可移動至程式碼區塊、表格或圖表，再以方向鍵捲動；檔案樹則使用現有的展開／收合控制項。即使沒有用戶端 JavaScript，靜態 HTML 依然可以正常使用。

在 Markdown 表格中，連字號分隔線用於標示欄位標頭。在分隔線尾端加上冒號可將數值欄位向右對齊，兩端都加上冒號則可置中對齊。本手冊已套用 Lumen 轉譯器修正，能在 HTML 與 PDF 中保留這些對齊設定，而其 Markdown 鏡像版本亦會保留原始的對齊方式。您可以在[套件清單](../reference/packages.md)中檢視該表格。

## 驗證結果 {#verify-the-result}

撰寫文件時請執行 `lumen check`，接著進行建置並檢查實際輸出結果。剖析器接受某個小工具，並不代表其註冊元件已正確載入；請務必在正式環境預覽中實際測試操作，並檢查鍵盤焦點、窄螢幕檢視區域以及兩種色彩主題的顯示效果。

## 程式化 AST 與 UI 進入點 {#programmatic-ast-and-ui}

自訂建置工具、編輯器與互動式孤島（interactive islands）可直接取用底層的 AST 編譯器與 UI 基本元件，而不必透過子行程呼叫 CLI：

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

`projectTextRange(input, leaf, rendered, space, range)` 可在兩個方向（`'text'` → `'source'` 或 `'source'` → `'text'`）之間對應以零為基底的半開 UTF-16 範圍（`LumenTextRange`）；它僅允許 CRLF/CR → LF 的換行正規化，並在位置資訊缺失、文字曾經過轉換、邊界無效，或邊界切分到 CRLF／代理對（surrogate pair）時，回傳 `{ kind: 'unavailable', reason }`。

| 進入點 | 主要匯出項目 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `htmlHeadTitles`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`，以及 AST 型別守衛（`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`） |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer`（在捲動時將鍵盤選取項目與 `aria-activedescendant` 限制在可見列範圍內）、`MermaidDiagram`、`NetronPlayground`、`executeSandboxedCode`、`getIslandComponent`、`getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## 延伸閱讀 {#see-also}

- [架構與驗證邊界](./architecture.md)
- [實際功能展示](./showcase.md)
- [使用案例](./use-cases.md)
- [本站的建置方式](./this-site.md)
