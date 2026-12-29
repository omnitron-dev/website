---
id: "zh-tw/lumen/authoring"
slug: "/zh-tw/docs/lumen/authoring"
title: "使用 Lumen 撰寫文件"
description: "撰寫包含連結、分頁、可執行範例、數學公式與圖表的 Lumen 頁面。"
locale: "zh-tw"
canonicalId: "lumen/authoring"
canonicalSha256: "afbb65a7e399406a"
---

# 使用 Lumen 撰寫文件 {#authoring-with-lumen}

讓文件以靜態 HTML 呈現時依然實用。僅在互動能幫助讀者檢視結果之處加入互動島嶼（island）。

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

開頭加上斜線會讓 `slug` 成為絕對站台路由。相對 slug 則會從文件所在目錄解析。`index.md` 會使用其上層路由。`id` 用於在語料庫與側邊欄中命名該文件，與公開路由相互獨立。

當其他頁面或外部讀者依賴某個連結時，請使用明確的標題 ID。重複的自動生成標題會加上唯一的數字後綴；重複的明確 ID 則會視為錯誤。

### Frontmatter 結構定義與存取投影 {#frontmatter-and-access}

`LumenFrontmatterSchema`（位於 `@omnitron-dev/lumen-ast`，硬性上限為
`MAX_DOCUMENT_BYTES` = `10 MiB` 與 `MAX_FRONTMATTER_BYTES` = `64 KiB`）
會驗證 `id`、`title`、`description`、`status`、`version`、`tags`、
`relations`（`dependsOn`、`proves`、`seeAlso`、`relatesTo`）、`access`
（`'public' | 'internal' | 'confidential'`）、`sidebar_position`、
`sidebar_label`、`paper`、`authors`、`abstract`、`keywords`、
`hide_table_of_contents`、`slug`、`custom_edit_url` 與 `locale`。

存取投影採用 `defaultDocRoleHierarchy`（`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`）與 `defaultRoleGrants`
（`docs.read.public`、`docs.read.internal`、`docs.read.*`、`*`），遇到無法識別的值時會採預設拒絕（fail-closed）策略並回報 `FRONTMATTER_INVALID_ACCESS`。您也可以透過 `access` / `data-access` 屬性限制個別標題或區塊——限制標題會在匯出 HTML、搜尋索引或 Markdown 之前，將其整個章節與巢狀子章節一併移除。

## 單一來源，多種閱讀媒介 {#one-source-multiple-readers}

Lumen 支援六種內建提示區塊類型（`ADMONITION_KINDS`：`note`、`tip`、
`warning`、`danger`、`info`、`caution`），語法為 `:::<kind>{title="..."}`：

:::note{title="保持契約清晰可見"}
在範例旁清楚說明狀態所有權、前置條件、失敗行為與清理步驟。搜尋功能與代理（agent）匯出內容看到的都是同一棵公開文件樹。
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

展開圖表下方的 **Diagram source**，即可檢視其 Mermaid 原始輸入，這正是瀏覽器所算繪的同一份輸入內容。

Mermaid 圖表使用真實的瀏覽器引擎，包含其 ELK 排版引擎。靜態 HTML 會保留可閱讀的圖表原始碼。用戶端會註冊 `MermaidDiagram`，並在該互動島嶼進入可視範圍時載入引擎；無效的圖表會顯示錯誤並保留其原始碼。共用的輔助工具可從 `@omnitron-dev/lumen-ast/diagrams` 取得。進行 SVG 算繪時需要瀏覽器 DOM；目前 PDF 與 Markdown 匯出會保留圖表原始碼。包含標點符號的標籤請加上引號，例如 `A["Infrastructure (Docker / bare-metal)"]`。Mermaid 跳脫碼使用 `#quot;` 或 `#40;`，不加 HTML 的 `&` 前綴。在窄螢幕上，請水平捲動圖表或展開其原始碼。

## 檔案樹狀結構 {#file-trees}

使用內建的檔案樹區塊來呈現目錄結構。請將檔案名稱放在行內程式碼中，說明文字則使用一般 Markdown。自 Lumen 0.4.8 起，包含子項目的資料夾會使用原生的鍵盤無障礙展開／收合控制項，且預設為展開狀態。

