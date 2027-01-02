---
sidebar_position: 12
id: "zh-tw/frontend/prism/research"
slug: "/zh-tw/docs/frontend/prism/research"
title: "研究工作區"
description: "結合共用 MUI 主題的科學文件、區塊編輯與具型別知識圖譜。"
locale: "zh-tw"
canonicalId: "frontend/prism/research"
canonicalSha256: "c946942a2327718a"
---

# 研究工作區 {#research-workspaces}

Prism 為研究應用程式提供可獨立組合的元件：

| 元件 | 匯入路徑 | 職責 |
| --- | --- | --- |
| `ResearchDocument`、`ResearchArticle`、`ResearchComparison`、`ResearchDiagram` | `@omnitron-dev/prism/components/research` | 算繪 Markdown、方程式、獨立 Mermaid 圖表（`embeddedMedia="text"` 嚴格純文字流程圖允許清單）、具索引的多頁文章、分頁比較（支援受控／非受控變更導覽與 `renderChangeActions`）以及精確來源對映引用（`createResearchArticle`、`createResearchQuoteMapper`） |
| `ResearchEditor`、`CollaborativeResearchEditor`、`MathInput` | `@omnitron-dev/prism/components/research-editor` | 編輯科學區塊、表格與視覺化 LaTeX 方程式，具備即時 Netron 協作（`ResearchCollaboration`、`createNetronResearchTransport`）、持久性離線草稿（`openResearchDraft`、`listResearchDrafts`）、修訂版本歷程、錨定討論與建議 |
| `ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter` | `@omnitron-dev/prism/components/research-editor` | 設計條件式多階段審查路徑（`createResearchRoute`、`researchRouteError`）、檢視審查分析與趨勢（`exportReviewOverview`、`researchReviewMetrics`），以及算繪由非 UI 的 `ResearchInbox` 控制器（`new ResearchInbox(transport)`）驅動的個人收件匣通知 |
| `KnowledgeGraph`、`useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | 檢視實體、具型別關聯與巢狀鄰域，具備保留焦點的導覽與受限連接埠 |

請為每個元件匯入對應的 `styles.css` 子路徑，並在應用程式的 Prism 主題下算繪它們。按鈕、搜尋欄位、插入對話框與區塊選單皆使用 MUI，因此應用程式的元件覆寫與地區設定也會套用於工作區內部。

`parseResearchMarkdown` 無需載入方程式算繪器即可辨識行內與區塊方程式。當算繪宣告明確 `{#id}` 標題錨點、具命名空間的 `#fragment` 連結以及 Docusaurus 風格標註（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、透過外層配對額外冒號實現的巢狀標註、在扁平化前套用深度限制的字面未配對起始標記、程式碼／數學式／原始 HTML 內維持完整的圍欄，以及緊接在完整 HTML 註解或簡單配對 `<div>` 後的標註；複雜 HTML 區塊則需要空行；預設的 `'research'` 設定檔會按字面處理標題）的文件時，請將 `sourceProfile="docusaurus"` 傳遞給 `ResearchDocument` 或 `parseResearchMarkdown`。閱讀器與編輯器會透過 Prism 宣告的 KaTeX 相依性進行算繪；Markdown 分詞器則隨附於 Prism 中，取用端不需要覆寫第二個算繪器版本。圖表會置中顯示至其自然寬度，並在窄螢幕上先縮放至 75% 後再進行水平捲動；自訂算繪器可透過 `@omnitron-dev/prism/components/doc-layout` 提供的 `diagramMediaStyle(viewBox, fit)` 與 `useDiagramFontRevision(fontFamily)` 共用相同的尺寸調整邏輯。

## 單一視覺系統 {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh-tw" />

色彩來自 `theme.palette`；編輯器與圖表的圓角半徑來自 `theme.shape.borderRadius`。請透過 [Prism 主題](./theme.md) 覆寫這些設定，而非新增全域 `button` 或 `input` CSS。科學元件亦公開兩個可繼承的 CSS 變數：

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

第一個變數控制結構邊界；第二個控制鍵盤焦點與編輯器的插入指示器。選取狀態會改變色彩而不會移動版面配置。React Flow 節點、控制項、邊線與可搜尋索引皆會繼承相同的調色盤。原生畫布控制項仍限定於圖表範圍內。

`className` 與 `sx` 允許針對個別實例進行組合。圖表與編輯器標籤皆可設定；傳入 `labels` 物件即可將控制項在地化。圖表的 `renderDetails` 插槽可包含應用程式專屬的修訂版本與驗證資訊，而無需將 Prism 耦合至該應用程式的後端。

## 保持文件與知識語意分離 {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh-tw" />

`ResearchEditor` 接受 `initialSource`。其 `onChange` 回呼會傳遞 `ResearchSnapshot`；呼叫 `getSource()` 即可取得確切的目前來源。命令式的 `ResearchEditorHandle.getSnapshot()` 會讀取相同狀態，包含最後傳遞的交易。若 ProseMirror 篩選器拒絕了文件、區塊來源或連結編輯交易，編輯器會引發 `source_rejected` 並保持編輯對話框開啟且保留使用者的輸入。載入不同版本時請更換 React key，或在替換前明確協調現有草稿。`readOnly` 會停用 contenteditable 表面本身的編輯功能。

已註冊的科學小工具使用明確的型別／版本項目。文件無法授權新的可執行小工具。不支援的來源區塊會保持原樣保留，且變更宿主的小工具登錄檔不會捨棄草稿。

`KnowledgeGraph` 接收具備穩定實體與關聯識別的 `KnowledgeGraphData`。關聯具有有序的輸入／輸出連接埠，不會被扁平化為任意的成對邊線。該元件會在投影前驗證參照，並以 `visibleBudget` 限制顯示的鄰域範圍，同時明確計算被省略的關聯數量。拖曳會透過 `onLayoutChange` 變更視覺座標，但不會改變知識關聯本身。

邊線角色會一起進行測量與配置，並使用互不重疊且同時避開節點邊界的標籤方塊。虛線導引線會維持與位移標籤之間的關聯；重複的角色絕不會被合併。`edgeLabelGap` 與 `edgeLabelMaxWidth` 可設定間距與換行行為。縮放至符合檢視範圍時會將標籤範圍納入計算。按一下線條會選取該關聯；拖曳則繼續僅變更座標。展開圖表會開啟全螢幕對話框，其無障礙名稱來自可見的圖表標題（`labels.title`），按下 Escape 或摺疊按鈕會將鍵盤焦點還原至行內的展開按鈕（`labels.expand`／`labels.collapse`）。

持久性、權限、修訂版本選取與證明檢查皆由宿主負責。視覺選取或算繪出的方程式並非證明憑證。請透過 `renderDetails` 與一般 Prism 元件由宿主提供已驗證狀態與診斷資訊。

## 就地編輯方程式 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh-tw" />

行內與區塊方程式會在文件內直接開啟。按一下方程式，或使用方向鍵進入相鄰的行內方程式。`Ctrl/Command + Shift + M` 可插入行內方程式。`Escape` 或 `Enter` 會返回文件；`Shift + Enter` 則保留供 MathLive 使用。邊界方向鍵可導覽離開公式。沒有可到達文字鄰居的區塊方程式會在離開時建立一個可編輯段落。公式編輯（包括來自 LaTeX 來源欄位的編輯）都會參與文件的復原／重做歷程。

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

`math.labels` 用於將宿主控制項在地化；`math.locale` 則選擇 MathLive 的地區設定。MathLive 使用全文件共用的地區設定與虛擬鍵盤，同一頁面上的編輯器應共用應用程式的地區設定。宿主可透過 `math.options` 設定巨集、行內捷徑與按鍵繫結。這些屬於初始的受信任設定：若要替換它們請重新掛載輸入元件。匯入的文件文字絕不會提供可執行的組態。

`MathInput` 亦可獨立使用。提供受控的 `value` 與 `onChange`；回傳 `false` 會同步拒絕該次編輯。`onExit` 會將焦點交還給宿主，而 `onHistory` 則將復原／重做委派給宿主的交易歷程。`readOnly`、標籤與值皆保持反應式更新。草稿儲存與衝突解決由宿主負責。

視覺引擎採用於首次編輯時載入的 [MathLive](https://mathlive.io/mathfield/guides/integration/)。字型已在本機打包；元件不會載入 CDN 資產、音效檔案或運算引擎。MUI 控制項與鍵盤色彩皆繼承自 Prism 主題。淨化器會保留數學排版、可編輯輸入接收器與本機 SVG 圖示，同時移除主動式標記與外部資源參照。若視覺載入失敗，LaTeX 來源欄位仍可繼續使用。

未更動的區塊會保留其確切來源，包括換行符號。已編輯的區塊會序列化為 Markdown/LaTeX；相鄰未更動的區塊則維持位元組完全一致。不支援的數學中繼資料會留在保留來源的區塊編輯器中。空白的視覺插槽會明確儲存為 `\placeholder{}`。語法錯誤會連同其來源一併保持可見。輸入與文件長度限制會以不可分割的方式拒絕變更，而非儲存遭截斷的運算式。

這屬於符號標記編輯，並不代表確立數學等價性、驗證證明或授予憑證；這些操作屬於宿主的驗證服務。長度限制亦不代表為任意 LaTeX 或受信任的使用者自訂巨集設定時間上限。

### 知識圖譜中的觀察徽章 {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` 與 `KnowledgeRelation` 接受選用的 `badges: readonly KnowledgeBadge[]`。每個徽章包含一個 `label` 與一個選用的 MUI `tone`（`default`、`info`、`success`、`warning`、`error`）。畫布與索引會算繪相同的自動換行 MUI 晶片；徽章文字會參與索引搜尋。更新觀察資訊時會保留物件識別、選取狀態與關聯結構。

徽章是宿主提供的觀察資訊。Prism 不會從色彩、關聯或成功的版面配置推斷證明有效性或相依性時效。請將獨立維度分開表示，例如 `Judgment verified` 與 `Review dependencies`，並在檢閱器中保留確切的觀察識別。

在巢狀鄰域之間導覽（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）時，請使用 `@omnitron-dev/prism/components/knowledge-graph` 提供的 `useKnowledgeNavigation`，以確保跨圖表轉換時的焦點與重複連接埠邊界維持可預期狀態。同一子路徑亦匯出圖表模型公用程式 `validateKnowledgeGraph`、`projectKnowledgeGraph`、`incidenceGraph` 與 `defaultKnowledgeGraphLabels`，供在 React 外部驗證與投影受限檢視。

## 協作編輯、草稿與審核工作流程 {#collaborative-editing-and-reviews}

搭配 [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) 使用時，
`@omnitron-dev/prism/components/research-editor` 提供端對端的
協作編輯與出版審核基礎元件：

- **即時協作與離線草稿：** `CollaborativeResearchEditor` 以
  `ResearchCollaboration` 與
  `createNetronResearchTransport` 封裝 `ResearchEditor`，可串流傳輸範圍編輯、同儕選取範圍
  （`ResearchPeerSelection`）、修訂紀錄（`ResearchHistoryTransport`）與
  區域層級的衝突解決（`ResearchMergePlan`），同時透過
  `openResearchDraft` 與 `listResearchDrafts` 持久化保存離線草稿
  （在並行或已撤銷的工作階段中會拋出 `ResearchDraftConflictError` 或 `ResearchDraftRevokedError`）。
- **大型文章、圖表、比對與視覺化數學公式：** `createResearchArticle` /
  `createResearchArticleAsync` 可將大型科學手稿編製索引為
  具備原始碼定位的頁面（`ResearchArticle`、`ResearchComparison` — 支援
  `initialChangeIndex`、受控的 `changeIndex` / `onChangeIndexChange(index, change)`
  與 `renderChangeActions(change, index)` — 獨立的 `ResearchDiagram` 具備
  `embeddedMedia?: 'inline' | 'text'`，允許在載入 Mermaid 之前僅顯示嚴格的純文字流程圖，
  同時將非 Mermaid 引擎保留為原始碼區塊，還有
  `createResearchQuoteMapper`、`researchArticleLimits`、`researchLimits`；當傳入
  `signal` 給 `createResearchArticleAsync` 時，會在首次同步剖析前讓出一個微任務，
  使同一輪中已被取代的編輯略過處理，並在中止時立即清除計時器），同時 `ResearchEditor` 支援跨文章頁面編輯、
  在 TipTap 中重組表格，以及在重新編製索引時保留方程式草稿。
- **討論、建議與工作流程（設定／傳輸型別）：**
  TypeScript 介面 `ResearchDiscussions`、`ResearchSuggestions`、
  `ResearchWorkflow` 與 `ResearchNotifications`（作為 props 傳遞給
  `CollaborativeResearchEditor` 的僅型別匯出）可將錨定段落討論串、
  `@` 提及、建議變更與多階段核准狀態連接至 Titan-Lumen
  RPC 傳輸層。
- **審核路徑、分析與收件匣：** `ResearchRouteBuilder` 可編輯條件式
  巢狀核准路徑與審核者階段（`createResearchRoute`、
  `researchRouteError`）；`ResearchReviewDashboard` 與 `ResearchReviewInsights`
  可篩選即時審核時段（將每次造訪的並行頁面載入限制為最多 2 個
  並合併尾端重新整理）、從趨勢長條圖導覽至相符文件，
  以及匯出經授權的 CSV/JSON 報表（`exportReviewOverview`、
  `researchReviewMetrics`）；`<ResearchNotificationCenter inbox={...} />` 會渲染
  由非 UI 的 `ResearchInbox` 控制器類別（`new ResearchInbox(transport)`）
  所驅動的個人收件匣項目，並透過 Netron 同步已讀回條。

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
  ResearchDraftRevokedError,
  createResearchRoute,
  type ResearchDraft,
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
  const store = await openResearchDraft(scope);
  try {
    return await store.load();
  } catch (err) {
    if (err instanceof ResearchDraftRevokedError) return null;
    throw err;
  } finally {
    store.close();
  }
}

export async function saveOfflineDraft(scope: ResearchDraftScope, draft: ResearchDraft) {
  const store = await openResearchDraft(scope);
  try {
    await store.save(draft);
    return true;
  } catch (err) {
    if (err instanceof ResearchDraftConflictError || err instanceof ResearchDraftRevokedError) {
      return false;
    }
    throw err;
  } finally {
    store.close();
  }
}
```
