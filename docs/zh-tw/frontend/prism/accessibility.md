---
id: "zh-tw/frontend/prism/accessibility"
slug: "/zh-tw/docs/frontend/prism/accessibility"
title: "無障礙設計"
description: "使用 Prism 進行視覺模擬、鍵盤互動與無障礙介面組合。"
locale: "zh-tw"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "360d51da6d1ec533"
---

# 無障礙設計 {#accessibility}

Prism 的無障礙子路徑匯出了**視覺模擬**工具：
`VisionModeProvider`、`useVisionMode`、`getVisionModeStyles` 與
`VISION_MODE_OPTIONS`。通用的 ARIA、跳過導覽連結（skip-link）、焦點與鍵盤輔助函式
位於 `@omnitron-dev/prism/core`（`SkipLink`、`srOnly`、`focusVisibleStyles`、
`announceToScreenReader`、`ARIA_LABELS`、`generateAriaId`、
`combineAriaDescribedBy`、`getAriaExpanded`、`handleListKeyDown` 與
`useOverlayFocusReturn`）。元件的無障礙性亦取決於應用程式所提供的標籤、
語意與焦點行為。

## 模擬色彩感知 {#simulate-colour-perception}

```tsx
import {
  VisionModeProvider, useVisionMode, VISION_MODE_OPTIONS,
  type VisionMode,
} from '@omnitron-dev/prism/accessibility';

function VisionSelector() {
  const { mode, setMode } = useVisionMode();
  return (
    <label>
      Vision simulation
      <select value={mode} onChange={(event) => setMode(event.target.value as VisionMode)}>
        {VISION_MODE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

export function Preview() {
  return (
    <VisionModeProvider defaultMode="normal" disablePersistence>
      <VisionSelector />
      <p>Review your application controls in each mode.</p>
    </VisionModeProvider>
  );
}
```

支援的模式包含 `normal`、`protanopia`、`deuteranopia`、`tritanopia` 與
`achromatopsia`。該 Hook 亦公開了 `toggle`、`reset` 與 `isFiltered`。
Provider 會安裝 SVG 濾鏡並將所選模式套用至全域。
請在具備可見重設控制項的開發或預覽介面中使用此功能。

| Provider 選項 | 意義 |
| --- | --- |
| `defaultMode` | 無已儲存偏好設定優先採用時的初始模式 |
| `storageKey` | 持久化鍵值；預設為 `prism-vision-mode` |
| `disablePersistence` | 啟動時不讀取也不寫入已儲存的偏好設定 |
| `attributeName` | 用於套用濾鏡的屬性；預設為 `data-vision` |

模擬有助於找出依賴色彩的區分方式，但無法測量對比度、確認合規性，
也無法取代鍵盤與輔助技術的測試。

## 組合無障礙畫面 {#compose-accessible-screens}

| 介面項目 | 應用程式職責 |
| --- | --- |
| 僅圖示操作 | 提供明確的無障礙名稱（例如 `aria-label`）；使用 [`iconFocusRingProps`](./theme.md#mixins) 取得精簡的圓形圖示焦點環 |
| 輸入控制項 | 關聯標籤與說明文字；將驗證錯誤訊息連結至欄位 |
| 對話框與抽屜面板 | 驗證初始焦點、Escape 鍵行為與焦點還原 |
| 表格與比較檢視 | 保留標題；公開排序狀態、透過 `selectionLabels` 在地化 `AdminDataTable` 核取方塊、提供穩定的列鍵值（`rowKey` 或 `row.id`），使 `AdminDataTable` 能在背景 `refreshing` 更新期間暫存並還原鍵盤焦點，並使用 [`ComparisonScale`](./components.md#table) 進行共用範圍的數值比較 |
| 互動目標與停用控制項 | 麵包屑連結強制維持 `24 × 24` px 點擊目標；不可用的 `Editor` 工具列操作會真正停用並在 Tab 順序中跳過；在裝飾性 [`MapMarker`](./maps.md#mapmarker) 標籤上設定 `interactive={false}` 以套用 `inert` |
| 非同步結果 | 提供載入中、空白與失敗狀態；播報具意義的變更 |
| 狀態色彩 | 除了色彩之外，一併提供文字或圖示形狀 |
| 動態效果 | 遵循減少動態效果（reduced-motion）的偏好設定 |

請從底層控制項的語意著手，避免以可點擊的 `div` 取代按鈕。
自訂轉譯器與插槽可能會移除預設元件所提供的語意，因此請務必測試最終組合結果。

## 選單與彈出視窗 {#menus-and-popovers}

在 `createPrismTheme` 或 `PrismProvider` 環境下，當 `open` 變為 `false` 時，選單、Select 下拉選單與彈出視窗會釋放指標輸入。其退場動畫仍可能在 DOM 中完成，但緊接著點擊相鄰控制項會立即生效。開啟的覆蓋層會保留 MUI 的外部點擊關閉（click-away）行為、鍵盤導覽與焦點還原。在對話框內關閉選單後，父層對話框仍會保持模態（modal）狀態。

請保持觸發元件掛載並為其提供無障礙名稱。使用原生的 Escape 鍵與焦點還原行為；為了配合動畫而停用此行為可能會讓鍵盤使用者受困。在快速按下 Escape 並重新開啟時，Prism 的 `Select`、`TextField`（搭配 `select`）、`Field.Select` 與表格分頁選單亦會將漫遊選單焦點（roving menu focus）重設為已選取的選項，而無需重新掛載欄位。若互動需要立即在畫面上移除元素，從 `@omnitron-dev/prism/ui` 匯出的 MUI `Menu` 可透過其一般公開 API 接受 `transitionDuration={{ exit: 0 }}`。

請測試選取後的第一次點擊、立即重新開啟、按下 Escape 後接著按 Tab，以及對話框內的選單。若測試在動畫結束前持續重試遭到阻擋的點擊，可能會掩蓋第一次點擊遺失的問題。

## 驗證流程 {#verification-loop}

僅使用 Tab、Shift+Tab、Enter、Space 與 Escape 導覽具代表性的畫面。在兩種佈景主題下檢查可見焦點，接著測試縮放與窄檢視埠（viewport）。針對測試應用程式執行儲存庫的 `pnpm -F @omnitron-dev/prism test:a11y` 測試套件，並為您自己的畫面新增檢查項目。如需元件層級的範例，請參閱 [React 測試](../../testing/react.md)。
