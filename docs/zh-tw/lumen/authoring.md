---
id: "zh-tw/lumen/authoring"
slug: "/zh-tw/docs/lumen/authoring"
title: "使用 Lumen 撰寫文件"
description: "撰寫包含連結、分頁、可執行範例、數學公式與圖表的 Lumen 頁面。"
locale: "zh-tw"
canonicalId: "lumen/authoring"
canonicalSha256: "29e39ba6d4d8916a"
---

# 使用 Lumen 撰寫文件 {#authoring-with-lumen}

讓文件作為靜態 HTML 依然保持實用。僅在互動有助於讀者檢視結果時，才加入互動島（island）。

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

開頭的斜線會將 `slug` 設為網站的絕對路由。相對路徑的 `slug` 則會從文件所在目錄解析。`index.md` 會使用其上層路由。`id` 用於在語料庫與側邊欄中命名該文件；它與公開路由彼此獨立。

當其他頁面或外部讀者依賴某個連結時，請使用明確的標題 ID。重複的自動產生標題會加上唯一的數字後綴；重複的明確 ID 則會視為錯誤。

### Frontmatter 結構描述與存取權限投影 {#frontmatter-and-access}

`LumenFrontmatterSchema`（`@omnitron-dev/lumen-ast`，硬性上限為
`MAX_DOCUMENT_BYTES` = `10 MiB` 與 `MAX_FRONTMATTER_BYTES` = `64 KiB`）
會驗證 `id`、`title`、`description`、`status`、`version`、`tags`、
`relations`（`dependsOn`、`proves`、`seeAlso`、`relatesTo`）、`access`
（`'public' | 'internal' | 'confidential'`）、`sidebar_position`、
`sidebar_label`、`paper`、`authors`、`abstract`、`keywords`、
`hide_table_of_contents`、`slug` 與 `custom_edit_url`（搭配 `.passthrough()`，
可將 `locale` 等額外鍵值傳遞給語料庫載入器）。

存取權限投影採用 `defaultDocRoleHierarchy`（`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`）與 `defaultRoleGrants`
（`docs.read.public`、`docs.read.internal`、`docs.read.*`、`*`），若遇到無法辨識的值，
會以 `FRONTMATTER_INVALID_ACCESS` 失敗關閉（fail-closed）。你也可以透過
`access` / `data-access` 屬性限制單一標題或區塊——限制標題會在匯出 HTML、
搜尋索引或 Markdown 之前，將其整個章節與巢狀子章節一併移除。

## 單一來源，多重讀者 {#one-source-multiple-readers}

Lumen 支援六種內建提示區塊種類（`ADMONITION_KINDS`：`note`、`tip`、
`warning`、`danger`、`info`、`caution`），並使用 `:::<kind>{title="..."}` 語法：

:::note{title="讓合約保持清晰可見"}
請在範例旁說明狀態擁有權、前置條件、失敗行為與清理步驟。搜尋與代理程式匯出所見的都是同一份公開文件樹。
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

打開圖表下方的 **Diagram source**（圖表原始碼）即可查看其 Mermaid 輸入內容。這與瀏覽器實際算繪的輸入完全相同。

Mermaid 圖表使用真實的瀏覽器引擎，包含其 ELK 排版佈局。靜態 HTML
會保留可閱讀的圖表原始碼。用戶端會註冊 `MermaidDiagram`，並在該互動島
進入可視範圍時載入引擎；無效的圖表會顯示錯誤訊息並保留其原始碼。共用的
輔助工具可從 `@omnitron-dev/lumen-ast/diagrams` 取得。SVG 算繪需要瀏覽器 DOM；
PDF 與 Markdown 匯出目前會保留圖表原始碼。含有標點符號的標籤請加上引號，例如
`A["Infrastructure (Docker / bare-metal)"]`。Mermaid 跳脫字元碼使用 `#quot;` 或 `#40;`，不需要 HTML 的 `&` 前綴。在較窄的螢幕上，可水平捲動圖表或展開其原始碼。

## 檔案樹狀結構 {#file-trees}

使用內建的檔案樹區塊來呈現目錄結構。請將檔案名稱放在行內程式碼中，並以一般
Markdown 撰寫說明。自 Lumen 0.4.8 起，含有子項目的資料夾會使用支援鍵盤無障礙操作的原生展開收合控制項，並預設為展開狀態。

:::filetree{title="my-service/"}
- `src/` — 應用程式原始碼
  - `main.ts` — 進入點
  - `modules/`
    - `users.module.ts` — 功能模組
- `package.json` — 相依套件與指令
:::

複製以下 Markdown 即可重現此樹狀結構：

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

