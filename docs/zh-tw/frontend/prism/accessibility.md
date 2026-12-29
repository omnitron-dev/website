---
id: "zh-tw/frontend/prism/accessibility"
slug: "/zh-tw/docs/frontend/prism/accessibility"
title: "無障礙設計"
description: "使用 Prism 進行視覺模擬、鍵盤互動與無障礙介面組合。"
locale: "zh-tw"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "aebb3284f0d9240b"
---

# 無障礙設計 {#accessibility}

Prism 的無障礙子路徑匯出了**視覺模擬**工具：
`VisionModeProvider`、`useVisionMode`、`getVisionModeStyles` 與
`VISION_MODE_OPTIONS`。通用的 ARIA、跳過導覽連結（skip-link）、焦點與鍵盤輔助函式
位於 `@omnitron-dev/prism/core`（`SkipLink`、`srOnly`、`focusVisibleStyles`、
`announceToScreenReader`、`ARIA_LABELS`、`generateAriaId`、
`combineAriaDescribedBy`、`getAriaExpanded`、`handleListKeyDown` 與
`useOverlayFocusReturn`）。元件的無障礙性也取決於應用程式所提供的標籤、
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
`achromatopsia`。該 Hook 亦提供 `toggle`、`reset` 與 `isFiltered`。
Provider 會安裝 SVG 濾鏡並將所選模式套用至全域。
請在開發或預覽介面中使用此功能，並搭配一個清晰可見的重設控制項。

| Provider 選項 | 說明 |
| --- | --- |
| `defaultMode` | 當沒有已保存的偏好設定優先套用時的初始模式 |
| `storageKey` | 持久化儲存鍵值；預設為 `prism-vision-mode` |
| `disablePersistence` | 啟動時不讀取也不寫入已儲存的偏好設定 |
| `attributeName` | 用於套用濾鏡的屬性名稱；預設為 `data-vision` |

模擬功能有助於找出依賴色彩的區別方式，但無法測量對比度、
確認無障礙合規性，也無法取代鍵盤與輔助技術的測試。

## 組合無障礙畫面 {#compose-accessible-screens}

| 介面項目 | 應用程式職責 |
| --- | --- |
| 純圖示操作 | 提供明確的無障礙名稱（例如 `aria-label`）；使用 [`iconFocusRingProps`](./theme.md#mixins) 來呈現緊湊的圓形圖示焦點外框 |
| 輸入欄位 | 關聯標籤與說明文字；將驗證錯誤訊息連結至對應欄位 |
| 對話框與抽屜面板 | 驗證初始焦點、Escape 鍵行為與焦點還原 |
| 表格與數值比較 | 保留標題結構；公開排序狀態、透過 `selectionLabels` 在地化 `AdminDataTable` 核取方塊，並使用 [`ComparisonScale`](./components.md#table) 進行共用範圍的數值比較 |
| 互動目標與停用控制項 | 麵包屑連結強制維持 `24 × 24` px 的觸控目標；不可用的 `Editor` 工具列操作會真正設為停用並在 Tab 順序中略過；在裝飾性的 [`MapMarker`](./maps.md#mapmarker) 標籤上設定 `interactive={false}` 以套用 `inert` |
| 非同步結果 | 提供載入中、空白與失敗狀態；向螢幕閱讀器播報有意義的狀態變更 |
| 狀態色彩 | 除了色彩之外，一併提供文字或圖示形狀作為區分 |
| 動態效果 | 遵循系統的減少動態效果（reduced-motion）偏好設定 |

請從底層控制項的原生語意開始著手，避免用可點擊的 `div` 取代按鈕。
自訂轉譯器與插槽（slot）可能會移除預設元件原本提供的語意，因此請務必測試最終組合後的結果。

## 選單與彈出視窗 {#menus-and-popovers}

在 `createPrismTheme` 或 `PrismProvider` 的設定下，選單、Select 下拉選單與
彈出視窗會在 `open` 變為 `false` 時立即釋放指標輸入。它們的退場動畫
仍會在 DOM 中完成，但接下來點擊相鄰控制項時可立即生效。開啟的覆蓋層會保留 MUI 的點擊外部關閉（click-away）行為、
鍵盤導覽與焦點還原機制。在對話框內部關閉選單時，父層對話框仍會保持為強制回應（modal）狀態。

請保持觸發元件處於掛載狀態，並為其提供無障礙名稱。使用原生的
Escape 鍵與焦點還原行為；為了配合動畫而停用這些行為可能會讓鍵盤使用者陷入無法操作的困境。若某個互動需要立即在視覺上移除，從 `@omnitron-dev/prism/ui` 匯出的 MUI `Menu` 可透過其標準公開 API 接受 `transitionDuration={{ exit: 0 }}`。

請測試選取後的第一次點擊、立即重新開啟、按下 Escape 後接著按 Tab，
以及對話框內的選單。若測試在動畫結束前不斷重試被阻擋的點擊，可能會掩蓋第一次點擊遺失的問題。

## 驗證流程 {#verification-loop}

僅使用 Tab、Shift+Tab、Enter、Space 與 Escape 在具代表性的畫面上進行操作導覽。
檢查兩種佈景主題下的可見焦點樣式，接著測試頁面縮放與窄視窗檢視。
執行程式碼庫中的 `pnpm -F @omnitron-dev/prism test:a11y` 測試套件以驗證其測試應用程式，並為您自己的畫面新增對應檢查。
請參閱 [React 測試](../../testing/react.md) 以取得元件層級的範例。
