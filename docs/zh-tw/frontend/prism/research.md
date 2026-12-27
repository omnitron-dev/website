---
sidebar_position: 12
id: "zh-tw/frontend/prism/research"
slug: "/zh-tw/docs/frontend/prism/research"
title: "研究工作區"
description: "具備共用 MUI 主題的科學文件、區塊編輯與具型別知識圖譜。"
locale: "zh-tw"
canonicalId: "frontend/prism/research"
canonicalSha256: "bc6951a224bede46"
---

# 研究工作區 {#research-workspaces}

Prism 為研究應用程式提供可獨立組合的元件：

| 元件 | 匯入路徑 | 職責 |
| --- | --- | --- |
| `ResearchDocument`、`ResearchArticle`、`ResearchComparison` | `@omnitron-dev/prism/components/research` | 轉譯 Markdown、數學式、圖表、具索引的多頁文章、分頁比較與精確來源對應引文（`createResearchArticle`、`createResearchQuoteMapper`） |
| `ResearchEditor`、`CollaborativeResearchEditor`、`MathInput` | `@omnitron-dev/prism/components/research-editor` | 編輯科學區塊、表格與視覺化 LaTeX 數學式，並支援即時 Netron 協作（`ResearchCollaboration`、`createNetronResearchTransport`）、持久化離線草稿（`openResearchDraft`、`listResearchDrafts`）、修訂歷史、錨點討論與修改建議 |
| `ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | 設計條件式多階段審閱路徑（`createResearchRoute`、`researchRouteError`）、檢視審閱分析與趨勢（`exportReviewOverview`、`researchReviewMetrics`），並管理個人收件匣通知 |
| `KnowledgeGraph`、`useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | 透過保留焦點的導覽與有界連接埠，檢視實體、具型別關聯與巢狀鄰域 |

請為每個元件匯入對應的 `styles.css` 子路徑，並在應用程式的 Prism 主題下進行轉譯。按鈕、搜尋欄位、插入對話框與區塊選單皆使用 MUI，因此應用程式的元件覆寫設定與語系設定也會套用至工作區內部。

`parseResearchMarkdown` 無需載入數學式轉譯器即可辨識行內與區塊數學式。轉譯宣告了明確 `{#id}` 標題錨點與命名空間 `#fragment` 連結的文件時，請將 `sourceProfile="docusaurus"` 傳遞給 `ResearchDocument` 或 `parseResearchMarkdown`（預設的 `'research'` 設定檔會按字面意義處理標題）。閱讀器與編輯器透過 Prism 宣告的 KaTeX 相依套件進行轉譯；Markdown 權杖化工具則隨附於 Prism 中，使用端無需覆寫第二個轉譯器版本。圖表會置中顯示至其自然寬度，並在窄螢幕上縮小至 75% 後才啟用水平捲動；自訂轉譯器可透過 `@omnitron-dev/prism/components/doc-layout` 中的 `diagramMediaStyle(viewBox, fit)` 與 `useDiagramFontRevision(fontFamily)` 共用相同的尺寸調整行為。

## 單一視覺系統 {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh-tw" />

色彩來自 `theme.palette`；編輯器與圖譜的圓角半徑來自 `theme.shape.borderRadius`。請透過 [Prism 主題](./theme.md) 覆寫這些設定，而非新增全域 `button` 或 `input` CSS。科學元件亦公開了兩個可繼承的 CSS 變數：

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

第一個變數控制結構邊界；第二個變數控制鍵盤焦點與編輯器的插入指示器。選取狀態只會改變色彩，而不會移動版面配置。React Flow 節點、控制項、邊線與可搜尋索引會繼承相同的調色盤。原生畫布控制項則仍限定在圖譜範圍內。

`className` 與 `sx` 支援針對個別執行個體進行組合。圖譜與編輯器標籤皆可設定；傳入 `labels` 物件即可將其控制項在地化。圖譜的 `renderDetails` 插槽可包含應用程式專屬的修訂與驗證資訊，而不會將 Prism 與該應用程式的後端耦合。

