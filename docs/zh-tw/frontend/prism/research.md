---
sidebar_position: 12
id: "zh-tw/frontend/prism/research"
slug: "/zh-tw/docs/frontend/prism/research"
title: "研究工作區"
description: "採用共用 MUI 主題的科學文件、區塊編輯器與具型別知識圖譜。"
locale: "zh-tw"
canonicalId: "frontend/prism/research"
canonicalSha256: "b50b74936782df5c"
---

# 研究工作區 {#research-workspaces}

Prism 為研究型應用程式提供可獨立組合的元件：

| 元件 | 匯入路徑 | 職責 |
| --- | --- | --- |
| `ResearchDocument`、`ResearchArticle`、`ResearchComparison`、`ResearchDiagram` | `@omnitron-dev/prism/components/research` | 算繪 Markdown、方程式、獨立 Mermaid 圖表（`embeddedMedia="text"` 嚴格文字流程圖允許清單）、具索引的多頁文章、分頁比較檢視（支援受控／非受控變更導覽與 `renderChangeActions`），以及精確對應原始碼的引文（`createResearchArticle`、`createResearchQuoteMapper`） |
| `ResearchEditor`、`CollaborativeResearchEditor`、`MathInput` | `@omnitron-dev/prism/components/research-editor` | 編輯科學區塊、表格與視覺化 LaTeX 方程式，並支援即時 Netron 協作（`ResearchCollaboration`、`createNetronResearchTransport`）、持久離線草稿（`openResearchDraft`、`listResearchDrafts`）、修訂歷史、錨點討論與修改建議 |
| `ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | 設計條件式多階段審查路線（`createResearchRoute`、`researchRouteError`）、檢視審查分析與趨勢（`exportReviewOverview`、`researchReviewMetrics`），以及管理個人收件匣通知 |
| `KnowledgeGraph`、`useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | 檢視實體、具型別關聯與巢狀鄰域，並提供保留焦點的導覽與受限連接埠 |

請為每個元件匯入對應的 `styles.css` 子路徑，並在應用程式的 Prism 主題下進行算繪。按鈕、搜尋欄位、插入對話框與區塊選單皆使用 MUI，因此應用程式的元件覆寫與語系設定也會套用至工作區內部。

`parseResearchMarkdown` 無需載入方程式算繪器即可辨識行內與區塊方程式。當算繪的文件宣告了明確的 `{#id}` 標題錨點、具命名空間的 `#fragment` 連結，以及 Docusaurus 風格的提示框（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、透過外層額外冒號實現的巢狀提示框、在扁平化前套用深度限制的字面未配對起始標記、程式碼／數學／原始 HTML 內保持完整的圍欄，以及緊接在完整 HTML 註解或簡單配對 `<div>` 之後的提示框；複雜的 HTML 區塊則需要空行；預設的 `'research'` 設定檔會以字面方式處理標題）時，請將 `sourceProfile="docusaurus"` 傳遞給 `ResearchDocument` 或 `parseResearchMarkdown`。閱讀器與編輯器透過 Prism 宣告的 KaTeX 相依套件進行算繪；Markdown 語彙分析器隨 Prism 一同提供，使用端無需覆寫第二個算繪器版本。圖表會以不超過其原始寬度置中顯示，並在窄螢幕上先縮放至 75%，超過後才出現水平捲動；自訂算繪器可透過 `@omnitron-dev/prism/components/doc-layout` 提供的 `diagramMediaStyle(viewBox, fit)` 與 `useDiagramFontRevision(fontFamily)` 共用相同的尺寸調整行為。

## 單一視覺系統 {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh-tw" />

色彩來自 `theme.palette`；編輯器與圖譜的圓角半徑來自 `theme.shape.borderRadius`。請透過 [Prism 主題](./theme.md) 覆寫這些設定，而非加入全域的 `button` 或 `input` CSS。科學元件亦公開兩個可繼承的 CSS 變數：

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

第一個變數控制結構邊界；第二個變數控制鍵盤焦點與編輯器的插入指示線。選取狀態僅會變更色彩，不會移動版面配置。React Flow 節點、控制項、邊線與可搜尋索引皆會繼承相同的調色盤。原生畫布控制項仍限定於圖譜範圍內。

`className` 與 `sx` 支援針對個別執行個體進行樣式組合。圖譜與編輯器的標籤皆可設定；傳遞 `labels` 物件即可在地化其控制項。圖譜的 `renderDetails` 插槽可容納應用程式專屬的修訂與驗證資訊，而無需將 Prism 耦合至該應用程式的後端。

## 保持文件與知識語意分離 {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh-tw" />

`ResearchEditor` 接受 `initialSource`。其 `onChange` 回呼會傳遞 `ResearchSnapshot`；呼叫 `getSource()` 即可取得確切的目前原始碼。命令式的 `ResearchEditorHandle.getSnapshot()` 會讀取相同的狀態，包含最後一次傳遞的交易。若 ProseMirror 篩選器拒絕了文件、區塊原始碼或連結編輯交易，編輯器會觸發 `source_rejected`，並保持編輯對話框開啟且完整保留使用者的輸入。載入不同版本時請更換 React key，或在替換前明確協調現有的草稿。`readOnly` 會直接在 contenteditable 編輯表面本身停用編輯功能。

