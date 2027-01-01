---
sidebar_position: 12
id: "zh-tw/frontend/prism/research"
slug: "/zh-tw/docs/frontend/prism/research"
title: "研究工作區"
description: "結合共用 MUI 主題的科學文件、區塊編輯與具型別知識圖譜。"
locale: "zh-tw"
canonicalId: "frontend/prism/research"
canonicalSha256: "e96c775f8eab0097"
---

# 研究工作區 {#research-workspaces}

Prism 為研究型應用程式提供可獨立組合的元件：

| 元件 | 匯入 | 職責 |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | 算繪 Markdown、方程式、獨立 Mermaid 圖表（`embeddedMedia="text"` 嚴格文字流程圖允許清單）、已編索引的多頁文章、分頁比較（具備受控／非受控變更導覽與 `renderChangeActions`）以及精確對應原始碼的引用（`createResearchArticle`、`createResearchQuoteMapper`） |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | 編輯科學區塊、表格與視覺化 LaTeX 方程式，並支援即時 Netron 協作（`ResearchCollaboration`、`createNetronResearchTransport`）、持久性離線草稿（`openResearchDraft`、`listResearchDrafts`）、修訂歷程、錨定討論與建議 |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | 設計條件式多階段審查路徑（`createResearchRoute`、`researchRouteError`）、檢視審查分析與趨勢（`exportReviewOverview`、`researchReviewMetrics`），以及管理個人收件匣通知 |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | 檢視實體、具型別關聯與巢狀鄰域，並提供保留焦點的導覽與有界連接埠 |

請為每個元件匯入對應的 `styles.css` 子路徑，並在應用程式的 Prism 主題下進行算繪。按鈕、搜尋欄位、插入對話方塊與區塊選單皆使用 MUI，因此應用程式的元件覆寫與語系設定也會套用至工作區內部。

`parseResearchMarkdown` 能在不載入方程式算繪器的情況下辨識行內與區塊方程式。當算繪宣告了明確 `{#id}` 標題錨點、含命名空間的 `#fragment` 連結，以及 Docusaurus 風格提示區塊（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、透過外層額外冒號實現的巢狀提示區塊、在扁平化前套用深度限制的字面未配對開頭標記、位於程式碼／數學式／原始 HTML 內部的完整圍欄，以及緊接在完整 HTML 註解或簡單配對 `<div>` 後方的提示區塊；複雜 HTML 區塊則需要空行；預設的 `'research'` 設定檔會依字面處理標題）的文件時，請將 `sourceProfile="docusaurus"` 傳遞給 `ResearchDocument` 或 `parseResearchMarkdown`。閱讀器與編輯器皆透過 Prism 所宣告的 KaTeX 相依套件進行算繪；Markdown 語彙基元分析器則隨附於 Prism 中，取用端無須覆寫第二套算繪器版本。圖表最高會以其原始寬度置中顯示，並在窄螢幕上先縮放至 75%，之後才進行水平捲動；自訂算繪器可透過 `@omnitron-dev/prism/components/doc-layout` 提供的 `diagramMediaStyle(viewBox, fit)` 與 `useDiagramFontRevision(fontFamily)` 共用相同的尺寸調整邏輯。

## 單一視覺系統 {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh-tw" />

色彩來自 `theme.palette`；編輯器與圖表的圓角半徑來自 `theme.shape.borderRadius`。請透過[Prism 主題](./theme.md)覆寫這些設定，而非新增全域的 `button` 或 `input` CSS。科學元件亦公開了兩個可繼承的 CSS 變數：

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

第一個變數控制結構邊界；第二個變數控制鍵盤焦點與編輯器的插入指示器。選取狀態只會變更色彩，不會移動版面配置。React Flow 節點、控制項、邊線以及可搜尋索引皆繼承相同的調色盤；原生畫布控制項則仍限定作用於圖表範圍內。

`className` 與 `sx` 允許依執行個體進行組合。圖表與編輯器標籤皆可設定；傳遞 `labels` 物件即可將其控制項在地化。圖表的 `renderDetails` 插槽可容納應用程式專屬的修訂與驗證資訊，而不會將 Prism 與該應用程式的後端耦合。

## 保持文件與知識語意分離 {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh-tw" />