:::filetree{title="my-service/"}
- `src/` — 應用程式原始碼
  - `main.ts` — 進入點
  - `modules/`
    - `users.module.ts` — 功能模組
- `package.json` — 相依套件與指令
:::

複製這段 Markdown 即可重現該樹狀結構：

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

此區塊會算繪為靜態 HTML。巢狀清單、檔案名稱與註解在搜尋、Markdown 與 PDF 匯出結果中皆維持可讀；檔案並非偽裝的連結。這是 Lumen 的建置指令（directive）。Prism ResearchEditor 會將其保留為不透明原始碼（opaque source）；獨立的 ResearchDocument 閱讀器則會回報未知指令，而不會將其算繪為檔案樹。

## 選擇性 React 互動島嶼 {#selective-react-islands}

PDX 小工具會宣告字面值屬性（literal props）。站台的用戶端進入點會向 `LumenShell` 註冊其 React 元件；共用的 portal 執行時期則會在宣告的觸發條件發生時啟用它。

```jsx
<ApiExplorer hydrate="load" />
```

本站台的 [API 瀏覽器](../reference/api-index.mdx) 是一個實際運作中的互動島嶼，背後由自動產生的公開匯出清單支援。文件的其餘部分仍由伺服器端算繪，無需 JavaScript 即可閱讀。

支援的啟用觸發條件包括 `load`、`idle`、`visible`、`interaction`，以及自訂 DOM 事件觸發器（`on<event>`，例如 `onopen-inspector`，由 `setupEventTrigger` 支援）。
屬性會透過 `@omnitron-dev/lumen-ast/islands` 跨過 SSR 與瀏覽器共用的嚴格 JSON 邊界（`MAX_ISLAND_PROPS_BYTES` = `256 KiB`，最大巢狀層數為 `64` 層）。不支援的值、循環參考與超過大小上限的屬性皆會明確失敗，而不會被靜默轉換為其他值。文件中的任意運算式並非應用程式碼；請在受信任的用戶端進入點中匯入並註冊應用程式元件。

## 元件原始碼 {#component-source}

使用來自 `@omnitron-dev/lumen-ui/blocks` 的 `ComponentExample`，將受信任的 React 預覽與實作該元件的實際模組並排顯示：

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="版本需求"}
`ComponentExample`、其原生 Source 展開控制項與 Reset 控制項自 Lumen 0.4.8 起提供。預覽錯誤隔離、漸進式語法突顯以及 `@omnitron-dev/lumen-ast/highlight` 進入點則需要 Lumen 0.4.9 或更新版本。
:::

Source 使用原生的展開控制項，在水合（hydration）完成前依然可讀。Reset 會在保持原始碼展開的同時重新掛載預覽；用戶端算繪錯誤會被限制在預覽區域內，因此 Source 與 Reset 仍可正常使用。複製控制項會完整保留原始文字、註解與換行符號。[Prism 元件目錄](../frontend/prism/components.md) 也採用了這個相同的框架。

當程式碼區塊進入可視範圍時，`CodeBlock` 會套用淺色與深色語法配色。它使用瀏覽器安全的 `@omnitron-dev/lumen-ast/highlight` 進入點，該進入點會匯出 `highlightCode(code, language?, { signal? })` 與字面詞法權杖類型（literal token types），並按需載入所請求的語言文法。傳入 `AbortSignal` 可在多個呼叫端之間共用文法下載，並在頁面導覽或屬性變更取代該區塊時略過詞法分析（`CodeBlock` 會自動傳入一個 effect 範圍的訊號）。TypeScript 編譯器與 Twoslash 不會被打包進用戶端套件（bundle）。未知語言會維持純文字顯示；若文法下載失敗，則會在完整原始碼旁顯示狀態訊息。