此區塊會算繪為靜態 HTML。巢狀清單、檔案名稱與註解在搜尋、Markdown 與
PDF 匯出中皆可閱讀；檔案不會被假裝成連結。這是一個 Lumen 建置指令。
Prism ResearchEditor 會將其保留為不透明原始碼；獨立的 ResearchDocument
閱讀器則會回報未知指令，而不會算繪為檔案樹。

## 選擇性 React 互動島 {#selective-react-islands}

PDX 小工具會宣告字面屬性（literal props）。網站的用戶端進入點會向 `LumenShell` 註冊對應的 React 元件；共用的入口執行時期則會在宣告的觸發條件成立時啟用該元件。

```jsx
<ApiExplorer hydrate="load" />
```

本網站的 [API explorer](../reference/api-index.mdx) 即是一個運作中的互動島，由自動產生的公開匯出清單提供資料。文件的其餘部分仍採伺服器端算繪，無需 JavaScript 即可閱讀。

支援的啟用觸發條件包括 `load`、`idle`、`visible`、`interaction`，以及自訂
DOM 事件觸發器（`on<event>`，例如 `onopen-inspector`，底層由
`setupEventTrigger` 支援）。
屬性會透過 `@omnitron-dev/lumen-ast/islands` 跨越 SSR 與瀏覽器共用的嚴格
JSON 邊界（`MAX_ISLAND_PROPS_BYTES` = `256 KiB`，最大巢狀層數 `64` 層）。
不支援的值、循環參照與過大的屬性都會明確失敗，不會靜默轉換為其他值。
任意的文件運算式並不是應用程式程式碼。請在受信任的用戶端進入點中匯入並註冊應用程式元件。

## 元件原始碼 {#component-source}

使用 `@omnitron-dev/lumen-ui/blocks` 中的 `ComponentExample`，將受信任的 React 預覽置於其實作模組旁：

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="版本需求"}
`ComponentExample`、原生的 Source 展開控制項與 Reset 按鈕自 Lumen 0.4.8 起提供。預覽錯誤隔離、漸進式語法高亮以及 `@omnitron-dev/lumen-ast/highlight` 進入點則需要 Lumen 0.4.9 或更新版本。
:::

Source 使用原生的展開收合控制項，在注水（hydration）前即可閱讀。Reset 會重新掛載預覽並維持原始碼開啟；用戶端算繪錯誤會被限制在預覽區域內，因此 Source 與 Reset 仍可正常使用。複製控制項會保留原始文字、註解與換行。[Prism 目錄](../frontend/prism/components.md) 也使用相同的外框。

`CodeBlock` 會在原始碼進入可視範圍時加上淺色與深色語法配色。它使用瀏覽器安全的 `@omnitron-dev/lumen-ast/highlight` 進入點，該進入點匯出 `highlightCode(code, language?, { signal? })` 與字面權杖型別，並依需求載入對應的語言文法。傳入 `AbortSignal` 可在多個呼叫端之間共用文法下載，同時在導覽切換或屬性變更取代該區塊時跳過權杖化（`CodeBlock` 會自動傳入依附於 effect 生命週期的訊號）。TypeScript 編譯器與 Twoslash 不會被打包進用戶端套件中。未知的語言會保持純文字顯示；若文法下載失敗，則會在完整原始碼旁顯示狀態訊息。

自 0.4.12 起，語法配色不再受機器負載影響。權杖化採用決定性的輸入預算：最多 2,500 行（較大的區塊僅處理前 400 行）、每行最多 2,048 個字元，以及總計 131,072 個字元。系統會在超過預算的第一行之前停止，並將該行及後續所有原始碼保留為單一純文字節點，精確保留 UTF-16 編碼單元與 `\n`/`\r\n`/`\r` 換行符號。複製功能永遠會保留完整的原始碼與換行符號。`LumenShell` 的複製控制管理員（`DocumentCode`）會以 `WeakMap` 遞增追蹤宿主擁有權（不相關的 DOM 移除不會重新掃描程式碼區塊），在 `contenteditable="true"` 區域內隱藏複製控制項並於編輯模式結束時恢復，且當 `<pre>` 被替換或移入 `.lumen-doc` 時能乾淨地更新複製目標。

程式碼區塊也支援魔術行註解（位於 `@omnitron-dev/lumen-ast` 的
`parseCodeDirectives`）：可使用 `//`、`#` 或 `/* */` 註解撰寫
`[!code highlight]`、`[!code ++]`（差異新增）、`[!code --]`（差異移除）與
`[!code focus]`。

## 檢視推論型別 {#inspect-inferred-types}

