---
id: "zh-tw/frontend/prism/accessibility"
slug: "/zh-tw/docs/frontend/prism/accessibility"
title: "無障礙設計"
description: "使用 Prism 進行視覺模擬、鍵盤互動與無障礙畫面組合。"
locale: "zh-tw"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1aff8a8989a7b0ee"
---

# 無障礙設計 {#accessibility}

Prism 的無障礙子路徑匯出**視覺模擬**工具：`VisionModeProvider`、`useVisionMode`、`getVisionModeStyles` 與 `VISION_MODE_OPTIONS`。通用的 ARIA、跳過導覽連結（skip-link）、焦點與鍵盤輔助函式則位於 `@omnitron-dev/prism/core`（`SkipLink`、`srOnly`、`focusVisibleStyles`、`announceToScreenReader`、`ARIA_LABELS`、`generateAriaId`、`combineAriaDescribedBy`、`getAriaExpanded`、`handleListKeyDown` 與 `useOverlayFocusReturn`）。元件的無障礙性亦取決於應用程式所提供的標籤、語意與焦點行為。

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

支援的模式包含 `normal`、`protanopia`、`deuteranopia`、`tritanopia` 與 `achromatopsia`。該 Hook 亦公開 `toggle`、`reset` 與 `isFiltered`。Provider 會安裝 SVG 濾鏡並將所選模式套用至全域。請於開發或預覽介面中使用，並搭配可見的重設控制項。

| Provider 選項 | 意義 |
| --- | --- |
| `defaultMode` | 當沒有已保存的偏好設定優先套用時的初始模式 |
| `storageKey` | 持久化儲存鍵值；預設為 `prism-vision-mode` |
| `disablePersistence` | 啟動時不讀取也不寫入已儲存的偏好設定 |
| `attributeName` | 用於套用濾鏡的屬性名稱；預設為 `data-vision` |

視覺模擬有助於找出依賴色彩區分的設計問題。它無法測量對比度、確認合規性，也不能取代鍵盤與輔助科技測試。

## 組合無障礙畫面 {#compose-accessible-screens}

| 介面項目 | 應用程式職責 |
| --- | --- |
| 純圖示操作 | 提供明確的無障礙名稱，例如 `aria-label` |
| 輸入欄位 | 關聯標籤與說明文字；將驗證錯誤訊息連結至對應欄位 |
| 對話框與抽屜面板 | 驗證初始焦點、Escape 鍵行為與焦點還原 |
| 表格 | 保留標題列；公開排序狀態並為列操作加上標籤 |
| 非同步結果 | 提供載入中、空白與失敗狀態；播報有意義的狀態變更 |
| 狀態色彩 | 除了色彩之外，另附上文字或圖示形狀 |
| 動態效果 | 遵循減少動態效果（reduced-motion）的使用者偏好 |

請從底層控制項的原生語意開始設計。避免以可點擊的 `div` 取代按鈕。自訂轉譯器（renderer）與插槽（slot）可能會移除預設元件所提供的語意，因此請務必測試最終組合後的畫面。

## 選單與彈出氣泡框 {#menus-and-popovers}

在 `createPrismTheme` 或 `PrismProvider` 下，當 `open` 變為 `false` 時，選單（Menu）、Select 下拉選單與彈出氣泡框（Popover）會立即釋放指標輸入。其退場動畫仍會在 DOM 中完成，但接下來點擊相鄰控制項會立即生效。開啟中的覆蓋層會保留 MUI 的點擊外部關閉行為、鍵盤導覽與焦點還原功能。關閉對話框內的選單時，父層對話框仍會維持強制回應（modal）狀態。

請保持觸發元件處於掛載狀態，並為其提供無障礙名稱。使用原生的 Escape 鍵與焦點還原行為；為了配合動畫而停用這些行為可能會使鍵盤使用者受困。若某個互動需要立即從畫面上移除，自 `@omnitron-dev/prism/ui` 匯出的 MUI `Menu` 可透過其一般公開 API 接受 `transitionDuration={{ exit: 0 }}`。

請測試選取後的首次點擊、立即重新開啟、按下 Escape 後接續 Tab，以及對話框內的選單。若測試在點擊受阻時持續重試直到動畫結束，可能會掩蓋首次點擊遺失的問題。

## 驗證循環 {#verification-loop}

請僅使用 Tab、Shift+Tab、Enter、Space 與 Escape 操作具代表性的畫面進行導覽。在兩種佈景主題下檢查可見焦點樣式，接著測試頁面縮放與窄螢幕檢視區（viewport）。針對測試應用程式執行儲存庫的 `pnpm -F @omnitron-dev/prism test:a11y` 測試套件，並為您自己的畫面新增檢查項目。如需元件層級的範例，請參閱 [React 測試](../../testing/react.md)。
