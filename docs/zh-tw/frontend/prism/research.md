---
sidebar_position: 12
id: "zh-tw/frontend/prism/research"
slug: "/zh-tw/docs/frontend/prism/research"
title: "研究工作區"
description: "共用 MUI 主題的科學文件、區塊編輯與型別化知識圖譜。"
locale: "zh-tw"
canonicalId: "frontend/prism/research"
canonicalSha256: "4ec683dfd0b30f75"
---

# 研究工作區 {#research-workspaces}

Prism 為研究型應用程式提供可獨立組合的元件：

| 元件 | 匯入路徑 | 職責 |
| --- | --- | --- |
| `ResearchDocument` | `@omnitron-dev/prism/components/research` | 算繪 Markdown、方程式、圖表、原始碼中繼資料與已註冊的互動式區塊 |
| `ResearchEditor` | `@omnitron-dev/prism/components/research-editor` | 編輯科學區塊並傳遞精確的原始碼快照 |
| `MathInput` | `@omnitron-dev/prism/components/research-editor` | 在原地以視覺化方式編輯 LaTeX，或透過其原始碼欄位編輯 |
| `KnowledgeGraph` | `@omnitron-dev/prism/components/knowledge-graph` | 透過圖表或可搜尋索引檢視實體與型別化關聯 |

請為每個元件匯入對應的 `styles.css` 子路徑，並在應用程式的 Prism 主題下算繪。按鈕、搜尋欄位、插入對話框與區塊選單皆使用 MUI，因此應用程式的元件覆寫與語系設定也會套用至工作區內部。

`parseResearchMarkdown` 無須載入方程式算繪器即可辨識行內與區塊方程式。算繪宣告了明確 `{#id}` 標題錨點與命名空間 `#fragment` 連結的文件時，請將 `sourceProfile="docusaurus"` 傳遞給 `ResearchDocument` 或 `parseResearchMarkdown`（預設的 `'research'` 設定檔會按字面意義處理標題）。檢視器與編輯器皆透過 Prism 所宣告的 KaTeX 相依套件進行算繪；Markdown 語彙分析器隨附於 Prism。取用端不需要覆寫第二個算繪器版本。圖表會以其原始寬度為上限置中顯示，並在窄螢幕上縮小至 75% 後才改為水平捲動；自訂算繪器可透過來自 `@omnitron-dev/prism/components/doc-layout` 的 `diagramMediaStyle(viewBox, fit)` 與 `useDiagramFontRevision(fontFamily)` 共用相同的尺寸調整行為。

## 單一視覺系統 {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh-tw" />

色彩來自 `theme.palette`；編輯器與圖表的圓角半徑來自 `theme.shape.borderRadius`。請透過 [Prism 主題](./theme.md) 覆寫這些設定，而非新增全域 `button` 或 `input` CSS。科學元件亦公開了兩個可繼承的 CSS 變數：

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

第一個變數控制結構邊界，第二個控制鍵盤焦點與編輯器的插入指示器。選取項目時僅會變更色彩，不會移動版面配置。React Flow 節點、控制項、邊線與可搜尋索引皆會繼承相同的調色盤。原生畫布控制項仍僅限於圖表範圍內使用。

`className` 與 `sx` 允許針對個別執行個體進行組合。圖表與編輯器的標籤皆可設定；傳入 `labels` 物件即可在地化其控制項。圖表的 `renderDetails` 插槽可包含應用程式專屬的修訂版本與驗證資訊，無須將 Prism 與該應用程式的後端耦合。

## 將文件語意與知識語意分離 {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh-tw" />

`ResearchEditor` 接受 `initialSource`。其 `onChange` 回呼函式會傳遞一個 `ResearchSnapshot`；呼叫 `getSource()` 即可取得目前的精確原始碼。命令式的 `ResearchEditorHandle.getSnapshot()` 會讀取相同狀態，包含最後一次傳遞的交易。載入不同版本時請替換 React key，或在替換前明確協調現有的草稿。`readOnly` 會停用 contenteditable 編輯介面本身的編輯功能。

已註冊的科學小工具使用明確的型別/版本項目。文件無法授權新的可執行小工具。不支援的原始碼區塊會予以保留，且變更主機的小工具登錄檔並不會捨棄草稿。

`KnowledgeGraph` 接收具備穩定實體與關聯識別項的 `KnowledgeGraphData`。關聯具有有序的輸入/輸出連接埠：它們不會被扁平化為任意的成對邊線。該元件會在投影前驗證參照，並使用 `visibleBudget` 限制顯示的鄰近節點範圍。被省略的關聯會明確計數。拖曳會透過 `onLayoutChange` 變更視覺座標；但不會變更知識關聯本身。

