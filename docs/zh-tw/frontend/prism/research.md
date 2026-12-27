---
sidebar_position: 12
id: "zh-tw/frontend/prism/research"
slug: "/zh-tw/docs/frontend/prism/research"
title: "研究工作區"
description: "具備共用 MUI 主題的科學文件、區塊編輯與具型別知識圖譜。"
locale: "zh-tw"
canonicalId: "frontend/prism/research"
canonicalSha256: "8b28710f0d77f855"
---

# 研究工作區 {#research-workspaces}

Prism 為研究應用程式提供可獨立組合的元件：

| 元件 | 匯入路徑 | 職責 |
| --- | --- | --- |
| `ResearchDocument` | `@omnitron-dev/prism/components/research` | 渲染 Markdown、方程式、圖表、原始碼中繼資料與已註冊的互動式區塊 |
| `ResearchEditor` | `@omnitron-dev/prism/components/research-editor` | 編輯科學區塊並提供精確的原始碼快照 |
| `MathInput` | `@omnitron-dev/prism/components/research-editor` | 就地以視覺化方式編輯 LaTeX，或透過其原始碼欄位進行編輯 |
| `KnowledgeGraph` | `@omnitron-dev/prism/components/knowledge-graph` | 透過圖譜或可搜尋索引檢視實體與具型別關聯 |

請為每個元件匯入對應的 `styles.css` 子路徑，並在應用程式的 Prism 主題下進行渲染。按鈕、搜尋欄位、插入對話框與區塊選單皆使用 MUI，因此應用程式的元件覆寫與語系設定也會套用至工作區內部。

`parseResearchMarkdown` 無需載入方程式渲染器即可辨識行內與區塊方程式。檢視器與編輯器透過 Prism 宣告的 KaTeX 相依套件進行渲染；Markdown 權杖化工具（tokenizer）則隨附於 Prism 中，取用端無需覆寫第二個渲染器版本。

## 單一視覺系統 {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh-tw" />

色彩來自 `theme.palette`；編輯器與圖譜的圓角半徑來自 `theme.shape.borderRadius`。請透過 [Prism 主題](./theme.md)覆寫這些設定，而非新增全域的 `button` 或 `input` CSS。科學元件亦公開了兩個繼承的 CSS 變數：

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

第一個變數控制結構邊界；第二個控制鍵盤焦點與編輯器的插入指示器。選取狀態僅會變更色彩，不會移動版面配置。React Flow 節點、控制項、邊以及可搜尋索引皆繼承相同的調色盤；原生畫布控制項則維持限定於圖譜範圍內。

`className` 與 `sx` 允許針對個別執行個體進行樣式組合。圖譜與編輯器標籤皆可設定；傳入 `labels` 物件即可將其控制項本地化。圖譜的 `renderDetails` 插槽可包含應用程式專屬的修訂版本與驗證資訊，而無需將 Prism 與該應用程式的後端耦合。

## 分離文件與知識語意 {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh-tw" />

`ResearchEditor` 接受 `initialSource`。其 `onChange` 回呼會傳遞 `ResearchSnapshot`；呼叫 `getSource()` 即可取得精確的目前原始碼。命令式的 `ResearchEditorHandle.getSnapshot()` 會讀取相同的狀態，包含最後一次傳遞的異動。載入不同版本時請替換 React key，或在替換前明確協調現有的草稿。`readOnly` 會停用 contenteditable 介面本身的編輯功能。

已註冊的科學小工具使用明確的型別／版本項目；文件無法授權新的可執行小工具。不支援的原始碼區塊會維持保留狀態，且變更主機的小工具登錄檔並不會捨棄草稿。

`KnowledgeGraph` 接收帶有穩定實體與關聯識別碼的 `KnowledgeGraphData`。關聯具有已排序的輸入／輸出連接埠，不會被扁平化為任意的成對邊。元件會在投影前驗證參照，並以 `visibleBudget` 限制顯示的鄰近範圍。被省略的關聯會明確計數。拖曳僅會透過 `onLayoutChange` 變更視覺座標，不會改變知識關聯。