## 保持文件與知識語意分離 {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh-tw" />

`ResearchEditor` 接收 `initialSource`。其 `onChange` 回呼會傳遞 `ResearchSnapshot`；呼叫 `getSource()` 即可取得確切的目前原始碼。命令式的 `ResearchEditorHandle.getSnapshot()` 會讀取相同的狀態，包含最後一次傳遞的交易。載入不同版本時請更換 React key，或在取代前明確協調現有草稿。`readOnly` 會在 contenteditable 編輯區域本身停用編輯功能。

已註冊的科學小工具使用明確的類型/版本項目。文件無法授權新的可執行小工具。不支援的原始碼區塊仍會保留，且變更主機的小工具註冊表不會捨棄草稿。

`KnowledgeGraph` 接收具備穩定實體與關聯識別碼的 `KnowledgeGraphData`。關聯具有有序的輸入/輸出連接埠：它們不會被扁平化為任意的成對邊線。該元件會在投影前驗證參照，並使用 `visibleBudget` 限制顯示的鄰域範圍，同時明確計算被省略的關聯數量。拖曳會透過 `onLayoutChange` 變更視覺座標，而不會改變知識關聯。

邊線角色會一併進行量測與配置，確保標籤框彼此不重疊並避開節點邊界。虛線引導線會保留與位移標籤之間的關聯；重複的角色絕不會被合併。`edgeLabelGap` 與 `edgeLabelMaxWidth` 用於設定間距與換行行為。縮放至檢視範圍（Fit-to-view）會將標籤範圍納入計算。點擊線條會選取該關聯；拖曳則依然僅變更座標。展開圖譜時會開啟全螢幕對話框，其無障礙名稱取自可見的圖譜標題（`labels.title`），而按下 Escape 或收合按鈕則會將鍵盤焦點還原至行內的展開按鈕（`labels.expand` / `labels.collapse`）。

持久化儲存、權限、修訂版本選擇與證明檢查皆由主機端負責。視覺選取項目或已轉譯的數學式並非證明憑證。請透過 `renderDetails` 與一般 Prism 元件，由主機端提供已驗證狀態與診斷資訊。

## 原地編輯數學式 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh-tw" />

行內與展示型數學式會在文件內部直接開啟。點擊數學式，或使用方向鍵即可進入相鄰的行內數學式。`Ctrl/Command + Shift + M` 可插入行內數學式。按下 `Escape` 或 `Enter` 會返回文件；`Shift + Enter` 仍保留給 MathLive 使用。邊界方向鍵可導覽離開算式。若展示型數學式沒有可抵達的相鄰文字，離開時會建立一個可編輯的段落。算式編輯（包含來自 LaTeX 原始碼欄位的編輯）皆會納入文件的復原/重做歷史紀錄。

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

`math.labels` 用於將主機控制項在地化；`math.locale` 則選擇 MathLive 的語系。MathLive 使用整個文件共用的語系與虛擬鍵盤，因此同一頁面上的編輯器應共用應用程式的語系。主機可透過 `math.options` 設定巨集、行內捷徑與按鍵繫結。這些屬於初始且受信任的設定：若要替換，請重新掛載輸入元件。匯入的文件文字絕不會提供可執行的設定。

`MathInput` 亦可獨立使用。請提供受控的 `value` 與 `onChange`；回傳 `false` 會同步拒絕該次編輯。`onExit` 會將焦點交還給主機，而 `onHistory` 則將復原/重做委派給其交易歷史紀錄。`readOnly`、標籤與數值皆保持響應式。草稿儲存與衝突解決則由主機端負責。