自 0.4.12 版起，語法配色已不受機器負載影響。詞法分析採用決定性的輸入預算：最多 2,500 行（較大的區塊則處理前 400 行）、每行最多 2,048 個字元、總計最多 131,072 個字元。它會在超出預算的第一行之前停止，並將該行及其後所有原始碼保留為單一純文字節點，精確保留 UTF-16 字碼單元與 `\n`/`\r\n`/`\r` 換行字元。複製動作始終會保留完整的原始程式碼與換行字元。`LumenShell` 的複製控制項控制器（`DocumentCode`）會透過 `WeakMap` 以漸進方式追蹤宿主所有權（不相關的 DOM 移除不會觸發重新掃描程式碼區塊），在 `contenteditable="true"` 區域內隱藏複製控制項並在編輯模式結束時恢復顯示，且在 `<pre>` 被取代或移入 `.lumen-doc` 時能乾淨地更新複製目標。

程式碼區塊也支援魔術行註解（位於 `@omnitron-dev/lumen-ast` 的 `parseCodeDirectives`）：可在 `//`、`#` 或 `/* */` 註解中使用 `[!code highlight]`、`[!code ++]`（diff 新增）、`[!code --]`（diff 移除）以及 `[!code focus]`。

## 檢視推斷型別 {#inspect-inferred-types}

`typescript twoslash` 程式碼圍欄會向實際的 TypeScript 語言服務請求型別分析。脫字號（caret）指向前一行中的符號：

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

上方的標註是在本站台建置期間自動產生的，並非手寫的型別標籤。型別分析是在獨立的虛擬檔案中使用編譯器內建的標準函式庫進行的；它不會執行程式碼，也不會匯入本網站的工作區相依套件。

## 數學文件 {#mathematical-documents}

行內數學公式（例如 $E = mc^2$）與區塊方程式均使用 KaTeX：

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

本站台的用戶端進入點會匯入 `@omnitron-dev/prism/components/research/styles.css`，因此 Vite 會將共用的數學樣式表及其字型隨其他本機資源一同發布，無需依賴外部字型 CDN。

### 正式數學環境與智慧交互參照 {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` 支援十種正式數學環境類型（`FORMAL_MATH_ENV_TYPES`：`axiom`、`definition`、`theorem`、`lemma`、`proposition`、`corollary`、`proof`、`remark`、`example`、`hypothesis`），並支援 `id`、`title`、`status`（`MATH_STATUS_VALUES`：`verified`、`draft`、`axiom`、`deprecated`）、`dependsOn`、`proves`、`number`、`unnumbered`、`of`/`for` 與 `access` 等屬性。`MathNumberingEngine`、`resolveProofLink`、`generateMathAnchor` 與 `QED_SYMBOL` 負責驅動跨文件的自動編號與證明連結。

行內的**智慧交互參照**（`@<domain>:<target>`，例如 `@thm:spectral-decomp` 或 `@api:CorpusGraph#resolveAnchor`）會由 `parseSmartRef` 與 `splitTextWithSmartRefs`（`SMART_REF_PATTERN`）進行剖析，並針對語料庫圖譜（corpus graph）進行解析。

若要編排論文，請將 `pdf.paperSections` 設為所需的文件 ID 或來源路徑，接著執行：

```bash
lumen pdf --outDir papers
```

此指令會使用離線的 Typst 編譯器（來自 `@omnitron-dev/lumen-ast/typst` 的 `compileTypst(ast, options)`），為每個選取的公開文件產出一份 PDF。`PdfOptions` / `TypstOptions` 可設定 `paperSize`（預設 `'a4'`）、`title`、`author`、`date`、`lang`、`fonts`、`abstract`、自訂 `fontData`（最多 `16` 個檔案 / `32 MiB`）、`timeoutMs`（預設 `30_000`，上限 `120_000`）以及 `signal`。隨附的離線字型為 `NewCM10-*`、`NewCMMath-Regular.otf` 與 `DejaVuSansMono.ttf`；硬性限制將 Typst 原始碼上限設為 `2 MiB`、產出的 PDF 上限設為 `64 MiB`、單一方程式上限為 `32 KiB`，並行數上限為 `4` 個工作程序。輸出目錄為必填項目；若公開選取結果為空或包含未知的 `pdf.paperSections` 項目，會在編譯前直接失敗。該目錄內的 PDF 檔案名稱由文件 ID 決定；絕對路徑與路徑遍歷（traversal）皆會被拒絕。不支援的數學指令會明確失敗。HTML 的 `katexMacros` 不會定義 PDF 巨集；圖表區塊在 PDF 輸出中會保留其原始碼。

