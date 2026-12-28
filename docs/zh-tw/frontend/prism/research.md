---
sidebar_position: 12
id: "zh-tw/frontend/prism/research"
slug: "/zh-tw/docs/frontend/prism/research"
title: "研究工作區"
description: "共用 MUI 主題的科學文件、區塊編輯與具型別知識圖譜。"
locale: "zh-tw"
canonicalId: "frontend/prism/research"
canonicalSha256: "c8ee27a7ccd5e363"
---

# 研究工作區 {#research-workspaces}

Prism 為研究應用程式提供可獨立組合的元件：

| 元件 | 匯入路徑 | 職責 |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | 渲染 Markdown、方程式、圖表、具索引的多頁文章、分頁比較及精確的來源對應引文（`createResearchArticle`、`createResearchQuoteMapper`） |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | 編輯科學區塊、表格與視覺化 LaTeX 方程式，並支援即時 Netron 協作（`ResearchCollaboration`、`createNetronResearchTransport`）、持久離線草稿（`openResearchDraft`、`listResearchDrafts`）、修訂歷史記錄、錨定討論與建議 |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | 設計條件式多階段審閱路徑（`createResearchRoute`、`researchRouteError`）、檢視審閱分析與趨勢（`exportReviewOverview`、`researchReviewMetrics`），以及管理個人收件匣通知 |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | 檢視實體、具型別關聯與巢狀鄰域，並提供保留焦點的導覽與有界連接埠 |

請為每個元件匯入對應的 `styles.css` 子路徑，並在應用程式的 Prism 主題下進行渲染。按鈕、搜尋欄位、插入對話框與區塊選單皆使用 MUI，因此應用程式的元件覆寫與語系設定也會套用至工作區內部。

`parseResearchMarkdown` 無需載入方程式渲染器即可辨識行內與區塊方程式。渲染宣告了明確 `{#id}` 標題錨點及具命名空間 `#fragment` 連結的文件時，請將 `sourceProfile="docusaurus"` 傳遞給 `ResearchDocument` 或 `parseResearchMarkdown`（預設的 `'research'` 設定檔會按字面處理標題）。閱讀器與編輯器皆透過 Prism 所宣告的 KaTeX 相依套件進行渲染；Markdown 權杖化工具隨附於 Prism 中，取用端無需覆寫第二個渲染器版本。圖表會依其原始寬度置中顯示，並在窄螢幕上先縮放至 75% 再啟用水平捲動；自訂渲染器可透過 `@omnitron-dev/prism/components/doc-layout` 提供的 `diagramMediaStyle(viewBox, fit)` 與 `useDiagramFontRevision(fontFamily)` 共用相同的尺寸調整邏輯。

## 統一視覺系統 {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh-tw" />

色彩來自 `theme.palette`；編輯器與圖譜的圓角半徑則來自 `theme.shape.borderRadius`。請透過 [Prism 主題](./theme.md) 覆寫這些設定，而非新增全域 `button` 或 `input` CSS。科學元件亦公開了兩個繼承的 CSS 變數：

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

第一個變數控制結構邊界；第二個變數控制鍵盤焦點與編輯器的插入指示器。選取狀態僅會變更色彩，不會移動版面配置。React Flow 節點、控制項、邊線與可搜尋索引皆繼承相同的調色盤，而原生畫布控制項則保持限定於圖譜範圍內。

`className` 與 `sx` 允許針對個別實例進行組合客製。圖譜與編輯器的標籤皆可設定；傳入 `labels` 物件即可將其控制項在地化。圖譜的 `renderDetails` 插槽可包含應用程式專屬的修訂與驗證資訊，而無需將 Prism 與該應用程式的後端耦合。

## 分離文件與知識語意 {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh-tw" />

`ResearchEditor` 接受 `initialSource`。其 `onChange` 回呼會傳遞 `ResearchSnapshot`；呼叫 `getSource()` 即可取得確切的目前原始碼。命令式的 `ResearchEditorHandle.getSnapshot()` 會讀取相同的狀態，包含最後一次傳遞的異動。載入不同版本時請更換 React key，或在取代前明確協調現有草稿。`readOnly` 會直接停用 contenteditable 編輯區域本身的編輯功能。