已註冊的科學小工具使用明確的型別／版本項目。文件本身無法授權新的可執行小工具。未受支援的原始碼區塊會保持保留狀態，變更宿主的小工具登錄檔也不會捨棄草稿。

`KnowledgeGraph` 接收具備穩定實體與關聯識別的 `KnowledgeGraphData`。關聯具有有序的輸入／輸出連接埠，不會被扁平化為任意的成對邊線。此元件會在投影前驗證參考，並使用 `visibleBudget` 限制顯示的鄰域範圍，同時明確統計被省略的關聯。拖曳僅會透過 `onLayoutChange` 變更視覺座標，不會改變知識關聯本身。

邊線角色會一起量測與放置，使標籤方塊互不重疊並避開節點邊界。虛線引導線會保留與位移標籤之間的關聯；重複的角色絕不會被合併。`edgeLabelGap` 與 `edgeLabelMaxWidth` 用於設定間距與換行寬度。適應檢視會包含標籤的涵蓋範圍。點擊連線會選取該關聯；拖曳仍僅變更座標。展開圖譜時會開啟全螢幕對話框，其無障礙名稱來自可見的圖譜標題（`labels.title`），而按下 Escape 或收合按鈕會將鍵盤焦點還原至行內的展開按鈕（`labels.expand`／`labels.collapse`）。

宿主端負責持久化儲存、權限、修訂版本選取與證明檢查。視覺選取項目或已算繪的方程式並非證明憑證。請由宿主端透過 `renderDetails` 與一般的 Prism 元件提供已驗證狀態與診斷資訊。

## 就地編輯方程式 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh-tw" />

行內與展示型方程式皆會在文件內部直接開啟。點擊方程式，或使用方向鍵進入相鄰的行內方程式即可開始編輯。按下 `Ctrl/Command + Shift + M` 可插入行內方程式。按下 `Escape` 或 `Enter` 可返回文件；`Shift + Enter` 仍保留給 MathLive 使用。在邊界處使用方向鍵可移出公式。若展示型方程式沒有可到達的相鄰文字，離開時會自動建立一個可編輯的段落。公式的編輯（包含來自 LaTeX 原始碼欄位的編輯）皆會納入文件的復原／重做歷史紀錄。

```tsx
<ResearchEditor
  initialSource={source}
  onChange={(snapshot) => saveDraft(snapshot.getSource())}
  math={{
    locale: 'en',
    maxLength: 16_384,
    labels: { field: 'Equation', done: 'Return to document' },
    options: { mathVirtualKeyboardPolicy: 'manual' },
  }}
/>
```

`math.labels` 用於在地化宿主控制項；`math.locale` 則選擇 MathLive 的語系。MathLive 使用文件層級的共用語系與虛擬鍵盤，同一頁面上的編輯器應共用應用程式的語系設定。宿主端可透過 `math.options` 設定巨集、行內捷徑與按鍵繫結。這些屬於初始的受信任設定：若要替換它們請重新掛載輸入元件。匯入的文件文字絕不會提供可執行的組態。

`MathInput` 亦可獨立使用。傳入受控的 `value` 與 `onChange`；若回傳 `false` 將會同步拒絕該次編輯。`onExit` 會將焦點交還給宿主端，而 `onHistory` 則將復原／重做委派給其交易歷史紀錄。`readOnly`、標籤與值皆保持反應式更新。草稿儲存與衝突解決由宿主端負責。

