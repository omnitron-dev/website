---
sidebar_position: 12
id: "zh-tw/frontend/prism/research"
slug: "/zh-tw/docs/frontend/prism/research"
title: "研究工作區"
description: "具備共用 MUI 主題的科學文件、區塊編輯與具型別知識圖譜。"
locale: "zh-tw"
canonicalId: "frontend/prism/research"
canonicalSha256: "863dc2edd69d375b"
---

# 研究工作區 {#research-workspaces}

Prism 為研究應用程式提供可獨立組合的元件：

| 元件 | 匯入 | 職責 |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | 算繪 Markdown、方程式、圖表、具索引的多頁文章、分頁比較以及精確的來源對映引述（`createResearchArticle`、`createResearchQuoteMapper`） |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | 編輯科學區塊、表格與視覺化 LaTeX 方程式，支援即時 Netron 協作（`ResearchCollaboration`、`createNetronResearchTransport`）、持久離線草稿（`openResearchDraft`、`listResearchDrafts`）、修訂歷程、錨定討論與建議 |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | 設計條件式多階段審查路線（`createResearchRoute`、`researchRouteError`）、檢視審查分析與趨勢（`exportReviewOverview`、`researchReviewMetrics`），以及管理個人收件匣通知 |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | 透過保留焦點的導覽與有界連接埠，檢視實體、具型別關聯與巢狀鄰域 |

請為每個元件匯入對應的 `styles.css` 子路徑，並在應用程式的 Prism 主題下進行算繪。按鈕、搜尋欄位、插入對話框與區塊選單皆使用 MUI，因此應用程式的元件覆寫與語系設定也會套用至工作區內部。

`parseResearchMarkdown` 不需載入方程式算繪器即可辨識行內與區塊方程式。當算繪的文件宣告了明確的 `{#id}` 標題錨點、含命名空間的 `#fragment` 連結，以及 Docusaurus 風格的提示框（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、透過外層額外冒號實現的巢狀提示框、在扁平化前套用深度限制的字面未配對起始標記、位於程式碼／數學／原始 HTML 內部的完整圍欄，以及緊接在完整 HTML 註解或簡單成對 `<div>` 之後的提示框；複雜的 HTML 區塊則需空行；預設的 `'research'` 設定檔會按字面意義處理標題）時，請將 `sourceProfile="docusaurus"` 傳遞給 `ResearchDocument` 或 `parseResearchMarkdown`。閱讀器與編輯器透過 Prism 宣告的 KaTeX 相依套件進行算繪；Markdown 權杖化工具則隨 Prism 隨附，使用端無須覆寫第二個算繪器版本。圖表會置中並延伸至其自然寬度，在窄螢幕上則會縮小至 75% 後再啟用水平捲動；自訂算繪器可透過 `@omnitron-dev/prism/components/doc-layout` 中的 `diagramMediaStyle(viewBox, fit)` 與 `useDiagramFontRevision(fontFamily)` 共用相同的尺寸調整邏輯。

## 單一視覺系統 {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh-tw" />

色彩來自 `theme.palette`；編輯器與圖表的圓角半徑來自 `theme.shape.borderRadius`。請透過 [Prism 主題](./theme.md) 覆寫這些設定，而非新增全域的 `button` 或 `input` CSS。科學元件亦公開兩個可繼承的 CSS 變數：

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

第一個變數控制結構邊界，第二個變數控制鍵盤焦點與編輯器的插入指示器。選取狀態只會變更色彩，不會移動版面配置。React Flow 節點、控制項、邊線以及可搜尋索引皆繼承相同的調色盤；原生畫布控制項則維持限定於圖表範圍內。

`className` 與 `sx` 允許針對個別執行個體進行組合。圖表與編輯器標籤皆可設定；傳入 `labels` 物件即可將其控制項在地化。圖表的 `renderDetails` 插槽可包含應用程式專屬的修訂與驗證資訊，而無須將 Prism 與該應用程式的後端耦合。

## 將文件與知識語意分開 {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh-tw" />

