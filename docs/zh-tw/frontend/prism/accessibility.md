---
id: "zh-tw/frontend/prism/accessibility"
slug: "/zh-tw/docs/frontend/prism/accessibility"
title: "無障礙設計"
description: "使用 Prism 進行視覺模擬、鍵盤互動與無障礙介面組合。"
locale: "zh-tw"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "7ea2510cdfa788ee"
---

# 無障礙設計 {#accessibility}

Prism 的無障礙子路徑匯出了**視覺模擬**工具：
`VisionModeProvider`、`useVisionMode`、`getVisionModeStyles` 與
`VISION_MODE_OPTIONS`。它並未匯出通用的 ARIA 公用程式庫。
元件的無障礙性亦取決於應用程式所提供的標籤、語意與焦點行為。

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

模式包括 `normal`、`protanopia`、`deuteranopia`、`tritanopia` 與
`achromatopsia`。該 hook 亦公開了 `toggle`、`reset` 與 `isFiltered`。
此 Provider 會安裝 SVG 濾鏡並將所選模式套用至全域。
請在開發或預覽介面中使用，並搭配可見的重設控制項。

| Provider 選項 | 說明 |
| --- | --- |
| `defaultMode` | 當沒有優先權更高的已保存偏好設定時的初始模式 |
| `storageKey` | 持久化儲存鍵值；預設為 `prism-vision-mode` |
| `disablePersistence` | 啟動時不讀取或寫入已儲存的偏好設定 |
| `attributeName` | 用於濾鏡的屬性；預設為 `data-vision` |

模擬有助於找出依賴色彩的區別。它無法測量對比度、確認合規性，也無法取代鍵盤與輔助技術測試。

## 組合無障礙畫面 {#compose-accessible-screens}

| 介面區域 | 應用程式職責 |
| --- | --- |
| 純圖示操作 | 提供明確的無障礙名稱，例如 `aria-label` |
| 輸入欄位 | 關聯標籤與說明文字；將驗證錯誤連接至該欄位 |
| 對話框與抽屜 | 驗證初始焦點、Escape 鍵行為與焦點還原 |
| 表格 | 保留標題列；公開排序狀態並標記資料列操作 |
| 非同步結果 | 提供載入中、空狀態與失敗狀態；播報有意義的變更 |
| 狀態色彩 | 除了色彩之外，另附文字或圖示形狀 |
| 動態效果 | 遵循減少動態效果（reduced-motion）的偏好設定 |

請從底層控制項的語意開始著手。避免以可點擊的 `div` 取代按鈕。自訂轉譯器（custom renderer）與插槽（slot）可能會移除預設元件所提供的語意，因此請測試最終的組合結果。

## 選單與彈出視窗 {#menus-and-popovers}

在 `createPrismTheme` 或 `PrismProvider` 下，當 `open` 變為 `false` 時，選單、Select 下拉選單與彈出視窗會釋放指標輸入。它們的退場動畫可能會繼續在 DOM 中完成，但接下來點擊相鄰控制項會立即生效。開啟中的覆蓋層仍會保留 MUI 的點擊外部關閉（click-away）行為、鍵盤導覽與焦點還原。在對話框內關閉選單時，父對話框仍會保持強制回應（modal）狀態。

請保持觸發元素處於掛載狀態，並為其提供無障礙名稱。使用原生的 Escape 鍵與焦點還原行為；若為了配合動畫而停用此行為，可能會導致鍵盤使用者無法脫困。當互動需要立即在視覺上移除元素時，從 `@omnitron-dev/prism/ui` 匯出的 MUI `Menu` 可透過其一般公開 API 接受 `transitionDuration={{ exit: 0 }}`。

請測試選取後的第一次點擊、立即重新開啟、按下 Escape 鍵後再按 Tab 鍵，以及對話框內的選單。若測試在點擊受阻時不斷重試直到動畫結束，可能會掩蓋第一次點擊失效的問題。

## 驗證迴圈 {#verification-loop}

僅使用 Tab、Shift+Tab、Enter、Space 與 Escape 鍵來瀏覽具代表性的畫面。在兩種佈景主題下檢查可見焦點，接著測試縮放與窄檢視區（narrow viewport）。針對測試應用程式執行儲存庫的 `pnpm -F @omnitron-dev/prism test:a11y` 測試套件，並為您自己的畫面新增檢查項目。
請參閱 [React 測試](../../testing/react.md) 以取得元件層級的範例。