已註冊的科學小工具使用明確的類型/版本項目。文件本身無法授權新的可執行小工具。不受支援的原始碼區塊會被完整保留，且變更宿主端的小工具註冊表不會捨棄草稿。

`KnowledgeGraph` 接收具備穩定實體與關聯識別碼的 `KnowledgeGraphData`。關聯具有有序的輸入/輸出連接埠，不會被扁平化為任意的成對邊線。該元件會在投影前驗證參照，並以 `visibleBudget` 限制顯示的鄰域範圍，同時明確計算被省略的關聯數量。拖曳節點會透過 `onLayoutChange` 變更視覺座標，而不會改變知識關聯本身。

邊線角色會一併進行量測與配置，確保標籤方塊彼此不重疊，同時避開節點邊界。虛線引導線會維持與偏移標籤之間的關聯；重複的角色絕不會被合併。`edgeLabelGap` 與 `edgeLabelMaxWidth` 用於設定間距與換行寬度。適應檢視範圍會包含標籤的邊界範圍。點擊連線會選取該關聯；拖曳則依然僅變更座標。展開圖譜會開啟全螢幕對話框，其無障礙名稱來自可見的圖譜標題（`labels.title`），而按下 Escape 或收合按鈕會將鍵盤焦點還原至行內的展開按鈕（`labels.expand` / `labels.collapse`）。

宿主端負責掌控持久儲存、權限、修訂版本選取與證明檢查。視覺選取或已渲染的方程式並非證明憑證。請透過 `renderDetails` 與一般 Prism 元件，從宿主端提供已驗證狀態與診斷資訊。

## 原地編輯方程式 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh-tw" />

行內與區塊顯示方程式皆可直接在文件內開啟編輯。點擊方程式，或使用方向鍵進入相鄰的行內方程式即可開始編輯。`Ctrl/Command + Shift + M` 可插入行內方程式。按下 `Escape` 或 `Enter` 會返回文件；`Shift + Enter` 則保留給 MathLive 使用。在公式邊界處使用方向鍵可移出公式。當區塊顯示方程式周圍沒有可達的相鄰文字時，離開時會建立一個可編輯段落。公式編輯（包含來自 LaTeX 原始碼欄位的編輯）皆會納入文件的復原/重做歷史記錄。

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

`math.labels` 用於將宿主控制項在地化；`math.locale` 用於選擇 MathLive 的語系。MathLive 使用全文件層級的語系與虛擬鍵盤，因此同一頁面上的編輯器應共用應用程式的語系。宿主端可透過 `math.options` 設定巨集、行內捷徑與按鍵繫結。這些屬於初始且受信任的設定：若需替換設定，請重新掛載輸入元件。匯入的文件文字絕不會提供可執行的組態設定。

`MathInput` 亦可獨立使用。請提供受控的 `value` 與 `onChange`；若回傳 `false`，則會同步拒絕該次編輯。`onExit` 會將焦點交還給宿主端，而 `onHistory` 則將復原/重做委派給其異動歷史記錄。`readOnly`、標籤與值皆保持響應式更新。草稿儲存與衝突解決則由宿主端負責。