使用 `typescript twoslash` 程式碼圍欄可向實際的 TypeScript 語言服務請求分析。插入符號（caret）會指向前一行的符號：

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上方的型別註釋是在本網站建置期間產生的，而非手寫的型別標籤。分析過程會在獨立的虛擬檔案中使用編譯器內建的標準函式庫；不會執行程式碼，也不會匯入本網站的工作區相依套件。

## 數學文件 {#mathematical-documents}

行內數學公式（例如 $E = mc^2$）與獨立顯示的方程式皆使用 KaTeX：

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

本網站的用戶端進入點會匯入 `@omnitron-dev/prism/components/research/styles.css`，因此 Vite 會將共用的數學樣式表與其字型連同其他本地資產一併發佈，無需使用字型 CDN。

### 正式數學環境與智慧交互參照 {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` 支援十種正式數學環境型別
（`FORMAL_MATH_ENV_TYPES`：`axiom`、`definition`、`theorem`、`lemma`、
`proposition`、`corollary`、`proof`、`remark`、`example`、`hypothesis`），並具備屬性
`id`、`title`、`status`（`MATH_STATUS_VALUES`：`verified`、`draft`、
`axiom`、`deprecated`）、`dependsOn`、`proves`、`number`、`unnumbered`、
`of`/`for` 與 `access`。`MathNumberingEngine`、`resolveProofLink`、
`generateMathAnchor` 與 `QED_SYMBOL` 負責驅動跨文件的自動編號與證明連結。

行內**智慧交互參照**（`@<domain>:<target>`，例如
`@thm:spectral-decomp` 或 `@api:CorpusGraph#resolveAnchor`）由
`parseSmartRef` 與 `splitTextWithSmartRefs`（`SMART_REF_PATTERN`）解析，並依據
語料庫圖譜進行參照解析。

若要輸出論文，請將 `pdf.paperSections` 設為所需的文章 ID 或來源路徑，然後執行：

```bash
lumen pdf --outDir papers
```

此指令會使用離線的 Typst 編譯器（`@omnitron-dev/lumen-ast/typst` 中的 `compileTypst(ast, options)`），為每個選定的公開文件寫出一份 PDF。`PdfOptions` / `TypstOptions` 可設定 `paperSize`（預設為 `'a4'`）、`title`、`author`、`date`、`lang`、`fonts`、`abstract`、自訂 `fontData`（最多 `16` 個檔案 / `32 MiB`）、`timeoutMs`（預設 `30_000`，上限 `120_000`）與 `signal`。內建的離線字型為 `NewCM10-*`、`NewCMMath-Regular.otf` 與 `DejaVuSansMono.ttf`；硬性限制將 Typst 原始碼上限設為 `2 MiB`、產生的 PDF 上限為 `64 MiB`、單一方程式上限為 `32 KiB`，並行數上限為 `4` 個工作程序。必須指定輸出目錄；若公開文件選取結果為空，或 `pdf.paperSections` 包含未知項目，將會在編譯前即失敗。PDF 檔案名稱會由該目錄下的文件 ID 決定；絕對路徑與路徑遍歷都會被拒絕。不支援的數學指令會明確失敗。HTML 的 `katexMacros` 不會定義 PDF 巨集；圖表區塊在 PDF 輸出中會保留其原始碼。

使用 `lumen types --outDir generated` 可匯出公開文件 ID、路由與數學物件 ID 的 TypeScript 聯集型別。刻意為空的語料庫會產生 `never` 聯集。這兩個匯出指令都會拒絕剖析錯誤，並透過 Lumen 的已驗證發佈器取代先前完整產生的結果。若編譯失敗，會保留先前的輸出。請為每次匯出使用獨立的目錄，與靜態網站的輸出目錄及其上層或子層目錄分開。

設定的來源目錄（預設為 `docs`）必須存在。該目錄可以為空，包括僅在 `pagesDir` 中含有內容的網站；若明確設定了頁面目錄，該目錄也必須存在。缺少目錄會視為錯誤，而非空語料庫。

## 執行隔離範例 {#run-an-isolated-example}

這段 JavaScript 程式碼片段會在具備無權能（capability-free）QuickJS 執行時期的專屬瀏覽器 Worker 中執行。它沒有網路、DOM、檔案系統或主機憑證權限。編輯此片段只會影響這個本機範例，不會呼叫任何 Omnitron 服務。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上方的編輯器初始內容來自這個 PDX 小工具的字面 `code` 值：

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

執行初始運算式會產生 `[2, 4, 6]`。修改乘數後再執行一次。重新載入頁面即可重設運算式。逾時或無效的運算式會顯示在結果區域；下一次執行則會開啟全新的執行階段。