`ResearchEditor` 接受 `initialSource`。其 `onChange` 回呼會傳遞 `ResearchSnapshot`；呼叫 `getSource()` 即可取得確切的目前原始碼。命令式介面 `ResearchEditorHandle.getSnapshot()` 會讀取相同狀態，包含最後一筆已傳遞的異動（transaction）。若 ProseMirror 篩選器拒絕了文件、區塊原始碼或連結編輯異動，編輯器會觸發 `source_rejected`，並保持編輯對話方塊開啟，同時完整保留使用者的輸入內容。載入不同版本時，請更換 React key，或在取代前明確協調現有草稿。`readOnly` 會直接在 contenteditable 表面上停用編輯功能。

已註冊的科學小工具會使用明確的型別／版本項目。文件本身無法授權新的可執行小工具。不支援的原始碼區塊會被完整保留，變更主機的小工具登錄檔也不會捨棄草稿。

`KnowledgeGraph` 接收具備穩定實體與關聯識別的 `KnowledgeGraphData`。關聯具有有序的輸入／輸出連接埠，不會被扁平化為任意的成對邊線。此元件會在投影前驗證參照，並以 `visibleBudget` 限制顯示的鄰域範圍。被省略的關聯會被明確計數。拖曳操作會透過 `onLayoutChange` 變更視覺座標，而不會改變知識關聯本身。

邊線角色會一併進行量測與配置，其標籤方塊互不重疊並會避開節點邊界。虛線引線會維持與偏移標籤之間的關聯；重複的角色絕不會被合併。`edgeLabelGap` 與 `edgeLabelMaxWidth` 用於設定間距與換行寬度。適應檢視（Fit-to-view）會將標籤範圍納入計算。點擊線條可選取該關聯；拖曳則依然只會變更座標。展開圖表時會開啟全螢幕對話方塊，其無障礙名稱來自可見的圖表標題（`labels.title`），而按下 Escape 或收合按鈕會將鍵盤焦點還原至行內的展開按鈕（`labels.expand` / `labels.collapse`）。

主機負責管理持久性儲存、權限、修訂版本選取與證明檢查。視覺選取或已算繪的方程式並不構成證明憑證。請透過 `renderDetails` 與一般 Prism 元件，由主機提供已驗證的狀態與診斷資訊。

## 就地編輯方程式 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh-tw" />

行內方程式與展示方程式皆可直接在文件內開啟編輯。點擊方程式，或使用方向鍵進入相鄰的行內方程式即可開始編輯。`Ctrl/Command + Shift + M` 可插入行內方程式。`Escape` 或 `Enter` 會返回文件；`Shift + Enter` 則保留供 MathLive 使用。邊界方向鍵可導覽離開公式。若展示方程式沒有可觸及的相鄰文字節點，離開時會建立一個可編輯的段落。公式編輯會納入文件的復原／重做歷程記錄，包含來自 LaTeX 原始碼欄位的編輯。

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

`math.labels` 用於將主機控制項在地化；`math.locale` 則選擇 MathLive 的語系。MathLive 使用全文件層級的語系與虛擬鍵盤，因此同一頁面上的編輯器應共用應用程式的語系設定。主機可透過 `math.options` 設定巨集、行內捷徑與按鍵繫結。這些皆屬於初始且受信任的設定：若要取代這些設定，請重新掛載輸入元件。匯入的文件文字絕不會提供可執行的組態。

`MathInput` 亦可獨立使用。請提供受控的 `value` 與 `onChange`；回傳 `false` 會同步拒絕該次編輯。`onExit` 會將焦點交還給主機，而 `onHistory` 則將復原／重做委派給其異動歷程記錄。`readOnly`、標籤與值皆保持反應式更新。草稿儲存與衝突解決則由主機負責。