邊的角色會一併進行測量與配置，並使用互不重疊且避開節點邊界的標籤方塊。虛線引導線會維持與偏移標籤之間的關聯；重複的角色絕不會被合併。`edgeLabelGap` 與 `edgeLabelMaxWidth` 用於設定間距與換行。「適應檢視範圍」功能會包含標籤的延伸範圍。點擊線條會選取該關聯；拖曳仍只會改變座標。

主機端擁有持續性儲存、權限、修訂版本選取與證明檢查的主導權。視覺選取或已渲染的方程式並非證明憑證。請透過 `renderDetails` 與一般 Prism 元件由主機端提供已驗證狀態與診斷資訊。

## 就地編輯方程式 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh-tw" />

行內與展示型方程式可在文件內部直接開啟。點擊方程式，或使用方向鍵進入相鄰的行內方程式即可開始編輯。`Ctrl/Command + Shift + M` 可插入行內方程式。按下 `Escape` 或 `Enter` 會返回文件；`Shift + Enter` 仍保留給 MathLive 使用。邊界方向鍵可導覽離開公式。若展示型方程式沒有可觸及的相鄰文字，離開時會自動建立一個可編輯段落。公式編輯會參與文件的復原／重做歷史紀錄，包含來自 LaTeX 原始碼欄位的編輯。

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

`math.labels` 用於本地化主機控制項；`math.locale` 則選擇 MathLive 的語系。MathLive 使用文件全域的語系與虛擬鍵盤，同一頁面上的編輯器應共用應用程式的語系。主機端可透過 `math.options` 設定巨集、行內快捷輸入與按鍵繫結。這些屬於初始且受信任的設定：如需替換，請重新掛載該輸入元件。匯入的文件文字絕不會提供可執行的設定。

`MathInput` 亦可獨立使用。提供受控的 `value` 與 `onChange`；若回傳 `false` 則會同步拒絕該次編輯。`onExit` 會將焦點交還給主機端，而 `onHistory` 則將復原／重做委派給其異動歷史紀錄。`readOnly`、標籤與值皆維持反應式更新。主機端負責草稿儲存與衝突解決。

視覺化引擎採用 [MathLive](https://mathlive.io/mathfield/guides/integration/)，並於首次編輯時載入。字型皆隨附於本地端套件中；該元件不會載入 CDN 資產、音效檔案或運算引擎。MUI 控制項與鍵盤色彩皆繼承 Prism 主題。淨化器（sanitizer）會在移除主動式標記與外部資源參照的同時，保留數學排版、可編輯輸入接收器與本地 SVG 圖示。若視覺化引擎載入失敗，LaTeX 原始碼欄位仍可正常使用。

未經修改的區塊會保留其精確的原始碼，包含換行符號。經過編輯的區塊會序列化為 Markdown／LaTeX；相鄰未修改的區塊則保持逐位元組完全一致。不支援的數學中繼資料會保留在保留原始碼的區塊編輯器中。空白的視覺插槽會明確儲存為 `\placeholder{}`。語法錯誤會連同其原始碼一同保持可見。當超出輸入與文件長度限制時，變更會以不可分割（atomic）的方式被拒絕，而非儲存被截斷的運算式。

這僅屬於符號編輯功能，並不構成數學等價性、驗證證明或授予憑證；上述操作屬於主機端驗證服務的職責。長度限制亦不代表對任意 LaTeX 或受信任的自訂巨集建立執行時間上限。

### 知識圖譜中的觀察徽章 {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` 與 `KnowledgeRelation` 接受選用的 `badges: readonly KnowledgeBadge[]`。每個徽章包含一個 `label` 與選用的 MUI `tone`（`default`、`info`、`success`、`warning`、`error`）。畫布與索引會渲染相同的自動換行 MUI 晶片；徽章文字亦會參與索引搜尋。更新觀察資料時會保留物件識別碼、選取狀態與關聯結構。

徽章屬於主機端提供的觀察資料。Prism 不會根據色彩、關聯或成功的版面配置推斷證明有效性或相依性時效。請將獨立維度分開表示，例如 `Judgment verified` 與 `Review dependencies`，並在檢視器中保留精確的觀察資料識別碼。