`ResearchEditor` 接受 `initialSource`。其 `onChange` 回呼函式會傳遞一個 `ResearchSnapshot`；呼叫 `getSource()` 即可取得目前的精確原始碼。命令式的 `ResearchEditorHandle.getSnapshot()` 會讀取相同的狀態，包含最後一次傳遞的異動（transaction）。若 ProseMirror 篩選器拒絕了文件、區塊原始碼或連結編輯異動，編輯器會引發 `source_rejected`，並保留使用者的輸入內容而維持編輯對話框開啟。載入不同版本時請更換 React key，或在取代現有草稿前明確進行協調處理。`readOnly` 會停用 contenteditable 介面本身的編輯功能。

已註冊的科學小工具使用明確的型別／版本項目。文件無法授權新的可執行小工具。不受支援的原始碼區塊會予以保留，且變更主機的小工具登錄檔並不會捨棄草稿。

`KnowledgeGraph` 接收具備穩定實體與關聯識別的 `KnowledgeGraphData`。關聯具有有序的輸入／輸出連接埠，不會被扁平化為任意的成對邊線。此元件會在投影前驗證參考，並使用 `visibleBudget` 限制顯示的鄰域範圍，同時明確計數被省略的關聯。拖曳操作會透過 `onLayoutChange` 變更視覺座標，而不會變更知識關聯本身。

邊線角色會一併進行量測與配置，其標籤方框彼此不重疊，且會避開節點邊界。虛線導引線會保留與偏移標籤之間的關聯；重複的角色絕不會被合併。`edgeLabelGap` 與 `edgeLabelMaxWidth` 用於設定間距與換行寬度。適應檢視（Fit-to-view）會包含標籤範圍。點擊連線會選取該關聯；拖曳則依然只會變更座標。展開圖表會開啟一個全螢幕對話框，其無障礙名稱來自可見的圖表標題（`labels.title`），而按下 Escape 或收合按鈕會將鍵盤焦點還原至行內的展開按鈕（`labels.expand` / `labels.collapse`）。

持久性儲存、權限、修訂版本選取與證明檢查皆由主機端負責。視覺上的選取或已算繪的方程式並不代表證明憑證。請透過 `renderDetails` 與一般的 Prism 元件，從主機端提供已驗證狀態與診斷資訊。

## 就地編輯方程式 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh-tw" />

行內方程式與展示方程式皆可直接在文件內部開啟。點擊方程式，或使用方向鍵進入相鄰的行內方程式即可開始編輯。按下 `Ctrl/Command + Shift + M` 可插入行內方程式。`Escape` 或 `Enter` 會返回文件；`Shift + Enter` 仍保留給 MathLive 使用。邊界方向鍵可導覽離開公式。若展示方程式沒有可觸及的相鄰文字，離開時會建立一個可編輯的段落。公式編輯（包含來自 LaTeX 原始碼欄位的編輯）都會納入文件的復原／重做歷程記錄。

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

`math.labels` 用於將主機控制項在地化；`math.locale` 則選擇 MathLive 的語系。MathLive 使用全文件層級的語系與虛擬鍵盤，因此同一頁面上的編輯器應共用應用程式的語系。主機端可透過 `math.options` 設定巨集、行內捷徑與按鍵繫結。這些屬於初始的受信任設定：若要取代它們，請重新掛載該輸入元件。匯入的文件文字絕不會提供可執行的設定。

`MathInput` 亦可獨立使用。請提供受控的 `value` 與 `onChange`；回傳 `false` 會同步拒絕該次編輯。`onExit` 會將焦點交還給主機，而 `onHistory` 則將復原／重做委派給其異動歷程記錄。`readOnly`、標籤與數值皆保持反應式更新。草稿儲存與衝突解決則由主機端負責。