視覺化引擎採用 [MathLive](https://mathlive.io/mathfield/guides/integration/)，並於首次編輯時載入。字型皆隨附於本地端；此元件不會載入 CDN 資產、音效檔案或運算引擎。MUI 控制項與鍵盤色彩皆繼承 Prism 主題。淨化器（sanitizer）會保留數學版面配置、可編輯輸入接收區與本地 SVG 圖示，同時移除主動式標記與外部資源參照。若視覺化引擎載入失敗，LaTeX 原始碼欄位仍可正常使用。

未經觸動的區塊會保留其確切的原始碼，包含行尾符號。經過編輯的區塊會序列化為 Markdown/LaTeX；相鄰未動過的區塊則會維持位元組完全一致。不支援的數學中繼資料會保留在保留原始碼的區塊編輯器中。空白的視覺化插槽會明確儲存為 `\placeholder{}`。語法錯誤會連同其原始碼一併保持可見。輸入與文件長度限制會以原子方式拒絕變更，而不會儲存遭截斷的運算式。

這僅是符號編輯，並不代表建立數學等價性、驗證證明或核發憑證；這些作業屬於主機驗證服務的職責。長度限制亦不構成任意 LaTeX 或受信任之使用者自訂巨集的執行時間上限。

### 知識圖譜中的觀察徽章 {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` 與 `KnowledgeRelation` 接受選用的 `badges: readonly KnowledgeBadge[]`。
每個徽章皆包含 `label` 與選用的 MUI `tone`（`default`、`info`、`success`、`warning`、`error`）。
畫布與索引會算繪相同的自動換行 MUI 晶粒（chip）；徽章文字亦會納入索引搜尋。
更新觀察資訊時，會保留物件識別、選取狀態與關聯結構（incidence structure）。

徽章是由主機提供的觀察資訊。Prism 不會根據色彩、關聯或成功的版面配置來推斷證明有效性或相依性是否最新。請將獨立維度分開表示，例如 `Judgment verified` 與 `Review dependencies`，並在檢視器中保留確切的觀察識別。

當導覽巢狀鄰域（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）時，請使用來自 `@omnitron-dev/prism/components/knowledge-graph` 的 `useKnowledgeNavigation`，以確保在圖表轉換過程中焦點與重複連接埠邊界維持可預測。同一個子路徑亦匯出圖表模型公用程式 `validateKnowledgeGraph`、`projectKnowledgeGraph`、`incidenceGraph` 與 `defaultKnowledgeGraphLabels`，以便在 React 之外驗證及投影有界檢視。

## 協作編輯、草稿與審閱工作流程 {#collaborative-editing-and-reviews}

與 [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) 搭配使用時，
`@omnitron-dev/prism/components/research-editor` 提供端對端的協作編輯與出版審閱原語：

- **即時協作與離線草稿：** `CollaborativeResearchEditor` 使用 `ResearchCollaboration` 與 `createNetronResearchTransport` 包裝 `ResearchEditor`，串流傳輸範圍編輯、同儕選取範圍（`ResearchPeerSelection`）、修訂歷史記錄（`ResearchHistoryTransport`）與區域層級的衝突解決（`ResearchMergePlan`），同時透過 `openResearchDraft` 與 `listResearchDrafts` 持久化保存可靠的離線草稿（在並行或已撤銷的工作階段中會拋出 `ResearchDraftConflictError` 或 `ResearchDraftRevokedError`）。
- **大型文章、圖表、比較與視覺化數學公式：** `createResearchArticle` / `createResearchArticleAsync` 會將大型科學手稿編制索引為帶有來源位置資訊的頁面（`ResearchArticle`、`ResearchComparison` — 支援 `initialChangeIndex`、受控的 `changeIndex` / `onChangeIndexChange(index, change)` 與 `renderChangeActions(change, index)` — 獨立的 `ResearchDiagram` 具有 `embeddedMedia?: 'inline' | 'text'`，允許在載入 Mermaid 之前嚴格使用純文字流程圖，同時將非 Mermaid 引擎保留為原始碼區塊、`createResearchQuoteMapper`、`researchArticleLimits`、`researchLimits`；當傳入 `signal` 給 `createResearchArticleAsync` 時，它會在第一次同步剖析前讓出一個微任務（microtask），使同一輪中被取代的編輯略過運算，並在中止時立即清除其計時器），同時 `ResearchEditor` 支援跨文章頁面編輯、在 TipTap 中重組表格，並在重新編制索引期間保留方程式草稿。
- **討論、建議與工作流程（設定／傳輸型別）：** TypeScript 介面 `ResearchDiscussions`、`ResearchSuggestions`、`ResearchWorkflow` 與 `ResearchNotifications`（作為 props 傳遞給 `CollaborativeResearchEditor` 的僅限型別匯出）將錨定段落討論串、`@` 提及、建議變更以及多階段核准狀態連接至 Titan-Lumen RPC 傳輸層。
- **審閱路線、分析與收件匣：** `ResearchRouteBuilder` 用於編輯條件式巢狀核准路線與審閱者階段（`createResearchRoute`、`researchRouteError`）；`ResearchReviewDashboard` 與 `ResearchReviewInsights` 會篩選即時審閱時間視窗（將每次造訪的並行頁面載入上限限制為最多 2 個，並合併尾隨的重新整理請求）、從趨勢長條圖導覽至相符文件，以及匯出經授權的 CSV/JSON 報告（`exportReviewOverview`、`researchReviewMetrics`）；`ResearchNotificationCenter` 與 `ResearchInbox` 則顯示個人收件匣項目並透過 Netron 同步已讀回條。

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