使用 `lumen types --outDir generated` 可匯出公開文件 ID、路由與數學物件 ID 的 TypeScript 聯集型別（union）。刻意為空的語料庫會產生 `never` 聯集。這兩個匯出指令皆會拒絕剖析錯誤，並透過 Lumen 經驗證的發布器完整取代前一次產生的結果。編譯失敗時會保留先前的輸出。請為每次匯出使用專用目錄，並與靜態站台的輸出目錄及其上層或下層目錄分開。

設定的來源目錄（預設為 `docs`）必須存在。它可以是空的，包含僅在 `pagesDir` 中有內容的站台；明確設定的頁面目錄也必須存在。缺少目錄會視為錯誤，而非空語料庫。

## 執行隔離範例 {#run-an-isolated-example}

這段 JavaScript 程式碼片段會在一個專屬的瀏覽器 worker 中執行，並使用無權限（capability-free）的 QuickJS 執行時期。它無法存取網路、DOM、檔案系統或主機憑證。編輯此程式碼片段僅會變更這個本機範例，不會呼叫任何 Omnitron 服務。

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

上方的編輯器會以來自此 PDX 小工具的字面 `code` 值作為起始內容：

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

執行初始運算式會產生 `[2, 4, 6]`。變更乘數後可再次執行。重新載入頁面即可重設運算式。逾時或無效的運算式會顯示在結果區域中；後續執行時會重新啟動一次全新的執行環境。

需要嵌入自訂互動式演練場（playground）的應用程式，可以使用 `@omnitron-dev/lumen-ui` 提供的 `NetronPlayground` 與 `executeSandboxedCode`（`mode: 'local' | 'server'`、`execute`、`timeoutMs`、`readOnly`、`snapshot`、`onExecute`）。

## 閱讀寬幅內容 {#reading-wide-content}

程式碼、表格、圖表與 API 符號清單都會保留各自的原生捲動行為。內部捲軸維持細長樣式，並在滑鼠懸停或鍵盤聚焦時顯示，而不會改變版面配置。觸控與高對比模式會保留原生可見性。使用 Tab 鍵可移動到程式碼區塊、表格或圖表，再以方向鍵進行捲動；檔案樹則使用既有的展開／收合控制項。即使沒有用戶端 JavaScript，靜態 HTML 依然可以正常使用。

在 Markdown 表格中，連字號列會標記出欄位標頭。在連字號尾端加上冒號可將數值欄向右對齊，或在兩端都加上冒號以置中對齊。本手冊已包含 Lumen 算繪器修正，可在 HTML 與 PDF 中保留這些對齊設定。其 Markdown 鏡像版本亦保留原始對齊方式。您可以在[套件清單](../reference/packages.md)中檢視該表格。

## 驗證結果 {#verify-the-result}

編寫期間請執行 `lumen check`，接著建置並檢查實際輸出結果。剖析器接受某個小工具並不代表其已註冊元件已經成功載入；請務必在正式環境預覽中實際操作測試。檢查鍵盤聚焦、窄視埠以及兩種色彩佈景主題的顯示效果。

## 程式化 AST 與 UI 進入點 {#programmatic-ast-and-ui}

自訂建置工具、編輯器與互動式島嶼（islands）可以直接使用底層的 AST 編譯器與 UI 原生元件，而無須透過命令列呼叫 CLI：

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

`projectTextRange(input, leaf, rendered, space, range)` 會在雙向（`'text'` → `'source'` 或 `'source'` → `'text'`）之間對應從零開始的半開區間 UTF-16 範圍（`LumenTextRange`），僅允許 CRLF/CR → LF 換行符號正規化，並在缺少位置資訊、文字已遭轉換、邊界無效或邊界切分到 CRLF／代理對時回傳 `{ kind: 'unavailable', reason }`。

| 進入點 | 主要匯出項目 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## 延伸閱讀 {#see-also}

- [架構與驗證邊界](./architecture.md)
- [實際運作展示](./showcase.md)
- [使用案例](./use-cases.md)
- [本網站的建置方式](./this-site.md)