視覺引擎採用 [MathLive](https://mathlive.io/mathfield/guides/integration/)，並於首次編輯時載入。字型已隨套件於本機打包；該元件不會載入 CDN 資產、音效檔案或運算引擎。MUI 控制項與鍵盤色彩皆繼承 Prism 主題。淨化器（sanitizer）會保留數學排版、可編輯輸入接收區與本機 SVG 圖示，同時移除主動式標記與外部資源參考。若視覺引擎載入失敗，LaTeX 原始碼欄位仍可正常使用。

未經修改的區塊會保留其精確原始碼（包含換行符號）。經過編輯的區塊會序列化為 Markdown/LaTeX；相鄰的未修改區塊則維持位元組完全一致。不受支援的數學中繼資料會保留在保留原始碼的區塊編輯器中。空白的視覺插槽會明確儲存為 `\placeholder{}`。語法錯誤會連同其原始碼一同顯示。輸入與文件大小限制會以不可分割的方式拒絕變更，而不會儲存遭到截斷的運算式。

這僅屬於符號標記編輯，並不會建立數學等價性、驗證證明或核發憑證；這些操作屬於主機端的驗證服務。長度限制亦不會為任意 LaTeX 或受信任的使用者定義巨集設定時間上限。

### 知識圖譜中的觀察徽章 {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` 與 `KnowledgeRelation` 皆接受選用的 `badges: readonly KnowledgeBadge[]`。每個徽章包含一個 `label` 以及選用的 MUI `tone`（`default`、`info`、`success`、`warning`、`error`）。畫布與索引會算繪相同的自動換行 MUI 晶片（chips）；徽章文字亦會納入索引搜尋。更新觀察資料會保留物件識別、選取狀態與關聯結構（incidence structure）。

徽章是由主機端提供的觀察結果。Prism 不會從顏色、關聯或成功的版面配置推斷證明的有效性或相依項目的時效性。請將獨立維度分開（例如 `Judgment verified` 與 `Review dependencies`），並在檢視器中保留精確的觀察識別。

在導覽巢狀鄰域（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）時，請使用來自 `@omnitron-dev/prism/components/knowledge-graph` 的 `useKnowledgeNavigation`，使焦點與重複連接埠邊界在圖表轉場期間保持可預測性。相同的子路徑亦匯出圖表模型公用函式 `validateKnowledgeGraph`、`projectKnowledgeGraph`、`incidenceGraph` 與 `defaultKnowledgeGraphLabels`，用於在 React 外部驗證與投影有界檢視。

## 協作編輯、草稿與審閱工作流程 {#collaborative-editing-and-reviews}

搭配 [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) 使用時，`@omnitron-dev/prism/components/research-editor` 提供端到端的協作編輯與發表審閱基本元件：

- **即時協作與離線草稿：** `CollaborativeResearchEditor` 以 `ResearchCollaboration` 與 `createNetronResearchTransport` 封裝 `ResearchEditor`，串流傳輸範圍編輯、同儕選取範圍（`ResearchPeerSelection`）、修訂紀錄（`ResearchHistoryTransport`）與區域層級衝突解決方案（`ResearchMergePlan`），同時透過 `openResearchDraft` 與 `listResearchDrafts` 持久化儲存離線草稿（在並行或已撤銷的工作階段中會擲出 `ResearchDraftConflictError` 或 `ResearchDraftRevokedError`）。
- **大型文章、表格與視覺化數學公式：** `createResearchArticle` / `createResearchArticleAsync` 將大型科學手稿編入具備原始碼定位的頁面索引（`ResearchArticle`、`ResearchComparison`、`createResearchQuoteMapper`、`researchArticleLimits`、`researchLimits`；當傳入 `signal` 給 `createResearchArticleAsync` 時，會在第一次同步解析前先讓出一個微任務，讓同一輪中被取代的編輯略過執行，並在中止時立即清除其計時器），而 `ResearchEditor` 則支援跨文章頁面編輯、在 TipTap 中重組表格，以及在重新建立索引期間保留方程式草稿。
- **討論、建議與工作流程：** `ResearchDiscussions`、`ResearchSuggestions`、`ResearchWorkflow` 與 `ResearchNotifications` 將錨定於段落的討論串、`@` 提及、建議變更與多階段核准狀態連線至 Titan-Lumen RPC 傳輸層。
- **審閱路徑、分析與收件匣：** `ResearchRouteBuilder` 可編輯條件式巢狀核准路徑與審閱者階段（`createResearchRoute`、`researchRouteError`）；`ResearchReviewDashboard` 與 `ResearchReviewInsights` 可篩選即時審閱視窗（將每次造訪的並行頁面載入限制為最多 2 個，並合併後續的重新整理作業）、從趨勢長條圖導覽至相符文件，以及匯出經授權的 CSV/JSON 報告（`exportReviewOverview`、`researchReviewMetrics`）；`ResearchNotificationCenter` 與 `ResearchInbox` 則顯示個人收件匣項目並透過 Netron 同步已讀回條。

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