邊線角色會一併進行量測與配置，並使用互不重疊且避開節點邊界的標籤框。虛線引導線會維持與偏移標籤之間的關聯；重複的角色絕不會合併。`edgeLabelGap` 與 `edgeLabelMaxWidth` 用於設定間距與換行。「配合視窗大小 (Fit-to-view)」包含標籤範圍。點擊線條會選取該關聯；拖曳仍只會變更座標。展開圖表會開啟全螢幕對話框，其無障礙名稱來自可見的圖表標題（`labels.title`），而按下 Escape 或收合按鈕會將鍵盤焦點還原至行內的展開按鈕（`labels.expand` / `labels.collapse`）。

主機端負責持久化儲存、權限、修訂版本選取與證明檢查。視覺選取或已算繪的方程式並非證明憑證。請從主機端透過 `renderDetails` 與一般 Prism 元件提供已驗證狀態與診斷資訊。

## 原地編輯方程式 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh-tw" />

行內與展示型方程式會直接在文件內開啟。點擊方程式，或使用方向鍵進入相鄰的行內方程式即可開始編輯。`Ctrl/Command + Shift + M` 可插入行內方程式。按下 `Escape` 或 `Enter` 會返回文件；`Shift + Enter` 仍保留給 MathLive 使用。邊界方向鍵可導覽移出公式。若展示型方程式沒有可觸及的相鄰文字，離開時會建立一個可編輯段落。公式編輯（包含來自 LaTeX 原始碼欄位的編輯）皆會納入文件的復原/重做歷史紀錄。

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

`math.labels` 用於在地化主機控制項；`math.locale` 用於選取 MathLive 的語系。MathLive 使用全文件層級的語系與虛擬鍵盤。同一頁面上的編輯器應共用應用程式的語系。主機端可透過 `math.options` 設定巨集、行內捷徑與按鍵繫結。這些屬於初始的受信任設定：若要替換它們，請重新掛載輸入元件。匯入的文件文字絕不會提供可執行的組態設定。

`MathInput` 亦可獨立使用。請提供受控的 `value` 與 `onChange`；回傳 `false` 會同步拒絕該次編輯。`onExit` 會將焦點交還給主機，而 `onHistory` 則將復原/重做委派給其交易歷史紀錄。`readOnly`、標籤與值皆維持響應式更新。主機端負責草稿儲存與衝突解決。

視覺引擎採用 [MathLive](https://mathlive.io/mathfield/guides/integration/)，並於首次編輯時載入。字型已打包於本機；此元件不會載入 CDN 資產、音效檔案或運算引擎。MUI 控制項與鍵盤色彩皆會繼承 Prism 主題。淨化器（sanitizer）會保留數學排版、可編輯輸入接收區與本機 SVG 圖示，同時移除主動式標記與外部資源參照。若視覺介面載入失敗，LaTeX 原始碼欄位仍可正常使用。

未經修改的區塊會保留其精確原始碼，包含換行符號。經過編輯的區塊會序列化為 Markdown/LaTeX；相鄰未修改的區塊則保持逐位元組完全一致。不支援的數學中繼資料會保留在保留原始碼的區塊編輯器中。空白的視覺插槽會明確儲存為 `\placeholder{}`。語法錯誤會連同其原始碼一併維持可見狀態。輸入與文件大小限制會以不可分割的方式拒絕變更，而不會儲存被截斷的運算式。

此功能僅為記號編輯，並不會判定數學等價性、驗證證明或核發憑證；這些作業屬於主機端驗證服務的職責。長度限制亦不構成任意 LaTeX 或受信任之使用者自訂巨集的執行時間上限。

### 知識圖譜中的觀察徽章 {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` 與 `KnowledgeRelation` 接受選填的 `badges: readonly KnowledgeBadge[]`。每個徽章包含一個 `label` 以及選填的 MUI `tone`（`default`、`info`、`success`、`warning`、`error`）。畫布與索引會算繪相同的可換行 MUI 晶片（chips）；徽章文字亦會納入索引搜尋。更新觀察資料會保留物件識別項、選取狀態與關聯結構。

徽章是由主機端提供的觀察結果。Prism 不會根據色彩、關聯或成功的版面配置來推斷證明的有效性或相依項目的時效性。請將獨立維度分開（例如 `Judgment verified` 與 `Review dependencies`），並在檢視器中保留精確的觀察識別項。