視覺化編輯引擎為 [MathLive](https://mathlive.io/mathfield/guides/integration/)，會在首次編輯時載入。字型已內建於本地套件中；此元件不會載入 CDN 資產、音效檔案或運算引擎。MUI 控制項與鍵盤色彩皆會繼承 Prism 主題。淨化器會保留數學排版、可編輯輸入接收器與本地 SVG 圖示，同時移除主動式標記與外部資源參考。若視覺引擎載入失敗，LaTeX 原始碼欄位仍可正常使用。

未經修改的區塊會保留其確切的原始碼，包含換行符號。已編輯的區塊會序列化為 Markdown/LaTeX；相鄰未修改的區塊仍維持位元組完全一致。未受支援的數學中繼資料會保留在保留原始碼的區塊編輯器中。空白的視覺插槽會明確儲存為 `\placeholder{}`。語法錯誤會連同其原始碼一併維持可見。輸入與文件大小限制會以原子方式拒絕變更，而不會儲存遭截斷的運算式。

此功能僅為記號編輯，並不代表建立數學等價性、驗證證明或核發憑證；這些作業屬於宿主端的驗證服務。長度限制亦不代表為任意 LaTeX 或受信任的使用者自訂巨集設定時間上限。

### 知識圖譜中的觀察徽章 {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` 與 `KnowledgeRelation` 接受選用的 `badges: readonly KnowledgeBadge[]`。每個徽章具有 `label` 與選用的 MUI `tone`（`default`、`info`、`success`、`warning`、`error`）。畫布與索引會算繪相同的可換行 MUI 標籤晶片；徽章文字亦會納入索引搜尋。更新觀察資料時，會保留物件識別、選取狀態與關聯結構。

徽章是由宿主端提供的觀察資料。Prism 不會從色彩、關聯或成功的版面配置中推斷證明的有效性或相依性是否為最新。請將獨立維度分開表示，例如 `Judgment verified` 與 `Review dependencies`，並在檢視器中保留確切的觀察識別。

在導覽巢狀鄰域（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）時，請使用來自 `@omnitron-dev/prism/components/knowledge-graph` 的 `useKnowledgeNavigation`，以確保焦點與重複連接埠邊界在圖譜切換之間維持可預期。相同的子路徑亦匯出了圖譜模型公用程式 `validateKnowledgeGraph`、`projectKnowledgeGraph`、`incidenceGraph` 與 `defaultKnowledgeGraphLabels`，供於 React 外部驗證與投影受限檢視。

## 協作編輯、草稿與審閱工作流程 {#collaborative-editing-and-reviews}

搭配 [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) 使用時，`@omnitron-dev/prism/components/research-editor` 提供端到端的協作編輯與發布審閱原語：

- **即時協作與離線草稿：**`CollaborativeResearchEditor` 使用 `ResearchCollaboration` 與 `createNetronResearchTransport` 封裝 `ResearchEditor`，串流傳輸範圍編輯、同儕選取（`ResearchPeerSelection`）、修訂歷史記錄（`ResearchHistoryTransport`）及區域層級衝突解決（`ResearchMergePlan`），同時透過 `openResearchDraft` 與 `listResearchDrafts` 持久化可靠的離線草稿（在並行或已撤銷的工作階段中會拋出 `ResearchDraftConflictError` 或 `ResearchDraftRevokedError`）。
- **大型文章、圖表、比對與視覺化數學公式：**`createResearchArticle` / `createResearchArticleAsync` 將大型科學手稿索引為保留原始碼位置的頁面（`ResearchArticle`、`ResearchComparison` — 支援 `initialChangeIndex`、受控的 `changeIndex` / `onChangeIndexChange(index, change)` 與 `renderChangeActions(change, index)` — 獨立的 `ResearchDiagram` 具有 `embeddedMedia?: 'inline' | 'text'`，允許在載入 Mermaid 之前嚴格使用純文字流程圖，同時將非 Mermaid 引擎保留為原始碼區塊；以及 `createResearchQuoteMapper`、`researchArticleLimits`、`researchLimits`；當傳入 `signal` 給 `createResearchArticleAsync` 時，它會在首次同步剖析前讓出一個微任務，使同回合內已被取代的編輯略過作業，並在中止時立即清除計時器），同時 `ResearchEditor` 支援跨文章頁面編輯、在 TipTap 中重組表格，以及在重新索引期間保留方程式草稿。
- **討論、建議與工作流程：**`ResearchDiscussions`、`ResearchSuggestions`、`ResearchWorkflow` 與 `ResearchNotifications` 將錨定段落討論串、`@` 提及、建議變更與多階段核准狀態連接至 Titan-Lumen RPC 傳輸層。
- **審閱路徑、分析與收件匣：**`ResearchRouteBuilder` 可編輯條件式巢狀核准路徑與審閱者階段（`createResearchRoute`、`researchRouteError`）；`ResearchReviewDashboard` 與 `ResearchReviewInsights` 可篩選即時審閱時間視窗（每次造訪最多限制 2 個並行頁面載入並合併尾端重新整理）、從趨勢長條圖導覽至相符文件，並匯出經授權的 CSV/JSON 報表（`exportReviewOverview`、`researchReviewMetrics`）；`ResearchNotificationCenter` 與 `ResearchInbox` 則顯示個人收件匣項目並透過 Netron 同步已讀回條。

```tsx
import {
  createResearchArticle,
  createResearchQuoteMapper,
  type ResearchChange,
  type ResearchRevision,
} from '@omnitron-dev/prism/components/research';
import {
  openResearchDraft,
  ResearchDraftConflictError,
  createResearchRoute,
  type ResearchDraftScope,
  type ResearchRouteDesigner,
} from '@omnitron-dev/prism/components/research-editor';
import { validateKnowledgeGraph, type KnowledgeGraphData } from '@omnitron-dev/prism/components/knowledge-graph';

export function inspectManuscript(
  base: ResearchRevision,
  next: ResearchRevision,
  changes: readonly ResearchChange[],
  designer: ResearchRouteDesigner,
  graph: KnowledgeGraphData,
) {
  const article = createResearchArticle(next.source, { documentId: 'paper-1' });
  const quoteMapper = createResearchQuoteMapper(base, next, changes);
  const route = createResearchRoute(designer);
  validateKnowledgeGraph(graph); // throws on invalid entities or relation references
  return { pages: article.pages.length, quoteMapper, route };
}

export async function loadOfflineDraft(scope: ResearchDraftScope) {
  try {
    return await openResearchDraft(scope);
  } catch (err) {
    if (err instanceof ResearchDraftConflictError) return null;
    throw err;
  }
}
```
