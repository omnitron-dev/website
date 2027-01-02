---
id: "zh-tw/frontend/prism/accessibility"
slug: "/zh-tw/docs/frontend/prism/accessibility"
title: "無障礙設計"
description: "使用 Prism 進行視覺模擬、鍵盤互動與無障礙介面組合。"
locale: "zh-tw"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1bebba442f335ccb"
---

# 無障礙設計 {#accessibility}

Prism 的無障礙子路徑匯出了**視覺模擬**工具：
`VisionModeProvider`、`useVisionMode`、`getVisionModeStyles` 與
`VISION_MODE_OPTIONS`。一般的 ARIA、跳至主內容連結（skip-link）、焦點與鍵盤輔助工具則位於 `@omnitron-dev/prism/core`（`SkipLink`、`srOnly`、`focusVisibleStyles`、
`announceToScreenReader`、`ARIA_LABELS`、`generateAriaId`、
`combineAriaDescribedBy`、`getAriaExpanded`、`handleListKeyDown` 與
`useOverlayFocusReturn`）。元件的無障礙性亦取決於應用程式所提供的標籤、語意及焦點行為。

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

支援的模式包括 `normal`、`protanopia`、`deuteranopia`、`tritanopia` 與
`achromatopsia`。該 Hook 亦公開 `toggle`、`reset` 與 `isFiltered`。
此 Provider 會安裝 SVG 濾鏡並在全域套用所選模式。
請在開發或預覽介面中使用它，並搭配可見的重設控制項。

| Provider 選項 | 說明 |
| --- | --- |
| `defaultMode` | 當沒有已保存的偏好設定優先套用時的初始模式 |
| `storageKey` | 持久化保存的鍵值；預設為 `prism-vision-mode` |
| `disablePersistence` | 啟動時不讀取也不寫入已儲存的偏好設定 |
| `attributeName` | 用於濾鏡的屬性名稱；預設為 `data-vision` |

模擬有助於找出依賴色彩進行區分的設計。但它無法測量對比度、確立合規性，也無法取代鍵盤與輔助科技測試。

## 組合無障礙畫面 {#compose-accessible-screens}

| 介面區域 | 應用程式責任 |
| --- | --- |
| 純圖示操作 | 提供明確的無障礙名稱，例如 `aria-label`；使用 [`iconFocusRingProps`](./theme.md#mixins) 製作精簡的圓形圖示焦點環 |
| 輸入欄位 | 關聯標籤與說明文字；將驗證錯誤連接至該欄位 |
| 對話框與抽屜面板 | 驗證初始焦點、Escape 鍵行為與焦點還原 |
| 表格與比較檢視 | 保留標題；公開排序狀態、使用 `selectionLabels` 在地化 `AdminDataTable` 核取方塊、提供穩定的資料列鍵值（`rowKey` 或 `row.id`），使 `AdminDataTable` 能在背景 `refreshing` 更新期間（包含已展開的鍵控詳細資料列內）以及鍵盤分頁切換期間（包含變成空白的頁面）暫存並還原鍵盤焦點，並使用 [`ComparisonScale`](./components.md#table) 進行共用範圍的數值比較 |
| 互動目標與停用控制項 | 麵包屑連結強制維持 `24 × 24` px 的目標尺寸；可捲動的 `Tabs` 使用內嵌焦點外框（`outlineOffset: -4`），使焦點環在捲動容器兩側邊緣都不會被裁切；當忙碌狀態停用動作按鈕時，`ConfirmDialog` 會將焦點移至 `[role="dialog"]` 上，使 `Escape` 維持在對話框內運作；無法使用的 `Editor` 工具列動作會真正停用並在 Tab 順序中跳過；在裝飾性的 [`MapMarker`](./maps.md#mapmarker) 標籤上設定 `interactive={false}` 以套用 `inert` |
| 非同步結果 | 提供載入中、空狀態與失敗狀態；播報有意義的變更 |
| 狀態色彩 | 除了顏色之外，亦應包含文字或圖示形狀 |
| 動態效果 | 尊重減少動態效果（reduced-motion）的偏好設定 |

請從底層控制項的語意開始著手。避免用可點擊的 `div` 取代按鈕。自訂算繪器與插槽（slot）可能會移除預設元件所提供的語意，因此請測試最終組合後的結果。

## 選單與彈出視窗 {#menus-and-popovers}

在 `createPrismTheme` 或 `PrismProvider` 下，當 `open` 變為 `false` 時，選單、Select 下拉選單與彈出視窗會釋放指標輸入。它們的退場動畫可能仍在 DOM 中完成，但接下來點擊相鄰控制項會立即生效。開啟中的覆蓋層仍保留 MUI 的點擊外部關閉（click-away）行為、鍵盤導覽與焦點還原。關閉對話框內的選單後，父層對話框仍維持模態（modal）狀態。

請讓觸發元素保持掛載並賦予其無障礙名稱。使用原生的 Escape 鍵與焦點還原行為；為了遷就動畫而停用該行為可能會讓鍵盤使用者受困。Prism 的 `Select`、`TextField`（搭配 `select`）、`Field.Select` 以及表格分頁選單，也會在快速按下 Escape 並重新開啟時，無須重新掛載欄位即可將漫遊選單焦點重設至已選取的選項。在 `AdminDataTable` 中，若讀取操作中斷了任何已開啟的傳送門（portalled）每頁列數選單，該選單會立即關閉。若互動需要立即在視覺上移除元素，從 `@omnitron-dev/prism/ui` 匯出的 MUI `Menu` 支援透過一般公開 API 傳入 `transitionDuration={{ exit: 0 }}`。

請測試選取後的第一次點擊、立即重新開啟、按下 Escape 後接著按 Tab，以及對話框內的選單。若測試會持續重試被阻擋的點擊直到動畫結束，可能會掩蓋第一次點擊遺失的問題。

## 驗證迴圈 {#verification-loop}

僅使用 Tab、Shift+Tab、Enter、Space 與 Escape 瀏覽具代表性的畫面。檢查兩種佈景主題下的可見焦點，接著測試縮放與窄檢視區。執行儲存庫測試應用程式的 `pnpm -F @omnitron-dev/prism test:a11y` 測試套件，並為您自己的畫面新增檢查項目。
請參閱 [React 測試](../../testing/react.md) 以取得元件層級的範例。