視覺引擎採用 [MathLive](https://mathlive.io/mathfield/guides/integration/)，並於首次編輯時載入。字型已在本機封裝；該元件不會載入 CDN 資源、音效檔案或運算引擎。MUI 控制項與鍵盤色彩會繼承 Prism 主題。淨化器（sanitizer）會保留數學版面配置、可編輯輸入接收器與本機 SVG 圖示，同時移除主動式標記與外部資源參照。若視覺引擎載入失敗，LaTeX 原始碼欄位仍可正常使用。

未經修改的區塊會保留其確切原始碼（包含換行符號）。已編輯的區塊會序列化為 Markdown/LaTeX；相鄰未修改的區塊則維持位元組完全一致。不支援的數學中繼資料會保留在保留原始碼的區塊編輯器中。空白的視覺插槽會明確儲存為 `\placeholder{}`。語法錯誤會連同其原始碼一併顯示。當超過輸入與文件限制時，系統會以不可分割的方式拒絕變更，而非儲存截斷後的運算式。

這僅為數學符號編輯功能，並不會判定數學等價性、驗證證明或核發憑證；這些操作屬於主機的驗證服務職責。長度限制亦不代表任意 LaTeX 或受信任使用者自訂巨集的執行時間上限。

### 知識圖譜中的觀察徽章 {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` 與 `KnowledgeRelation` 接受選用的 `badges: readonly KnowledgeBadge[]`。每個徽章都具有一個 `label` 與選用的 MUI `tone`（`default`、`info`、`success`、`warning`、`error`）。畫布與索引會轉譯相同的自動換行 MUI 條狀標籤（chip）；徽章文字也會納入索引搜尋。更新觀察項目時，會保留物件識別碼、選取狀態與關聯結構（incidence structure）。

徽章是由主機提供的觀察項目。Prism 不會從色彩、關聯或成功的版面配置推斷證明有效性或相依性時效。請將獨立維度分開（例如 `Judgment verified` 與 `Review dependencies`），並在檢查器中保留確切的觀察項目識別碼。

在導覽巢狀鄰域（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）時，請使用 `@omnitron-dev/prism/components/knowledge-graph` 中的 `useKnowledgeNavigation`，以確保焦點與重複連接埠邊界在圖譜切換期間保持可預期。

## 協作編輯、草稿與審閱工作流程 {#collaborative-editing-and-reviews}

搭配 [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) 使用時，`@omnitron-dev/prism/components/research-editor` 提供端到端的協作編輯與出版審閱基礎元件：

- **即時協作與離線草稿：** `CollaborativeResearchEditor` 以 `ResearchCollaboration` 與 `createNetronResearchTransport` 包裝 `ResearchEditor`，串流傳輸範圍編輯、同儕選取範圍（`ResearchPeerSelection`）、修訂歷史（`ResearchHistoryTransport`）與區域層級衝突解決（`ResearchMergePlan`），同時透過 `openResearchDraft` 與 `listResearchDrafts` 持久化儲存離線草稿（在並行或已撤銷的工作階段中會擲出 `ResearchDraftConflictError` 或 `ResearchDraftRevokedError`）。
- **大型文章、表格與視覺化數學式：** `createResearchArticle` / `createResearchArticleAsync` 會將大型科學手稿索引為保留原始碼位置的分頁（`ResearchArticle`、`ResearchComparison`、`createResearchQuoteMapper`），而 `ResearchEditor` 支援跨文章分頁編輯、在 TipTap 中重組表格，並在重新索引期間保留數學式草稿。
- **討論、建議與工作流程：** `ResearchDiscussions`、`ResearchSuggestions`、`ResearchWorkflow` 與 `ResearchNotifications` 將錨定段落討論串、`@` 提及、變更建議與多階段核准狀態連接至 Titan-Lumen RPC 傳輸層。
- **審閱路徑、分析與收件匣：** `ResearchRouteBuilder` 可編輯條件式巢狀核准路徑與審閱者階段；`ResearchReviewDashboard` 與 `ResearchReviewInsights` 可篩選即時審閱視窗、從趨勢長條圖導覽至相符文件，並匯出經授權的 CSV/JSON 報告（`exportReviewOverview`）；`ResearchNotificationCenter` 與 `ResearchInbox` 則顯示個人收件匣項目並透過 Netron 同步已讀回條。