視覺化數學引擎採用 [MathLive](https://mathlive.io/mathfield/guides/integration/)，並於首次編輯時載入。字型已隨套件於本地端打包；此元件不會載入 CDN 資源、音效檔案或運算引擎。MUI 控制項與鍵盤色彩皆繼承 Prism 主題。淨化器會保留數學排版、可編輯輸入接收區與本地 SVG 圖示，同時移除主動式標記與外部資源參照。若視覺化載入失敗，LaTeX 原始碼欄位仍可正常使用。

未更動的區塊會完整保留其確切原始碼，包含換行符號。已編輯的區塊會序列化為 Markdown/LaTeX；相鄰未更動的區塊則維持位元組完全一致。不受支援的數學中繼資料會保留在保留原始碼的區塊編輯器中。空白的視覺化插槽會明確儲存為 `\placeholder{}`。語法錯誤會連同其原始碼一併保持可見。輸入與文件長度上限會以不可分割的方式拒絕變更，而非儲存遭截斷的運算式。

此功能僅為數學符號編輯，並不會判定數學等價性、驗證證明或核發憑證；這些操作屬於宿主端驗證服務的職責。長度限制亦不代表任意 LaTeX 或受信任的使用者自訂巨集具有執行時間上限。

### 知識圖譜中的觀察徽章 {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` 與 `KnowledgeRelation` 皆接受選用的 `badges: readonly KnowledgeBadge[]`。每個徽章包含一個 `label` 以及選用的 MUI `tone`（`default`、`info`、`success`、`warning`、`error`）。畫布與索引會渲染相同的自動換行 MUI 標籤元件；徽章文字亦會納入索引搜尋。更新觀察資料時會保留物件識別碼、選取狀態與關聯結構。

徽章是由宿主端提供的觀察資訊。Prism 不會根據色彩、關聯或版面配置是否成功來推論證明有效性或相依性時效。請將獨立維度分開表示（例如 `Judgment verified` 與 `Review dependencies`），並在檢視器中保留確切的觀察識別碼。

在導覽巢狀鄰域（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）時，請使用 `@omnitron-dev/prism/components/knowledge-graph` 提供的 `useKnowledgeNavigation`，使焦點與重複連接埠邊界在圖譜切換過程中保持可預期。相同的子路徑亦匯出了圖譜模型公用程式 `validateKnowledgeGraph`、`projectKnowledgeGraph`、`incidenceGraph` 與 `defaultKnowledgeGraphLabels`，以便在 React 外部驗證與投影有界檢視。

## 協作編輯、草稿與審閱工作流程 {#collaborative-editing-and-reviews}

搭配 [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) 使用時，`@omnitron-dev/prism/components/research-editor` 提供端對端的協作編輯與出版審閱基礎元件：

- **即時協作與離線草稿：** `CollaborativeResearchEditor` 透過 `ResearchCollaboration` 與 `createNetronResearchTransport` 封裝 `ResearchEditor`，即時串流範圍編輯、協作者選取狀態（`ResearchPeerSelection`）、修訂歷史記錄（`ResearchHistoryTransport`）與區域層級的衝突解決（`ResearchMergePlan`），同時透過 `openResearchDraft` 與 `listResearchDrafts` 持續保存離線草稿（在並行或遭撤銷的工作階段中會拋出 `ResearchDraftConflictError` 或 `ResearchDraftRevokedError`）。
- **大型文章、表格與視覺化數學公式：** `createResearchArticle` / `createResearchArticleAsync` 可將大型科學手稿索引為具原始碼位置資訊的分頁（`ResearchArticle`、`ResearchComparison`、`createResearchQuoteMapper`、`researchArticleLimits`、`researchLimits`），而 `ResearchEditor` 則支援跨文章頁面編輯、在 TipTap 中重構表格，以及在重新建立索引期間保留方程式草稿。
- **討論、建議與工作流程：** `ResearchDiscussions`、`ResearchSuggestions`、`ResearchWorkflow` 與 `ResearchNotifications` 將錨定段落討論串、`@` 提及、變更建議與多階段核准狀態連接至 Titan-Lumen RPC 傳輸層。
- **審閱路徑、分析與收件匣：** `ResearchRouteBuilder` 用於編輯條件式巢狀核准路徑與審閱者階段（`createResearchRoute`、`researchRouteError`）；`ResearchReviewDashboard` 與 `ResearchReviewInsights` 可篩選即時審閱時間區間、從趨勢長條圖導覽至相符文件並匯出經授權的 CSV/JSON 報表（`exportReviewOverview`、`researchReviewMetrics`）；`ResearchNotificationCenter` 與 `ResearchInbox` 則可顯示個人收件匣項目並透過 Netron 同步已讀回條。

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