需要嵌入專屬互動演練場的應用程式，可使用來自 `@omnitron-dev/lumen-ui` 的 `NetronPlayground`
與 `executeSandboxedCode`（`mode: 'local' | 'server'`、
`execute`、`timeoutMs`、`readOnly`、`snapshot`、`onExecute`）。

## 閱讀寬版內容 {#reading-wide-content}

程式碼、表格、圖表與 API 符號清單都會保留各自的原生捲動。
內部捲軸會保持細窄，僅在滑鼠懸停或鍵盤聚焦時顯示，而不會
改變版面配置。觸控與高對比模式則會保留原生顯示方式。
使用 Tab 鍵移動到程式碼區塊、表格或圖表，再以方向鍵捲動；檔案
樹則使用其既有的展開與收合控制項。靜態 HTML 在沒有用戶端 JavaScript 的情況下仍可正常使用。

在 Markdown 表格中，連字號那一行用來標記欄位標題。在右側加上冒號可讓數值欄位靠右對齊，兩端都加上冒號則可置中對齊。本手冊已包含 Lumen 算繪器的修正，能在 HTML 與 PDF 中保留這些對齊設定。其 Markdown 鏡像檔也會保留原始的對齊方式。你可以在[套件清單](../reference/packages.md)中檢視該表格。

## 驗證結果 {#verify-the-result}

撰寫文件時請執行 `lumen check`，接著建置並檢視實際輸出。剖析器接受某個小工具並不代表其註冊的元件已成功載入；請務必在正式環境預覽中實際操作測試。同時檢查鍵盤焦點、窄版檢視埠與兩種色彩主題。

## 程式化 AST 與 UI 進入點 {#programmatic-ast-and-ui}

自訂建置工具、編輯器與互動式島嶼（island）可以直接取用底層的
AST 編譯器與 UI 基本元件，而不必透過外部呼叫 CLI：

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

`projectTextRange(input, leaf, rendered, space, range)` 會在兩個方向（`'text'` → `'source'` 或 `'source'` → `'text'`）之間對映以零為起點的半開區間 UTF-16 範圍（`LumenTextRange`），僅允許 CRLF/CR → LF 的換行正規化；每當位置資訊遺失、文字曾被轉換、邊界無效或邊界切分到 CRLF／代理對（surrogate pair）時，便會回傳 `{ kind: 'unavailable', reason }`。

| 進入點 | 主要匯出 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`、`parseDocumentSync`、`parseSafeFrontmatter`、`toHtmlSsr`、`toHtmlTree`、`toCleanMarkdown`、`toTypst`、`projectTextRange`、`projectDocumentAccess`、`buildTableOfContents`、`computeTocFromNodes`、`slugifyHeading`、`validateFrontmatter`、`createDocumentAccessPredicate`、`renderKaTeX`、`parseTwoslashAnnotations`、`renderCodeBlockHtml`、`sanitizeUrl`、`sanitizeTypstPaperSize`、`escapeTypst`、`LumenMacroRegistry`、`LumenHighlighter`、`getShikiHighlighter`、`defaultHighlighter`，以及 AST 型別守衛（`isHeading`、`isParagraph`、`isText`、`isCodeBlock`、`isAdmonition`、`isTabs`、`isJsxWidget`、`isMathInline`、`isMathBlock`、`isMathEnvironment`、`isDiagram`、`isSmartRef`、`isFormalMathEnv`） |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`、`PLAYGROUND_LIMITS`（`codeBytes: 65_536`、`resultBytes: 65_536`、`memoryBytes: 16 MiB`、`timeoutMs: 1850`、`maxTimeoutMs: 5000`） |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`、`PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`、`parseIslandProps`、`parseHydrationTrigger`、`MAX_ISLAND_PROPS_BYTES`、`HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`、`renderDiagramHtml`、`renderDiagramSvg`、`DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`、`tokenizeCode`、`getCodeTokenizer`、`resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer`、`MermaidDiagram`、`NetronPlayground`、`executeSandboxedCode`、`getIslandComponent`、`getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`、`CodeBlock`、`ArticleCover`、`ArticleFeed`、`BacklinksSection`、`HoverReferenceCard`、`MathTheoremBlock`、`PageAgentActions`、`orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`、`LumenContext`、`useLumen`、`useLumenLocale`、`PortalIslandHost`、`PortalIslandManager`、`setupTrigger`、`setupLoadTrigger`、`setupIdleTrigger`、`setupVisibleTrigger`、`setupInteractionTrigger`、`setupEventTrigger` |


## 延伸閱讀 {#see-also}

- [架構與驗證邊界](./architecture.md)
- [運作範例展示](./showcase.md)
- [使用案例](./use-cases.md)
- [本網站的建置](./this-site.md)
